import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import { inset, project, stoneField, clamp } from './field.js'

export function rockGeometry(p) {
  const n = p.detail === 'closeup' ? 96 : 44
  const count = 6 * (n + 1) ** 2
  const pos = new Float32Array(count * 3),
    color = new Float32Array(count * 3),
    uv = new Float32Array(count * 2)
  const index = new Uint16Array(36 * n * n)
  const { sample } = stoneField(p)
  const direction = new Vector3(),
    s = {},
    edges = new Map()
  let vertex = 0,
    offset = 0
  for (let face = 0; face < 6; face++) {
    for (let row = 0; row <= n; row++)
      for (let col = 0; col <= n; col++) {
        const u = (2 * col - n) / n,
          v = (2 * row - n) / n
        project(face, u, v, direction)
        sample(direction, s)
        const id = vertex++
        if (!col || !row || col === n || row === n) {
          const key = direction
            .toArray()
            .map((c) => Math.round(c * 1e6))
            .join()
          if (!edges.has(key)) edges.set(key, [])
          edges.get(key).push(id)
        }
        direction.multiplyScalar(s.radius).toArray(pos, id * 3)
        const shade =
          1 - 0.18 * s.cut - 0.08 * s.lip - 0.21 * s.pit - 0.28 * clamp(-direction.y * 1.42 - 0.43)
        color.fill(shade, id * 3, id * 3 + 3)
        uv[id * 2] = ((face % 3) + 0.5 + u * (0.5 - inset)) / 3
        uv[id * 2 + 1] = (Math.floor(face / 3) + 0.5 + v * (0.5 - inset)) / 2
        if (row && col) {
          const a = id - n - 2
          index[offset++] = a
          index[offset++] = a + 1
          index[offset++] = id
          index[offset++] = a
          index[offset++] = id
          index[offset++] = id - 1
        }
      }
  }
  const wood = new BufferGeometry()
  wood.setAttribute('position', new BufferAttribute(pos, 3))
  wood.setAttribute('color', new BufferAttribute(color, 3))
  wood.setAttribute('uv', new BufferAttribute(uv, 2))
  wood.setIndex(new BufferAttribute(index, 1))
  wood.computeBoundingBox()
  const size = wood.boundingBox.getSize(new Vector3()),
    center = wood.boundingBox.getCenter(new Vector3())
  wood.translate(-center.x, -wood.boundingBox.min.y, -center.z)
  wood.scale((p.height * p.width) / size.x, p.height / size.y, (p.height * p.depth) / size.z)
  wood.computeVertexNormals()
  // Split UVs only. Average the normals of two or three incident faces.
  const normals = wood.attributes.normal,
    total = new Vector3()
  for (const ids of edges.values()) {
    total.set(0, 0, 0)
    for (const id of ids) total.add(direction.fromBufferAttribute(normals, id))
    total.normalize()
    for (const id of ids) normals.setXYZ(id, total.x, total.y, total.z)
  }
  wood.lodGrids = Uint16Array.from(Array(6).fill([n, n, 2]).flat())
  return wood
}
