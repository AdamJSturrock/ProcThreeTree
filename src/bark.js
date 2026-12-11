import { random } from './rules.js'

const { abs, floor, max, min } = Math
const clamp = (x) => max(0, min(1, x))
function smooth(x) {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}

// Evaluate the same periodic ridge field in trunk space and texture space.
// Reuse one sample per generator to avoid allocating objects for every texel.
export function barkField(type, { noise, cells }) {
  const sample = {}
  const plate = type === 'plate'
  const fissured = type === 'furrowed' || plate
  return (u, v) => {
    const drift = noise(u, v, 5, 3) - 0.5
    const grain = noise(u, v, 15, 8) - 0.5
    const chip = noise(u, v, 47, 31) - 0.5
    const grit = noise(u, v, 133, 119) - 0.5
    const x = u + 0.061 * drift + 0.024 * grain + 0.009 * chip + 0.003 * grit
    const y = v + 0.058 * grain + 0.016 * chip + 0.005 * grit
    const edge = fissured ? cells(x, y, plate ? 9 : 19, plate ? 11 : 4) : 1
    const groove = 1 - smooth(edge * (plate ? 4.1 : 3.3) + 0.32 * chip)
    const face = noise(x, y, plate ? 11 : 24, plate ? 12 : 5)
    sample.x = x
    sample.y = y
    sample.edge = edge
    sample.face = face
    sample.groove = groove
    sample.drift = drift
    sample.grain = grain
    sample.chip = chip
    sample.grit = grit
    sample.relief = fissured ? 0.52 * (face - 0.5) + 0.26 * chip - 0.62 * groove : 0
    return sample
  }
}

