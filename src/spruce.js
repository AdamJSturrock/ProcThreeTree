import { Color, Vector3 } from 'three'
import { random } from './rules.js'

// Needle lengths in mm. The last three values tune the length of one branching
// shoot (m), the lift of its side shoots and the distribution around the axis.
// See docs/spruce.md for the botanical ranges and the modelling assumptions.
const species = {
  'Norway Spruce': [10, 25, 0.59, 0.54, 1],
  'Blue Spruce': [16, 30, 0.54, 0.39, 1],
  'Black Spruce': [6, 15, 0.32, 0.62, 0.96],
  'Sitka Spruce': [15, 25, 0.66, 0.52, 0.81],
  'West Himalayan Spruce': [33, 55, 0.84, 0.73, 1],
  'White Spruce': [15, 20, 0.59, 0.58, 1],
  'Red Spruce': [8, 25, 0.56, 0.56, 0.96],
  'Engelmann Spruce': [16, 30, 0.64, 0.48, 1],
  'Serbian Spruce': [8, 20, 0.52, 0.63, 0.49],
  'Oriental Spruce': [6, 8, 0.53, 0.56, 0.74],
}

export function spruceProfile(name) {
  if (!Object.hasOwn(species, name)) return
  const [min, max, length, sweep, depth] = species[name]
  return { min, max, length, sweep, depth }
}

export function spruceLength(p, kind) {
  return Math.min(0.14 * p.height, p.leafSize * kind.scale)
}

const { sin, cos, min, max } = Math
const forward = new Vector3(0, 0, 1)
const point = (a, axis, distance) => a.clone().addScaledVector(axis, distance)

// Local +Y follows the supporting twig. Use one deterministic arrangement for
// the cutout and for the solid shoot, independent of resolution and tree RNG.
export function spruceShoot(p, profile, tile) {
  const kind = profile.spruce
  const length = kind.length
  const span = length * profile.width
  const rand = random(p.seed + 7381 + 7607 * tile)
  const jitter = () => rand() * 2 - 1
  const stems = [],
    needles = [],
    buds = []
  const short = kind.max <= 8
  const count = max(4, min(19, Math.round(profile.pairs * ((short ? 0.92 : 0.68) + 0.17 * rand()))))
  const reach = min(0.23 * length, kind.max / 1000)
  const leader = length * 0.955 - reach
  const lean = span * (jitter() * 0.19 + (profile.bend ?? 0))
  const curve = span * (0.065 + rand() * 0.14) * (tile % 2 ? 1 : -1)
  const head = (t) => new Vector3(lean * t + curve * sin(3.14 * t), leader * t, span * 0.14 * t * t)
  function twig(a, b, order, fresh, terminal) {
    const dir = b.clone().sub(a)
    const size = dir.length()
    dir.normalize()
    const side = dir.clone().cross(forward).normalize()
    const face = side.clone().cross(dir)
    const radius = order === 0 ? 0.0032 - 0.0019 * fresh : order === 1 ? 0.0017 : 0.001
    stems.push({ a, b, radius })
    if (terminal) buds.push({ b, dir, radius: order === 2 ? 0.0014 : 0.0021 })
    // Separate insertion points, progressing in a spiral down each twig.
    // Artist overrides affect density, divergence and bundle size independently.
    const cluster = profile.tuft
    const density = (0.72 + profile.pairs * 0.022) * (order === 0 ? 0.54 : 1)
    const sites = max(2, Math.round((size * density) / ((short ? 0.001 : 0.00145) * cluster)))
    const phase = rand() * 6.28
    for (let i = 0; i < sites; i++) {
      const t = (i + 0.5 + 0.29 * jitter()) / sites
      const base = point(a, dir, size * t)
      for (let k = 0; k < cluster; k++) {
        const turn = phase + i * 2.39996 + 0.27 * jitter() + (k * 6.283) / cluster
        const slope = max(0.04, min(1.28, profile.rise * 1.46 + 0.26 * jitter() + 0.52 * t ** 5))
        const axis = side
          .clone()
          .multiplyScalar(cos(turn))
          .addScaledVector(face, sin(turn) * kind.depth)
          .normalize()
          .multiplyScalar(cos(slope))
          .addScaledVector(dir, sin(slope))
        const mm = kind.min + (kind.max - kind.min) * (0.15 + 0.7 * rand() + 0.15 * sin(3.14 * t))
        const tip = point(base, axis, mm * 0.001)
        const light = 0.18 + 0.38 * fresh + 0.24 * t + 0.23 * jitter() + axis.z * 0.14
        needles.push({ a: base, b: tip, light })
      }
    }
  }

  // Stagger neighbouring branchlets. Small secondary forks fill the space
  // between successive years of growth without mirroring either side.
  let prev = new Vector3()
  for (let i = 0; i <= count; i++) {
    const f = i === count ? 1 : 0.065 + (0.81 * (i + 0.39 + jitter() * 0.32)) / count
    const origin = head(f)
    twig(prev, origin, 0, f, i === count)
    prev = origin
    if (i === count) break
    const sign = (i + tile) % 2 ? 1 : -1
    const wide = (span * 0.91 - sign * origin.x) * (1 - 0.68 * f * f)
    const dx = sign * max(span * 0.1, wide - reach * 0.74) * (0.55 + 0.44 * rand())
    const dy = min(leader * (1 - f) * 0.85, span * (kind.sweep + 0.49 * rand()))
    const dz = span * (0.44 * jitter() + 0.13)
    const end = origin.clone().add(new Vector3(dx, dy, dz))
    const forks = (kind.max > 30 ? 1 : 2) + Math.floor(rand() * 3)
    let last = origin
    for (let j = 0; j <= forks; j++) {
      const u = j === forks ? 1 : (j + 0.6 + 0.22 * jitter()) / (forks + 0.5)
      const knot = origin.clone().lerp(end, u)
      knot.x += sin(u * Math.PI) * dx * 0.12
      knot.y -= sin(u * Math.PI) * dy * 0.13
      twig(last, knot, 1, u * 0.7 + f * 0.3, j === forks)
      last = knot
      if (j === forks) break
      const side = j % 2 ? 1 : -1
      const branch = new Vector3(
        dx * 0.28 - side * sign * dy * 0.17,
        dy * 0.33 + side * sign * dx * 0.32,
        span * 0.32 * jitter(),
      )
      branch.multiplyScalar(0.59 + 0.64 * rand()).add(knot)
      const limit = max(span * 0.4, min(span * 0.84, span * 0.96 - reach))
      branch.x = max(-limit, min(limit, branch.x))
      branch.y = min(leader, branch.y)
      twig(knot, branch, 2, 0.65 + 0.35 * f, true)
    }
  }
  // Keep a designer's widest, densest custom shoot inside the close-up
  // budget. Thin uniformly across the whole shoot, including its tip.
  const densityLimit = 12000
  const retained =
    needles.length <= densityLimit
      ? needles
      : Array.from(
          { length: densityLimit },
          (_, i) => needles[Math.floor((i * needles.length) / densityLimit)],
        )
  const triangles = stems.length * 8 + buds.length * 24 + retained.length * 4
  const needleScale = spruceLength(p, kind) / length
  return { stems, needles: retained, buds, length, span, triangles, needleScale }
}

