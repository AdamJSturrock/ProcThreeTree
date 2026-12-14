// Fixed ramps include foliage, bark, flowers and highlights. Adaptive learns
// one palette from the reference pose, then reuses it for every animation cell.
const palettes = {
  grove:
    '182829 263e35 36533d 486c41 638346 85a552 b0c25a e0dc81 392837 614138 915537 b57e50 d7aa72 f1d69f fff3d3 b45446',
  dusk: '191936 312553 473170 5c4a8b 7a609b 8a86bc a1bbca caf3dd 482749 703559 9e4363 c85561 ea775f f8a56e fcd690 fff4c9',
  frost:
    '151e32 213451 2e5064 366d7b 539290 7eb7ad abd8c2 d9f4d8 39293f 58415d 725478 9f7790 b094a6 d3baca d5e2ff f3fcff',
}
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const threshold = (x, y) => (bayer[(x & 3) + 4 * (y & 3)] - 7.5) / 16
const byte = (v) => Math.max(0, Math.min(255, Math.round(v)))
const light = (r, g, b) => 0.26 * r + 0.62 * g + 0.12 * b
const hex = (value) => [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16))

// Median cut with population-weighted RGB variance. Quantising the histogram
// first bounds work for large source images with many thousands of colours.
function adaptive(data, count) {
  const bins = new Map()
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 72) continue
    const key = (data[i] >> 3) * 1024 + (data[i + 1] >> 3) * 32 + (data[i + 2] >> 3)
    if (!bins.has(key)) bins.set(key, [0, 0, 0, 0])
    const bin = bins.get(key)
    for (let c = 0; c < 3; c++) bin[c] += data[i + c]
    bin[3]++
  }
  if (!bins.size) return [[0, 0, 0]]
  const values = [...bins.values()].map(([r, g, b, n]) => [r / n, g / n, b / n, Math.sqrt(n)])
  function box(entries) {
    const n = entries.reduce((a, p) => a + p[3], 0)
    const mean = [0, 1, 2].map((c) => entries.reduce((a, p) => a + p[c] * p[3], 0) / n)
    const variance = mean.map((m, c) => entries.reduce((a, p) => a + (p[c] - m) ** 2 * p[3], 0))
    const score = entries.length > 1 ? Math.max(...variance) : 0
    return { entries, n, mean, score, axis: variance.indexOf(score) }
  }
  const boxes = [box(values)]
  while (boxes.length < count) {
    boxes.sort((a, b) => b.score - a.score)
    if (!boxes[0].score) break
    const { entries, n, axis } = boxes.shift()
    entries.sort((a, b) => a[axis] - b[axis])
    let weight = 0,
      i = 0
    while (weight < n / 2 && i < entries.length - 1) weight += entries[i++][3]
    boxes.push(box(entries.slice(0, i)), box(entries.slice(i)))
  }
  return boxes
    .map(({ mean }) => {
      const l = light(...mean)
      return mean.map((c) => byte(l + (c - l) * 1.22 + (l - 100) * 0.1))
    })
    .sort((a, b) => light(...a) - light(...b))
}

function pixelArt(data, w, h, options) {
  const { palette = 'auto', colours = 16, dither = 0, outline = false } = options
  const ramp = (options.swatches ??=
    palette === 'auto' ? adaptive(data, colours) : palettes[palette].split(' ').map(hex))
  const lookup = new Int16Array(32768)
  function nearest(r, g, b) {
    const key = (r >> 3) * 1024 + (g >> 3) * 32 + (b >> 3)
    if (lookup[key]) return ramp[lookup[key] - 1]
    // Always match the centre of the same bin, independent of scan order.
    r = (r & 248) + 4
    g = (g & 248) + 4
    b = (b & 248) + 4
    let best = 0,
      distance = Infinity
    for (let i = 0; i < ramp.length; i++) {
      const [x, y, z] = ramp[i]
      const d = 3 * (r - x) ** 2 + 4 * (g - y) ** 2 + 2 * (b - z) ** 2
      if (d < distance) {
        distance = d
        best = i
      }
    }
    lookup[key] = best + 1
    return ramp[best]
  }
  const out = new Uint8Array(data.length)
  // Exclude isolated flakes and falling leaves from the silhouette stroke.
  function connected(i) {
    return (
      data[i + 3] > 110 &&
      (data[i - 1] > 100 || data[i + 7] > 100 || data[i - 4 * w + 3] > 100 || data[i + 4 * w + 3] > 100)
    )
  }
  for (let y = 0, k = 0; y < h; y++)
    for (let x = 0; x < w; x++, k += 4) {
      const bias = (threshold(x, y) * dither) / 100
      const solid = data[k + 3] >= 88 + bias * 75
      const edge =
        !solid &&
        outline &&
        x > 0 &&
        x < w - 1 &&
        y > 0 &&
        y < h - 1 &&
        (connected(k - 4) || connected(k + 4) || connected(k - 4 * w) || connected(k + 4 * w))
      if (!solid && !edge) continue
      const offset = bias * 50
      const c = edge
        ? ramp[0]
        : nearest(byte(data[k] + offset), byte(data[k + 1] + offset), byte(data[k + 2] + offset))
      out[k] = c[0]
      out[k + 1] = c[1]
      out[k + 2] = c[2]
      out[k + 3] = 255
    }
  return out
}

export function stylise(data, w, h, options) {
  if (options.style === 'pixel') return pixelArt(data, w, h, options)
  if (options.style === 'ink' || options.style === 'cel') {
    const ink = options.style === 'ink'
    for (let y = 0, k = 0; y < h; y++)
      for (let x = 0; x < w; x++, k += 4) {
        if (!data[k + 3]) continue
        const l = light(data[k], data[k + 1], data[k + 2])
        const edge =
          x > 0 &&
          x < w - 1 &&
          y > 0 &&
          y < h - 1 &&
          Math.min(data[k - 1], data[k + 7], data[k - 4 * w + 3], data[k + 4 * w + 3]) < 50
        if (ink) {
          const v = edge || l + threshold(x, y) * 50 < 74 ? 0 : l < 135 ? 0.27 : l < 185 ? 0.73 : 1
          data[k] = 28 + 218 * v
          data[k + 1] = 36 + 198 * v
          data[k + 2] = 42 + 161 * v
        } else {
          const level = edge ? 28 : l < 55 ? 45 : l < 95 ? 82 : l < 145 ? 130 : l < 202 ? 181 : 230
          for (let i = 0; i < 3; i++) data[k + i] = byte(level + 1.4 * (data[k + i] - l))
        }
      }
  }
  return data
}

export function expandBlocks(data, width, height, step) {
  if (step === 1) return data
  const out = new Uint8Array(width * height * step * step * 4)
  const src = new Uint32Array(data.buffer, data.byteOffset, data.length / 4)
  const dst = new Uint32Array(out.buffer)
  const stride = width * step
  for (let y = 0; y < height; y++) {
    const start = y * step * stride
    for (let x = 0; x < width; x++)
      dst.fill(src[y * width + x], start + x * step, start + (x + 1) * step)
    for (let j = 1; j < step; j++) dst.copyWithin(start + j * stride, start, start + stride)
  }
  return out
}
