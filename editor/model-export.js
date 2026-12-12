import { BufferAttribute, BufferGeometry, Color, Mesh, Vector3 } from 'three'

// Card anchors are retained for LOD generation, even when the base draw
// replaces them with 3D surfaces. Exclude loose vertices from model files.
export function visibleGeometry(source, faces = source.index.array) {
  const g = new BufferGeometry()
  const attrs = Object.entries(source.attributes).filter(([key]) => key !== 'joint')
  if (!source.userData.refinedCards && faces === source.index.array) {
    for (const [key, a] of attrs) g.setAttribute(key, a)
    return g.setIndex(source.index)
  }
  const ids = new Uint32Array(source.attributes.position.count)
  const index = faces
  let count = 0
  for (const i of index) if (!ids[i]) ids[i] = ++count
  for (const [key, a] of attrs) {
    const n = a.itemSize
    const out = new a.array.constructor(count * n)
    for (let i = 0; i < ids.length; i++)
      if (ids[i]) for (let k = 0; k < n; k++) out[(ids[i] - 1) * n + k] = a.array[i * n + k]
    g.setAttribute(key, new BufferAttribute(out, n, a.normalized))
  }
  const Index = count < 65535 ? Uint16Array : Uint32Array
  return g.setIndex(
    new BufferAttribute(
      Index.from(index, (i) => ids[i] - 1),
      1,
    ),
  )
}

// MTL readers frequently discard OBJ vertex colours. Bake a tint per
// connected surface (petal, needle, stem, fruit) in the fourth quadrant.
// The three original cutouts remain valid at every lower mesh level.
function tintIslands(g, whole = false) {
  const { uv, color } = g.attributes
  const parent = Uint32Array.from({ length: uv.count }, (_, i) => i)
  function root(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  const solid = (i) => whole || (uv.getX(i) > 0.5 && uv.getY(i) > 0.5)
  const idx = g.index.array
  for (let j = 0; j < idx.length; j += 3) {
    const i = idx[j]
    if (!solid(i)) continue
    const r = root(i)
    parent[root(idx[j + 1])] = r
    parent[root(idx[j + 2])] = r
  }
  const sums = new Float32Array(uv.count * 4)
  for (let i = 0; i < uv.count; i++)
    if (solid(i)) {
      const k = 4 * root(i)
      sums[k] += color.getX(i)
      sums[k + 1] += color.getY(i)
      sums[k + 2] += color.getZ(i)
      sums[k + 3]++
    }
  const palettes = [[], [], [], []]
  const slots = new Int8Array(uv.count).fill(-1)
  const rgb = new Color()
  const origin = whole ? 0 : 0.5,
    tile = whole ? 0.5 : 0.25
  for (let i = 0; i < uv.count; i++)
    if (solid(i)) {
      const r = root(i),
        u = (uv.getX(i) - origin) / tile,
        v = (uv.getY(i) - origin) / tile
      const x = Math.floor(u),
        y = Math.floor(v)
      const palette = palettes[x + 2 * y]
      if (slots[r] === -1) {
        rgb
          .fromArray(sums, r * 4)
          .multiplyScalar(1 / sums[r * 4 + 3])
          .convertLinearToSRGB()
        const swatch = [rgb.r, rgb.g, rgb.b].map((c) => Math.min(1, c))
        let best = Infinity,
          slot = 0
        for (let k = 0; k < palette.length; k++) {
          const c = palette[k]
          const err = (c[0] - swatch[0]) ** 2 + (c[1] - swatch[1]) ** 2 + (c[2] - swatch[2]) ** 2
          if (err < best) {
            best = err
            slot = k
          }
        }
        if (best > 0.004 && palette.length < 16) slot = palette.push(swatch) - 1
        slots[r] = slot
      }
      const slot = slots[r]
      uv.setXY(
        i,
        origin + tile * (x + ((slot % 4) + u - x) / 4),
        origin + tile * (y + ((slot >> 2) + v - y) / 4),
      )
      color.setXYZ(i, 1, 1, 1)
    }
  return palettes
}

function tintedImage(image, palettes, albedo, whole) {
  const { data, width: n } = image
  const out = data.slice()
  const size = n / (whole ? 8 : 16)
  const origin = whole ? 0 : n / 2
  for (const [panel, palette] of palettes.entries()) {
    const px = origin + (panel % 2) * size * 4,
      py = origin + (panel >> 1) * size * 4
    for (const [slot, c] of palette.entries()) {
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const a = ((py + y * 4 + 2) * n + px + x * 4 + 2) * 4
          const b = ((py + (slot >> 2) * size + y) * n + px + (slot % 4) * size + x) * 4
          for (let k = 0; k < 3; k++) out[b + k] = Math.round(data[a + k] * (albedo ? c[k] : 1))
        }
    }
  }
  return { data: out, width: n, height: n }
}

