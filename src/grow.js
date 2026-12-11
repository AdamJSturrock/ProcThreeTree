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
// Write floats directly into resizable buffers, avoiding boxed JS arrays and
// the final double-to-float copy on dense canopies.
class Batch {
  count = 0
  triangles = 0
  constructor(capacity) {
    this.capacity = capacity
    this.pos = new Float32Array(capacity * 3)
    this.nor = new Float32Array(capacity * 3)
    this.tint = new Float32Array(capacity * 3)
    this.uv = new Float32Array(capacity * 2)
    this.idx = new Uint32Array(capacity * 6)
  }
  vertex(p, n, u, v, c) {
    if (this.count === this.capacity) {
      for (const key of ['pos', 'nor', 'tint', 'uv', 'idx']) {
        const old = this[key]
        this[key] = new old.constructor(old.length * 2)
        this[key].set(old)
      }
      this.capacity *= 2
    }
    const i = this.count++
    p.toArray(this.pos, i * 3)
    n.toArray(this.nor, i * 3)
    c.toArray(this.tint, i * 3)
    this.uv[i * 2] = u
    this.uv[i * 2 + 1] = v
  }
  quad(a, b, c, d) {
    let i = this.triangles * 3
    this.idx[i++] = a
    this.idx[i++] = b
    this.idx[i++] = c
    this.idx[i++] = a
    this.idx[i++] = c
    this.idx[i] = d
    this.triangles += 2
  }
  geometry() {
    const g = new T.BufferGeometry()
    for (const [key, arr, n] of [
      ['position', this.pos, 3],
      ['normal', this.nor, 3],
      ['color', this.tint, 3],
      ['uv', this.uv, 2],
    ]) {
      g.setAttribute(key, new T.BufferAttribute(arr.slice(0, this.count * n), n))
    }
    const sub = this.idx.subarray(0, this.triangles * 3)
    g.setIndex(new T.BufferAttribute(this.count < 65535 ? Uint16Array.from(sub) : sub.slice(), 1))
    if (this.triangles) g.computeBoundingSphere()
    return g
  }
}
function specimen(recipe) {
  const p = { ...recipe }
  if (p.habit === 'sapling') {
    p.height *= 0.63
    p.radius *= 0.38
    p.bend *= 0.48
    p.spread *= 0.68
    p.flare *= 0.4
    p.lift = Math.min(1, p.lift + 0.16)
    p.branches = Math.max(5, Math.round(p.branches * 0.58))
    p.forks = Math.max(3, p.forks - 2)
    p.leafSize *= 1.15
  } else if (p.habit === 'old') {
    p.radius *= 1.43
    p.spread *= 1.14
    p.bend *= 1.36
    p.twist *= 1.22
    p.flare *= 1.35
    p.density *= 0.78
    p.irregularity = Math.max(0.82, p.irregularity)
  } else if (p.habit === 'windswept') {
    p.lean += 0.23
    p.lift *= 0.68
    p.irregularity *= 1.3
  }
  return p
}
export function grow(input = {}) {
  const p = specimen(rules(input)),
    rng = random(p.seed),
    r = () => rng() * 2 - 1,
    leafRand = random(p.seed + 893),
    j = () => leafRand() * 2 - 1
  const h = p.height,
    wood = new Batch(32768),
    foliage = new Batch(Math.max(512, Math.ceil(p.branches * p.forks * p.density * 600))),
    spruce = p.species === 'Blue Spruce',
    pine = p.shape === 'pine'
  const scale = h / 10,
    rows = p.detail === 'closeup' ? 3 : 2
  let leaves = 0
  // Transport the radial frame along each limb, including through vertical bends.
  function limb(origin, delta, radius, segments, sides, level, arch = 0) {
    const points = [origin],
      rough = p.twist * (level === 0 ? 0.017 : 0.075)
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
      if (!level) pt.x += length * (sin(8 * t + phase) - sin(phase)) * 0.022 * p.bend
      if (level === 3 && willow) pt.x += sin(t * 10 + phase) * length * 0.015
      points.push(pt)
    }
    // Smooth the control polygon without moving either attachment.
    if (level < 3) {
      const previous = points.map((q) => q.clone())
      for (let i = 1; i < segments; i++)
        points[i]
          .multiplyScalar(0.48)
          .addScaledVector(previous[i - 1], 0.26)
          .addScaledVector(previous[i + 1], 0.26)
    }
    if (!level) {
      // Sample the same growth curve more densely for the furrowed silhouette.
      const path = new T.CatmullRomCurve3(points)
      segments *= rows === 3 ? 4 : 2
      sides = rows === 3 ? 104 : 64
      const rings = path.getPoints(segments)
      points.splice(0, points.length, ...rings)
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
      const collar = level && level < 3 ? 1 + 0.28 * Math.exp(-t * 15) : 1
      const rad =
        radius *
        collar *
        (palm && !level
          ? 0.93 - 0.29 * t + 0.13 * cos(t * 8) + 0.11 * sin(t * 80)
          : 0.027 + 0.973 * pow(1 - t, level ? 0.86 : oak ? 0.89 : 0.76))
      const flare = level ? 0 : p.flare * Math.exp(-t * 20)
      const c = new T.Color()
      for (let s = 0; s <= sides; s++) {
        const a = (s * 2 * PI) / sides
        const n = axis.clone().multiplyScalar(cos(a)).addScaledVector(other, sin(a))
        const fluting = 0.029 * sin(13 * a + 5 * t + phase) + 0.019 * sin(9 * a - 6 * t + phase)
        const ripple = level
          ? 0
          : 0.012 * sin(23 * a + sin(9 * t + phase) * 2 + sin(41 * t)) +
            0.007 * sin(29 * a + t * 25 + phase) +
            0.003 * cos(a * 44 + 12 * t)
        const k =
          ripple +
          fluting +
          1 +
          0.056 * sin(5 * a + 3 * t) +
          0.035 * cos(3 * a - 2 * t) +
          flare * (1 + 0.56 * cos(9 * a + 2 * t))
        const b = wood.count
        const ring = points[i].clone().addScaledVector(n, k * rad)
        ring.y = Math.max(0, ring.y)
        const moss =
          p.weathering * max(0, 1 - ring.y / (h * 0.21)) * (0.6 + 0.4 * sin(a * 4 + phase + t * 15))
        const ao = (0.6 + 0.4 * min(1, t * 7)) * (0.68 + 0.32 * min(1, ring.y / (0.06 * h)))
        c.setRGB(ao * (1 - 0.52 * moss), ao * (1 + 0.09 * moss), ao * (1 - 0.45 * moss))
        const slope =
          0.12 * sin(5 * a + 3 * t) +
          0.1 * cos(13 * a + 5 * t + phase) +
          flare * 0.39 * sin(9 * a + 2 * t)
        n.addScaledVector(axis, -slope * sin(a))
          .addScaledVector(other, slope * cos(a))
          .addScaledVector(dir, level ? 0.05 : 0.065 + flare * 0.38)
          .normalize()
        wood.vertex(
          ring,
          n,
          (s / sides) * loops + phase,
          distance / (p.barkType === 'ringed' ? 2.8 : 1.45) + phase,
          c,
        )
        if (i && s) {
          const a = b - sides - 2
          wood.quad(a, a + 1, b, b - 1)
        }
      }
    }
    return points
  }
  const palm = p.species === 'Coconut Palm',
    umbrella = p.species === 'Flat-top Acacia',
    willow = p.species === 'Weeping Willow'
  const cypress = p.species === 'Italian Cypress',
    cedar = p.species === 'Atlas Cedar',
    gum = p.species === 'River Red Gum'
  const oak = p.species === 'English Oak',
    layered = cedar || p.species === 'Japanese Maple',
    swept = p.habit === 'windswept'
  const trunk = limb(
    new V(),
    new V(h * p.lean, h * (palm ? 0.55 + p.start * 0.31 : umbrella ? 0.78 : oak ? 0.82 : 0.97), 0),
    p.radius,
    36,
    32,
    0,
  )
  for (let a = 0; a < (palm ? 5 : 9); a++) {
    const d = ((a + 0.16 * r()) * PI * 2) / (palm ? 5 : 9)
    limb(
      at(trunk, 0.015 + 0.026 * rng()),
      radial(d)
        .multiplyScalar(p.radius * (1.72 + p.flare + r() * 0.48))
        .addScaledVector(up, -p.radius * scale * 0.63),
      p.radius * (0.24 + p.flare * 0.21),
      8,
      10,
      1,
      -0.06,
    )
  }
  const leafColor = new T.Color(p.leaf),
    tipColor = new T.Color(p.tips)
  const pt = new V(),
    fold = new V(),
    smoothNormal = new V(),
    color = new T.Color(),
    end = new V(),
    axis = new V(),
    across = new V()
  const width = {
    lance: 0.153,
    maple: 0.54,
    frond: 0.045,
    compound: 0.41,
    bloom: 0.51,
    oak: 0.345,
    needle: 0.42,
    pine: 0.4,
    oval: 0.33,
  }[p.shape]
  function blade(base, dir, side, size, cluster, tint, w = width) {
    end.copy(base).addScaledVector(dir, size * 0.58)
    const n = smoothNormal
      .copy(end)
      .sub(cluster)
      .normalize()
      .addScaledVector(up, 0.65)
      .addScaledVector(dir, 0.32)
      .normalize()
    const shade = (0.945 + j() * 0.22) * tint,
      ratio = (leafRand() * 0.63 + 0.06) * p.variation
    color.copy(leafColor).lerp(tipColor, ratio)
    for (const c of ['r', 'g', 'b'])
      color[c] = min(4.2, color[c] / max(0.012, leafColor[c] * 0.7 + tipColor[c] * 0.3)) * shade
    const b = foliage.count
    const curl = j() * 0.12 + 0.085,
      variant = leaves % 4
    // The crease, rachis and leaf tip remain connected to the supporting twig.
    for (let row = 0; row < rows; row++)
      for (let x = -1; x <= 1; x++) {
        const y = row / (rows - 1)
        pt.copy(base)
          .addScaledVector(dir, size * y)
          .addScaledVector(side, size * w * x)
        pt.y +=
          size * (Math.abs(x) * w * (0.21 + 0.1 * y) - y * curl + sin(PI * y) * (0.087 + curl * 0.22))
        fold
          .copy(n)
          .addScaledVector(side, x * 0.41)
          .addScaledVector(dir, (y - 0.5) * 0.38)
          .normalize()
        foliage.vertex(
          pt,
          fold,
          ((variant % 2) + 0.5 + x * 0.495) * 0.5,
          (Math.floor(variant / 2) + 0.005 + y * 0.99) * 0.5,
          color,
        )
      }
    for (let r = 0; r < rows - 1; r++) {
      const i = b + r * 3
      foliage.quad(i, i + 1, i + 4, i + 3)
      foliage.quad(i + 1, i + 2, i + 5, i + 4)
    }
    leaves++
  }
  const sprayBase = new V(),
    tangent = new V()
  function spray(line, cluster, tint, multiplier = 1) {
    const count = Math.round(p.density * (spruce ? 9 : oak ? 19 : 17) * multiplier * (1 + j() * 0.25))
    const phase = leafRand() * 6.28
    tangent.copy(line.at(-1)).sub(line[0]).normalize()
    const localTint = tint * (1 + j() * 0.21)
    for (let i = 0; i < count; i++) {
      const t = 0.045 + (0.955 * (i + leafRand())) / count
      const s = t * (line.length - 1),
        k = Math.floor(s)
      sprayBase.copy(line[k]).lerp(line[k + 1], s - k)
      const a = (willow ? i * PI : i * 2.39996) + phase + j() * 0.45
      axis
        .set(cos(a), j() * 0.74 + 0.39 - p.droop, sin(a))
        .addScaledVector(tangent, willow ? 1.15 : 0.47)
        .normalize()
      across.set(-sin(a), 0, cos(a)).applyAxisAngle(axis, j() * 0.97)
      const size = p.leafSize * scale * (1 + j() * 0.31) * (spruce || pine ? 1.36 : 1)
      blade(sprayBase, axis, across, size, cluster, localTint)
    }
  }
  const offset = r() * PI
  for (let i = 0; i < p.branches; i++) {
    const u = (i + 0.5 + r() * 0.32) / p.branches,
      a = i * 2.39996 + offset + r() * 0.44
    if (palm) {
      const length = h * p.spread * (1.04 - 0.49 * u) * (0.89 + 0.17 * r())
      const origin = at(trunk, 0.914 + 0.086 * u)
      const step = radial(a)
        .multiplyScalar(length)
        .addScaledVector(up, h * ((u - 0.54) * 0.44 + p.lift * 0.22 - p.droop * 0.16))
      const rachis = limb(origin, step, p.radius * 0.24, 18, 7, 1, 0.18 + 0.18 * p.droop)
      const pairs = Math.round(p.density * (26 + 2 * p.forks))
      for (let m = 0; m < pairs; m++)
        for (let side of [-1, 1]) {
          const t = 0.105 + (0.891 * (m + leafRand())) / pairs,
            base = at(rachis, t)
          const dir = radial(a + side * (1.22 - 0.88 * t))
            .addScaledVector(up, 0.26 - p.droop * (1.3 - t) + j() * 0.17)
            .normalize()
          const length = scale * p.leafSize * (0.98 + 2.8 * pow(sin(t * PI), 0.68)) * (1 + j() * 0.16)
          blade(base, dir, radial(a).addScaledVector(up, 0.16), length, origin, 0.78 + 0.35 * u, 0.058)
        }
      continue
    }
    const tier = layered ? (Math.floor(u * 6) + 0.46 + r() * 0.14) / 6 : u
    const t = p.start + (0.986 - p.start) * tier,
      base = at(trunk, t)
    let profile = spruce ? pow(1 - u, 0.82) : pow(1 - u, oak ? 0.3 : 0.47) * (0.84 + 0.27 * sin(u * PI))
    if (oak) profile = pow(1 - u, 0.43) * (0.99 + 0.195 * sin(PI * u))
    if (cypress) profile = 0.76 * pow(1 - u, 0.45)
    if (umbrella) profile = 1 - 0.47 * u
    if (willow) profile = 1 - 0.58 * u
    if (cedar) profile = pow(1 - u, 0.65)
    if (gum) profile = pow(1 - u, 0.31)
    const reach = h * p.spread * profile * (0.87 + (0.11 + 0.28 * p.irregularity) * r())
    let rise =
      spruce || cedar
        ? h * (0.025 + (p.lift - 0.14) * 0.16 + 0.022 * r())
        : (h - base.y) * (p.lift * (0.71 + 0.27 * u) + 0.15 * u + 0.115 * r())
    if (oak) rise = (h - base.y) * (p.lift * (0.26 + 0.92 * u) + 0.1 * r())
    if (cypress) rise = h * (1 - u) * p.lift * 0.29
    if (umbrella) rise = (h * 0.886 - base.y) * (0.96 + 0.1 * r()) * p.lift * 1.85
    const length = Math.hypot(reach, rise)
    const d = radial(a)
      .multiplyScalar(reach * (umbrella ? 0.96 : 0.77))
      .addScaledVector(up, rise * (umbrella ? 0.97 : 0.83))
    if (swept) d.x += reach * 0.56
    const radius = p.radius * (0.48 - 0.405 * u) * (spruce ? 0.44 : gum || oak ? 1.04 : 1)
    const main = limb(
      base,
      d,
      radius,
      12,
      12,
      1,
      spruce
        ? -0.09
        : willow
          ? 0.24
          : umbrella
            ? 0.11
            : (oak ? 0.094 - 0.123 * u : 0) - 0.012 + 0.087 * r(),
    )
    for (let f = 0; f < p.forks; f++) {
      const v = (f + 0.6 + r() * 0.31) / p.forks
      const begin = umbrella || willow ? 0.5 : oak || gum ? 0.35 : 0.17
      const anchor = at(main, begin + (1 - begin) * v)
      const phi = a + (f % 2 === 0 ? -1 : 1) * (0.32 + (1 - v) * 1.19 + r() * 0.35)
      const extension =
        (spruce
          ? h * (0.012 + 0.096 * (1 - u))
          : cypress
            ? h * (0.015 + 0.049 * (1 - u))
            : max(0.046 * h, length * (0.21 + 0.17 * (1 - v)))) *
        (0.98 + 0.28 * r())
      const forkDir = radial(phi).multiplyScalar(extension * (spruce ? 1 : p.spread < 0.2 ? 0.42 : 0.87))
      forkDir.y = extension * (spruce ? 0.1 + r() * 0.18 : 0.47 + p.lift * 0.55 + r() * 0.52)
      if (oak) forkDir.y = extension * (0.15 + 0.68 * u + 0.54 * r() * 0.95 + 0.17 * sin(v * PI))
      if (layered) forkDir.y *= 0.29
      if (umbrella) forkDir.y = h * (0.93 + 0.026 * r()) - anchor.y
      if (willow) forkDir.y = extension * (0.33 + r() * 0.54)
      if (swept) forkDir.x += extension * 0.64
      const branch = limb(
        anchor,
        forkDir,
        radius * (0.46 - 0.26 * v),
        6,
        7,
        2,
        willow ? 0.23 : -0.047 + r() * 0.13,
      )
      const cluster = at(branch, 0.59),
        light = 0.68 + 0.39 * rng() + 0.27 * u
      const shoots = spruce ? 4 : willow ? 5 : oak ? 9 : 6
      for (let m = 0; m < shoots; m++) {
        const q = (m + 0.88 + r() * 0.115) / shoots,
          origin = at(branch, q)
        const heading = phi + (m % 2 ? -1 : 1) * (1.2 + r() * 0.95)
        const len =
          (0.029 * h + 0.28 * extension) *
          (1 + 0.42 * r()) *
          (spruce ? 0.18 + 0.69 * (1 - u) : cypress ? 0.44 : 1)
        const step = radial(heading).multiplyScalar(len * (p.spread < 0.2 ? 0.56 : 1))
        step.y = len * (0.48 + 0.8 * r() - p.droop * 1.8) * (layered || umbrella ? 0.38 : 1)
        if (oak) step.y += len * (u * 0.39 - 0.175)
        if (swept) step.x += len * 0.64
        if (willow) {
          step.y = -min(origin.y * 0.91, h * p.droop * (0.17 + 0.4 * rng()) * (0.5 + 0.52 * q))
          step.x *= 0.48
          step.z *= 0.48
        }
        const shoot = limb(
          origin,
          step,
          max(0.0011 * scale, radius * 0.061),
          willow ? 8 : 3,
          3,
          3,
          willow ? 0.024 : 0.16,
        )
        spray(shoot, cluster, light, willow ? 1.86 : 1)
      }
    }
  }
  // Integrate canopy density in a coarse voxel field, then shade all vertices.
  const N = 48,
    vox = new Float32Array(N ** 3),
    stride = N * N
  const cell = (v, shift) => min(N - 1, max(0, Math.floor(((v / h + shift) * N) / 1.7)))
  const index = (a, i) => cell(a[i], 0.85) + N * cell(a[i + 2], 0.85) + stride * cell(a[i + 1], 0.08)
  for (let i = 0; i < foliage.count * 3; i += 9 * rows)
    vox[index(foliage.pos, i)] += p.leafSize ** 2 * 0.48
  for (let y = N - 2; y >= 0; y--)
    for (let z = 1; z < N - 1; z++)
      for (let x = 1; x < N - 1; x++) {
        const i = x + z * N + y * stride,
          j = i + stride
        vox[i] += 0.86 * (vox[j] * 0.4 + 0.15 * (vox[j - 1] + vox[j + 1] + vox[j - N] + vox[j + N]))
      }
  for (const batch of [wood, foliage])
    for (let i = 0; i < batch.count * 3; i += 3) {
      const ao = 0.18 + 0.82 * Math.exp(-vox[index(batch.pos, i)] * 1.28)
      for (let k = 0; k < 3; k++) batch.tint[i + k] *= ao
    }
  return { wood: wood.geometry(), foliage: foliage.geometry(), leaves }
}
