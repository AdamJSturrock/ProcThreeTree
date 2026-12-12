import { Vector3, Color } from 'three'
import { frame } from './surfaces.js'

const up = new Vector3(0, 1, 0)
const offset = (p, v, d) => p.clone().addScaledVector(v, d)
const { sin, cos, PI } = Math
const turn = PI * (3 - Math.sqrt(5))
const petals = { panel: 1, ripple: 0.055, flare: 0.44, rows: 7, cols: 4 }
const basal = new Set([
  'snowdrop',
  'corona',
  'goblet',
  'reflex',
  'orchid',
  'ball',
  'lilyStar',
  'lilyGlobe',
  'starGlobe',
  'chalice',
  'cup',
])
export const basalLeaves = (form) => basal.has(form)
export function fieldLeaves({ blade }, stem, { s, leaf, rng, form }, index) {
  const basal = basalLeaves(form)
  const whorl = form === 'whorl'
  const pairs = form === 'whorlTube' || form === 'lip'
  const dissected = ['star', 'flannel', 'hat', 'spur', 'anemone'].includes(form)
  const count = whorl ? 3 : form === 'snowdrop' ? 2 : basal ? 5 : pairs ? 10 : 7
  for (let i = 0; i < count; i++) {
    const a =
      index * turn +
      (whorl ? (2 * PI * i) / 3 : pairs ? PI * i + (PI / 2) * Math.floor(i / 2) : i * turn)
    const ray = new Vector3(cos(a), 0, sin(a))
    const point = stem(
      whorl ? 0.69 : basal ? 0.026 : pairs ? 0.12 + 0.15 * Math.floor(i / 2) : 0.06 + i * 0.109,
    )
    const l = s.bladeLength * (0.84 + 0.3 * rng()) * (basal || whorl ? 1 : 1 - 0.045 * i)
    const tint = leaf.clone().multiplyScalar(0.72 + 0.51 * rng())
    const strap = basal && s.bladeWidth < 0.056
    if (dissected) {
      for (let k = -2; k <= 2; k++) {
        const d = ray.clone().applyAxisAngle(up, k * 0.47)
        blade(
          point,
          up,
          d,
          l * (1 - 0.134 * Math.abs(k)),
          s.bladeWidth * 0.68,
          l * 0.22,
          l * 0.16,
          tint,
          { rows: 5, cols: 3, flare: 0.83 },
        )
      }
    } else {
      const spread = strap ? 0.23 + 0.45 * rng() : 1
      blade(
        point,
        up,
        ray,
        l * spread,
        s.bladeWidth,
        l * (strap ? 0.92 - 0.4 * spread : whorl ? 0.09 : 0.31),
        l * (strap ? 0.19 : 0.23),
        tint,
        {
          fold: strap ? 0.53 : 0.21,
          shape: strap ? 0.36 : 0.75,
          flare: form === 'ball' ? 0.75 : 0,
          ripple: 0.048,
          phase: a,
        },
      )
    }
  }
}

