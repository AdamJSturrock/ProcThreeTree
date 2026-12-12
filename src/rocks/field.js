import { random } from '../rules.js'
const { sin, cos, abs, max, min, floor, hypot } = Math
const smooth = (t) => t * t * (3 - 2 * t)
export const clamp = (x) => max(0, min(1, x))
const mix = (a, b, t) => a + (b - a) * t

// Project six right-handed charts onto the same solid. Padding carries the
// physical pattern past each chart boundary for bilinear and mip filtering.
export const inset = 0.044
export function project(face, u, v, out) {
  const k = 1 / hypot(u, v, 1)
  switch (face) {
    case 0:
      return out.set(1, v, -u).multiplyScalar(k)
    case 1:
      return out.set(-1, v, u).multiplyScalar(k)
    case 2:
      return out.set(u, 1, -v).multiplyScalar(k)
    case 3:
      return out.set(u, -1, v).multiplyScalar(k)
    case 4:
      return out.set(u, v, 1).multiplyScalar(k)
    case 5:
      return out.set(-u, v, -1).multiplyScalar(k)
  }
}

// A shared, seeded 3D field keeps joints, bedding and colour continuous
// around corners. All distances are relative to the specimen's dimensions.
export function stoneField(p) {
  const rng = random(p.seed)
  const data = Float32Array.from({ length: 65536 }, () => rng() * 2 - 1)
  function noise(x, y, z, f) {
    x *= f
    y *= f
    z *= f
    const i = floor(x),
      j = floor(y),
      k = floor(z),
      id = i + 157 * j + 4751 * k
    const a = smooth(x - i),
      b = smooth(y - j),
      c = smooth(z - k)
    const l = mix(
      mix(data[id & 65535], data[(id + 1) & 65535], a),
      mix(data[(id + 157) & 65535], data[(id + 158) & 65535], a),
      b,
    )
    const h = mix(
      mix(data[(id + 4751) & 65535], data[(id + 4752) & 65535], a),
      mix(data[(id + 4908) & 65535], data[(id + 4909) & 65535], a),
      b,
    )
    return mix(l, h, c)
  }
  const column = p.pattern === 'column',
    glass = p.pattern === 'glass'
  const round = clamp(p.roundness + ({ fractured: -0.42, worn: 0.34, polished: 0.56 }[p.variant] ?? 0))
  const fracture = clamp(
    p.fractures * ({ fractured: 1.6, worn: 0.53, polished: 0.12 }[p.variant] ?? 1) +
      (p.variant === 'fractured' ? 0.18 : 0),
  )
  const planes = []
  const phase = rng() * 6.28
  for (let i = 0; i < (column ? 6 : glass ? 9 : 16); i++) {
    const a = phase + i * (column ? Math.PI / 3 : 2.4)
    const y = column ? 0 : (rng() - 0.5) * 1.78
    const r = Math.sqrt(1 - y * y) * (column ? 1.1 : 1 + rng() * 0.38)
    planes.push([cos(a) * r, y, sin(a) * r])
  }
  const lean = (rng() - 0.5) * 0.46,
    tilt = (rng() - 0.5) * 0.27
  function sample(d, s) {
    const { x, y, z } = d
    let support = max(abs(y + lean * x + tilt * z), abs(x) * 0.92, abs(z) * 0.9)
    for (let i = 0; i < planes.length; i++) {
      const a = planes[i]
      support = max(support, x * a[0] + y * a[1] + z * a[2])
    }
    // Obsidian breaks into tapered shards with broad, smooth facets.
    if (glass) support = max(support, 1.22 * abs(x) + 0.72 * y, 1.1 * abs(z) + 0.68 * y)
    const shape = 1 / mix(support, 1, round)
    const a = x * shape,
      b = y * shape,
      c = z * shape
    const macro = noise(a, b, c, 1.75),
      chip = noise(a, b, c, 5.3),
      grit = noise(a, b, c, 12.2)
    const warp = macro * 0.125 + chip * 0.032 + grit * 0.009
    const bed =
      b +
      a * (p.pattern === 'schist' ? 0.47 : 0.126) +
      c * 0.054 +
      warp * (p.pattern === 'folds' ? 2.7 : 0.4)
    const band = sin(bed * (p.pattern === 'slate' ? 42 : 22) + phase)
    const fault = abs(sin((a * 0.92 + b * 0.18 + c * 0.46 + warp) * 4.7 + phase))
    const cross = abs(sin((c * 0.76 - b * 0.83 + a * 0.16 + warp * 0.84) * 3.55 - phase))
    const cut = clamp(1 - min(fault, cross) * 9) ** 2 * fracture
    const lip = clamp((-band - 0.66) * 3) * p.layers
    const pit = clamp((-grit - 0.38) * 2.6) * p.pores
    const relief =
      (macro * 0.175 + chip * 0.072 + grit * 0.029) *
      (glass ? 0.12 : column ? 0.23 : 1) *
      (1 - 0.88 * round)
    const radius = shape * (1 + relief - (cut * 0.068 + lip * 0.025 + pit * 0.037) * (1 - 0.68 * round))
    s.x = a
    s.y = b
    s.z = c
    s.warp = warp
    s.band = band
    s.bed = bed
    s.cut = cut
    s.lip = lip
    s.pit = pit
    s.macro = macro
    s.radius = radius
  }
  return { sample, noise }
}
