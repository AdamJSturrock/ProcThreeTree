// The same low-frequency height field drives the mesh and the PBR maps.
// Integer periods and a sinusoidal bias keep both axes seamless.
const { abs, sin, cos, PI, round, max, min, floor } = Math
const clamp = (n) => min(1, max(0, n))
const ridge = (t) => abs(t - round(t)) * 2
const cut = (d, width) => {
  const t = clamp(1 - abs(d) / width)
  return t * t * (3 - 2 * t)
}
const shelled = new Set(['spotted', 'lace', 'scribbly', 'scroll', 'ribbon'])
export function structure(type, field, settings) {
  const { noise, cells } = field
  const scale = settings.grooveScale ?? 1
  const depth = settings.grooveDepth ?? 1
  const period = (n) => min(255, max(2, round(n / scale)))
  const w = period(13),
    h = period(9)
  return (sample) => {
    const { x, y, chip, grain, grit, face, drift } = sample
    const u = x * w,
      v = y * h
    let channel = 0,
      lift = 0,
      stain = 0,
      fleck = 0
    // Directional cracks, cross fractures and their raised shoulders.
    switch (type) {
      case 'block': {
        const col = u + 0.21 * grain + 0.06 * chip
        const cross = v + 0.54 * noise(Math.floor(col) / w, y, w, 3) + 0.075 * chip
        channel = max(cut(ridge(col), 0.25), cut(ridge(cross), 0.21))
        lift = 0.18 * min(ridge(col), ridge(cross))
        break
      }
      case 'diamond': {
        const a = ridge(u + v + 0.49 * noise(x, y, w, h)),
          b = ridge(u - v + 0.45 * grain + 0.36 * noise(x, y, w, 4))
        channel = max(cut(a, 0.36) * clamp(1.1 + 1.14 * grain), cut(b, 0.31) * clamp(0.98 - 1.13 * chip))
        lift = 0.24 * a * b
        break
      }
      case 'cork': {
        const fissure = cells(x + 0.012 * chip, y, period(10), period(5))
        const fissure2 = cells(x, y, period(26), period(21))
        channel = min(1, cut(fissure, 0.31) + 0.54 * cut(fissure2, 0.2))
        lift = 0.19 * face + 0.22 * grain + 0.2 * chip
        fleck = 0.38 * cut(fissure2 - 0.14, 0.095)
        break
      }
      case 'reticulate': {
        const net = cells(x + 0.021 * sin(y * PI * 4), y, period(17), period(5))
        const fork = cells(x, y, period(28), period(8))
        channel = max(cut(net, 0.27), cut(fork, 0.17) * (0.53 + 0.65 * grain))
        lift = 0.2 * cut(net - 0.24, 0.26)
        break
      }
      case 'ironbark':
      case 'box':
      case 'stringybark':
      case 'fibrous':
      case 'shaggy': {
        const iron = type === 'ironbark',
          string = type === 'stringybark',
          shag = type === 'shaggy',
          box = type === 'box'
        const len = shag ? 2 : box ? 8 : iron ? 4 : 3
        const seam = cells(x, y, period(iron ? 17 : shag ? 10 : box ? 23 : 31), period(len))
        const fibres = noise(x + 0.002 * grit, y, period(string ? 118 : 64), period(string ? 4 : 9))
        const tear = cut(ridge((shag ? 1 : 3) * v + 0.5 * grain + 0.1 * chip), shag ? 0.29 : 0.18)
        channel = cut(seam, iron ? 0.38 : box ? 0.24 : 0.2)
        if (iron) {
          channel = clamp(channel + 0.3 * cut(fibres - 0.41, 0.18) + 0.26 * tear)
          lift = 0.26 * face + 0.12 * chip
          stain = -0.16 + 0.2 * grain
        } else if (box) {
          channel = max(channel, 0.65 * tear)
          lift = 0.16 * chip + 0.12 * fibres
          stain = 0.1 * grain + 0.11 * face
        } else if (shag) {
          channel = max(channel, tear * (0.65 + grain * 0.66))
          lift = 0.33 * (v + 0.5 * grain - floor(v + 0.5 * grain)) + 0.19 * face
          fleck = 0.64 * tear
        } else {
          const loose = cut(fibres - 0.53, string ? 0.12 : 0.24)
          lift = (string ? 0.49 : 0.29) * (fibres - 0.5) + 0.09 * face
          channel = clamp(channel * (string ? 0.62 : 0.35) + 0.37 * loose)
          stain = string ? 0.31 * grain + 0.22 * loose : 0.14 * face
        }
        break
      }
      case 'scaly': {
        const q = u + 0.26 * sin(v * 2 * PI)
        const lip = ridge(v + 0.39 * ridge(q) ** 2 + 0.22 * chip)
        channel = max(cut(lip, 0.26), 0.62 * cut(ridge(q), 0.23))
        lift = 0.19 * face + 0.17 * cut(lip - 0.32, 0.31)
        stain = 0.14 * cos(2 * PI * v)
        break
      }
      case 'satin':
      case 'lenticel':
      case 'smooth': {
        const yy = y - 0.048 * grain - 0.012 * chip + 0.01 * drift
        const lines = noise(x, yy, period(type === 'satin' ? 10 : 24), period(90))
        const pore = clamp((lines + 0.08 * grit - 0.7) * 8)
        const rim = cut(lines - 0.7, 0.092)
        const strength = type === 'smooth' ? 0.17 : type === 'satin' ? 0.68 : 1
        lift = strength * (0.1 * rim + 0.071 * noise(x, yy, 6, period(148))) + 0.065 * grain
        channel = pore * 0.46 * strength
        stain =
          type === 'satin'
            ? 0.23 * noise(x, yy, 3, period(92)) - 0.18 * pore
            : 0.12 * drift - 0.22 * pore * strength
        break
      }
      default: {
        if (!shelled.has(type)) return
        const sheet = type === 'scroll',
          long = type === 'ribbon',
          pale = type === 'scribbly'
        const pattern =
          type === 'lace'
            ? cells(x, y, w, h) * 0.48 + 0.3 * face + 0.14 * grain
            : noise(x, y, period(long ? 21 : sheet ? 6 : 8), period(long ? 3 : sheet ? 14 : 7)) +
              0.18 * chip +
              0.07 * grit
        const terrace = pattern * (type === 'lace' ? 6 : sheet ? 3 : 4)
        const boundary = cut(ridge(terrace), sheet ? 0.37 : 0.2)
        const layer = clamp((floor(terrace) + 0.5) / 4)
        channel = boundary * (sheet ? 0.54 : long ? 0.39 : 0.115)
        lift = (sheet ? 0.3 : long ? 0.18 : 0.062) * layer + 0.12 * cut(ridge(terrace) - 0.27, 0.2)
        stain = (layer - 0.45) * (pale ? 0.32 : long ? 0.87 : 1.12)
        fleck = 1 - layer
        if (pale) {
          // A wandering larval gallery doubles back in a narrow, broken band.
          const line = u + 0.32 * sin(2 * PI * v) + 0.085 * sin(6 * PI * v) + 0.4 * grain
          const track = cut(ridge(line), 0.1) * clamp((noise(x, y, w, 4) - 0.62) * 10)
          stain -= track * 0.73
          channel += track * 0.24
        }
      }
    }
    sample.groove = clamp(channel)
    sample.relief = sample.scar + depth * (lift - 0.56 * channel + 0.1 * (face - 0.5))
    sample.stain = stain
    sample.fleck = fleck
  }
}
