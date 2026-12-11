import * as T from 'three'
import { random, rules } from './rules.js'
const { abs, sin, cos, pow, floor, PI, exp } = Math
const sat = (x) => Math.max(0, Math.min(1, x))
const smooth = (x) => x * x * (3 - 2 * x)
const mix = (a, b, k) => a + (b - a) * k
function noiseSource(seed) {
  const rng = random(seed),
    data = Float32Array.from({ length: 65536 }, rng)
  return (u, v, w, h) => {
    const x = u * w,
      y = v * h,
      i = floor(x),
      j = floor(y),
      a = smooth(x - i),
      b = smooth(y - j)
    const l = ((i % w) + w) % w,
      r = (l + 1) % w,
      d = (((j % h) + h) % h) * 256,
      t = ((((j + 1) % h) + h) % h) * 256
    return mix(mix(data[d + l], data[d + r], a), mix(data[t + l], data[t + r], a), b)
  }
}
export function generateMaps(input = {}, kind = 'bark') {
  const p = rules(input),
    wood = kind === 'bark',
    n = p.resolution,
    noise = noiseSource(p.seed + 13),
    rng = random(p.seed)
  const height = new Float32Array(n * n),
    rgba = () => new Uint8ClampedArray(n * n * 4)
  const albedo = rgba(),
    normal = rgba(),
    orm = rgba()
  const tint = new T.Color(wood ? p.bark : p.leaf).convertLinearToSRGB().toArray()
  const tip = new T.Color(p.tips).convertLinearToSRGB().toArray()
  for (let j = 0, i = 0; j < n; j++)
    for (let k = 0; k < n; k++, i++) {
      const u = (k + 0.5) / n,
        v = (j + 0.5) / n,
        x = abs(2 * u - 1),
        grain = rng() - 0.5
      let value,
        alpha = 1,
        ao,
        rough,
        t = 0
      if (wood) {
        const a = noise(u, v, 6, 4),
          b = noise(u, v, 21, 13)
        const s = u + 0.086 * a + 0.019 * b + 0.006 * noise(u, v, 47, 39) + 0.0018 * grain
        const groove = noise(s, v, 28, 4),
          fiber = noise(s, v, 73, 11),
          flint = noise(s, v, 171, 48)
        const crack = pow(sat(1 - abs(groove - 0.47 + 0.13 * (fiber - 0.5)) * 7), 2)
        let relief = groove * 0.32 + fiber * 0.29 + flint * 0.12 + a * 0.22 + b * 0.15 - 0.34 * crack
        if (p.species === 'Silver Birch') {
          const mark = noise(u + 0.02 * b, v + 0.03 * a, 8, 104)
          relief = mix(relief, 0.68 - 0.64 * smooth(sat((mark - 0.62) * 5)), 0.8)
        }
        height[i] = relief * p.ridges + 0.03 * grain
        ao = sat(0.56 + 0.77 * relief)
        value = 0.42 + 0.91 * relief + 0.16 * grain
        rough = sat(p.roughness + 0.25 * (0.54 - relief) + 0.09 * grain)
      } else {
        const needles = p.shape === 'needle' || p.shape === 'pine'
        const serration = 0.022 * sin(159 * v) + 0.013 * sin(277 * v)
        let outline = 0.88 * pow(sin(PI * v), 0.72) * (1.2 - 0.48 * v) + serration
        if (p.shape === 'oak') outline *= 0.88 + 0.14 * sin(37 * v + u * 2)
        if (p.shape === 'maple') outline *= 0.66 + 0.33 * cos(19 * v + 2 * x)
        const rib = exp(-x * 78),
          lateral = v - 0.29 * x - 0.08 * x * x,
          dist = abs(lateral * 10 - Math.round(lateral * 10))
        const vein =
          (rib + 0.53 * exp(-dist * 29) * (1 - x) + 0.16 * exp(-abs(sin(93 * v + 23 * x)) * 8)) * p.veins
        const mottle = noise(u, v, 8, 11) * 0.23 + noise(u, v, 54, 62) * 0.095 + 0.06 * grain
        alpha = x < outline || (x < 0.023 && v < 0.42) ? 1 : 0
        if (needles) {
          const f = (v - 0.36 * x - 0.025 * sin(37 * x + v * 11)) * 19
          alpha =
            x < 0.032 || (abs(f - Math.round(f)) < 0.24 && x < 0.78 * (1 - 0.74 * v) && f > 0) ? 1 : 0
        }
        height[i] = 0.2 * (1 - x) + 0.13 * vein + 0.18 * mottle
        t = sat(v * 0.43 + mottle + 0.32 * vein - 0.12)
        ao = 0.78 + 0.22 * v
        rough = 0.37 + 0.25 * p.roughness - 0.11 * vein + 0.12 * grain
        value = 0.71 + 0.26 * v + mottle + 0.21 * vein
      }
      for (let c = 0; c < 3; c++) albedo[i * 4 + c] = 255 * value * mix(tint[c], tip[c], t)
      albedo[i * 4 + 3] = alpha * 255
      orm[i * 4] = ao * 255
      orm[i * 4 + 1] = rough * 255
      orm[i * 4 + 3] = 255
    }
  for (let j = 0, i = 0; j < n; j++)
    for (let x = 0; x < n; x++, i++) {
      const dx = (height[j * n + ((x + n - 1) % n)] - height[j * n + ((x + 1) % n)]) * n * 0.009
      const dy = (height[((j + n - 1) % n) * n + x] - height[((j + 1) % n) * n + x]) * n * 0.009
      const f = 127 / Math.hypot(dx, dy, 1)
      normal[i * 4] = 128 + dx * f
      normal[i * 4 + 1] = 128 + dy * f
      normal[i * 4 + 2] = 128 + f
      normal[i * 4 + 3] = 255
    }
  function texture(data, name) {
    const tex = new T.DataTexture(new Uint8Array(data.buffer), n, n)
    tex.name = kind + '-' + name
    if (name === 'albedo') tex.colorSpace = T.SRGBColorSpace
    tex.magFilter = T.LinearFilter
    tex.minFilter = T.LinearMipmapLinearFilter
    tex.generateMipmaps = true
    if (wood) tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = 4
    tex.needsUpdate = true
    return tex
  }
  return {
    albedo: texture(albedo, 'albedo'),
    normal: texture(normal, 'normal'),
    orm: texture(orm, 'orm'),
  }
}