export function paintBark(p, field, tint, { albedo, orm, height }) {
  const { noise, cells } = field
  const n = p.resolution
  const type = p.barkType
  const plate = type === 'plate'
  const sample = barkField(type, field)
  const randomGrain = random(p.seed)
  const weather = p.weathering
  for (let j = 0, i = 0; j < n; j++)
    for (let k = 0; k < n; k++, i++) {
      const u = (k + 0.5) / n,
        v = (j + 0.5) / n
      const { x, y, face, edge, drift, grain, chip, grit, groove, relief } = sample(u, v)
      const dust = randomGrain() - 0.5
      const fibre = noise(x, y, 98, 18) - 0.5
      const thread = noise(x + 0.002 * grit, y, 237, 48) - 0.5
      const flake = noise(x, y, 86, 93) - 0.5
      const pore = noise(x, y, 213, 237) - 0.5
      const streak = noise(x, y, 42, 7) - 0.5
      const mottling = noise(u, v, 7, 10) - 0.5
      let h,
        value,
        exposed = 0,
        cavity = 0,
        ash = 0
      if (type === 'furrowed' || plate) {
        // Split the raised strips into smaller scales. Thin undercuts are
        // narrower than the troughs around them and break up along the grain.
        const small = cells(x + 0.004 * flake, y + 0.008 * fibre, plate ? 24 : 44, plate ? 23 : 11)
        const fault = 1 - smooth((small + 0.028 * thread) * 6.8)
        const broken = fault * smooth(0.58 + 1.6 * grain + 0.9 * chip + 0.71 * flake)
        const cleft = 1 - smooth((edge + 0.045 * thread + 0.035 * pore) * 10)
        const splinter = 1 - smooth(abs(fibre + 0.16 * thread + 0.05 * grit) * 13)
        const cross = noise(x, y + 0.019 * thread, 29, 152)
        const cut = smooth((cross + 0.21 * pore + 0.41 * chip - 0.76) * 6)
        const bevel = 1 - smooth(abs(small - 0.146) * 12)
        const peeling = (0.5 + grain) * (0.43 + 0.71 * flake + 0.37 * thread)
        const chips = (bevel * 0.6 + cut * 0.4) * peeling
        const striation = 0.25 * fibre + 0.15 * thread + 0.16 * streak + 0.085 * grit
        h =
          0.62 +
          relief +
          striation -
          0.16 * cleft -
          0.34 * broken -
          0.124 * splinter -
          0.13 * cut +
          0.14 * chips
        cavity = clamp(0.46 * groove + 0.46 * cleft + 0.48 * broken + 0.23 * splinter + 0.18 * cut)
        exposed = clamp(0.45 * groove + 0.5 * cut + 0.33 * broken + 0.41 * streak - 0.24 * drift)
        ash = smooth(0.34 + 0.86 * drift + 0.58 * mottling + 0.93 * streak + 0.37 * flake) * (1 - cavity)
        value =
          1.02 + 0.38 * (face - 0.5) + 0.2 * grain + 0.2 * chip + striation + 0.13 * flake + 0.33 * chips
      } else if (type === 'paper') {
        // Dark horizontal lenticels and torn edges in overlapping pale sheets.
        const yy = v + 0.022 * drift + 0.008 * grain + 0.002 * grit
        const slit = smooth(
          (noise(u + 0.015 * chip, yy, 17, 165) + 0.09 * dust + 0.12 * flake - 0.71) * 7,
        )
        const peel = noise(x, yy, 9, 18) + 0.31 * chip + 0.21 * grit + 0.14 * pore
        const scar = smooth((peel - 0.71) * 11)
        const lip = 1 - smooth(abs(peel - 0.69) * 22)
        h = 0.48 + 0.14 * grain - 0.31 * slit - 0.4 * scar + 0.19 * lip + 0.055 * fibre
        cavity = clamp(0.88 * scar + 0.63 * slit)
        exposed = 0.52 * scar + 0.24 * slit
        value = 1.01 + 0.26 * drift + 0.13 * chip + 0.17 * lip - 0.19 * scar
      } else if (type === 'mottled') {
        const patch =
          0.54 * noise(x, y, 7, 5) + 0.24 * grain + 0.105 * chip + 0.048 * grit + 0.019 * pore
        const layer = patch * 8
        const rim = 1 - smooth(abs(layer - Math.round(layer)) * 7)
        h = 0.41 + 0.062 * floor(layer) - 0.105 * rim + 0.062 * fibre
        exposed = 0.73 * smooth(1.2 - layer * 0.52)
        ash = 0.49 * smooth(layer - 1.8)
        value = 0.71 + 0.124 * floor(layer) + 0.11 * rim + 0.1 * drift + 0.12 * flake
        cavity = 0.21 * rim
      } else if (type === 'ringed') {
        const ring = v * 13 + 0.26 * drift + 0.13 * grain + 0.075 * chip + 0.035 * grit
        const seam = ring - floor(ring)
        const scar = 1 - smooth(seam * 4.7)
        const tear = smooth((fibre + thread * 0.35 + 0.24 * chip - 0.27) * 8)
        h = 0.32 + 0.29 * seam - 0.37 * scar + 0.18 * fibre - 0.14 * tear
        cavity = 0.68 * scar + 0.24 * tear
        exposed = 0.39 * tear + 0.28 * scar
        value = 0.79 + 0.36 * seam + 0.31 * grain + 0.18 * thread + 0.26 * fibre + 0.24 * flake
      } else {
        const line = (1 - smooth(abs(fibre + 0.05 * thread) * 14)) * smooth(2 * chip + 0.57)
        const scar = smooth((noise(x, y, 14, 92) + 0.12 * grit - 0.77) * 7)
        h =
          0.44 + 0.16 * grain + 0.19 * streak + 0.09 * fibre + 0.09 * thread - 0.17 * line - 0.14 * scar
        cavity = 0.34 * line + 0.23 * scar
        ash = 0.31 + 0.43 * drift
        value = 0.97 + 0.36 * drift + 0.2 * chip + 0.19 * grain + 0.18 * streak + 0.12 * flake
      }
      // Broken lichen colonies prefer sheltered ridges. Vary the chalky
      // margins and olive centres independently from the underlying bark.
      const stain = 0.39 * mottling + 0.27 * chip + 0.14 * flake + 0.12 * grit + 0.1 * pore + 0.08 * dust
      const colony =
        smooth(19 * (stain - 0.255 + weather * 0.195)) * min(1, weather * 2.4) * (1 - cavity)
      const chalk = clamp(0.43 + 1.6 * flake + 0.49 * pore + 0.7 * mottling)
      const texture = 0.158 * grit + 0.27 * pore + 0.23 * dust + 0.12 * flake
      const tone = (value + texture + 0.26 * ash) * (1 - cavity * 0.63)
      const warmth = 0.15 * exposed - 0.128 * ash
      const index = i * 4
      for (let c = 0; c < 3; c++) {
        const base = tint[c] * (1 + (1 - c) * warmth)
        const lichen = (c === 0 ? 0.34 : c === 1 ? 0.39 : 0.24) + 0.32 * chalk
        albedo[index + c] =
          255 * (tone * base * (1 - 0.85 * colony) + 0.85 * colony * (lichen + texture))
      }
      albedo[index + 3] = 255
      height[i] = (h + texture * 0.21 + 0.13 * colony) * p.ridges
      orm[index] = 255 * clamp(0.98 - 0.56 * cavity + 0.05 * grit)
      orm[index + 1] =
        255 * clamp(p.roughness + 0.18 * cavity - 0.12 * exposed + 0.12 * ash + texture - 0.14 * colony)
      orm[index + 3] = 255
    }
}
