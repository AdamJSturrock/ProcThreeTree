import { Color, Vector3 } from 'three'
import { project, inset, clamp, stoneField } from './field.js'
const { sin, abs, max, min, floor } = Math
const rgb = (hex) => new Color(hex).convertLinearToSRGB().toArray()
const mix = (a, b, t) => a + (b - a) * t
const edge = (x, k) => clamp(1 - abs(x) * k) ** 2

// Bake ordinary UV maps, including the chart gutters. No custom shader or
// external texture dependency is required when the asset leaves the editor.
export function paintStone(p, _field, tint, { n, albedo, orm, height }) {
  const { sample, noise } = stoneField(p)
  const d = new Vector3(),
    s = {},
    mineral = rgb(p.mineral)
  const polished = p.variant === 'polished'
  const grit = p.grain
  const freq = min(88, n * 0.145) * grit
  const wear = p.variant === 'worn' ? 0.64 : polished ? 0.19 : 1
  for (let j = 0, i = 0; j < n; j++)
    for (let k = 0; k < n; k++, i++) {
      const u = (3 * (k + 0.5)) / n,
        v = (2 * (j + 0.5)) / n
      project(
        floor(u) + 3 * floor(v),
        (u - floor(u) - 0.5) / (0.5 - inset),
        (v - floor(v) - 0.5) / (0.5 - inset),
        d,
      )
      sample(d, s)
      const { x, y, z, warp, band, bed, macro, lip, cut, pit } = s
      const grain = noise(x, y, z, freq)
      const chips = noise(x, y, z, 32 * grit)
      const wash = noise(x + warp, y, z, 7)
      const fine = noise(x, y, z, freq * 2.16)
      const vein = x * 0.87 - y * 0.49 + z * 0.38 + warp * 1.46 + wash * 0.046 + chips * 0.014
      let inclusion = 0,
        shade = 0.96 + 0.18 * macro + 0.135 * wash + 0.1 * chips + 0.12 * grain + 0.08 * fine
      let cavity = pit * 0.38 + p.pores * clamp((-chips - 0.31) * 3.2)
      let texture = 0,
        gloss = 0
      switch (p.pattern) {
        case 'granite':
        case 'diorite': {
          const fleck = chips * 0.69 + grain * 0.85 + fine * 0.28
          inclusion = clamp((fleck + 0.02) * 2.6) * 0.78
          shade *= 1 - clamp((-fleck - 0.18) * 3.7) * (p.pattern === 'diorite' ? 0.86 : 0.68)
          gloss = 0.21 * inclusion
          texture = fleck * 0.12
          break
        }
        case 'column':
          inclusion = edge(sin(vein * 3), 21) * 0.7
          shade += 0.08 * sin(19 * x + warp * 13) + 0.04 * sin(68 * z + 19 * warp)
          break
        case 'strata':
        case 'iron':
        case 'slate':
        case 'chert':
        case 'folds':
        case 'schist': {
          const folded = p.pattern === 'folds',
            slate = p.pattern === 'slate',
            chert = p.pattern === 'chert'
          const line =
            (bed + wash * 0.012 + chips * 0.003) * (chert ? 37 : slate ? 76 : folded ? 19 : 29)
          const ribbon =
            sin(line + 1.85 * sin(line * 0.41)) + 0.38 * sin(line * 2.4) + 0.24 * sin(line * 5.1)
          inclusion = p.layers * clamp(0.36 + 0.52 * ribbon) * (slate ? 0.29 : 0.88)
          if (p.pattern === 'schist') inclusion = max(inclusion, clamp(1.44 - abs(vein) * 14))
          shade += p.layers * (0.13 * ribbon + 0.08 * sin(line * 6) - 0.14 * lip)
          texture = p.layers * (0.09 * ribbon - 0.35 * lip)
          gloss = p.pattern === 'schist' ? clamp(grain * 2) * 0.36 : 0.08 * inclusion
          break
        }
        case 'lava':
        case 'pumice':
          cavity += clamp((grain - 0.24) * 4) * p.pores
          shade += 0.16 * grain
          inclusion = clamp((wash + 0.6 * macro) * 0.56)
          break
        case 'karst':
          inclusion = clamp(macro + wash * 0.66 + 0.24)
          shade -= 0.2 * edge(sin(vein * 11), 4)
          break
        case 'clasts': {
          const patch = noise(x + warp * 0.19, y, z, 6.5) + 0.08 * chips
          inclusion = clamp((abs(patch) - 0.19) * 11)
          shade *= patch < -0.19 ? 0.42 + 0.22 * wash : 1
          texture = inclusion * 0.23
          break
        }
        case 'marble':
        case 'serpentine': {
          const seams = sin(vein * 5 + 1.2 * sin(bed * 6 + warp * 4))
          inclusion =
            0.71 * edge(seams, 3) + 0.47 * edge(seams + 0.22 * wash, 13) + 0.28 * edge(sin(vein * 17), 5)
          shade = 1 + 0.085 * wash + 0.05 * chips + 0.048 * grain + 0.11 * macro
          texture = -0.11 * inclusion
          break
        }
        case 'river':
          inclusion = clamp(1.5 - abs(bed + 0.23 * x - 0.07) * 44) * 0.84
          break
        case 'glass':
          inclusion = 0.17 * clamp(band + 0.3)
          shade = 1 + 0.09 * wash + 0.07 * macro
          break
        case 'quartz':
          inclusion = clamp(0.23 + wash * 0.39 + grain * 0.18) + 0.42 * edge(vein, 6)
          break
        case 'flint':
          inclusion = clamp((macro + wash * 0.28 - 0.16) * 8)
          gloss = -0.28 * inclusion
          break
      }
      const bloom =
        clamp((noise(x + 4, y, z, 4.9) + 0.36 * chips + 0.22 * grain + 0.18 * d.y - 0.21) * 4) * p.lichen
      const occlusion = wear * (0.54 * cut + 0.28 * lip + 0.47 * min(cavity, 1))
      const h = clamp(
        0.55 +
          wear *
            p.relief *
            (texture +
              grain * 0.075 +
              fine * 0.046 +
              chips * 0.085 -
              0.39 * cut -
              0.32 * cavity +
              0.14 * bloom),
      )
      height[i] = p.pattern === 'glass' ? mix(0.55, h, 0.21) : h
      const l = 4 * i
      for (let c = 0; c < 3; c++) {
        const matrix = mix(tint[c], mineral[c], clamp(inclusion))
        const colour = mix(matrix, [0.63, 0.65, 0.36][c] * (0.91 + 0.28 * chips + 0.16 * fine), bloom)
        albedo[l + c] = 255 * colour * shade * (1 - occlusion * 0.69)
      }
      albedo[l + 3] = 255
      orm[l] = 255 * (1 - occlusion)
      orm[l + 1] =
        255 *
        clamp(
          (polished ? 0.42 : 1) *
            max(0.12, p.roughness - gloss + grain * 0.095 + 0.18 * bloom + 0.22 * cavity),
        )
      orm[l + 2] = 0
      orm[l + 3] = 255 * h
    }
}
