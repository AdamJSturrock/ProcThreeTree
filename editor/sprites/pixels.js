import { stylise } from './styles.js'

// WebGL returns bottom-up pixels. Resolve the supersamples in linear light,
// preserving fractional leaf coverage in a straight-alpha PNG.
const linear = Array.from({ length: 256 }, (_, i) =>
  i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4,
)
const encode = (v) =>
  Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)))

// Source and destination are integer multiples. Every output pixel has the
// same kernel. Taps outside the transparent canvas contribute zero.
function kernel(filter, ss) {
  if (ss === 1 || filter === 'nearest') return { start: Math.floor(ss / 2), weights: [1] }
  const sinc = (x) => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x))
  const radius = { area: 0.5, bilinear: 1, bicubic: 2, lanczos: 3 }[filter]
  const start = Math.ceil((ss - 1) / 2 - radius * ss)
  const weights = Array.from({ length: ss - 2 * start }, (_, i) => {
    const x = Math.abs((i + start + 0.5) / ss - 0.5)
    if (filter === 'area') return 1
    if (filter === 'bilinear') return 1 - x
    if (filter === 'bicubic')
      return x < 1 ? 1.5 * x ** 3 - 2.5 * x * x + 1 : -0.5 * x ** 3 + 2.5 * x * x - 4 * x + 2
    return sinc(x) * sinc(x / 3)
  })
  const sum = weights.reduce((a, b) => a + b, 0)
  return { start, weights: weights.map((v) => v / sum) }
}

export function resolveColour(raw, width, height, ss, options) {
  const { filter = 'area', particles } = options
  const { start, weights } = kernel(filter, ss)
  const out = new Uint8Array(width * height * 4)
  const stride = width * ss,
    rows = height * ss
  // Keep only a sliding window of horizontally resolved rows. The cost of
  // Lanczos is linear in the kernel diameter, not its area.
  const cache = Array.from({ length: weights.length }, () => new Float32Array(width * 4))
  const sums = new Float32Array(width * 4)
  let last = -1
  for (let y = 0; y < height; y++) {
    sums.fill(0)
    for (let t = 0; t < weights.length; t++) {
      const sy = y * ss + start + t
      if (sy < 0 || sy >= rows) continue
      const row = cache[sy % cache.length]
      if (sy > last) {
        const offset = (rows - 1 - sy) * stride
        for (let x = 0, k = 0; x < width; x++, k += 4) {
          let r = 0,
            g = 0,
            b = 0,
            a = 0
          const first = x * ss + start
          for (let j = Math.max(0, -first); j < weights.length && first + j < stride; j++) {
            const i = 4 * (offset + first + j)
            if (!raw[i + 3]) continue
            const weight = weights[j]
            r += linear[raw[i]] * weight
            g += linear[raw[i + 1]] * weight
            b += linear[raw[i + 2]] * weight
            a += raw[i + 3] * weight
          }
          row[k] = r
          row[k + 1] = g
          row[k + 2] = b
          row[k + 3] = a
        }
        last = sy
      }
      for (let k = 0; k < sums.length; k++) sums[k] += row[k] * weights[t]
    }
    for (let x = 0, k = 0, i = y * width * 4; x < width; x++, k += 4, i += 4) {
      const a = sums[k + 3]
      if (a < 0.5) continue
      const fade = particles
        ? Math.min(
            1,
            Math.min(x, y, width - 1 - x, height - 1 - y) / Math.max(1, Math.min(width, height) * 0.025),
          )
        : 1
      const scale = 255 / a
      out[i] = encode(sums[k] * scale)
      out[i + 1] = encode(sums[k + 1] * scale)
      out[i + 2] = encode(sums[k + 2] * scale)
      out[i + 3] = Math.round(Math.min(255, a) * fade)
    }
  }
  return stylise(out, width, height, options)
}

export function resolveMaps(base, nd, info, far, width, height, ss) {
  const n = width * ss
  const [albedo, normal, depth, mask] = Array.from(
    { length: 4 },
    () => new Uint8Array(width * height * 4),
  )
  for (let y = 0, k = 0; y < height; y++)
    for (let x = 0; x < width; x++, k += 4) {
      let count = 0,
        r = 0,
        g = 0,
        b = 0,
        nx = 0,
        ny = 0,
        nz = 0,
        front = 0,
        back = 0,
        ao = 0,
        leaf = 0,
        rough = 0
      for (let j = 0; j < ss; j++) {
        let i = ((height * ss - 1 - y * ss - j) * n + x * ss) * 4
        for (let u = 0; u < ss; u++, i += 4) {
          if (!base[i + 3]) continue
          count++
          r += linear[base[i]]
          g += linear[base[i + 1]]
          b += linear[base[i + 2]]
          nx += nd[i] - 127.5
          ny += nd[i + 1] - 127.5
          nz += nd[i + 2] - 127.5
          front += nd[i + 3]
          back += far[i + 3]
          leaf += info[i]
          rough += info[i + 1]
          ao += info[i + 2]
        }
      }
      normal[k + 3] = depth[k + 3] = mask[k + 3] = 255
      normal[k] = normal[k + 1] = 128
      normal[k + 2] = 255
      if (!count) continue
      const coverage = count / (ss * ss)
      albedo[k] = encode(r / count)
      albedo[k + 1] = encode(g / count)
      albedo[k + 2] = encode(b / count)
      albedo[k + 3] = Math.round(255 * coverage)
      const scale = 127.5 / Math.max(0.001, Math.hypot(nx, ny, nz))
      normal[k] = Math.round(127.5 + nx * scale)
      normal[k + 1] = Math.round(127.5 + ny * scale)
      normal[k + 2] = Math.round(127.5 + nz * scale)
      depth[k] = Math.round(front / count)
      depth[k + 1] = Math.round(Math.min(front, back) / count)
      depth[k + 2] = Math.round(ao / count)
      mask[k] = Math.round(255 * coverage)
      mask[k + 1] = Math.round(leaf / count)
      mask[k + 2] = Math.round(rough / count)
    }
  return { albedo, normal, depth, mask }
}
