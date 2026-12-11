import * as T from 'three'
import { createTree } from '../src/index.js'
import { lights, floor } from '../editor/studio.js'
const post = (name, body) => fetch('/' + name, { method: 'POST', body })
async function run() {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(600, 600)
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(25, 1, 0.01, 100)
  scene.background = new T.Color(0xe8edeb)
  const { sun } = lights(scene)
  const tree = createTree({ resolution: 1024, detail: 'closeup' })
  const ground = floor(scene, sun, renderer)
  ground.adjust(tree, -48, 48)
  scene.add(tree)
  cam.position.set(0.6, 1.6, 3.45)
  cam.lookAt(0, 1.31, 0)
  renderer.render(scene, cam)
  await post('bark', renderer.domElement.toDataURL())
  const g = tree.children[1].geometry.attributes.position
  let tip = new T.Vector3()
  for (let i = 0; i < g.count; i++) if (g.getZ(i) > tip.z) tip.fromBufferAttribute(g, i)
  cam.position.copy(tip).add(new T.Vector3(0, 0.13, 1.05))
  cam.lookAt(tip)
  renderer.render(scene, cam)
  await post('branch', renderer.domElement.toDataURL())
  await post('result', 'PASS')
}
run()
