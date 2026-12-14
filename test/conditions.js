import * as T from 'three'
import { createTree, options, createMeshLOD } from '../src/index.js'
import { frame, lights } from '../editor/studio.js'

// Isolate the specular response of a real crown. The studio rim light
// used to turn whole leaves white when the camera looked into it.
function checkLeafHighlights(renderer) {
  const tree = createTree({ species: 'English Oak', seed: 413, transmission: 0 })
  const scene = new T.Scene()
  const leaf = tree.getObjectByName('leaf')
  leaf.geometry.attributes.color.array.fill(0)
  tree.getObjectByName('bark').visible = false
  const light = new T.DirectionalLight(0xc5e2ff, 1.05)
  scene.add(tree, light)
  const camera = new T.PerspectiveCamera(28, 1, 0.001, 100)
  const azimuth = T.MathUtils.degToRad(-74)
  camera.position.setFromSphericalCoords(5.7, Math.PI * 0.504, azimuth)
  camera.position.y += 7.15
  camera.lookAt(0, 7.15, 0)
  const pixels = new Uint8Array(320 * 320 * 4)
  const gl = renderer.getContext()
  function highlights(angle, threshold) {
    light.position.setFromSphericalCoords(1, Math.PI * 0.39, angle)
    renderer.render(scene, camera)
    gl.readPixels(0, 0, 320, 320, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    let count = 0
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 2] > threshold) count++
    return count
  }
  const clipped = highlights(azimuth + Math.PI, 245)
  const front = highlights(azimuth, 25)
  tree.dispose()
  if (clipped > 32 || front < 100) throw Error('Leaf highlights ' + JSON.stringify({ clipped, front }))
  return { clipped, front }
}

async function run() {
  const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  r.setSize(320, 320)
  const highlights = checkLeafHighlights(r)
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
  await fetch('/result', {
    method: 'POST',
    body: 'PASS ' + n + ' tree condition previews and LODs, highlights ' + JSON.stringify(highlights),
  })
}
run().catch((error) => fetch('/result', { method: 'POST', body: 'FAIL ' + error.message }))
