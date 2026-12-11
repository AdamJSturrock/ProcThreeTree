import * as T from 'three'
import { random, rules } from './rules.js'
const V = T.Vector3,
  up = new V(0, 1, 0),
  { sin, cos, PI, pow, max, min } = Math
const radial = (a) => new V(cos(a), 0, sin(a))
const at = (points, t) => {
  const x = t * (points.length - 1),
    i = min(points.length - 2, Math.floor(x))
  return points[i].clone().lerp(points[i + 1], x - i)
}
class Batch {
  pos = []
  uv = []
  nor = []
  tint = []
  idx = []
  vertex(p, n, u, v, c) {
    this.pos.push(p.x, p.y, p.z)
    this.nor.push(n.x, n.y, n.z)
    this.uv.push(u, v)
    this.tint.push(c.r, c.g, c.b)
  }
  geometry() {
    const geo = new T.BufferGeometry()
    for (const [k, a, size] of [
      ['position', this.pos, 3],
      ['uv', this.uv, 2],
      ['normal', this.nor, 3],
      ['color', this.tint, 3],
    ])
      geo.setAttribute(k, new T.Float32BufferAttribute(a, size))
    geo.setIndex(this.idx)
    if (this.idx.length) geo.computeBoundingSphere()
    return geo
  }
}
export function grow(input = {}) {
  const p = rules(input),
    rng = random(p.seed),
    r = () => rng() * 2 - 1,
    leafRand = random(p.seed + 893),
    j = () => leafRand() * 2 - 1
  const h = p.height,
    wood = new Batch(),
    foliage = new Batch(),
    spruce = p.shape === 'needle',
    pine = p.shape === 'pine'
  const scale = h / 10
  let leaves = 0
  // Transport the radial frame along each limb, including through vertical bends.
  function limb(origin, delta, radius, segments, sides, level, arch = 0) {
    const points = [origin],
      rough = p.twist * (level === 0 ? 0.022 : 0.095)
    const length = delta.length(),
      phase = r() * PI
    const lateral = delta.clone().cross(up).normalize()
    for (let i = 1; i <= segments; i++) {
      const t = i / segments,
        pt = origin.clone().addScaledVector(delta, t)
      pt.y += length * arch * sin(t * PI)
      pt.addScaledVector(lateral, length * rough * (sin(5 * t + phase) - sin(phase)) * 0.65)
      if (!level) pt.addScaledVector(radial(phase + 6 * t), length * p.bend * 0.098 * t)
      const f = (level ? 1 : p.bend) * length * rough * 0.32
      pt.addScaledVector(new V(r(), r() * 0.6, r()), f)
      points.push(pt)
    }
    let axis = new V(1, 0, 0),
      distance = 0
    const loops = max(1, Math.round((2 * PI * radius) / 1.25))
    for (let i = 0; i <= segments; i++) {
      const t = i / segments,
        dir = points[min(i + 1, segments)]
          .clone()
          .sub(points[max(0, i - 1)])
          .normalize()
      if (i) distance += points[i].distanceTo(points[i - 1])
      if (Math.abs(axis.dot(dir)) > 0.98) axis.copy(up)
      axis.addScaledVector(dir, -axis.dot(dir)).normalize()
      const other = dir.clone().cross(axis)
      const rad = radius * (0.055 + 0.945 * pow(1 - t, level ? 0.84 : 0.71))
      const flare = level ? 0 : p.flare * Math.exp(-t * 20)
      const c = new T.Color().setScalar(0.64 + 0.36 * min(1, t * 6))
      for (let s = 0; s <= sides; s++) {
        const a = (s * 2 * PI) / sides
        const n = axis.clone().multiplyScalar(cos(a)).addScaledVector(other, sin(a))
        const k =
          1 + 0.056 * sin(5 * a + 3 * t) + 0.035 * cos(3 * a - 2 * t) + flare * (1 + 0.48 * cos(7 * a))
        const b = wood.pos.length / 3
        const ring = points[i].clone().addScaledVector(n, k * rad)
        ring.y = Math.max(0, ring.y)
        wood.vertex(ring, n, (s / sides) * loops, distance / 1.9, c)
        if (i && s) {
          const a = b - sides - 2
          wood.idx.push(a, a + 1, b, a, b, b - 1)
        }
      }
    }
    return points
  }
  const trunk = limb(
    new V(),
    new V(0, h * (spruce ? 0.99 : p.species === 'English Oak' ? 0.87 : 0.94), 0),
    p.radius,
    26,
    24,
    0,
  )
  for (let a = 0; a < 8; a++) {
    const d = ((a + 0.24 * r()) * PI) / 4
    limb(
      at(trunk, 0.028),
      radial(d)
        .multiplyScalar(p.radius * (2.3 + p.flare + r() * 0.68))
        .addScaledVector(up, -h * 0.061),
      p.radius * (0.32 + p.flare * 0.21),
      7,
      9,
      1,
      -0.04,
    )
  }
  const leafColor = new T.Color(p.leaf),
    tipColor = new T.Color(p.tips)
  function spray(line, cluster, tint) {
    const count = Math.round(p.density * (spruce ? 9 : 17))
    const phase = leafRand() * 6.28
    for (let i = 0; i < count; i++) {
      const t = 0.08 + (0.92 * (i + leafRand())) / count,
        base = at(line, t)
      const a = i * 2.39996 + phase + j() * 0.48
      const dir = radial(a)
        .addScaledVector(up, j() * 0.84 + 0.32 - p.droop)
        .normalize()
      const across = radial(a + PI / 2).applyAxisAngle(dir, j() * 1.16)
      const size = p.leafSize * scale * (1 + j() * 0.36) * (spruce || pine ? 1.36 : 1)
      dir.multiplyScalar(size)
      const center = base.clone().addScaledVector(dir, 0.55)
      const n = center
        .clone()
        .sub(cluster)
        .normalize()
        .addScaledVector(up, 0.59)
        .addScaledVector(radial(a), 0.48)
        .normalize()
      const shade = (0.82 + j() * 0.25) * tint
      const target = leafColor.clone().lerp(tipColor, leafRand() * 0.57 * p.variation)
      const color = new T.Color(
        ...['r', 'g', 'b'].map(
          (c) => min(3.5, target[c] / max(0.018, leafColor[c] * 0.68 + tipColor[c] * 0.32)) * shade,
        ),
      )
      const b = foliage.pos.length / 3
      // Fold at the midrib and curl downward at the leaf tip.
      for (let y = 0; y <= 1; y++)
        for (let x = -1; x <= 1; x++) {
          const pt = base
            .clone()
            .addScaledVector(dir, y)
            .addScaledVector(across, x * size * (spruce || pine ? 0.39 : 0.35))
          pt.y += size * (Math.abs(x) * 0.11 - y * 0.14)
          foliage.vertex(
            pt,
            n
              .clone()
              .addScaledVector(across, x * 0.39)
              .normalize(),
            0.5 + x * 0.5,
            y,
            color,
          )
        }
      foliage.idx.push(b, b + 1, b + 4, b, b + 4, b + 3, b + 1, b + 2, b + 5, b + 1, b + 5, b + 4)
      leaves++
    }
  }
  const offset = r() * PI
  for (let i = 0; i < p.branches; i++) {
    const u = (i + 0.5 + r() * 0.32) / p.branches,
      a = i * 2.39996 + offset + r() * 0.44
    const t = p.start + (0.984 - p.start) * u,
      base = at(trunk, t)
    const profile = spruce
      ? pow(1 - u, 0.82)
      : pow(1 - u, p.species === 'English Oak' ? 0.32 : 0.49) * (0.82 + 0.26 * sin(u * PI))
    const reach = h * p.spread * profile * (0.87 + 0.2 * r())
    const rise = spruce
      ? h * (0.025 + (p.lift - 0.14) * 0.16 + 0.022 * r())
      : (h - base.y) * (p.lift * (0.71 + 0.27 * u) + 0.15 * u + 0.115 * r())
    const length = Math.hypot(reach, rise)
    const d = radial(a)
      .multiplyScalar(reach * 0.74)
      .addScaledVector(up, rise * 0.78)
    const radius = p.radius * (0.47 - 0.39 * u) * (spruce ? 0.47 : 1)
    const main = limb(base, d, radius, 9, 10, 1, spruce ? -0.125 : -0.05 + 0.11 * r())
    for (let f = 0; f < p.forks; f++) {
      const v = (f + 0.6 + r() * 0.31) / p.forks,
        anchor = at(main, 0.19 + 0.81 * v)
      const phi = a + (f % 2 === 0 ? -1 : 1) * (0.32 + (1 - v) * 1.19 + r() * 0.35)
      const extension =
        (spruce ? h * (0.012 + 0.096 * (1 - u)) : max(0.055 * h, length * (0.21 + 0.17 * (1 - v)))) *
        (0.98 + 0.28 * r())
      const forkDir = radial(phi).multiplyScalar(extension * (spruce ? 1 : p.spread < 0.2 ? 0.42 : 0.87))
      forkDir.y = extension * (spruce ? 0.1 + r() * 0.18 : 0.47 + p.lift * 0.55 + r() * 0.52)
      const branch = limb(anchor, forkDir, radius * (0.44 - 0.26 * v), 5, 6, 2, -0.08 + r() * 0.15)
      const cluster = at(branch, 0.55),
        light = 0.72 + 0.38 * rng() + 0.22 * u
      for (let m = 0; m < (spruce ? 4 : 6); m++) {
        const q = (m + 1) / (spruce ? 4 : 6),
          origin = at(branch, q)
        const heading = phi + (m % 2 ? -1 : 1) * (1.2 + r() * 0.95)
        const len =
          (0.031 * h + 0.28 * extension) * (1 + 0.42 * r()) * (spruce ? 0.18 + 0.69 * (1 - u) : 1)
        const step = radial(heading).multiplyScalar(len * (p.spread < 0.2 ? 0.56 : 1))
        step.y = len * (0.48 + 0.8 * r() - p.droop * 1.8)
        const shoot = limb(origin, step, max(0.002 * scale, radius * 0.088), 3, 3, 3, 0.16)
        spray(shoot, cluster, light)
      }
    }
  }
  // Integrate canopy density in a coarse voxel field, then shade all vertices.
  const N = 48,
    vox = new Float32Array(N ** 3),
    stride = N * N
  const cell = (v, shift) => min(N - 1, max(0, Math.floor(((v / h + shift) * N) / 1.7)))
  const index = (a, i) => cell(a[i], 0.85) + N * cell(a[i + 2], 0.85) + stride * cell(a[i + 1], 0.08)
  for (let i = 0; i < foliage.pos.length; i += 18) vox[index(foliage.pos, i)] += p.leafSize ** 2 * 0.52
  for (let y = N - 2; y >= 0; y--)
    for (let z = 1; z < N - 1; z++)
      for (let x = 1; x < N - 1; x++) {
        const i = x + z * N + y * stride,
          j = i + stride
        vox[i] += 0.86 * (vox[j] * 0.4 + 0.15 * (vox[j - 1] + vox[j + 1] + vox[j - N] + vox[j + N]))
      }
  for (const batch of [wood, foliage])
    for (let i = 0; i < batch.pos.length; i += 3) {
      const ao = 0.18 + 0.82 * Math.exp(-vox[index(batch.pos, i)] * 1.28)
      for (let k = 0; k < 3; k++) batch.tint[i + k] *= ao
    }
  return { wood: wood.geometry(), foliage: foliage.geometry(), leaves }
}