// Loose umbels have visible pedicels. The primrose head is a tight sphere
// and the bergamot carries a whorl of long narrow tubes around its disk.
function globe({ blade, bead, tube }, base, out, r, colour, { s, form, leaf, core }) {
  const ball = form === 'ball',
    tuft = form === 'whorlTube',
    lily = form === 'lilyGlobe'
  const radius = r * (ball ? 0.89 : tuft ? 0.62 : 1.04)
  bead(base, up, r * 0.29, r * 0.25, tuft ? core : leaf)
  for (let i = 0; i < s.count; i++) {
    const t = (i + 0.5) / s.count,
      a = i * turn
    const y = 1 - (ball ? 1.89 : tuft ? 0.76 : 1.34) * t
    const radial = Math.sqrt(1 - y * y)
    const dir = new Vector3(radial * cos(a), y, radial * sin(a))
    const joint = offset(base, dir, radius * (tuft ? 0.69 : ball ? 0.73 : 0.83))
    tube(base, joint, r * 0.026, r * 0.013, tuft ? core : leaf, 4)
    const axis = dir
      .clone()
      .addScaledVector(up, tuft ? 0.62 : lily ? -0.24 : 0)
      .normalize()
    const mouth = offset(joint, axis, r * (tuft ? 0.74 : lily ? 0.43 : ball ? 0.17 : 0.25))
    tube(joint, mouth, 0.048 * r, r * (tuft ? 0.064 : 0.113), colour, 6)
    const around = frame(axis),
      n = tuft ? 2 : ball ? 5 : 6
    for (let j = 0; j < n; j++) {
      const dir = around((j * 2 * PI) / n + a)
      blade(
        mouth,
        axis,
        dir,
        r * (tuft ? 0.099 : ball ? 0.156 : lily ? 0.213 : 0.31),
        r * (tuft ? 0.047 : ball ? 0.08 : 0.071),
        r * (tuft ? 0.23 : lily ? 0.24 : 0.069),
        -r * 0.049,
        colour,
        { panel: 1, rows: 4, cols: 2, notch: ball ? 0.12 : 0 },
      )
    }
    bead(mouth, axis, r * 0.056, r * 0.066, core, 5, 3)
    if (tuft || lily) tube(mouth, offset(mouth, axis, 0.36 * r), r * 0.013, r * 0.006, core, 3)
  }
  return { point: base, view: out.clone().addScaledVector(up, 0.47).normalize(), radius: r * 1.78 }
}

// Single hanging or side-facing flowers. Model the neck separately so a
// change in stem inclination does not flip the bloom toward the sky.
function pendant({ blade, tube, bead }, base, out, r, colour, { form, leaf, core }) {
  const spur = form === 'spur',
    cup = form === 'corona',
    back = form === 'reflex'
  const point = offset(base, out, r * 0.59).addScaledVector(up, cup ? 0 : -0.45 * r)
  const elbow = offset(base, out, 0.28 * r).addScaledVector(up, 0.14 * r)
  tube(base, elbow, 0.037 * r, 0.031 * r, leaf)
  tube(elbow, point, 0.031 * r, 0.029 * r, leaf)
  const axis = out
    .clone()
    .multiplyScalar(cup ? 1 : 0.29)
    .addScaledVector(up, cup ? -0.14 : -1)
    .normalize()
  const around = frame(axis)
  bead(point, axis, 0.14 * r, 0.19 * r, leaf)
  const n = cup ? 6 : spur || back ? 5 : 3
  for (let i = 0; i < n; i++) {
    const ray = around((2 * PI * i) / n)
    if (cup) {
      blade(point, axis, ray, r, 0.37 * r, 0.075 * r, -0.11 * r, colour, petals)
      // Overlap fluted lobes to leave a hollow corona.
      for (let j = 0; j < 2; j++) {
        const d = around((PI * (i * 2 + j)) / 6)
        blade(offset(point, d, r * 0.21), axis, d, 0.23 * r, 0.179 * r, 0.91 * r, 0.18 * r, core, {
          ...petals,
          shape: 0.12,
          ripple: 0.115,
          fold: 0.07,
        })
      }
    } else if (spur) {
      const root = offset(point, ray, 0.214 * r)
      tube(
        root,
        offset(root, ray, 0.174 * r).addScaledVector(axis, -0.91 * r),
        0.13 * r,
        0.036 * r,
        colour,
        7,
      )
      blade(point, axis, ray, 0.79 * r, 0.22 * r, 0.34 * r, 0.17 * r, colour, petals)
      blade(root, axis, ray, 0.14 * r, 0.146 * r, 0.47 * r, -0.04 * r, core, petals)
    } else if (back) {
      const foot = offset(point, ray, 0.12 * r)
      blade(foot, axis, ray, 0.32 * r, 0.177 * r, -1.12 * r, 0.18 * r, colour, {
        ...petals,
        fold: 0.57,
        phase: i,
      })
    } else {
      blade(point, axis, ray, 0.43 * r, 0.246 * r, 1.11 * r, -0.31 * r, colour, petals)
      const d = around((PI * (i * 2 + 1)) / 3)
      blade(point, axis, d, 0.21 * r, 0.133 * r, 0.73 * r, -0.11 * r, colour, petals)
      bead(
        offset(point, d, 0.202 * r).addScaledVector(axis, 0.669 * r),
        axis,
        0.062 * r,
        0.081 * r,
        core,
        6,
        3,
      )
    }
  }
  if (spur || cup)
    for (let i = 0; i < 11; i++) {
      const d = around(turn * i)
      const end = offset(point, axis, r * (spur ? 0.98 : 0.69)).addScaledVector(d, 0.139 * r)
      tube(point, end, 0.016 * r, 0.009 * r, core, 4)
      bead(end, axis, 0.025 * r, 0.057 * r, core, 5, 3)
    }
  return {
    point: offset(point, axis, r * (back ? -0.43 : spur ? 0 : 0.46)),
    view: out.clone().addScaledVector(up, -0.25).normalize(),
    radius: r * 1.42,
  }
}

