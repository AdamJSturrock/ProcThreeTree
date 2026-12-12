import { BufferAttribute } from 'three'

// One RGBA8 attribute per vertex. Keep the base grid even on detailed
// models because the lower LODs are reconstructed from those samples.
export function leafWind(g, leaves, p) {
  const pos = g.attributes.position
  if (!pos.count || g.hasAttribute('wind')) return
  const packed = new Uint8Array(pos.count * 4)
  const attr = new BufferAttribute(packed, 4, true)
  g.setAttribute('wind', attr)
  const stride = g.userData.bladeStride ?? pos.count / leaves
  if (!g.rigLinks?.length || !Number.isInteger(stride)) {
    // Crossed cards bend together, including vertices on intersecting planes.
    if (p.planes)
      for (let i = 0; i < pos.count; i++)
        attr.setXYZW(
          i,
          Math.max(0, Math.min(1, pos.getY(i) / p.height)),
          0.4,
          0.62,
          Math.min(1, p.height),
        )
    return
  }
  const width = stride === 294 ? 49 : stride === 873 ? 97 : 3
  const rows = stride / width
  const points = pos.array
  const distance = (a, b) =>
    Math.hypot(points[a] - points[b], points[a + 1] - points[b + 1], points[a + 2] - points[b + 2])
  function fill(start, end, id, detail) {
    const root = (id * stride + (width >> 1)) * 3
    const span = Math.max(0.0001, distance(root, root + (stride - width) * 3))
    const hash = Math.imul(id + 1, 0x9e3779b1) ^ Math.imul(p.seed, 0x27d4eb2d)
    const phase = hash >>> 24,
      flex = (hash >>> 12) & 255,
      size = Math.min(255, Math.round(span * 255))
    for (let i = start; i < end; i++) {
      const weight = detail
        ? Math.min(1, distance(root, i * 3) / span)
        : Math.floor((i - start) / width) / (rows - 1)
      const j = i * 4
      packed[j] = Math.round(weight * 255)
      packed[j + 1] = phase
      packed[j + 2] = flex
      packed[j + 3] = size
    }
  }
  for (let id = 0; id < leaves; id++) fill(id * stride, (id + 1) * stride, id, false)
  const detail = g.rigDetails
  for (let i = 0; i < (detail?.length ?? 0); i += 2)
    fill(detail[i], detail[i + 2] ?? pos.count, detail[i + 1], true)
}
