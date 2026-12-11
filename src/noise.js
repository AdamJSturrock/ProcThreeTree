import { random } from './rules.js'
const { floor } = Math
const smooth = (x) => x * x * (3 - 2 * x)
const mix = (a, b, k) => a + (b - a) * k
export function noiseSource(seed) {
  const rng = random(seed),
    data = Float32Array.from({ length: 65536 }, rng)
  function cells(u, v, w, h) {
    const x = u * w,
      y = v * h,
      ix = floor(x),
      iy = floor(y)
    let first = 8,
      second = 8
    for (let j = iy - 1; j <= iy + 1; j++)
      for (let i = ix - 1; i <= ix + 1; i++) {
        const k = (((j % h) + h) % h) * 256 + (((i % w) + w) % w)
        const dx = i + data[k] - x,
          dy = j + data[(k + 8117) & 65535] - y,
          d = dx * dx + dy * dy
        if (d < first) {
          second = first
          first = d
        } else if (d < second) second = d
      }
    return Math.sqrt(second) - Math.sqrt(first)
  }
  function noise(u, v, w, h) {
    const x = u * w,
      y = v * h,
      i = floor(x),
      j = floor(y),
      a = smooth(x - i),
      b = smooth(y - j)
    const l = ((i % w) + w) % w,
      r = (l + 1) % w,
      d = (((j % h) + h) % h) * 256,
      t = ((((j + 1) % h) + h) % h) * 256
    return mix(mix(data[d + l], data[d + r], a), mix(data[t + l], data[t + r], a), b)
  }
  return { noise, cells }
}
