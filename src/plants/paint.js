import { cover, plantKind } from './catalog.js'
import { random } from '../rules.js'

const { sin, cos, PI, abs, max, min } = Math
const clamp = (x) => min(1, max(0, x))
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t)
const lit = (a, t) => a.map((v) => v * t)

// Rasterise tapered strokes directly into the worker's PBR buffers. All
// dimensions are fractions of a cell, so a seed works across resolutions.
function painter({ albedo, orm, height, n }, id, p) {
  const cell = n / 2,
    x0 = (id % 2) * cell,
    y0 = (id >> 1) * cell
  const edge = cell - 2
  function stroke(x, y, u, v, r, s, c, tip = c) {
    x *= cell
    y *= cell
    u *= cell
    v *= cell
    r *= cell
    s *= cell
    const dx = u - x,
      dy = v - y,
      len = dx * dx + dy * dy || 1,
      margin = max(r, s) + 1
    const xa = max(1, Math.floor(min(x, u) - margin)),
      xb = min(edge, Math.ceil(max(x, u) + margin))
    const ya = max(1, Math.floor(min(y, v) - margin)),
      yb = min(edge, Math.ceil(max(y, v) + margin))
    for (let j = ya; j <= yb; j++)
      for (let i = xa; i <= xb; i++) {
        const a = i + 0.5 - x,
          b = j + 0.5 - y,
          t = clamp((a * dx + b * dy) / len)
        const w = max(0.48, r + (s - r) * t),
          dist = Math.hypot(a - dx * t, b - dy * t)
        const alpha = clamp(w + 0.5 - dist)
        if (!alpha) continue
        const pixel = (y0 + j) * n + x0 + i,
          k = 4 * pixel
        const ridge = clamp(1 - dist / w)
        const light = 0.85 + 0.19 * ridge + 0.07 * t + 0.043 * sin(75 * i + 123 * j)
        const total = alpha + ((1 - alpha) * albedo[k + 3]) / 255
        for (let l = 0; l < 3; l++) {
          const value = light * (c[l] + (tip[l] - c[l]) * t)
          albedo[k + l] += ((value - albedo[k + l]) * alpha) / total
        }
        albedo[k + 3] = 255 * total
        height[pixel] = 0.013 + 0.029 * ridge
        orm[k] = 196 + (57 * j) / cell
        orm[k + 1] = 255 * (0.38 + 0.5 * p.roughness - 0.12 * ridge)
        orm[k + 3] = 255
      }
  }
  const dot = (x, y, r, c) => stroke(x, y, x, y, r, r, c)
  return { stroke, dot }
}

