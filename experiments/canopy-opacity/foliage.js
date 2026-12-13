import { sortedFaces } from '../../src/leaf-opacity.js'

export function canopy(tree) {
  const mesh = tree.getObjectByName('leaf')
  const { material, geometry, visible } = mesh
  // This experiment controls the drawing order independently.
  const before = mesh.onBeforeRender,
    after = mesh.onAfterRender
  mesh.onBeforeRender = mesh.onAfterRender = () => {}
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
      mesh.onBeforeRender = before
      mesh.onAfterRender = after
      blend.dispose()
      cutout.dispose()
      sorted.geometry.dispose()
    },
  }
}
