import * as T from 'three'
import { createTree } from '../src/index.js'
import { lights } from '../editor/studio.js'
const post = (name, body) => fetch('/' + name, { method: 'POST', body })
async function run() {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(380, 460)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(25, 380 / 460, 0.01, 100)
  scene.background = new T.Color(0xe8edeb)
  lights(scene)
  const species = [
    'English Oak',
    'Blue Spruce',
    'Silver Birch',
    'River Red Gum',
    'Coconut Palm',
    'European Beech',
  ]
  for (const [i, name] of species.entries()) {
    const tree = createTree({
      species: name,
      resolution: 1024,
      detail: 'closeup',
      bend: 0,
      lean: 0,
      density: 0,
      start: 0.55,
    })
    const r = tree.recipe.radius
    camera.position.set(0, r * 3.32, r * 8)
    camera.lookAt(0, r * 3.32, 0)
    scene.add(tree)
    renderer.render(scene, camera)
    await post('type' + i, renderer.domElement.toDataURL())
    scene.remove(tree)
    tree.dispose()
  }
  await post('result', 'PASS')
}
run()
