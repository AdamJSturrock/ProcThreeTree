import * as T from 'three'
import { random, rules } from './rules.js'
const { abs, sin, cos, pow, floor, PI, exp } = Math
const sat = (x) => Math.max(0, Math.min(1, x))
const smooth = (x) => x * x * (3 - 2 * x)
const mix = (a, b, k) => a + (b - a) * k
function noiseSource(seed) {
  const rng = random(seed),
    data = Float32Array.from({ length: 65536 }, rng)
  function cells(u, v, w, h) {
    const x = u * w,
      y = v * h,
      ix = floor(x),
      iy = floor(y)
    let first = 8,
      second = 8
    for (let j = iy - 1; j <= iy + 1; j++)
      for (let i = ix - 1; i <= ix + 1; i++) {
        const k = ((j + h) % h) * 256 + ((i + w) % w)
        const dx = i + data[k] - x,
          dy = j + data[k + 8117] - y,
          d = dx * dx + dy * dy
        if (d < first) {
          second = first
          first = d
        } else if (d < second) second = d
      }
    return Math.sqrt(second) - Math.sqrt(first)
  }
  function noise(u, v, w, h) {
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
  return { noise, cells }
}
export function generateMaps(input = {}, kind = 'bark') {
  const p = rules(input),
    wood = kind === 'bark',
    n = p.resolution,
    { noise, cells } = noiseSource(p.seed + 13),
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
      const grain = rng() - 0.5
      let u = (k + 0.5) / n,
        v = (j + 0.5) / n
      let value,
        alpha = 1,
        ao,
        rough,
        t = 0,
        lichen = 0,
        rust = 0
      if (wood) {
        // Each field wraps exactly once across the texture. Warp the whole
        // fibre system before evaluating ridges, cavities and broken plates.
        const low = noise(u, v, 5, 4),
          mid = noise(u, v, 17, 11)
        const micro = noise(u, v, 157, 149),
          flake = noise(u, v, 53, 61)
        const grainFlow = noise(u, v, 103, 79)
        const s =
          u + 0.057 * (low - 0.5) + 0.024 * mid + 0.009 * flake + 0.0037 * micro + 0.006 * grainFlow
        const y = v + 0.035 * low + 0.019 * mid + 0.004 * flake
        const soft = noise(s, y, 32, 6),
          fibre = noise(s, y, 93, 19),
          fuzz = noise(s, y, 229, 43)
        const split =
          1 - smooth(sat(abs(soft - 0.49 + 0.083 * (fibre - 0.5) + 0.039 * (fuzz - 0.5)) * 14))
        const fine = pow(sat(1 - abs(fibre - 0.47 + 0.051 * fuzz) * 13), 2)
        const grit = 0.045 * (grain + 0.9 * micro - 0.45)
        let w =
          0.25 * soft +
          0.19 * fibre +
          0.105 * fuzz +
          0.21 * mid +
          0.16 * low +
          0.085 * flake -
          0.235 * split -
          0.117 * fine
        let base = 0.62 + 0.75 * w
        if (p.barkType === 'furrowed' || p.barkType === 'plate') {
          const plate = p.barkType === 'plate'
          // Distance to a periodic cellular boundary on two scales.
          const edge = cells(s, y, plate ? 11 : 24, plate ? 10 : 5)
          const smaller = cells(s + 0.004 * micro, y, plate ? 24 : 45, plate ? 24 : 12)
          const crack = 1 - smooth(sat(edge * (plate ? 5.9 : 4.6)))
          const sub = (1 - smooth(sat(smaller * 6.5))) * sat((flake - 0.15) * 2.25)
          // Raised lips on the lighter, exposed sides of broken bark flakes.
          const lip = exp(-abs(smaller - 0.155) * 29) * (0.3 + 0.7 * grainFlow)
          const splinter = noise(s + 0.0017 * micro, y, 248, 99)
          const ring = noise(s, y + 0.023 * fibre, 63, 112)
          const chipped = pow(sat((ring + 0.25 * splinter - 0.65) * 1.8), 2)
          const scales = noise(s + 0.009 * soft, y, 129, 38) - 0.5
          w =
            w * (plate ? 0.55 : 0.8) +
            0.225 * (1 - crack) -
            0.12 * crack -
            0.16 * sub +
            0.077 * lip +
            0.138 * scales -
            0.09 * chipped
          w +=
            (0.106 * (splinter - 0.5) + 0.19 * grain + 0.09 * (ring - 0.5)) * (0.53 + 0.54 * grainFlow)
          base =
            0.51 +
            0.93 * w +
            0.08 * grain +
            0.11 * (micro - 0.5) +
            0.092 * lip +
            0.13 * (grainFlow - 0.5)
          rust = 0.14 * crack + 0.12 * chipped
        } else if (p.barkType === 'paper') {
          const lenticel = noise(u + 0.024 * flake, v + 0.04 * low + 0.006 * mid, 10, 139)
          const peel = noise(u, v + 0.05 * mid + 0.017 * flake, 9, 16)
          const cut = smooth(sat((lenticel - 0.659 + grain * 0.072) * 6))
          const dark = smooth(sat((peel + 0.25 * flake + 0.1 * micro - 0.97) * 9))
          w = 0.48 + 0.15 * mid - 0.14 * cut - 0.22 * dark + 0.023 * micro
          base = 0.82 + 0.29 * low + 0.1 * grain - 0.55 * cut - 0.58 * dark
        } else if (p.barkType === 'mottled') {
          const patch = 0.51 * noise(s, y, 8, 5) + 0.32 * mid + 0.12 * flake + 0.05 * micro
          const bands = Math.floor(patch * 6)
          w = 0.46 + 0.031 * bands + 0.03 * fibre + 0.018 * fuzz
          base = 0.6 + 0.12 * bands + 0.05 * grain + 0.061 * micro
          rust = 0.57 * smooth(sat((0.45 - patch) * 10))
        } else if (p.barkType === 'ringed') {
          const f = v * 13 + 0.34 * low + 0.146 * mid + 0.06 * flake + 0.02 * micro
          const seam = f - floor(f)
          w = 0.49 + 0.13 * fibre + 0.16 * seam - 0.3 * exp(-seam * 14)
          base = 0.83 + 0.24 * seam + 0.14 * mid - 0.45 * exp(-seam * 12) + 0.1 * grain
        } else {
          w = 0.42 + 0.21 * mid + 0.07 * soft + 0.067 * fibre + 0.045 * fuzz - 0.07 * fine
          base = 0.57 + 0.75 * w + 0.1 * grain - 0.14 * split
        }
        lichen =
          p.weathering *
          smooth(
            sat(
              (mid * 0.43 +
                flake * 0.28 +
                micro * 0.15 +
                low * 0.14 +
                0.105 * grain +
                0.12 * (grainFlow - 0.5) -
                0.57) *
                13,
            ),
          )
        height[i] = (w + grit + 0.056 * lichen) * p.ridges
        value = base + 0.11 * lichen
        ao = sat(0.59 + 0.77 * w)
        rough = sat(p.roughness + 0.32 * (0.53 - w) + 0.09 * grain - 0.09 * lichen)
      } else {
        // Four independently shaped and blemished leaves share an atlas.
        const variant = floor(2 * u) + 2 * floor(2 * v)
        const mottled = noise(u, v, 25, 28),
          speck = noise(u, v, 151, 167),
          mottling = noise(u, v, 64, 51)
        u = (u * 2) % 1
        v = (((v * 2) % 1) - 0.021) / 0.958
        const signed = 2 * u - 1 + 0.064 * sin(v * PI) * sin(v * 4 + variant * 3)
        const x = abs(signed),
          side = Math.sign(signed)
        const serration =
          0.016 * sin(163 * v + variant) + 0.009 * sin(274 * v + side) + 0.014 * (speck - 0.5)
        const f = sat((v - 0.069) / 0.93)
        const lobes = sin(PI * f)
        let outline = 0.87 * pow(lobes, 0.74) * (1.28 - 0.56 * f) + serration
        let lateral =
          f -
          (0.29 + 0.037 * variant) * x -
          0.092 * x * x +
          0.034 * sin(8 * f + variant) * x +
          0.012 * side
        let vein = 0
        if (p.shape === 'oak') {
          const scallop = cos(
            (f - 0.115 * x) * PI * (9.4 + variant * 0.59) + 0.53 * side + 0.18 * sin(23 * f),
          )
          outline =
            (0.75 + 0.144 * scallop - 0.037 * cos(2 * Math.acos(scallop))) *
              pow(lobes, 0.49) *
              (0.72 + 0.53 * f) +
            serration * 0.3
          lateral = f - 0.147 * x + 0.017 * side
        }
        if (p.shape === 'lance' || p.shape === 'frond')
          outline = 0.9 * pow(lobes, 0.63) * (0.99 + 0.18 * sin(f * PI * 2)) + serration * 0.26
        const stem = x < 0.021 && v >= 0 && v < 0.49
        alpha = (f > 0 && f < 1 && x < outline) || stem ? 1 : 0
        const rib = exp(-x * 84)
        const dist = abs(lateral * 8 - Math.round(lateral * 8))
        const network = abs(sin(lateral * 142 - 31 * x + speck * 0.76 + 1.7 * mottling))
        vein = rib + 0.73 * exp(-dist * 23) * (1 - 0.78 * x) + 0.23 * exp(-network * 9)
        if (p.shape === 'fan') {
          // Veins radiate from the petiole to the notched outer margin.
          const angle = Math.atan2(x * 0.88, f - 0.16)
          const radius = Math.hypot(x * 0.88, f - 0.16)
          const notch = (0.11 + 0.042 * variant) * exp(-x * 12)
          const rim = 0.805 + 0.013 * sin(angle * 39 + variant) - notch + serration * 0.32
          alpha = stem || (angle < 1.19 + 0.06 * side && radius < rim) ? 1 : 0
          vein = 0.56 * exp(-abs(sin(angle * 29)) * 7) + 0.32 * exp(-abs(sin(angle * 58)) * 6)
          t = 0.19 * radius
        }
        if (p.shape === 'palmate') {
          // Five leaflets spring from a single point near the base.
          const angle = Math.atan2(signed, (f - 0.19) * 1.54)
          const finger = Math.max(-2, Math.min(2, Math.round(angle / 0.64)))
          const delta = angle - finger * 0.64
          const length = 1.18 - 0.144 * abs(finger)
          const radius = Math.hypot(signed, (f - 0.19) * 1.54)
          const along = (radius * cos(delta)) / length
          const across = radius * abs(sin(delta))
          const maxWidth = 0.171 * pow(sin(PI * sat(along)), 1.23) * (0.86 + along * 0.22)
          alpha = stem || (along > 0 && along < 1 && across < maxWidth) ? 1 : 0
          vein = exp(-across * 94) + 0.36 * exp(-abs(sin(26 * along - across * 15)) * 8)
        }
        if (p.shape === 'sword' || p.shape === 'scale') {
          const sword = p.shape === 'sword'
          outline = sword ? 0.79 * pow(1 - f, 0.72) : 0.94 * (1 - f) * (1 + f * 0.54)
          alpha = v > 0 && v < 1 && x < outline ? 1 : 0
          vein = 0.54 * rib + 0.27 * exp(-abs(sin(x * 39 + 0.9 * f)) * 5)
          t = 0.18 * f
        }
        // Two quadrants hold flowers, two hold foliage. Keep them in one draw.
        const flame = p.shape === 'flame'
        const flower = flame && variant >= 2
        if (p.shape === 'maple' || p.shape === 'bloom' || flower) {
          const petal = p.shape === 'bloom' || flower
          const dy = (f - (petal ? 0.5 : 0.38)) * 1.62,
            angle = Math.atan2(signed, dy)
          const count = petal ? 5 : 7
          const ray = cos(angle * count + 0.12 * sin(angle * 5 + variant))
          const rad = Math.sqrt(signed * signed + dy * dy)
          const lobe = petal
            ? 0.68 + 0.145 * ray - 0.042 * cos(10 * angle)
            : (0.58 + 0.37 * pow((1 + ray) * 0.5, 1.8)) * (0.8 + 0.23 * cos(angle)) + serration
          alpha = (rad < lobe && f < 1 && f > 0) || stem ? 1 : 0
          vein =
            0.68 * exp(-abs(sin(angle * count * 0.5)) * rad * 45) +
            0.25 * exp(-abs(sin(26 * angle + f * 13)) * 9)
          if (petal) t = 0.31 * sat(rad * 1.45)
        }
        if (p.shape === 'needle' || p.shape === 'pine' || p.shape === 'compound' || (flame && !flower)) {
          const compound = p.shape === 'compound' || flame
          const count = compound ? 6 : p.shape === 'pine' ? 15 : 21
          const b =
            (v - x * (compound ? 0.24 : 0.36) - 0.025 * sin(21 * x + variant + v * 7) + side * 0.014) *
            count
          const len = (0.93 - 0.54 * v) * (0.96 + 0.087 * sin(Math.round(b) * 13 + variant))
          const d = abs(b - Math.round(b))
          const cut = compound ? 0.432 * pow(sin(PI * sat(x / len)), 0.46) : 0.285 - 0.08 * x
          alpha =
            stem || (x < 0.026 && v > 0 && v < 0.94) || (x < len && b > 0.43 && d < cut && v < 1) ? 1 : 0
          vein = 0.66 * exp(-d * 36) + 0.38 * rib
        }
        const freckles =
          smooth(sat((0.47 * mottled + 0.38 * mottling + 0.15 * speck - 0.69) * 12)) * p.spots
        const edge = sat((x - outline + 0.085) * 11) * 0.14
        vein *= p.veins
        const mottle =
          0.136 * (mottled - 0.5) + 0.092 * (mottling - 0.5) + 0.053 * (speck - 0.5) + 0.048 * grain
        height[i] =
          0.093 * (1 - x) +
          0.059 * vein +
          0.165 * mottle -
          0.031 * freckles +
          0.01 * sin(45 * x + f * 15)
        t = sat(t + 0.36 * v + 0.24 * vein + 0.07 * variant + 0.43 * mottle + edge)
        if (flame) {
          t = flower ? 0.94 + 0.06 * t : 0.11 * t
        }
        ao = 0.81 + 0.18 * f - 0.19 * freckles
        rough = 0.31 + 0.29 * p.roughness - 0.12 * vein + 0.12 * grain + 0.15 * freckles
        value = 0.82 + 0.18 * f + mottle + 0.226 * vein - 0.25 * freckles
        rust = freckles * 0.84
      }
      for (let c = 0; c < 3; c++) {
        let colour = mix(tint[c], tip[c], t)
        if (wood) colour = mix(colour, c === 0 ? 0.56 : c === 1 ? 0.59 : 0.42, lichen * 0.86)
        colour = mix(colour, c === 0 ? 0.47 : c === 1 ? 0.25 : 0.106, rust)
        albedo[i * 4 + c] = 255 * value * colour
      }
      albedo[i * 4 + 3] = alpha * 255
      orm[i * 4] = ao * 255
      orm[i * 4 + 1] = rough * 255
      orm[i * 4 + 3] = 255
    }
  for (let j = 0, i = 0; j < n; j++)
    for (let x = 0; x < n; x++, i++) {
      const dx =
        (height[j * n + ((x + n - 1) % n)] - height[j * n + ((x + 1) % n)]) * n * (wood ? 0.0045 : 0.009)
      const dy =
        (height[((j + n - 1) % n) * n + x] - height[((j + 1) % n) * n + x]) * n * (wood ? 0.0045 : 0.009)
      const f = 127 / Math.hypot(dx, dy, 1)
      normal[i * 4] = 128 + dx * f
      normal[i * 4 + 1] = 128 + dy * f
      normal[i * 4 + 2] = 128 + f
      normal[i * 4 + 3] = 255
    }
  return createMaps({ albedo, normal, orm }, n, kind)
}
export function createMaps({ albedo, normal, orm }, n, kind) {
  const wood = kind === 'bark'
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
