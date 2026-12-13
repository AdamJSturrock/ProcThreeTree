import * as T from 'three'
import { createForest, needsForestAtlas } from '../src/forest/render.js'
import { forestScene } from '../editor/forest/landscape.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const post = (body) => fetch('/result', { method: 'POST', body })
const check = (condition, message) => {
  if (!condition) throw Error(message)
}
function renderedPixels(renderer) {
  const { width, height } = renderer.domElement
  const pixels = new Uint8Array(width * height * 4)
  const gl = renderer.getContext()
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  return pixels
}

window.addEventListener('load', async () => {
  let forest, loaded, renderer, landscape
  try {
    forest = createForest(
      {},
      {
        species: ['English Oak', 'Scots Pine'],
        seed: 734,
        count: 256,
        speciesLimit: 2,
        variants: 1,
        detail: 0.023,
        resolution: 128,
        meshlets: false,
      },
    )
    check(
      forest.plan.instances.length === 256 && needsForestAtlas(forest.plan),
      'Expected an impostor-sized source plan',
    )

    landscape = forestScene(forest)
    const ground = landscape.getObjectByName('Ground')
    const before = ground.geometry.attributes.color.array.slice()

    renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(448, 320, false)
    const scene = new T.Scene()
    scene.background = new T.Color('#e6ebe7')
    scene.add(new T.HemisphereLight(0xe5f5ff, 0xffddbf, 1.59))
    const sun = new T.DirectionalLight(0xfff0d7, 3.55)
    sun.position.set(-6, 10, 5)
    scene.add(sun, forest)
    const center = forest.bounds.getCenter(new T.Vector3())
    const extent = forest.bounds.getSize(new T.Vector3())
    const span = Math.max(extent.x, extent.y, extent.z, 1)
    const camera = new T.PerspectiveCamera(36, 448 / 320, 0.01, span * 30)
    camera.position.copy(center).add(new T.Vector3(span * 0.72, span * 0.48, span * 1.7))
    camera.lookAt(center)
    renderer.render(scene, camera)
    const sourcePixels = renderedPixels(renderer)

    for (const mesh of forest.children) mesh.visible = false
    localStorage.setItem('treegen-foliage-v1', JSON.stringify({ pine: 100, tree: 100, cutout: true }))
    const { forestGLB } = await import('../editor/forest/export.js')
    const progress = []
    const binary = await forestGLB(forest, { ground, progress: (i, n) => progress.push([i, n]) })
    check(progress.length === 2 && progress[1][1] === 2, 'Progress per model')
    check(
      forest.children.every((m) => !m.visible),
      'Changed live visibility',
    )
    check(
      before.every((v, i) => v === ground.geometry.attributes.color.array[i]),
      'Changed terrain',
    )
    loaded = await new GLTFLoader().parseAsync(binary, '')
    const floor = loaded.scene.getObjectByName('Ground')
    check(floor?.material.map && floor.geometry.attributes.tangent, 'Missing textured ground')
    const bounds = floor.geometry.boundingBox
    check(
      bounds.min.y < bounds.max.y && bounds.max.x > forest.plan.site.radius,
      'Lost relief or coverage',
    )
    floor.visible = false
    let count = 0,
      bright = 0
    for (const [id, tree] of forest.models.entries()) {
      const name = tree.recipe.species.replaceAll(' ', '_')
      const bark = loaded.scene.getObjectByName(name + '_bark')
      const leaf = loaded.scene.getObjectByName(name + '_leaf')
      check(leaf?.isInstancedMesh && bark?.isInstancedMesh, 'Missing instances for ' + name)
      check(
        leaf.material.alphaTest && leaf.material.normalMap && bark.material.map,
        'Leaf cutout or maps',
      )
      let offset = 0
      for (const { model, matrices, colours } of forest.batches) {
        if (model !== id) continue
        for (const mesh of [bark, leaf]) {
          const dst = mesh.instanceMatrix.array
          check(
            matrices.every((v, i) => Math.abs(v - dst[16 * offset + i]) < 1e-5),
            'Transform mismatch for ' + name,
          )
        }
        for (let i = 0; i < colours.length; i += 4) {
          for (let c = 0; c < 3; c++) {
            const value = colours[i + c]
            if (value > 1) bright++
            check(leaf.instanceColor.array[offset * 3 + c] === value, 'Tint mismatch for ' + name)
          }
          offset++
        }
      }
      check(offset === leaf.count && offset === bark.count, 'Incomplete placement for ' + name)
      count += offset
    }
    check(count === forest.plan.instances.length && bright > 0, 'Lost instances or highlights')

    scene.remove(forest)
    scene.add(loaded.scene)
    renderer.render(scene, camera)
    const outputPixels = renderedPixels(renderer)
    const background = sourcePixels.subarray(0, 3)
    const foreground = (pixels, i) =>
      Math.abs(pixels[i] - background[0]) +
        Math.abs(pixels[i + 1] - background[1]) +
        Math.abs(pixels[i + 2] - background[2]) >
      24
    let union = 0,
      intersection = 0
    for (let i = 0; i < sourcePixels.length; i += 4) {
      const a = foreground(sourcePixels, i),
        b = foreground(outputPixels, i)
      if (a || b) union++
      if (a && b) intersection++
    }
    const overlap = intersection / union
    check(overlap > 0.8, 'Forest GLB round-trip silhouette mismatch ' + overlap.toFixed(3))
    await fetch('/forest-export', { method: 'POST', body: renderer.domElement.toDataURL() })
    await post(
      'PASS forest GLB round-trip ' +
        JSON.stringify({ count, bright, overlap, bytes: binary.byteLength }),
    )
  } catch (error) {
    await post('FAIL ' + (error?.stack || error))
  } finally {
    if (loaded)
      loaded.scene.traverse((object) => {
        if (!object.isMesh) return
        object.geometry.dispose()
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          for (const value of Object.values(material)) if (value?.isTexture) value.dispose()
          material.dispose()
        }
      })
    landscape?.dispose()
    forest?.dispose()
    renderer?.dispose()
  }
})
