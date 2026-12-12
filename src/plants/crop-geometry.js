import { Vector3, Color } from 'three'
import { surfaces, frame } from './surfaces.js'
import { cropCover } from './crops.js'

const up = new Vector3(0, 1, 0),
  origin = new Vector3()
const radial = frame(up)
const { sin, cos, PI } = Math
const turn = 2.39996323
const at = (point, dir, distance, dy = 0) =>
  point.clone().addScaledVector(dir, distance).addScaledVector(up, dy)
const shade = (c, f) => c.clone().multiplyScalar(f)

// The geometry and cutout paths consume the same plant construction commands.
// Only the brush changes. Card orientation, lean and spread are applied by growCards.
function draw(brush, p, s, rng) {
  const { tube, bead, blade } = brush
  const { form: f, spread: w } = s
  const young = p.variant === 'young',
    dry = p.variant === 'dry'
  const count = p.density
    ? Math.max(1, Math.round(s.count * p.density * (p.variant === 'sparse' ? 0.53 : 1)))
    : 0
  const phase = rng() * PI * 2
  const vary = (range = 0.24) => 1 + (rng() - 0.5) * p.variation * range * 2
  const green = new Color(p.leaf).lerp(
    new Color('#cba052'),
    dry ? 0.83 : young ? 0.13 : p.variant === 'ripe' ? 0.26 : 0,
  )
  const produce = new Color(p.tips)
    .lerp(green, young ? 0.82 : 0)
    .lerp(new Color('#d5af77'), dry ? 0.72 : 0)
  const ripe = p.variant === 'ripe'
  const leaf = (base, d, l, r, h, arch, opts = {}, col = green) =>
    blade(base, up, d, l, r, h, arch, shade(col, vary(0.36)), { fold: 0.24, ripple: 0.08, ...opts })
  const bud = (base, axis, size, col, n = 5) => {
    const dir = frame(axis)
    for (let i = 0; i < n; i++)
      blade(base, axis, dir((i * 2 * PI) / n), size, size * 0.36, size * 0.16, size * 0.09, col, {
        panel: 1,
        rows: 4,
        cols: 2,
        shape: 0.49,
      })
    bead(base, axis, size * 0.26, size * 0.22, new Color('#efb537'))
  }
  function grainHead(base, dir) {
    const open = f === 'oats' || f === 'rice' || f === 'sorghum' || f === 'maize'
    const length = {
      millet: 0.22,
      rye: 0.135,
      wheat: 0.12,
      barley: 0.112,
      maize: 0.103,
      rice: 0.17,
      oats: 0.18,
      sorghum: 0.16,
    }[f]
    const axis = at(up, dir, f === 'rice' ? 1.56 : f === 'barley' ? 0.57 : 0.14).normalize()
    const side = frame(axis)
    tube(base, at(base, axis, length), 0.004, 0.001, produce, 5)
    const n = open ? 11 : f === 'millet' ? 76 : 23
    for (let i = 0; i < n; i++) {
      const t = i / n
      const node = at(base, axis, t * length)
      const d = side(i * (open || f === 'millet' ? turn : PI + 0.18))
      const color = shade(produce, vary(0.35))
      if (open) {
        const reach =
          { rice: 0.105, oats: 0.113, sorghum: 0.039, maize: 0.071 }[f] * (1 - 0.72 * t) * vary()
        const tip = at(node, d, reach, (f === 'rice' ? -0.54 : f === 'oats' ? 0.42 : 1.15) * reach)
        tube(node, tip, 0.0019, 0.0008, color, 4)
        const total = f === 'sorghum' ? 12 : f === 'maize' ? 5 : 4
        for (let j = 0; j < total; j++) {
          const center = node.clone().lerp(tip, 0.36 + (0.64 * j) / total)
          const rise = f === 'rice' || f === 'oats' ? -0.013 : 0.008
          const seed = at(center, side(j * turn), 0.006, rise)
          tube(center, seed, 0.0009, 0.0005, color, 3)
          bead(seed, up, f === 'sorghum' ? 0.008 : 0.0045, f === 'maize' ? 0.006 : 0.009, color, 5, 3)
        }
      } else {
        const millet = f === 'millet'
        const center = at(node, d, (millet ? 0.011 : 0.005) * (0.7 + 0.3 * sin(PI * t)))
        bead(center, axis, millet ? 0.006 : 0.0055, millet ? 0.009 : 0.012, color, 5, 3)
        if (!millet) {
          const awn = (f === 'barley' ? 0.087 : f === 'rye' ? 0.046 : 0.017) * vary()
          tube(center, at(at(center, axis, awn), d, awn * 0.28), 0.00125, 0.00018, color, 3)
        }
      }
    }
  }
  function grain(i, maize) {
    const a = phase + i * turn,
      dir = radial(a),
      radius = w * Math.sqrt(i / count)
    const foot = at(origin, dir, radius * 0.27)
    const head = at(
      foot,
      dir,
      radius * 0.26,
      (i ? 0.72 * vary(0.14) : 0.77) - (f === 'millet' ? 0.025 : 0),
    )
    const width = maize ? 0.009 : f === 'sorghum' ? 0.006 : 0.0036
    tube(foot, head, width, width * 0.62, green)
    const n = maize ? 12 : f === 'rice' ? 7 : 5
    for (let j = 0; j < n; j++) {
      const t = 0.1 + (0.83 * j) / n
      const d = radial(a + PI * j + 0.18 * j)
      leaf(
        foot.clone().lerp(head, t),
        d,
        w * (maize ? 0.85 : 0.48) * vary(),
        maize ? 0.026 : f === 'sorghum' ? 0.023 : 0.01,
        0.17 * t - 0.082,
        0.112 * vary(),
        { shape: 0.6, cols: 2, fold: 0.39, ripple: 0.17 },
      )
    }
    if (young) return
    if (maize) {
      const node = foot.clone().lerp(head, 0.53),
        axis = at(up, dir, 0.4).normalize()
      const center = at(node, axis, 0.077)
      bead(center, axis, 0.024, 0.086, produce, 12, 9)
      for (let k = 0; k < 5; k++)
        leaf(node, radial(a + turn * k), 0.031, 0.017, 0.145, 0.031, { fold: 0.66 }, shade(green, 1.21))
      for (let j = 0; j < 12; j++)
        tube(
          at(center, axis, 0.075),
          at(center, radial(j * turn), 0.018 * vary(), 0.097 * vary()),
          0.001,
          0.0005,
          new Color('#995929'),
          3,
        )
    }
    grainHead(head, dir)
  }
  function sunflower(i) {
    const top = at(origin, radial(i * turn), i * 0.16, 0.85 * vary(0.04))
    tube(origin, top, 0.014, 0.008, green, 9)
    for (let j = 0; j < 14; j++) {
      const node = top.clone().multiplyScalar(0.12 + 0.059 * j),
        dir = radial(phase + j * turn)
      const petiole = at(node, dir, 0.067, 0.05)
      tube(node, petiole, 0.005, 0.003, green)
      leaf(petiole, dir, 0.18 - 0.006 * j, 0.083 - 0.003 * j, -0.083 + 0.007 * j, 0.054, {
        flare: -0.6,
        ripple: 0.15,
      })
    }
    if (young) return
    const axis = new Vector3(0.35, ripe ? -0.62 : 0.24, 1).normalize(),
      dir = frame(axis)
    bead(top, axis, 0.093, 0.024, green, 18, 6)
    const face = at(top, axis, 0.018)
    for (let j = 0; j < 37; j++)
      blade(
        at(face, dir(j * turn), 0.069),
        axis,
        dir(j * turn),
        0.082 * vary(),
        0.015,
        vary() * 0.009,
        0.017,
        shade(produce, vary()),
        { panel: 1, fold: 0.45 },
      )
    bead(face, axis, 0.081, 0.019, new Color('#532908'), 22, 8)
    for (let j = 0; j < 160; j++) {
      const t = Math.sqrt(j / 160)
      const seed = at(at(face, dir(j * turn), 0.077 * t), axis, 0.019 * Math.sqrt(1 - t * t))
      bead(seed, axis, 0.005, 0.005, new Color(t > 0.81 ? '#ab590b' : '#62370f'), 4, 3)
    }
  }
  function compound(base, a, length, pairs, width, terminal = true) {
    const d = radial(a),
      end = at(base, d, length, 0.066)
    tube(base, end, 0.004, 0.0019, green, 5)
    for (let k = 0; k < pairs; k++) {
      const root = base.clone().lerp(end, 0.4 + (0.6 * k) / pairs)
      for (const sign of [-1, 1])
        leaf(root, radial(a + sign * 1.08), width * 1.85, width, 0.021, width * 0.48, {
          shape: 0.56,
          rows: 6,
          cols: 3,
        })
    }
    if (terminal) leaf(end, d, width * 2.26, width * 1.18, 0.018, width * 0.5)
    return end
  }
  function branch(i) {
    const a = i * turn + phase,
      dir = radial(a)
    const reach = w * (f === 'peanut' ? 0.62 : 0.49) * Math.sqrt((i + 0.1) / count)
    const top = at(origin, dir, reach, (0.86 - (0.19 * i) / count) * vary(0.13))
    tube(origin, top, 0.012, 0.004, green)
    const canola = f === 'canola'
    const pairs = { pea: 3, peanut: 2, soy: 1, bean: 1, lentil: 6, chickpea: 5, tomato: 3, potato: 3 }[f]
    if (!canola) {
      if (pairs) compound(top, a, w * 0.22, pairs, w * (pairs <= 2 ? 0.084 : 0.052), f !== 'peanut')
      else leaf(top, dir, w * 0.31, w * 0.092, 0.067, 0.042)
    }
    const nodes = canola ? 9 : f === 'tomato' ? 7 : 6
    for (let j = 0; j < nodes; j++) {
      const t = 0.175 + (0.796 * j) / (nodes - 1)
      const node = top.clone().multiplyScalar(t),
        angle = a + turn * j,
        d = radial(angle)
      if (canola) {
        if (t < 0.54) leaf(node, d, 0.136, 0.036, 0.082, 0.035, { ripple: 0.24 })
        else if (!young) {
          const end = at(node, d, 0.075, 0.068)
          tube(node, end, 0.003, 0.001, green)
          if (j < 7) bead(end, d, 0.004, 0.028, green)
          else bud(end, up, 0.023, produce, 4)
        }
        continue
      }
      if (pairs) {
        const end = compound(
          node,
          angle,
          w * 0.312,
          pairs,
          w * (pairs === 1 ? 0.135 : pairs === 2 ? 0.089 : pairs === 3 ? 0.076 : 0.047),
          !['pea', 'lentil', 'peanut'].includes(f),
        )
        if (f === 'pea') {
          let prev = end
          for (let k = 1; k < 13; k++) {
            const next = at(end, d, 0.035 * sin(k * 0.64), k * 0.006 + 0.026 * (1 - cos(k * 0.64)))
            tube(prev, next, 0.0017, 0.0013, green, 4)
            prev = next
          }
        }
      } else
        leaf(node, d, w * 0.44, w * (f === 'eggplant' ? 0.166 : 0.112), 0.02, 0.08, {
          ripple: f === 'eggplant' ? 0.24 : 0.05,
        })
      if (young || j === 0 || j % 2 === 0 || j === nodes - 1) continue
      const stalk = at(node, d, 0.087, 0.019)
      tube(node, stalk, 0.005, 0.003, green)
      if (f === 'potato' || f === 'peanut') {
        bud(stalk, d, f === 'peanut' ? 0.034 : 0.044, produce)
      } else if (f === 'tomato' || f === 'eggplant' || f === 'pepper') {
        for (let k = 0; k < (f === 'tomato' ? 3 : 1); k++) {
          const side = radial(angle + k * turn),
            end = at(stalk, side, f === 'tomato' ? 0.047 : 0.022, -k * 0.026)
          tube(stalk, end, 0.003, 0.002, green)
          const r = (f === 'tomato' ? 0.029 : f === 'eggplant' ? 0.046 : 0.05) * vary(),
            h = r * (f === 'eggplant' ? 1.88 : f === 'pepper' ? 1.19 : 0.92)
          const center = at(end, up, -h)
          const color = produce.clone().lerp(green, ripe ? 0 : rng() ** 4 * 0.68)
          if (f === 'pepper') {
            for (let m = 0; m < 4; m++)
              bead(at(center, radial((m * PI) / 2), r * 0.41), up, r * 0.71, h, color, 10, 7)
          } else bead(center, up, r, h, color, 13, 9)
          for (let m = 0; m < 5; m++) leaf(end, radial(m * turn), r * 0.77, 0.009, -r * 0.28, r * 0.11)
        }
      } else {
        const h = { soy: 0.036, pea: 0.06, bean: 0.103, lentil: 0.021, chickpea: 0.029 }[f]
        const axis = at(up, d, -0.42).normalize()
        const r = f === 'bean' ? 0.011 : f === 'chickpea' ? 0.022 : 0.014
        bead(at(stalk, axis, -h), axis, r, h, produce, 7, 6)
        if (f === 'soy' || f === 'pea')
          for (let k = 0; k < 3; k++)
            bead(at(stalk, axis, -h * (0.49 + 0.52 * k)), axis, r * 1.12, r * 1.12, produce)
      }
    }
    if (canola && !young)
      for (let j = 0; j < 9; j++) {
        const node = at(top, radial(j * turn), 0.032, 0.005 * j)
        tube(top, node, 0.002, 0.001, green, 4)
        bud(node, up, 0.027, produce, 4)
      }
  }
  function vine(i) {
    const a = phase + i * turn,
      d = radial(a),
      berry = f === 'strawberry',
      bush = f === 'courgette'
    const runner = at(origin, d, (berry || bush ? 0.08 : w * 0.71) * vary(0.14), 0.035)
    tube(origin, runner, 0.022, 0.012, green)
    const n = bush || berry ? 1 : 4
    for (let j = 0; j < n; j++) {
      const root = origin.clone().lerp(runner, (j + 1) / n)
      const angle = a + (j % 2 ? -1 : 1) * 0.92
      const tip = at(
        root,
        radial(angle),
        berry || bush ? 0.52 * vary() : 0.19,
        (0.79 - (berry || bush ? i / count : j / n) * 0.47) * vary(0.16),
      )
      tube(root, tip, berry ? 0.009 : 0.016, 0.008, green)
      if (berry) {
        for (const k of [-1, 0, 1])
          leaf(tip, radial(angle + k * 1.27), 0.241, 0.131, 0.069, 0.074, {
            shape: 0.43,
            flare: 0.45,
            ripple: 0.23,
          })
      } else {
        const segments = f === 'watermelon' ? 7 : 5
        for (let k = 0; k < segments; k++) {
          const t = k - (segments - 1) / 2
          leaf(
            tip,
            radial(angle + t * 0.57),
            (0.34 - 0.052 * Math.abs(t)) * vary(),
            f === 'watermelon' ? 0.054 : 0.116,
            -0.145,
            0.102,
            { flare: 0.12, ripple: 0.19, fold: 0.32 },
          )
        }
      }
    }
    if (young || i % 2) return
    if (berry) {
      const node = at(runner, d, 0.49, 0.29 * vary())
      tube(runner, node, 0.007, 0.005, green)
      if (i % 6 === 2) {
        bud(node, up, 0.091, new Color('#fff7ea'))
        return
      }
      const center = at(node, up, -0.078)
      bead(center, up, 0.067, 0.085, produce, 12, 7)
      bead(at(center, up, 0.028), up, 0.074, 0.057, produce, 12, 6)
      for (let j = 0; j < 35; j++) {
        const t = (j / 35 - 0.5) * 1.56
        bead(
          at(center, radial(j * turn), (t > 0.04 ? 0.075 : 0.067) * Math.sqrt(1 - t * t), 0.085 * t),
          up,
          0.004,
          0.006,
          new Color('#ffe38e'),
          4,
          3,
        )
      }
      for (let k = 0; k < 6; k++) leaf(node, radial(k * turn), 0.058, 0.013, -0.02, 0.012)
    } else if (bush || f === 'cucumber') {
      const base = bush ? runner : runner.clone().multiplyScalar(0.74)
      const axis = at(d, up, bush ? 0.54 : 0.13).normalize(),
        h = bush ? 0.24 : 0.26
      const center = at(base, axis, h, 0.035)
      bead(center, axis, bush ? 0.075 : 0.059, h, produce, 12, 9)
      if (bush) bud(at(center, axis, h), axis, 0.079, new Color('#ffb22e'))
    } else {
      const pumpkin = f === 'pumpkin',
        r = (pumpkin ? 0.25 : 0.26) * vary()
      const center = at(runner, d, -0.23, r - 0.032)
      tube(runner, at(center, d, 0.08, r * 0.76), 0.017, 0.009, green)
      if (pumpkin) {
        for (let k = 0; k < 11; k++)
          bead(
            at(center, radial((k * 2 * PI) / 11), r * 0.68),
            up,
            r * 0.55,
            r,
            shade(produce, vary(0.19)),
            10,
            8,
          )
        tube(at(center, up, r * 0.57), at(center, d, 0.05, r * 1.29), 0.038, 0.018, new Color('#8e7a33'))
      } else {
        bead(center, d, r, r * 1.49, produce, 15, 10)
        const dir = frame(d)
        for (let j = 0; j < 10; j++) {
          let last
          for (let k = 0; k <= 12; k++) {
            const t = (k * PI) / 12
            const next = at(
              at(center, d, cos(t) * 1.48 * r),
              dir(j * PI * 0.2 + 0.043 * sin(k * 4)),
              sin(t) * r * 0.984,
            )
            if (last) tube(last, next, r * 0.044, r * 0.04, shade(produce, 0.41), 4)
            last = next
          }
        }
      }
    }
  }
  function rosette(i) {
    const a = phase + i * turn,
      d = radial(a),
      t = (i + 0.5) / count
    if (f === 'cabbage' || f === 'lettuce') {
      const head = f === 'cabbage'
      const colour = green.clone().lerp(produce, t * 0.9)
      const base = at(origin, d, head ? 0.23 * t : 0.04, 0.035 + 0.14 * t)
      const length = head ? 0.91 - 1.14 * t : 0.71 * (1 - t * 0.91)
      leaf(
        base,
        d,
        length,
        (head ? 0.39 : 0.275) * (1 - 0.4 * t),
        (0.13 + 0.67 * Math.sqrt(t)) * vary(0.1),
        head ? -0.17 * sin(PI * t) : 0.076,
        {
          ripple: head ? 0.115 : 0.34,
          shape: 0.46,
          fold: head ? 0.4 : 0.35,
          flare: 0.71,
          rows: 15,
          cols: 10,
          phase: a,
        },
        colour,
      )
      if (head && i === 0) bead(at(origin, up, 0.467), up, 0.4, 0.423, shade(produce, 0.88), 18, 12)
      return
    }
    if (f === 'onion' || f === 'leek') {
      const leek = f === 'leek'
      if (!i) {
        if (leek) tube(origin, at(origin, up, 0.43), 0.046, 0.038, produce, 11)
        else bead(at(origin, up, 0.054), up, 0.105, 0.095, produce, 14, 10)
      }
      const base = at(origin, d, 0.025, leek ? 0.27 + t * 0.15 : 0.118)
      const end = at(
        base,
        leek ? radial(phase + PI * i + 0.12 * sin(i)) : d,
        w * 0.89 * t,
        (leek ? 0.55 : 0.8) * vary(0.09) - 0.56 * t * t,
      )
      if (leek)
        leaf(
          base,
          radial(1.46 + PI * i + 0.32 * sin(i) + 0.12 * cos(phase)),
          w * 0.92 * t,
          0.045,
          end.y - base.y,
          0.149,
          { shape: 0.33, fold: 0.63 },
        )
      else {
        let prev = base
        for (let k = 1; k <= 9; k++) {
          const next = base.clone().lerp(end, k / 9)
          next.y += 0.214 * t * sin((PI * k) / 9)
          tube(prev, next, 0.017 * (1 - (k - 1) / 10), 0.017 * (1 - k / 10), green, 7)
          prev = next
        }
      }
      return
    }
    const carrot = f === 'carrot',
      beet = f === 'beet'
    if (!i)
      bead(at(origin, up, 0.024), up, carrot ? 0.042 : 0.145, carrot ? 0.064 : 0.133, produce, 12, 8)
    const base = at(origin, up, carrot ? 0.06 : 0.132)
    const node = at(base, d, w * 0.48 * t, 0.32 - 0.18 * t)
    const vein = beet ? produce : green
    tube(base, node, 0.012, 0.009, vein)
    const end = at(node, d, w * 0.48 * t, 0.5 - 0.31 * t)
    tube(node, end, 0.01, 0.001, vein)
    if (carrot) {
      for (let j = 0; j < 8; j++) {
        const root = node.clone().lerp(end, j / 8)
        for (const sign of [-1, 1])
          compound(root, a + sign * 1.04, 0.145 * (1 - j / 11), 4, 0.022, false)
      }
    } else {
      leaf(node, d, w * 0.48 * t, beet ? 0.145 : 0.104, end.y - node.y, 0.032, {
        shape: 0.56,
        flare: 0.52,
        ripple: 0.25,
        rows: 12,
        cols: 6,
      })
      if (!beet)
        for (let j = 0; j < 3; j++)
          for (const sign of [-1, 1])
            leaf(node.clone().lerp(end, j * 0.18), radial(a + sign * 0.94), 0.114, 0.051, 0.083, 0.04)
    }
  }
  for (let i = 0; i < count; i++) {
    if (['wheat', 'barley', 'oats', 'rye', 'millet', 'sorghum', 'rice', 'maize'].includes(f))
      grain(i, f === 'maize')
    else if (f === 'sunflower') sunflower(i)
    else if (['pumpkin', 'watermelon', 'cucumber', 'courgette', 'strawberry'].includes(f)) vine(i)
    else if (['carrot', 'beet', 'leek', 'onion', 'cabbage', 'lettuce', 'radish'].includes(f)) rosette(i)
    else branch(i)
  }
  return count
}

