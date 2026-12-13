import * as T from 'three'

// Three sorts meshes, but all of TreeGen's leaves share one mesh. Sort a second
// index buffer, keeping both the reference and exported indices camera-independent.
function sortedFaces(source) {
  const geometry = new T.BufferGeometry()
  for (const [key, attribute] of Object.entries(source.attributes)) geometry.setAttribute(key, attribute)
  const indices = source.index.array
  const result = source.index.clone().setUsage(T.DynamicDrawUsage)
  geometry.setIndex(result)
  const position = source.attributes.position
  const centers = new Float32Array(indices.length)
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    centers[i] = (position.getX(a) + position.getX(b) + position.getX(c)) / 3
    centers[i + 1] = (position.getY(a) + position.getY(b) + position.getY(c)) / 3
    centers[i + 2] = (position.getZ(a) + position.getZ(b) + position.getZ(c)) / 3
  }
  const offsets = new Uint32Array(4096)
  const depths = new Float32Array(indices.length / 3)
  const last = new T.Vector3()
  const view = new T.Matrix4()
  function update(mesh, camera) {
    camera.updateWorldMatrix(true, false)
    mesh.updateWorldMatrix(true, false)
    const m = view.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld).elements
    // Translation adds a constant to all depths, so a pan needs no reordering.
    const x = m[2],
      y = m[6],
      z = m[10]
    if (last.x === x && last.y === y && last.z === z) return
    last.set(x, y, z)
    let low = Infinity,
      high = -Infinity
    for (let i = 0; i < centers.length; i += 3) {
      const d = Math.fround(x * centers[i] + y * centers[i + 1] + z * centers[i + 2])
      depths[i / 3] = d
      low = Math.min(d, low)
      high = Math.max(d, high)
    }
    offsets.fill(0)
    const scale = (offsets.length - 1) / (high - low || 1)
    for (let i = 0; i < depths.length; i++) {
      const bucket = Math.floor((depths[i] - low) * scale)
      depths[i] = bucket
      offsets[bucket]++
    }
    let cursor = 0
    for (let i = 0; i < offsets.length; i++) {
      const n = offsets[i]
      offsets[i] = cursor
      cursor += n * 3
    }
    // More negative view-space Z is farther from the camera.
    const dst = result.array
    for (let i = 0; i < depths.length; i++) {
      const bucket = depths[i]
      const j = offsets[bucket]
      dst[j] = indices[3 * i]
      dst[j + 1] = indices[3 * i + 1]
      dst[j + 2] = indices[3 * i + 2]
      offsets[bucket] += 3
    }
    result.needsUpdate = true
  }
  return { geometry, update }
}

export function canopy(tree) {
  const mesh = tree.getObjectByName('leaf')
  const { material, geometry, visible } = mesh
  const sorted = sortedFaces(geometry)
  const blend = material.clone()
  // A material clone drops the generator's wind and leaf lighting callbacks.
  blend.onBeforeCompile = material.onBeforeCompile
  blend.customProgramCacheKey = material.customProgramCacheKey
  blend.transparent = true
  blend.depthWrite = false
  blend.forceSinglePass = true
  // BLEND multiplies the original texture alpha. A fixed 0.43 threshold
  // would discard every needle below 43% opacity.
  blend.alphaTest = 0
  // In the cutout variant, test the source texture first, then apply the
  // requested opacity equally to every surviving fragment, including tips.
  const cutout = blend.clone()
  cutout.customProgramCacheKey = () => material.customProgramCacheKey() + '-canopy'
  cutout.onBeforeCompile = function (shader, renderer) {
    material.onBeforeCompile.call(this, shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      '#include <alphatest_fragment>\n diffuseColor.a = opacity;',
    )
  }
  function set(opacity, camera = null, keepCutout = false) {
    mesh.visible = visible && opacity > 0
    mesh.material = opacity === 1 ? material : keepCutout ? cutout : blend
    cutout.opacity = blend.opacity = opacity
    cutout.alphaTest = material.alphaTest * opacity
    mesh.geometry = geometry
    if (camera && opacity > 0 && opacity < 1) {
      sorted.update(mesh, camera)
      mesh.geometry = sorted.geometry
    }
  }
  return {
    set,
    dispose() {
      set(1)
      blend.dispose()
      cutout.dispose()
      sorted.geometry.dispose()
    },
  }
}
