import { Box3, BufferAttribute, BufferGeometry, Group, Mesh, Vector3 } from 'three'

// Studio's importer defaults to Studs. Bake the conversion into the vertices
// so the model and every MeshPart retain an identity transform.
export const studsPerMetre = 1 / 0.28
export const triangleLimit = 20000

export function robloxPartName(model, name) {
  if (model.recipe.asset === 'rock') return 'Stone'
  if (model.recipe.asset === 'nature') return model.name
  return name === 'bark' ? 'Wood' : 'Foliage'
}

// Grids can converge to a point at a tip or pole. Drop collapsed faces
// before budgeting so they can't introduce zero-length normals in Studio.
function surfaceIndices(geometry) {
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
function tangentSpace(geometry) {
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

// Only referenced vertices belong in each primitive. This also drops unused
// LOD anchors from close-up plants and TreeGen's private branch attributes.
function chunk(source, faces, scale) {
  const ids = new Map()
  const index = new Uint16Array(faces.length)
  for (let k = 0; k < faces.length; k++) {
    const id = faces[k]
    if (!ids.has(id)) ids.set(id, ids.size)
    index[k] = ids.get(id)
  }
  const geometry = new BufferGeometry().setIndex(new BufferAttribute(index, 1))
  for (const name of ['position', 'normal', 'uv', 'color']) {
    const a = source.attributes[name]
    const out = new Float32Array(ids.size * a.itemSize)
    let p = 0
    for (const id of ids.keys()) {
      for (let c = 0; c < a.itemSize; c++) {
        const x = a.getComponent(id, c)
        out[p++] = name === 'position' ? x * scale : name === 'color' ? Math.max(0, Math.min(1, x)) : x
      }
    }
    geometry.setAttribute(name, new BufferAttribute(out, a.itemSize))
  }
  tangentSpace(geometry)
  return geometry
}

export function robloxMesh(model, scale = 1) {
  if (!(scale > 0 && Number.isFinite(scale))) throw RangeError('Choose a positive model scale.')
  const output = new Group()
  output.name = model.name
  output.recipe = model.recipe
  output.triangles = 0
  const materials = new Set()
  // The preview has its own renderer. Share the underlying pixel data but
  // release that renderer's texture handles as soon as the preview changes.
  const textures = new Map()
  output.dispose = () => {
    for (const mesh of output.children) mesh.geometry.dispose()
    for (const material of materials) material.dispose()
    for (const texture of textures.values()) texture.dispose()
  }
  try {
    for (const { geometry, material, name } of model.children) {
      const faces = surfaceIndices(geometry)
      const total = faces.length
      if (!total) continue
      output.triangles += total / 3
      const part = robloxPartName(model, name)
      const mat = material.clone()
      for (const key of ['map', 'normalMap', 'roughnessMap', 'aoMap']) {
        const map = mat[key]
        if (!textures.has(map)) textures.set(map, map.clone())
        mat[key] = textures.get(map)
      }
      mat.wireframe = false
      mat.name = part
      materials.add(mat)
      const limit = 3 * triangleLimit
      for (let i = 0; i < total; i += limit) {
        const g = chunk(geometry, faces.subarray(i, i + limit), scale * studsPerMetre)
        const mesh = new Mesh(g, mat)
        mesh.name = total <= limit ? part : part + '_' + String(i / limit + 1).padStart(2, '0')
        output.add(mesh)
      }
    }
    if (!output.children.length) throw Error('The model is empty. Increase density and try again.')
    output.bounds = new Box3().setFromObject(output)
    return output
  } catch (error) {
    output.dispose()
    throw error
  }
}