export function growCrop(p, batch, rng) {
  const s = cropCover[p.species]
  const leaves = draw(surfaces(batch, p), p, s, rng)
  const foliage = batch.geometry()
  const position = foliage.attributes.position
  const width = p.spread / s.spread
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) * (p.variant === 'young' ? 0.69 : 1)
    position.setXYZ(i, position.getX(i) * width + p.lean * y, y, position.getZ(i) * width)
  }
  foliage.computeVertexNormals()
  return { foliage, leaves }
}

// Project tapered stems and folded blades onto a transparent atlas tile.
// The tile footprint is fixed to the profile so spread remains a geometry edit.
export function paintCrop({ stroke }, p, s, rng) {
  const scale = 0.47 / s.spread
  const height = p.variant === 'young' ? 0.66 : 0.956
  function tube(a, b, r, t, c) {
    const colour = c
      .clone()
      .convertLinearToSRGB()
      .toArray()
      .map((v) => 255 * v)
    stroke(
      0.5 + a.x * scale,
      0.024 + a.y * height,
      0.5 + b.x * scale,
      0.024 + b.y * height,
      r * scale,
      t * scale,
      colour,
    )
  }
  function bead(center, axis, r, h, c) {
    const length = Math.max(0, h - r)
    tube(at(center, axis, -length), at(center, axis, length), r, r, c)
  }
  function blade(base, axis, d, length, width, rise, arch, c, { shape = 0.72, flare = 0 }) {
    let prev = base,
      r = 0
    for (let i = 1; i <= 7; i++) {
      const t = i / 7
      const next = at(at(base, d, length * t), axis, rise * t + arch * 4 * t * (1 - t))
      const radius = width * sin(t * PI) ** shape * (1 + flare * (t - 0.5))
      tube(prev, next, r, radius, shade(c, 0.75 + t * 0.44))
      prev = next
      r = radius
    }
  }
  draw({ tube, bead, blade }, p, s, rng)
}