function grass({ stroke, dot }, p, s, rng, base, tip) {
  const lush = p.variant === 'lush',
    seed = p.variant === 'seeded'
  const count = Math.round(s.count * p.density * (lush ? 1.4 : 1))
  const sweep = p.variant === 'windswept' ? 0.2 : 0
  const plume = (x, y, dir, len, c) => {
    const flower = s.form
    const branches = flower === 'cloud' ? 32 : flower === 'brush' ? 54 : flower === 'spike' ? 25 : 14
    const sideways = flower === 'drooping' ? 0.13 : 0.055
    for (let k = 0; k < branches; k++) {
      const t = k / branches,
        side = k % 2 ? 1 : -1
      const a = x + dir * len * t,
        b = y + len * t * (flower === 'drooping' ? 1 - 1.14 * t : 1)
      const spread = side * sideways * (0.35 + rng() * 0.65) * sin(PI * (0.06 + 0.88 * t))
      const shade = lit(c, 0.8 + rng() * 0.38)
      if (flower === 'cloud') {
        const end = a + spread * 1.6,
          top = b + 0.05 * rng()
        stroke(a, b, end, top, 0.001, 0.0003, shade)
        dot(end, top, 0.0026, shade)
      } else if (flower === 'forked' || flower === 'drooping') {
        stroke(a, b, a + spread * 0.55, b + 0.034, 0.004, 0.001, shade)
        stroke(a + spread * 0.55, b + 0.034, a + spread * 0.84, b + 0.066, 0.0009, 0.0001, shade)
      } else {
        const wide = flower === 'brush' ? 0.45 : flower === 'spike' ? 0.17 : flower === 'fine' ? 0.33 : 1
        stroke(a, b, a + spread * wide, b + (flower === 'fan' ? 0.061 : 0.03), 0.003, 0.0006, shade)
      }
    }
  }
  for (let i = 0; i < count; i++) {
    const d = rng() * 2 - 1
    const x = 0.5 + 0.1 * d + 0.07 * (rng() - 0.5)
    const bend = d * (0.16 + 0.19 * rng()) + sweep * (1 - abs(d) * 0.65)
    const arch = ['fan', 'brush', 'forked', 'silk'].includes(s.form)
    const y = (0.34 + 0.46 * rng()) * (1 - 0.32 * abs(d))
    const w = s.size * (0.55 + 0.66 * rng()) * 0.5
    const shade = lit(base, 0.66 + rng() * 0.66)
    const highlight = mix(shade, tip, rng() * 0.45)
    let a = x,
      b = 0.016,
      r = w * 0.76
    for (let j = 1; j <= 10; j++) {
      const t = j / 10
      const u = x + bend * t * (0.36 + 0.64 * t)
      const v = 0.016 + y * t * (1 + (arch ? 1.08 : 0.3) * abs(d) * (0.72 - t))
      const width = w * (1 - t ** 2)
      stroke(a, b, u, v, r, width, lit(shade, 0.65 + 0.45 * t), mix(shade, highlight, t))
      a = u
      b = v
      r = width
    }
  }
  const stalks = Math.round(
    p.density *
      (s.form === 'cloud' ? 32 : s.form === 'silk' ? 23 : 11) *
      (seed ? 1.8 : 1) *
      (lush ? 0.34 : 1),
  )
  for (let i = 0; i < stalks; i++) {
    const d = rng() * 2 - 1,
      dir = d * 0.7 + sweep + 0.31 * (rng() - 0.5)
    const x = 0.5 + d * 0.23 + sweep * 0.55
    const y = 0.39 + 0.34 * rng() - 0.077 * abs(d)
    const color = lit(tip, 0.75 + rng() * 0.42)
    stroke(0.5 + 0.08 * d, 0.02, x, y, 0.0026, 0.0014, base, color)
    plume(x, y, dir, 0.066 + 0.132 * rng(), color)
  }
}

