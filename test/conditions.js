import * as T from 'three'
import { createTree, options, createMeshLOD } from '../src/index.js'
import { frame, lights } from '../editor/studio.js'
async function run() {
  const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  r.setSize(320, 320)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 0.001, 300)
  lights(scene)
  let n = 0
  for (const species of ['English Oak', 'Blue Spruce', 'Coconut Palm']) {
    for (const habit of ['natural', ...options.habit.slice(4)]) {
      const tree = createTree({ species, habit, resolution: 256 })
      scene.add(tree)
      frame(tree, camera)
      r.render(scene, camera)
      const pix = new Uint8Array(320 * 320 * 4)
      const gl = r.getContext()
      gl.readPixels(0, 0, 320, 320, gl.RGBA, gl.UNSIGNED_BYTE, pix)
      if (!pix.some((c, i) => i % 4 === 3 && c > 180)) throw Error('Empty ' + species + ' ' + habit)
      if (process.env.THUMBS)
        await fetch('/condition' + n, { method: 'POST', body: r.domElement.toDataURL() })
      n++
      scene.remove(tree)
      const lod = createMeshLOD(tree, 0.028)
      scene.add(lod)
      r.render(scene, camera)
      if (r.info.render.triangles !== lod.stats.triangles)
        throw Error('LOD mismatch ' + species + ' ' + habit)
      scene.remove(lod)
      lod.dispose()
      tree.dispose()
    }
  }
  await fetch('/result', { method: 'POST', body: 'PASS ' + n + ' tree condition previews and LODs' })
}
run()