export function objSnapshot(tree) {
  const leaf = tree.children[1].geometry
  const whole = tree.recipe.asset === 'nature'
  if (!whole && !leaf.userData.refinedCards && !leaf.userData.bloomFocus && !leaf.userData.frondFocus)
    return tree
  const children = tree.children.map((m) => {
    const mesh = new Mesh(visibleGeometry(m.geometry), m.material)
    mesh.name = m.name
    return mesh
  })
  const g = children[1].geometry
  if (g.attributes.uv === leaf.attributes.uv) {
    for (const key of ['color', 'uv']) g.setAttribute(key, g.attributes[key].clone())
  }
  const palettes = tintIslands(g, whole)
  const maps = { ...tree.maps, leaf: {} }
  for (const [name, map] of Object.entries(tree.maps.leaf)) {
    maps.leaf[name] = { image: tintedImage(map.image, palettes, name === 'albedo', whole) }
  }
  return { recipe: tree.recipe, children, maps }
}

// Grids can converge to a point at a tip or pole. Drop collapsed faces
// before budgeting so they can't introduce zero-length normals in Studio.
export function surfaceIndices(geometry) {
  const p = geometry.attributes.position
  const input = geometry.index.array
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  let out,
    used = 0
  for (let i = 0; i < input.length; i += 3) {
    a.fromBufferAttribute(p, input[i])
    b.fromBufferAttribute(p, input[i + 1]).sub(a)
    c.fromBufferAttribute(p, input[i + 2]).sub(a)
    if (b.cross(c).lengthSq() === 0) {
      out ??= input.slice()
      continue
    }
    if (out) {
      out[used] = input[i]
      out[used + 1] = input[i + 1]
      out[used + 2] = input[i + 2]
    }
    used += 3
  }
  return out ? out.subarray(0, used) : input
}

// Normal maps need a tangent basis even on the narrow UV strips at leaf tips.
export function tangentSpace(geometry) {
  geometry.normalizeNormals()
  geometry.computeTangents()
  const { normal, tangent } = geometry.attributes
  const n = new Vector3(),
    t = new Vector3()
  for (let i = 0; i < normal.count; i++) {
    n.fromBufferAttribute(normal, i)
    t.fromBufferAttribute(tangent, i)
    if (t.lengthSq() < 0.99 || Math.abs(t.dot(n)) > 0.0001) {
      if (Math.abs(n.x) < 0.9) t.set(1, 0, 0)
      else t.set(0, 1, 0)
      t.addScaledVector(n, -t.dot(n)).normalize()
      tangent.setXYZ(i, t.x, t.y, t.z)
    }
  }
}

// glTF COLOR_0 has a [0, 1] range. TreeGen uses brighter tints for new growth.
// Compact meshes already own a copy. Clone shared colours only if needed.
export function gltfGeometry(source, faces) {
  const g = visibleGeometry(source, faces)
  let color = g.attributes.color
  if (!color || color.normalized) return g
  for (let i = 0; i < color.array.length; i++) {
    const value = color.array[i]
    if (value >= 0 && value <= 1) continue
    if (color === source.attributes.color) {
      color = color.clone()
      g.setAttribute('color', color)
    }
    color.array[i] = Math.min(1, Math.max(0, value))
  }
  return g
}

export function skinGeometry(source) {
  const g = gltfGeometry(source, surfaceIndices(source))
  if (g.attributes.normal === source.attributes.normal)
    g.setAttribute('normal', source.attributes.normal.clone())
  tangentSpace(g)
  return g
}
