import * as T from 'three'
import { noiseSource } from './noise.js'
import { paintBark } from './bark.js'
import { random, rules } from './rules.js'
const { abs, sin, cos, pow, floor, PI, exp } = Math
const sat = (x) => Math.max(0, Math.min(1, x))
const smooth = (x) => x * x * (3 - 2 * x)
const mix = (a, b, k) => a + (b - a) * k
export function generateMaps(input = {}, kind = 'bark') {
  const p = rules(input),
    wood = kind === 'bark',
    n = (wood && p.barkResolution) || p.resolution,
    field = noiseSource(p.seed + 13)
  const height = new Float32Array(n * n),
    rgba = () => new Uint8ClampedArray(n * n * 4)
  const albedo = rgba(),
    normal = rgba(),
    orm = rgba()
  const tint = new T.Color(wood ? p.bark : p.leaf).convertLinearToSRGB().toArray()
  const paint = wood ? paintBark : paintLeaves
  paint(p, field, tint, { albedo, orm, height, n })
  for (let j = 0, i = 0; j < n; j++)
    for (let x = 0; x < n; x++, i++) {
      const dx =
        (height[j * n + ((x + n - 1) % n)] - height[j * n + ((x + 1) % n)]) * n * (wood ? 0.008 : 0.009)
      const dy =
        (height[((j + n - 1) % n) * n + x] - height[((j + 1) % n) * n + x]) * n * (wood ? 0.008 : 0.009)
      const f = 127 / Math.hypot(dx, dy, 1)
      normal[i * 4] = 128 + dx * f
      normal[i * 4 + 1] = 128 + dy * f
      normal[i * 4 + 2] = 128 + f
      normal[i * 4 + 3] = 255
    }
  if (wood) bakeCavities(height, orm, n)
  return createMaps({ albedo, normal, orm }, n, kind)
}
// Compare the height with the surrounding surface at three physical scales.
// The toroidal addressing matches texture wrapping, including the four corners.
function bakeCavities(height, orm, n) {
  const mask = n - 1
  const steps = [1, Math.max(2, n >> 8), Math.max(4, n >> 6)]
  for (let y = 0, i = 0; y < n; y++) {
    for (let x = 0; x < n; x++, i++) {
      const h = height[i]
      let occlusion = 0
      for (let k = 0; k < 3; k++) {
        const d = steps[k]
        const near =
          (height[y * n + ((x - d) & mask)] +
            height[y * n + ((x + d) & mask)] +
            height[((y - d) & mask) * n + x] +
            height[((y + d) & mask) * n + x]) *
          0.25
        occlusion += sat(((near - h) * n * 0.013) / d) * 0.22
      }
      orm[4 * i] *= 1 - occlusion
    }
  }
}
function paintLeaves(p, { noise }, tint, { albedo, orm, height, n }) {
  const rng = random(p.seed)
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
        rust = 0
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
      if (p.shape === 'wattle' || p.shape === 'lance' || p.shape === 'frond')
        outline = 0.9 * pow(lobes, 0.63) * (0.99 + 0.18 * sin(f * PI * 2)) + serration * 0.26
      if (p.shape === 'round') {
        outline = 0.94 * pow(lobes, 0.53) * (1.12 - 0.49 * f) + 0.026 * sin(f * 113 + variant)
      }
      const stem = x < 0.021 && v >= 0 && v < 0.49
      alpha = (f > 0 && f < 1 && x < outline) || stem ? 1 : 0
      const rib = exp(-x * 84)
      const dist = abs(lateral * 8 - Math.round(lateral * 8))
      const network = abs(sin(lateral * 142 - 31 * x + speck * 0.76 + 1.7 * mottling))
      vein = rib + 0.73 * exp(-dist * 23) * (1 - 0.78 * x) + 0.23 * exp(-network * 9)
      if (p.shape === 'seagrape') {
        const a = Math.atan2(signed, (f - 0.17) * 1.68)
        const rad = Math.hypot(signed, (f - 0.17) * 1.68)
        const rim = 0.78 + 0.54 * cos(a) - 0.045 * cos(3 * a)
        alpha = stem || (f > 0 && f < 1 && rad < rim) ? 1 : 0
        vein = rib + 0.78 * exp(-abs(sin(a * 6)) * rad * 19)
        t = 0.69 * vein
      }
      if (p.shape === 'paddle') {
        const cut = (f - 0.069 * x) * 27 + variant * 0.7 + 0.018 * sin(35 * x)
        const edge = 0.94 * pow(lobes, 0.38) * (0.83 + 0.27 * f)
        const tear =
          abs(cut - Math.round(cut)) < 0.057 && x > 0.28 + 0.51 * cos(Math.round(cut) * 14.9 + variant)
        alpha =
          (v > 0 && v < 0.83 && x < 0.058) || (f > 0 && f < 1 && x < edge && (x < 0.17 || !tear)) ? 1 : 0
        vein = 1.45 * rib + 0.47 * exp(-abs(sin(cut * PI)) * 8)
      }
      if (p.shape === 'succulent') {
        const margin = 0.83 * (1 - f * f) * (0.69 + 0.74 * f) + serration * 0.3
        alpha = v > 0 && v < 1 && x < margin ? 1 : 0
        vein = 0.4 * x + 0.48 * exp(-abs(margin - x) * 31)
      }
      if (p.shape === 'fern') {
        const q = (f - 0.16 * x) * 14 + 0.15 * side + 0.09 * sin(14 * x + variant)
        const extent = pow(lobes, 0.57) * (1.28 - 0.65 * f)
        const d = abs(q - Math.round(q))
        alpha =
          stem ||
          (v > 0 && v < 1 && (x < 0.036 || (q > 0.32 && x < extent && d < 0.425 - 0.18 * x + serration)))
            ? 1
            : 0
        vein = 0.73 * rib + 0.43 * exp(-d * 24)
      }
      if (p.shape === 'tulip') {
        // A shallow notch separates the two upper lobes. The lower pair
        // project sideways from the petiole.
        const top = 0.79 + 0.19 * x + 0.017 * sin(5 * x + variant)
        const base = 0.02 + 0.32 * x * x
        const waist = 0.92 - 0.43 * exp(-((f - 0.56) ** 2) * 86) - 0.42 * f * f * f
        alpha = stem || (f > base && f < top && x < waist + serration * 0.3) ? 1 : 0
      }
      if (p.shape === 'pleated') {
        // Radiating folds split into separate tapered fingers at the rim.
        const a = Math.atan2(signed, (v - 0.16) * 1.3)
        const radius = Math.hypot(signed, (v - 0.16) * 1.3)
        const phase = a * (21 + variant) + 0.08 * sin(27 * radius)
        const split = abs(sin(phase))
        const rim = 0.97 + 0.035 * sin(13 * a + variant) - 0.3 * pow(split, 13) - 0.065 * split
        alpha = stem || (abs(a) < 1.47 && radius < rim) ? 1 : 0
        vein = 0.57 * split + 0.34 * exp(-abs(sin(phase * 4)) * 7)
        t = 0.28 * split + 0.14 * radius
      }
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
      if (p.shape === 'palmate' || (p.shape === 'floss' && variant < 2)) {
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
      const plume = p.shape === 'brush' || p.shape === 'silk'
      const flame = p.shape === 'flame' || p.shape === 'silk'
      const fruit = p.shape === 'apple' || p.shape === 'citrus'
      const mixed =
        fruit ||
        p.shape === 'rhododendron' ||
        p.shape === 'wattle' ||
        p.shape === 'firebush' ||
        plume ||
        flame ||
        p.shape === 'magnolia' ||
        p.shape === 'floss' ||
        p.shape === 'redbud' ||
        p.shape === 'raceme'
      const flower = mixed && variant >= 2
      if (!flower && p.shape === 'redbud') {
        const a = Math.atan2(signed, (f - 0.24) * 1.27)
        const rad = Math.hypot(signed, (f - 0.24) * 1.27)
        const rim = 0.57 + 0.36 * cos(a) - 0.12 * cos(3 * a) + 0.14 * exp(-x * 13)
        alpha = stem || (f > 0 && f < 1 && rad < rim) ? 1 : 0
        vein = rib + 0.68 * exp(-abs(sin(5 * a)) * rad * 30) + 0.2 * exp(-network * 9)
      }
      if (!flower && p.shape === 'raceme') {
        const a = Math.atan2(signed, (f - 0.21) * 1.64)
        const finger = Math.max(-1, Math.min(1, Math.round(a / 1.17)))
        const d = a - finger * 1.17
        const radius = Math.hypot(signed, (f - 0.21) * 1.64)
        const along = (radius * cos(d)) / (1.24 - 0.27 * abs(finger))
        const across = radius * abs(sin(d))
        alpha =
          stem || (across < 0.31 * pow(sin(PI * sat(along)), 0.71) && along > 0 && along < 1) ? 1 : 0
        vein = exp(-across * 82) + 0.49 * exp(-abs(sin(21 * along - 9 * across)) * 8)
      }
      if (fruit && flower) {
        const dy = (f - 0.54) * 2.19
        const rad = Math.hypot(signed, dy)
        const rim = p.shape === 'apple' ? 0.955 - 0.16 * exp(-x * 8) + 0.075 * sin(f * 6) : 0.932
        alpha = stem || (v > 0 && v < 1 && rad < rim) ? 1 : 0
        vein = 1.32 * sat(1 - rad * rad) + 0.22 * grain
      } else if (p.shape === 'wattle' && flower) {
        const row = Math.floor(f * 5)
        const d = Math.hypot((signed - (row % 2 ? 0.27 : -0.27)) * 2.35, (f * 5 - row - 0.5) * 1.47)
        alpha = stem || (f > 0 && f < 1 && (x < 0.033 || d < 0.77 + 0.18 * speck)) ? 1 : 0
        vein = 0.6 * (1 - sat(d)) + 0.28 * grain
      } else if (p.shape === 'firebush' && flower) {
        const a = Math.atan2(signed, (f - 0.07) * 1.7)
        const radius = Math.hypot(signed, (f - 0.07) * 1.7)
        const delta = a - 0.37 * Math.round(a / 0.37)
        const len = 1.28 - 0.57 * abs(a) + 0.11 * sin(17 * a + variant)
        alpha =
          stem ||
          (abs(a) < 1.23 && radius < len && abs(delta * radius) < 0.074 + 0.055 * pow(radius / len, 4))
            ? 1
            : 0
        vein = 0.67 * exp(-abs(delta) * 16)
      } else if (plume && flower) {
        const dy = (f - 0.1) * 1.23
        const radius = Math.hypot(signed, dy)
        const a = Math.atan2(signed, dy)
        const phase = a * (p.shape === 'silk' ? 33 : 25) + 0.18 * sin(15 * radius + variant)
        const rim = 0.86 + 0.093 * sin(Math.round(phase) * 18.13 + variant)
        const strand = abs(phase - Math.round(phase))
        const tip = abs(radius - rim) < 0.022
        alpha =
          stem || (abs(a) < 1.38 && radius < rim + 0.014 && strand < (tip ? 0.47 : 0.46 - 0.15 * radius))
            ? 1
            : 0
        vein = 0.5 * (1 - strand)
      } else if (p.shape === 'maple' || p.shape === 'star' || p.shape === 'bloom' || flower) {
        const petal = p.shape === 'bloom' || flower
        const dy = (f - (petal ? 0.5 : 0.38)) * 1.62,
          angle = Math.atan2(signed, dy)
        const count = p.shape === 'magnolia' ? 8 : petal || p.shape === 'star' ? 5 : 7
        const ray = cos(angle * count + 0.12 * sin(angle * 5 + variant))
        const rad = Math.sqrt(signed * signed + dy * dy)
        const lobe = petal
          ? 0.68 + 0.145 * ray - 0.042 * cos(10 * angle)
          : p.shape === 'star'
            ? (0.46 + 0.51 * pow((1 + ray) * 0.5, 2.3)) * (0.85 + 0.13 * cos(angle)) + serration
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
        0.093 * (1 - x) + 0.059 * vein + 0.165 * mottle - 0.031 * freckles + 0.01 * sin(45 * x + f * 15)
      t = sat(t + 0.36 * v + 0.24 * vein + 0.07 * variant + 0.43 * mottle + edge)
      if (mixed) {
        t = flower ? 0.94 + 0.06 * t : 0.11 * t
      }
      ao = 0.81 + 0.18 * f - 0.19 * freckles
      rough = 0.31 + 0.29 * p.roughness - 0.12 * vein + 0.12 * grain + 0.15 * freckles
      value = 0.82 + 0.18 * f + mottle + 0.226 * vein - 0.25 * freckles
      if (fruit && flower) {
        const d = sat(Math.hypot(signed, (f - 0.54) * 2.19))
        value *= 0.42 + 0.58 * Math.sqrt(1 - d * d)
        height[i] += 0.5 * Math.sqrt(1 - d * d)
        rough = 0.44 + 0.07 * grain
      }
      rust = freckles * 0.84
      for (let c = 0; c < 3; c++) {
        let colour = mix(tint[c], tip[c], t)
        if (plume && flower)
          colour = mix(colour, 1, (p.shape === 'silk' ? 0.75 : 0.27) * sat(1 - 1.53 * f))
        colour = mix(colour, c === 0 ? 0.47 : c === 1 ? 0.25 : 0.106, rust)
        albedo[i * 4 + c] = 255 * value * colour
      }
      albedo[i * 4 + 3] = alpha * 255
      orm[i * 4] = ao * 255
      orm[i * 4 + 1] = rough * 255
      orm[i * 4 + 3] = 255
    }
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
