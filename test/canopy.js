import * as T from 'three'
import { createMeshLOD, createTree, presets, plantKind } from '../src/index.js'
import { lights } from '../editor/studio.js'
const post = (name, body) => fetch('/' + name, { method: 'POST', body })
async function run() {
  const shots = process.env.THUMBS
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: !!shots, preserveDrawingBuffer: true })
  const sz = shots ? 360 : 128
  renderer.setSize(sz, sz)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 0.001, 300)
  lights(scene)
  const gl = renderer.getContext(),
    pixels = new Uint8Array(sz * sz * 4)
  const coverage = {}
  for (const [id, species] of Object.keys(presets).entries()) {
    if (plantKind[species] !== 'tree') continue
    if (shots && shots.includes('-')) {
      const [low, high] = shots.split('-').map(Number)
      if (id < low || id > high) continue
    }
    const tree = createTree({
      species,
      detail: shots ? 'closeup' : 'balanced',
      resolution: shots ? 256 : 128,
    })
    if (shots) {
      tree.children[0].visible = false
      scene.add(tree)
      const g = tree.children[1].geometry
      for (const key of ['leaf', 'organ']) {
        const f = g.userData[key + 'Focus']
        if (!f) {
          if (key === 'leaf') throw Error(species)
          continue
        }
        g.setDrawRange(...g.userData[key + 'Range'])
        const c = new T.Vector3().fromArray(f)
        camera.position.copy(c).addScaledVector(new T.Vector3().fromArray(f, 4), f[3] * 4.615)
        camera.lookAt(c)
        renderer.render(scene, camera)
        await post('solo' + key + id, renderer.domElement.toDataURL())
      }
      scene.remove(tree)
    } else {
      const level = createMeshLOD(tree, 0.028)
      level.children[0].visible = false
      scene.add(level)
      const { center, radius } = tree.children[1].geometry.boundingSphere
      let hits = 0
      for (const yaw of [0, 1.57, 3.8]) {
        camera.position
          .copy(center)
          .addScaledVector(new T.Vector3(Math.sin(yaw), 0.14, Math.cos(yaw)), radius * 9)
        camera.lookAt(center)
        renderer.render(scene, camera)
        gl.readPixels(0, 0, sz, sz, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) hits++
      }
      if (!hits) throw Error('Empty mobile foliage: ' + species)
      coverage[species] = [hits, level.stats.triangles]
      scene.remove(level)
      level.dispose()
    }
    if (gl.getError() !== gl.NO_ERROR) throw Error('GL error ' + species)
    tree.dispose()
  }
  await post('result', 'PASS ' + JSON.stringify(coverage))
}
run()