function raceme({ blade, bead, tube }, base, out, r, colour, { form, leaf, core, s }) {
  const orchid = form === 'orchid',
    lip = form === 'lip'
  const n = orchid ? 5 : lip ? s.count : 7
  let last = base
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n
    const point = offset(base, up, 0.324 * t).addScaledVector(out, orchid ? 0.138 * t * t : 0.034 * t)
    tube(last, point, 0.0036, 0.0017, leaf, 5)
    last = point
    const bearing = orchid ? (i % 2 ? 1 : -1) * 0.81 : i * turn
    const dir = out.clone().applyAxisAngle(up, bearing)
    const axis = dir
      .clone()
      .addScaledVector(up, orchid ? -0.22 : 0.43)
      .normalize()
    const l = r * (1.16 - 0.35 * t)
    const root = offset(point, axis, l * (lip ? 0.84 : 1.14))
    tube(point, root, l * 0.046, l * (lip ? 0.123 : 0.036), lip ? colour : leaf, 5)
    if (i === n - 1) {
      bead(root, axis, l * 0.18, l * 0.31, colour)
      continue
    }
    const side = dir.clone().cross(up)
    const top = side.clone().cross(axis)
    const count = lip || orchid ? 5 : 6
    for (let k = 0; k < count; k++) {
      const a = lip ? [-0.94, 0, 0.94, 2.68, -2.68][k] : (k * PI * 2) / count + (orchid ? PI : 0)
      const ray = top.clone().multiplyScalar(-cos(a)).addScaledVector(side, sin(a))
      blade(
        root,
        axis,
        ray,
        l * (lip ? 0.69 : 0.87),
        l * (orchid ? 0.267 : lip ? 0.142 : k % 2 ? 0.19 : 0.117),
        l * (lip ? 0.36 : 0.19),
        -0.123 * l,
        colour,
        petals,
      )
    }
    if (orchid)
      blade(root, axis, top.negate(), 0.55 * l, 0.248 * l, 0.66 * l, -0.19 * l, core, {
        ...petals,
        ripple: 0.19,
        fold: 0.68,
      })
    else
      for (let k = 0; k < 3; k++) {
        const end = offset(root, axis, 0.52 * l)
          .addScaledVector(side, 0.09 * l * (k - 1))
          .addScaledVector(up, lip ? 0.28 * l : 0)
        tube(root, end, 0.023 * l, 0.014 * l, core, 4)
        bead(end, axis, 0.049 * l, 0.13 * l, core, 5, 3)
      }
  }
  return {
    point: offset(base, up, 0.16).addScaledVector(out, orchid ? 0.087 : 0),
    radius: 0.237,
    view: out,
  }
}
export const fieldHeads = {
  lip: raceme,
  orchid: raceme,
  lilyStar: raceme,
  starGlobe: globe,
  lilyGlobe: globe,
  whorlTube: globe,
  ball: globe,
  spur: pendant,
  snowdrop: pendant,
  reflex: pendant,
  corona: pendant,
}