function flowers({ stroke, dot }, p, s, rng, base, tip) {
  const count = Math.max(
    1,
    Math.round(
      p.density *
        (s.form === 'spire' ? 4 : 7) *
        (p.variant === 'peak' ? 1.66 : p.variant === 'sparse' ? 0.5 : 1),
    ),
  )
  const core = rgb(s.core)
  const lean = p.variant === 'windswept' ? 0.19 : 0
  for (let i = 0; i < count; i++) {
    const d = ((i + 0.18 + 0.64 * rng()) / count) * 2 - 1
    const x = 0.5 + d * 0.35 + lean * (1 - 0.78 * abs(d))
    const y = (s.form === 'spire' ? 0.39 : 0.51) + 0.34 * rng() - 0.12 * abs(d)
    const root = 0.5 + 0.16 * d
    const stem = lit(base, 0.8 + 0.45 * rng())
    const petals = lit(tip, 1 + (rng() - 0.5) * 0.4 * p.variation)
    const size = s.size * (0.75 + 0.45 * rng())
    const angle = rng() * PI
    const fine = ['fringe', 'umbel', 'cup'].includes(s.form) || p.species === 'Garden Cosmos'
    let a = root,
      b = 0.012
    for (let k = 1; k <= 15; k++) {
      const t = k / 15
      const u = root + (x - root) * t + 0.022 * sin(PI * t * 2) * d,
        v = 0.012 + t * (y - 0.012)
      stroke(a, b, u, v, 0.0037 - 0.0017 * t, 0.0035 - 0.0017 * t, stem)
      if (k < 12 && rng() > 0.19) {
        const side = k % 2 ? 1 : -1
        const len = (0.066 + 0.145 * rng()) * (1 - 0.77 * t),
          width = fine ? 0.006 : 0.011 + 0.012 * rng()
        const leaf = lit(stem, 0.8 + 0.48 * rng())
        stroke(u, v, u + side * len * 0.53, v + len * 0.48, 0.001, width, stem, leaf)
        stroke(
          u + side * len * 0.53,
          v + len * 0.48,
          u + side * len,
          v + len * 0.64,
          width,
          0.0001,
          leaf,
        )
        if (fine || s.form === 'spire')
          for (let m = 0; m < 6; m++) {
            const q = m / 7
            stroke(
              u + side * len * q,
              v + q * len * 0.78,
              u + side * (q + 0.24) * len,
              v + len * (0.55 * q + (m % 2 ? 0.54 : 0)),
              0.004,
              0.0005,
              leaf,
            )
          }
      }
      a = u
      b = v
    }
    if (p.variant === 'buds' && i % 4 !== 0) {
      stroke(x, y, x + 0.008, y + 0.045, 0.01, 0.014, base, petals)
      continue
    }
    if (s.form === 'spire') {
      for (let k = 0; k < 36; k++) {
        const t = k / 36,
          dx = 0.047 * (1 - 0.81 * t) * sin(k * 2.4)
        stroke(
          x,
          y + t * 0.24,
          x + dx,
          y + t * 0.24 + 0.013,
          0.009,
          0.014 * (1 - 0.65 * t),
          lit(petals, 0.55),
          lit(petals, 0.76 + 0.59 * rng()),
        )
        dot(x + dx * 0.78, y + t * 0.24 + 0.012, 0.004, core)
      }
    } else if (s.form === 'umbel') {
      for (let k = 0; k < 23; k++) {
        const dx = size * (rng() * 2 - 1),
          h = y + 0.06 + 0.025 * rng() - 0.03 * (dx / size) ** 2
        stroke(x, y, x + dx, h, 0.0015, 0.0009, stem)
        dot(x + dx, h, 0.009 + 0.007 * rng(), lit(petals, 0.81 + 0.26 * rng()))
      }
    } else {
      const cup = s.form === 'cup',
        cone = s.form === 'cone'
      const tilt = 0.44 + 0.53 * rng()
      for (let k = 0; k < s.count; k++) {
        const theta = (k * 2 * PI) / s.count + angle
        const dx = size * cos(theta) * (0.85 + 0.2 * rng())
        const dy = size * (tilt * sin(theta) * (cup ? 0.39 : 1) + (cup ? 0.49 : cone ? -0.42 : 0))
        const w =
          size * (cup ? 0.45 : s.form === 'star' ? 0.27 : s.form === 'fringe' ? 0.15 : 2.2 / s.count)
        const lum = lit(petals, 0.63 + 0.56 * rng())
        stroke(x, y, x + dx * 0.74, y + dy * 0.74, size * 0.074, w, lit(petals, 0.57), lum)
        stroke(
          x + dx * 0.74,
          y + dy * 0.74,
          x + dx,
          y + dy,
          w,
          s.form === 'star' ? 0 : w * 0.45,
          lum,
          lit(lum, 1.17),
        )
        stroke(x, y, x + dx * 0.87, y + dy * 0.87, 0.0016, 0.0004, lit(lum, 0.52), lit(lum, 1.02))
        if (s.form === 'fringe')
          for (let z = -1; z <= 1; z++)
            stroke(
              x + dx * 0.82,
              y + dy * 0.82,
              x + dx + dy * z * 0.19,
              y + dy - dx * z * 0.19,
              0.004,
              0.001,
              lum,
            )
      }
      const r = size * (cup ? 0.19 : cone ? 0.34 : 0.255)
      dot(x, y, r, core)
      for (let k = 0; k < 24; k++)
        dot(
          x + r * 0.82 * cos(k * 2.4) * rng(),
          y + r * 0.72 * sin(k * 2.4) * rng(),
          r * 0.19,
          lit(core, 0.77 + 0.94 * rng()),
        )
    }
  }
}

export function paintCover(p, field, tint, out) {
  const preset = cover[p.species]
  const paint = plantKind[p.species] === 'grass' ? grass : flowers
  const fade = p.variant === 'dry' ? 0.86 : p.variant === 'faded' ? 0.46 : 0
  const base = mix(rgb(p.leaf), [192, 139, 66], fade)
  const tip = mix(rgb(p.tips), [224, 191, 136], fade)
  for (let id = 0; id < 4; id++) {
    const rng = random(p.seed + id * 19541)
    paint(painter(out, id, p), p, preset, rng, lit(base, 1 + (rng() - 0.5) * p.variation * 0.42), tip)
  }
}
