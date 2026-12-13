import * as T from 'three'
import { createTree, createMeshLOD } from '../src/index.js'
import { lights } from '../editor/studio.js'

async function run() {
  const tree = createTree({
    species: 'English Oak',
    seed: 413,
    resolution: 128,
    height: 9.3,
    radius: 0.33,
  })
  const mobile = createMeshLOD(tree, 0.028)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-6, 6, 6, -6, 0.1, 100)
  camera.position.set(0, 4.7, 16)
  const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true })
  renderer.setSize(768, 768)
  renderer.setClearColor(0x9cc7ed)
  lights(scene)

  for (const [name, model] of [
    ['mobile', mobile],
    ['full', tree],
    ['albedo', mobile],
  ]) {
    if (name === 'albedo')
      for (const m of model.children) {
        m.material = new T.MeshBasicMaterial({
          map: m.material.map,
          vertexColors: true,
          side: T.DoubleSide,
          alphaTest: m.material.alphaTest,
        })
      }
    scene.add(model)
    renderer.render(scene, camera)
    await fetch('/oak-' + name, { method: 'POST', body: renderer.domElement.toDataURL() })
    scene.remove(model)
  }
  await fetch('/result', { method: 'POST', body: 'PASS oak colour reference' })
}
run()
