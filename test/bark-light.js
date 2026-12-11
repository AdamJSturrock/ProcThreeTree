import * as T from 'three'
import { createTree } from '../src/index.js'
import { lights } from '../editor/studio.js'
const post = (name, body) => fetch('/' + name, { method: 'POST', body })
async function run() {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(520, 540)
  const scene = new T.Scene()
  scene.background = new T.Color(0xe8edeb)
  const camera = new T.PerspectiveCamera(26, 520 / 540, 0.01, 100)
  const { sun, hemi } = lights(scene)
  hemi.intensity = 1.32
  const tree = createTree({ species: 'English Oak', detail: 'closeup', resolution: 1024, density: 0 })
  scene.add(tree)
  camera.position.set(0.5, 1.6, 2.1)
  camera.lookAt(0.04, 1.32, 0)
  let last
  for (const [name, x, z] of [
    ['left', -8, 4],
    ['right', 8, 4],
    ['front', 1, 10],
  ]) {
    sun.position.set(x, 4, z)
    renderer.render(scene, camera)
    const gl = renderer.getContext()
    const pixels = new Uint8Array(128 * 128 * 4)
    gl.readPixels(196, 206, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    if (last) {
      const change = pixels.reduce((sum, v, i) => sum + Math.abs(v - last[i]), 0) / pixels.length
      if (change < 2) throw Error('Bark did not respond to the light')
    }
    last = pixels
    await post(name, renderer.domElement.toDataURL())
  }
  tree.dispose()
  await post('result', 'PASS')
}
run()