// A solid shoot replaces the focused card in Close-up mode. Use the same
// axes and lengths as the card and the existing detail material's white tile.
export function meshSpruce(batch, brush, shoot, item) {
  const { base, dir, side, axis, len, green } = item
  const scale = len / shoot.length
  const world = (v) =>
    base
      .clone()
      .addScaledVector(dir, v.y * scale)
      .addScaledVector(side, v.x * scale)
      .addScaledVector(axis, v.z * scale)
  const bark = new Color('#825036')
  const bud = new Color('#ad7244')
  for (const { a, b, radius } of shoot.stems)
    brush.tube(world(a), world(b), radius * scale, radius * scale * 0.86, bark, 4)
  for (const { b, dir: d, radius } of shoot.buds) {
    const tip = world(b)
    const direction = world(point(b, d, 1))
      .sub(tip)
      .normalize()
    brush.bead(
      point(tip, direction, radius * scale),
      direction,
      radius * scale,
      radius * scale * 1.6,
      bud,
      4,
      3,
    )
  }
  const ring = new Vector3(),
    u = new Vector3(),
    v = new Vector3(),
    w = new Vector3()
  const tint = new Color()
  for (const { a, b, light } of shoot.needles) {
    const root = world(a),
      tip = world(b)
    // Vary the length of the woody shoot without scaling each individual
    // needle with it. A deliberate change to Leaf size still rescales both.
    tip
      .sub(root)
      .multiplyScalar(shoot.needleScale / scale)
      .add(root)
    w.subVectors(tip, root).normalize()
    u.crossVectors(w, Math.abs(w.dot(dir)) < 0.9 ? dir : side).normalize()
    v.crossVectors(w, u)
    const first = batch.count
    tint.copy(green).multiplyScalar(0.58 + 0.67 * light)
    // A diamond section rooted inside the woody axis, tapering to a point.
    for (let i = 0; i < 4; i++) {
      ring.copy(root).addScaledVector(i % 2 ? v : u, (i < 2 ? 1 : -1) * shoot.needleScale * 0.00108)
      batch.vertex(ring, w, 0.525 + 0.06 * i, 0.535, tint)
    }
    batch.vertex(tip, w, 0.625, 0.715, tint.multiplyScalar(1.44))
    for (let i = 0; i < 4; i++) {
      const k = batch.triangles++ * 3
      batch.idx[k] = first + i
      batch.idx[k + 1] = first + ((i + 1) % 4)
      batch.idx[k + 2] = first + 4
    }
  }
}

