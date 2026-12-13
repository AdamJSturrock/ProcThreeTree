import * as T from 'three'
import { createTree } from '../../src/tree.js'
import { specimenDetail } from '../../editor/detail.js'
import { lights, frame } from '../../editor/studio.js'
import { canopy } from './foliage.js'

export function makeScene(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(28, 1, 0.01, 500)
  lights(scene)
  let tree, foliage
  function select(species) {
    if (tree) {
      scene.remove(tree)
      foliage.dispose()
      tree.dispose()
    }
    tree = createTree({ species, leafOpacity: 1, detail: specimenDetail(species), resolution: 512 })
    foliage = canopy(tree)
    scene.add(tree)
    return tree
  }
  function pose(view) {
    camera.fov = 28
    if (view === 'whole') return frame(tree, camera, camera.aspect)
    const { height, start } = tree.recipe
    const target = new T.Vector3(0, height * (0.55 + 0.38 * start), 0)
    const axis = new T.Vector3(0.32, 0.14, 1).normalize()
    camera.position.copy(target).addScaledVector(axis, height * (view === 'close' ? 0.32 : 0.51))
    camera.near = 0.01
    camera.far = 500
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    return target
  }
  function draw(opacity, sort, cutout, split = 0) {
    // Keep a single projection. Only the scissor rectangle and foliage change.
    const size = renderer.getSize(new T.Vector2())
    const left = Math.round(size.x * split)
    renderer.setScissorTest(left > 0)
    if (left) {
      foliage.set(1)
      renderer.setScissor(0, 0, left, size.y)
      renderer.render(scene, camera)
    }
    if (left < size.x) {
      renderer.setScissor(left, 0, size.x - left, size.y)
      foliage.set(opacity, sort ? camera : null, cutout)
      renderer.render(scene, camera)
    }
    renderer.setScissorTest(false)
    foliage.set(1)
  }
  function resize(width, height, ratio = 1) {
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  // GLTFExporter clones materials and collects geometry synchronously.
  // Leave the source textures intact and never store a view-specific order.
  function exportModel(opacity, exporter) {
    foliage.set(opacity)
    try {
      return exporter(tree)
    } finally {
      foliage.set(1)
    }
  }
  return { camera, select, pose, draw, resize, exportModel }
}
