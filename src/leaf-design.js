const { sin, cos, abs, PI, pow, exp, round, atan2, hypot, max, min } = Math
const clamp = (t) => max(0, min(1, t))
export function edgeOffset(style, phase, depth) {
  const x = phase - Math.floor(phase)
  switch (style) {
    case 'serrate':
      return depth * (x - 0.72)
    case 'double':
      return depth * (0.66 * x + 0.34 * ((x * 3) % 1) - 0.66)
    case 'scalloped':
      return depth * (sin(x * PI) - 0.84)
    case 'spiny':
      return depth * (pow(abs(2 * x - 1), 0.62) - 0.64 + pow(abs(2 * x - 1), 14) * 0.41)
    case 'wavy':
      return depth * sin(phase * PI * 2)
    default:
      return 0
  }
}
// Shape functions work in petiole-to-apex coordinates. The mixed profile
// keeps entire, left/right mitten and three-lobed leaves on the same shoot.
export function outlineWidth(form, f, x, side, variant, profile, p, outline) {
  const arch = sin(f * PI)
  if (form === 'mixed') form = ['ellipse', 'mitten', 'lobed', 'mitten'][variant]
  switch (form) {
    case 'fiddle':
      outline = pow(arch, 0.41) * (0.72 + 0.43 * f - 0.37 * exp(-((f - 0.44) ** 2) * 48))
      break
    case 'spoon':
      outline = 0.95 * pow(arch, 0.42) * (0.25 + 1.6 * f * f)
      break
    case 'bilobed':
      outline = 0.92 * pow(arch, 0.33)
      break
    case 'mitten':
      outline = pow(arch, 0.57) * (0.64 + 0.14 * f)
      if (side === (variant === 3 ? -1 : 1))
        outline += 0.38 * exp(-((f - 0.45) ** 2) * 93) - 0.27 * exp(-((f - 0.55) ** 2) * 137)
      break
    case 'lobed': {
      if (profile.form === 'mixed') {
        outline =
          0.61 * pow(arch, 0.56) +
          0.38 * exp(-((f - 0.46) ** 2) * 98) -
          0.22 * exp(-((f - 0.57) ** 2) * 111)
        break
      }
      const count = profile.lobes ?? 2
      const dip = pow(
        0.5 +
          0.5 *
            cos((f - 0.175 * x - 0.031 * side) * PI * 2 * count + 0.54 + 0.25 * sin(18 * f + variant)),
        2.65,
      )
      outline = 0.91 * pow(arch, 0.51) * (1 - (profile.depth ?? 0.49) * dip)
      break
    }
  }
  // Triangular and rhombic blades differ mainly in where their widest
  // point falls. Keep margin, taper and tip controls downstream.
  switch (profile.blade) {
    case 'Silver Birch':
      outline = 0.91 * pow(min(f / 0.27, (1 - f) / 0.73), 0.84)
      break
    case 'River Birch':
      outline = 0.92 * pow(min(f / 0.53, (1 - f) / 0.47), 0.75)
      break
    case 'Paper Birch':
      outline = 0.89 * pow(arch, 0.5) * (1.23 - 0.46 * f) * (1 - 0.32 * pow(f, 6))
      break
    case 'Himalayan Birch':
      outline = 0.86 * pow(arch, 0.62) * (1.13 - 0.27 * f) * (1 - 0.54 * pow(f, 8))
      break
    case 'Mountain Birch':
      outline = 0.92 * pow(arch, 0.48) * (1.07 - 0.17 * f)
      break
    case 'Quaking Aspen':
      outline = 0.91 * pow(arch, 0.45) * (1.16 - 0.38 * f) * (1 - 0.49 * pow(f, 6))
      break
  }
  const teeth = profile.teeth || 12
  if (p.margin !== 'native') outline += edgeOffset(p.margin, f * teeth + 0.19 * side, p.toothDepth)
  outline *= 1 + p.taper * (f - 0.5) + side * p.asymmetry * arch
  if (p.apex > 0) outline *= 1 - 0.91 * clamp(((f - 1 + p.apex) * 2) / p.apex)
  return min(0.974, outline)
}

export function veinPattern(p, signed, f, outline, ribs, noise) {
  const x = abs(signed)
  const mid = exp((-x * 64) / p.veinWidth)
  let q = f - 0.27 * x - 0.11 * x * x + 0.009 * noise
  switch (p.venation) {
    case 'parallel':
      q = x * (0.67 + 0.26 * f)
      break
    case 'palmate':
      q = atan2(signed, (f - 0.095) * 1.53) / PI
      break
    case 'arcuate':
      q = f - 0.64 * x * x - 0.14 * x
      break
    case 'forked': {
      const radius = hypot(x, f)
      const angle = atan2(x, f) * ribs
      return (
        0.8 * exp((-abs(sin(angle * (radius > 0.66 ? 4 : radius > 0.31 ? 2 : 1))) * 9) / p.veinWidth)
      )
    }
  }
  const rib = exp((-abs(q * ribs - round(q * ribs)) * 23) / p.veinWidth)
  const border = p.venation === 'marginal' ? exp((-abs(x - outline * 0.89) * 57) / p.veinWidth) : 0
  return (
    mid +
    0.72 * rib * (1 - 0.6 * x) +
    0.81 * border +
    0.137 * exp(-abs(sin(133 * q + 35 * x + noise)) * 8)
  )
}