// Project the same branches into the existing four-tile leaf atlas. Depth
// decides which needle is visible. A minimum pixel width keeps fine tips in
// 128 px previews without making the source geometry wider.
export function paintSpruce(p, profile, tint, tip, { n, albedo, orm, height }, tiles) {
  const side = n / 2
  const z = new Float32Array(side * side)
  const wood = [0.46, 0.3, 0.18]
  for (let tile = 0; tile < tiles; tile++) {
    const { stems, needles, buds, length, span } = spruceShoot(p, profile, tile)
    const ox = (tile % 2) * side,
      oy = (tile >> 1) * side
    const sx = (side * 0.495) / span,
      sy = (side * 0.99) / length
    z.fill(-Infinity)
    // Dilate the background colour through the cutout margin so a mip
    // footprint that crosses an edge doesn't sample a heavy black outline.
    for (let y = 0; y < side; y++)
      for (let x = 0; x < side; x++) {
        const i = (y + oy) * n + x + ox
        albedo[i * 4] = 255 * tint[0]
        albedo[i * 4 + 1] = 255 * tint[1]
        albedo[i * 4 + 2] = 255 * tint[2]
        albedo[i * 4 + 3] = 0
        height[i] = 0.05
        orm[i * 4] = 239
        orm[i * 4 + 1] = 255 * p.leafRoughness
        orm[i * 4 + 3] = 255
      }

    function stroke(a, b, radius, light, stem = false) {
      const x0 = side * 0.5 + a.x * sx - 0.5,
        y0 = side * 0.005 + a.y * sy - 0.5
      const dx = (b.x - a.x) * sx,
        dy = (b.y - a.y) * sy
      const inv = 1 / max(0.00001, dx * dx + dy * dy)
      const size = max(stem ? 1.26 : 0.78, radius * sy, side * (stem ? 0.0037 : 0.0025))
      const loX = max(1, Math.ceil(x0 + min(0, dx) - size)),
        hiX = min(side - 2, Math.floor(x0 + max(0, dx) + size))
      const loY = max(1, Math.ceil(y0 + min(0, dy) - size)),
        hiY = min(side - 2, Math.floor(y0 + max(0, dy) + size))
      const fade = stem ? 0 : max(0, min(0.78, light * 0.67))
      for (let y = loY; y <= hiY; y++)
        for (let x = loX; x <= hiX; x++) {
          const u = x - x0,
            v = y - y0
          const t = max(0, min(1, (u * dx + v * dy) * inv))
          const d = (u - dx * t) ** 2 + (v - dy * t) ** 2
          const w = size * (stem ? 1 - 0.16 * t : 1 - 0.62 * t ** 4)
          if (d > w * w) continue
          const depth = a.z + (b.z - a.z) * t
          const id = y * side + x
          if (z[id] > depth) continue
          z[id] = depth
          const i = (y + oy) * n + x + ox
          const ridge = 1 - d / (w * w)
          const value =
            0.73 + 0.35 * light + 0.13 * ridge * p.veins + 0.08 * t - 0.12 * p.spots * (1 - light)
          for (let k = 0; k < 3; k++) {
            const c = stem ? wood[k] : tint[k] + (tip[k] - tint[k]) * fade
            albedo[4 * i + k] = 255 * c * value
          }
          albedo[4 * i + 3] = 255
          height[i] = 0.05 + 0.036 * ridge + 0.022 * light
          orm[4 * i] = 255 * min(1, 0.85 + 0.15 * light)
          orm[4 * i + 1] = 255 * (stem ? 0.84 : p.leafRoughness + 0.06 - 0.1 * ridge)
        }
    }
    for (const { a, b, radius } of stems) stroke(a, b, radius, 0.38, true)
    for (const { a, b, light } of needles) stroke(a, b, 0.00083, light)
    for (const { b, dir, radius } of buds) stroke(b, point(b, dir, 2.2 * radius), radius, 0.74, true)
  }
}
