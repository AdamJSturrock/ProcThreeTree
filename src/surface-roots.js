import { CatmullRomCurve3, Color, MathUtils, Vector3 } from 'three'
import { random } from './rules.js'
import { surface } from './junction.js'
import { plantKind, shrubs } from './plants/catalog.js'
import { countryTrees } from './plants/countries/index.js'
import { isNature } from './nature/catalog.js'
import { isRock } from './rocks/catalog.js'

// Leave specialised root systems and non-woody stems to their own generators.
const specialised = new Set([
  'Traveller’s Tree',
  'Cabbage Tree',
  'Mountain Cabbage Tree',
  'Joshua Tree',
  "Dragon's Blood Tree",
  'Quiver Tree',
  'Rhizophora racemosa',
  'Bald Cypress',
])

export function supportsSurfaceRoots(species, habit) {
  return (
    habit !== 'uprooted' &&
    !isNature(species) &&
    !isRock(species) &&
    !plantKind[species] &&
    !shrubs[species] &&
    !specialised.has(species) &&
    !['frond', 'pleated'].includes(countryTrees[species]?.shape) &&
    !/ (Palm|Tree Fern|Mangrove)$/.test(species)
  )
}

const { sin, cos, exp, PI } = Math
const { smoothstep } = MathUtils
const up = new Vector3(0, 1, 0)
export function surfaceRoots(p, trunk, grids, links, joints) {
  if (!p.surfaceRoots || !supportsSurfaceRoots(p.species, p.habit)) return
  const rng = random(p.seed ^ 0x4f1bbcdd)
  const relief = random(p.seed ^ 0x221b1097)
  const { radius: r, surfaceRoots: amount } = p
  const { wood, path } = trunk
  const paper = p.barkType === 'paper' || p.barkType === 'scroll'
  const bark = new Color()

  // Fade the trunk's own normals, colour and grain over the emerging ridge.
  function blend(pos, normal, colour, startAngle) {
    const row = Math.min(path.length - 1.001, pos.y / Math.max(0.001, path[1].y))
    const centre = path[Math.round(row)]
    const offset = Math.atan2(centre.z - pos.z, pos.x - centre.x) - startAngle
    const angle = startAngle + Math.atan2(sin(offset), cos(offset))
    const col = (angle * trunk.sides) / (2 * PI)
    const base = surface(trunk, row, col)
    const mix = 1 - smoothstep(pos.distanceTo(base.pos) / r, 0.06, 0.84)
    const uv = surface(trunk, row, col, true)
    joints.push(wood.count, uv.u, uv.v, mix)
    colour.lerp(bark.setRGB(base.tint.x, base.tint.y, base.tint.z), mix)
    normal.lerp(base.normal, mix).normalize()
  }

  // A low ellipse follows the changing ground contact. Start the ring
  // underneath, so its UV seam stays out of sight even on a branching run.
  function trace(base, direction, length, width, fork, low) {
    const side = direction.clone().cross(up)
    const phase = rng() * 2 * PI
    const startAngle = Math.atan2(-direction.z, direction.x)
    const point = (t, bend) =>
      base
        .clone()
        .addScaledVector(direction, length * t)
        .addScaledVector(side, length * bend)
    const curve = new CatmullRomCurve3([
      base,
      point(0.27, sin(phase) * 0.026),
      point(0.52, (rng() - 0.5) * 0.14),
      point(0.76, (rng() - 0.5) * 0.21),
      point(1, (rng() - 0.5) * 0.33),
    ])
    const segments = fork ? 10 : p.detail === 'closeup' ? 26 : 18
    const sides = fork ? 8 : p.detail === 'closeup' ? 16 : 12
    grids.push(segments, sides, fork ? 2 : 1)
    links.push(-1, 0, 0)
    const colour = new Color()
    const falloff = r * (low ? 0.67 : 1.21)
    let distance = 0,
      previous
    for (let i = 0; i <= segments; i++) {
      const t = i / segments
      const center = curve.getPoint(t)
      const tangent = curve.getTangent(t)
      const across = tangent.clone().cross(up)
      if (previous) distance += center.distanceTo(previous)
      previous = center
      const taper = (1 - 0.995 * t) ** 0.88
      const swell = 1 + sin(15 * t + phase) * 0.11 + 0.055 * sin(28 * t - phase)
      const shoulder = fork ? 0 : exp(-distance / falloff)
      const halfWidth = width * taper * swell * (1 + 0.26 * shoulder) * (low ? 1.21 : 1)
      const ridgeHeight = (low ? 1.8 : 5.3) * shoulder
      const crest = low ? 0.23 + 0.105 * sin(13 * t + phase) : 0.47
      const height = width * taper * (crest * swell + ridgeHeight)
      const slope = width * (crest / length + ridgeHeight / falloff)
      const earth = (fork ? 1 : smoothstep(distance / r, 0.75, 3.8)) * (paper ? 0.85 : 0.29)
      for (let j = 0; j <= sides; j++) {
        const a = (2 * PI * j) / sides
        const rise = 0.5 - 0.5 * cos(a)
        const ridge = 1 + 0.076 * sin(5 * a + t * 5 + phase) + 0.042 * cos(3 * a - t * 8)
        const pos = center.clone().addScaledVector(across, -sin(a) * halfWidth * ridge)
        pos.y = height * rise ** 1.6 * ridge
        const normal = across.clone().multiplyScalar(-sin(a) * height * 1.6 * rise ** 0.6)
        normal.y = -cos(a) * 2 * halfWidth
        normal.addScaledVector(tangent, slope * rise * normal.y).normalize()
        const shade = (0.12 + 0.73 * rise) * (1 - 0.34 * t)
        colour.setRGB(1 - 0.88 * earth, 1 - earth, 1 - 1.065 * earth).multiplyScalar(shade)
        if (!fork && distance < 4 * r) blend(pos, normal, colour, startAngle)
        const b = wood.count
        wood.vertex(pos, normal, j / sides + phase, distance / p.barkScale + phase, colour)
        if (i && j) wood.quad(b - sides - 2, b - sides - 1, b, b - 1)
      }
    }
    return curve
  }

  // Reuse the seeded anchor direction and its wind exposure. A separate
  // sequence for bends and forks keeps every branch and leaf in place.
  let index = 0,
    shallow = 0
  return (points) => {
    const origin = points[0].clone().setY(0)
    const delta = points.at(-1).clone().setY(0).sub(origin)
    origin.clampLength(0, r * 0.32)
    // Let one root in each sector follow the surface almost flush.
    // Use a separate draw so changing the relief keeps the bends in place.
    if (index % 3 === 0) shallow = index + Math.floor(relief() * 3)
    const low = index === shallow
    const major = index++ % 2 === 0
    const reach = major ? 0.94 + rng() * 0.89 : (low ? 0.77 : 0.08) + rng() * 0.55
    const length = delta.length() * (1 + amount * reach)
    const width = r * (major ? 0.41 : 0.27) * (0.82 + rng() * 0.36) * (0.75 + 0.35 * amount)
    const path = trace(origin, delta.normalize(), length, width, false, low)
    if (major) {
      const t = 0.38 + rng() * 0.2
      const angle = (rng() < 0.5 ? 1 : -1) * (0.46 + rng() * 0.48)
      const direction = path.getTangent(t).applyAxisAngle(up, angle)
      trace(path.getPoint(t), direction, length * (0.26 + 0.16 * rng()), width * 0.4, true, low)
    }
  }
}
