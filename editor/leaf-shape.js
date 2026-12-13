import { BufferGeometry, Float32BufferAttribute, LoadingManager, Vector3 } from 'three'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// The drawn profile is the half-width at evenly spaced points along the midrib.
// Fold each pair of edges up from the centre and curve the tip down.
export function drawnLeaf(profile, fold) {
  const geometry = new BufferGeometry()
  const vertices = [],
    indices = [],
    uv = []
  const largest = Math.max(...profile) || 1
  for (let j = 0; j < profile.length; j++) {
    const t = j / (profile.length - 1)
    const radius = Math.max(0.004, profile[j] / largest) * 0.5
    for (const side of [-1, 0, 1]) {
      vertices.push(side * radius, t, fold * (Math.abs(side) * radius - 0.38 * t * t))
      uv.push(0.5 + side * 0.5, t)
    }
    const k = j * 3
    if (j) indices.push(k - 3, k - 2, k + 1, k - 3, k + 1, k, k - 2, k - 1, k + 2, k - 2, k + 2, k + 1)
  }
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// Only local geometry is needed. Keep external buffers and textures out of
// the loader, including references embedded in otherwise self-contained GLBs.
export async function importLeaf(file) {
  const manager = new LoadingManager()
  manager.setURLModifier((url) => {
    if (!/^(blob:|data:)/i.test(url)) throw Error('Use a self-contained GLB or OBJ file.')
    return url
  })
  let root
  if (/\.obj$/i.test(file.name)) root = new OBJLoader(manager).parse(await file.text())
  else if (/\.glb$/i.test(file.name))
    root = (await new GLTFLoader(manager).parseAsync(await file.arrayBuffer(), '')).scene
  else throw Error('Choose a GLB or OBJ leaf.')
  let geometry
  try {
    root.updateMatrixWorld(true)
    root.traverse((node) => {
      if (geometry || !node.isMesh || !node.geometry.attributes.position?.count) return
      geometry = node.geometry.clone().applyMatrix4(node.matrixWorld)
    })
    if (!geometry) throw Error('No triangle mesh found.')
    geometry.computeBoundingBox()
    const bounds = geometry.boundingBox,
      size = bounds.getSize(new Vector3())
    if (!(size.x > 0 && size.y > 0 && Number.isFinite(size.length())))
      throw Error('Orient the blade along +Y with its width along X.')
    // Align the attachment at the centre of the bottom edge. The bounding
    // box centre drifts away from the stem on curved or asymmetric blades.
    const pos = geometry.attributes.position
    const min = new Vector3(Infinity, Infinity, Infinity),
      max = min.clone().negate()
    const point = new Vector3()
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i)
      if (point.y - bounds.min.y > size.y * 1e-5) continue
      min.min(point)
      max.max(point)
    }
    const base = min.lerp(max, 0.5)
    geometry.translate(-base.x, -bounds.min.y, -base.z)
    geometry.scale(1 / size.x, 1 / size.y, 1 / size.y)
    geometry.clearGroups()
    for (const key of Object.keys(geometry.attributes))
      if (!['position', 'normal', 'uv'].includes(key)) geometry.deleteAttribute(key)
    geometry.morphAttributes = {}
    if (!geometry.attributes.normal) geometry.computeVertexNormals()
    return geometry
  } catch (error) {
    geometry?.dispose()
    throw error
  } finally {
    root.traverse((node) => {
      node.geometry?.dispose()
      for (const mat of [node.material].flat()) {
        if (!mat) continue
        for (const map of Object.values(mat)) if (map?.isTexture) map.dispose()
        mat.dispose()
      }
    })
  }
}
