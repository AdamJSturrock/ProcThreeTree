// Triangle order is independent of the generator's indexed drawing order.
// Keep the original vertex IDs for interpolation and for foliage alpha tests.
export function traceInput(tree) {
  return tree.children.map(({ geometry: g }) => {
    const { position, normal, uv, color, joint } = g.attributes
    return {
      position: position.array,
      normal: normal.array,
      uv: uv.array,
      color: color.array,
      joint: joint?.array,
      index: g.index.array,
    }
  })
}

const row = 2048 * 4
const padded = (n) => Math.ceil(n / row) * row
export function buildBVH(parts) {
  const triangles = (parts[0].index.length + parts[1].index.length) / 3
  const vertices = (parts[0].position.length + parts[1].position.length) / 3
  const bark = parts[0].position.length / 3
  // Hard limit also keeps every integer in the packed leaf header exact.
  if (triangles > 1500000 || vertices > 2000000)
    throw Error('Reduce mesh detail or leaf density for path tracing.')
  const attributes = new Float32Array(padded(vertices * 8 + bark * 4))
  const bounds = new Float32Array(triangles * 6)
  const order = new Uint32Array(triangles)
  let start = 0,
    id = 0
  for (const { position, normal, uv, color, joint, index } of parts) {
    for (let i = 0; i < position.length / 3; i++) {
      const offset = 8 * (start + i)
      let x = normal[3 * i],
        y = normal[3 * i + 1],
        z = normal[3 * i + 2]
      const inv = 1 / (Math.abs(x) + Math.abs(y) + Math.abs(z) || 1)
      x *= inv
      y *= inv
      attributes[offset] = uv[2 * i]
      attributes[offset + 1] = uv[2 * i + 1]
      attributes[offset + 2] = z < 0 ? (1 - Math.abs(y)) * (x < 0 ? -1 : 1) : x
      attributes[offset + 3] = z < 0 ? (1 - Math.abs(x)) * (y < 0 ? -1 : 1) : y
      for (let k = 0; k < 3; k++) attributes[offset + 4 + k] = color[3 * i + k]
      if (joint) {
        attributes[offset + 7] = joint[3 * i + 2]
        const extra = 8 * vertices + 4 * i
        attributes[extra] = joint[3 * i]
        attributes[extra + 1] = joint[3 * i + 1]
      }
    }
    start += position.length / 3
    for (let i = 0; i < index.length; i += 3, id++) {
      order[id] = id
      for (let k = 0; k < 3; k++) {
        const a = position[3 * index[i] + k],
          b = position[3 * index[i + 1] + k],
          c = position[3 * index[i + 2] + k]
        bounds[6 * id + k] = Math.min(a, b, c)
        bounds[6 * id + 3 + k] = Math.max(a, b, c)
      }
    }
  }
  // Depth-first nodes have a forward escape address. A missed box skips
  // its entire subtree, without a per-fragment stack or a fixed depth limit.
  let nodes = new Float32Array(Math.max(32, triangles * 8)),
    cursor = 0
  function split(first, end, depth) {
    if (cursor * 8 === nodes.length) {
      const old = nodes
      nodes = new Float32Array(old.length * 2)
      nodes.set(old)
    }
    const offset = 8 * cursor++
    let x = Infinity,
      y = Infinity,
      z = Infinity,
      X = -Infinity,
      Y = -Infinity,
      Z = -Infinity
    for (let i = first; i < end; i++) {
      const j = order[i] * 6
      x = Math.min(x, bounds[j])
      y = Math.min(y, bounds[j + 1])
      z = Math.min(z, bounds[j + 2])
      X = Math.max(X, bounds[j + 3])
      Y = Math.max(Y, bounds[j + 4])
      Z = Math.max(Z, bounds[j + 5])
    }
    nodes[offset] = x
    nodes[offset + 1] = y
    nodes[offset + 2] = z
    nodes[offset + 4] = X
    nodes[offset + 5] = Y
    nodes[offset + 6] = Z
    if (end - first <= 5) nodes[offset + 7] = first * 8 + end - first
    else {
      const axis = X - x > Y - y ? (X - x > Z - z ? 0 : 2) : Y - y > Z - z ? 1 : 2
      const plane = nodes[offset + axis] + nodes[offset + axis + 4]
      let mid = first
      for (let i = first; i < end; i++) {
        const j = order[i] * 6 + axis
        if (bounds[j] + bounds[j + 3] < plane) {
          const tmp = order[i]
          order[i] = order[mid]
          order[mid++] = tmp
        }
      }
      if (mid === first || mid === end || depth > 32) mid = (first + end) >>> 1
      split(first, mid, depth + 1)
      split(mid, end, depth + 1)
    }
    nodes[offset + 3] = cursor
  }
  split(0, triangles, 0)
  const boxes = new Float32Array(padded(cursor * 8))
  boxes.set(nodes.subarray(0, cursor * 8))
  const faces = new Float32Array(padded(triangles * 12))
  const boundary = parts[0].index.length
  for (let i = 0; i < triangles; i++) {
    const src = 3 * order[i],
      leaf = src >= boundary
    const { position, index } = parts[Number(leaf)]
    const first = leaf ? src - boundary : src
    for (let j = 0; j < 3; j++) {
      const v = index[first + j],
        dst = 12 * i + 4 * j
      for (let k = 0; k < 3; k++) faces[dst + k] = position[3 * v + k]
      faces[dst + 3] = v + (leaf ? bark : 0)
    }
  }
  return { boxes, faces, attributes, bark, vertices, nodeCount: cursor }
}
