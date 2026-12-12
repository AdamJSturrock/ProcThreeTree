import * as T from 'three'
import { createTree } from '../src/index.js'
import { lights } from '../editor/studio.js'
const r = new T.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true })
const sz = 256
r.setSize(sz, sz)
const camera = new T.OrthographicCamera(0, sz, sz, 0, 0.01, 200)
camera.position.z = 100
const scene = new T.Scene()
lights(scene)
const data = new Uint8Array(sz * sz * 4)
const render = () => {
  r.render(scene, camera)
  const gl = r.getContext()
  gl.readPixels(0, 0, sz, sz, gl.RGBA, gl.UNSIGNED_BYTE, data)
  const coverage = [0, 0, 0, 0]
  for (let i = 3; i < data.length; i += 4) if (data[i]) coverage[Math.floor(i / 65536)]++
  return coverage
}
// Compare the same cards under subpixel translations and yaw. Each row
// occupies 64 pixels vertically and represents a different plant height.
const report = {}
for (const species of [
  'Fireweed',
  'Pampas Grass',
  'Blue Fescue',
  'Common Reed',
  'Tufted Hairgrass',
  'Yellow Flag Iris',
]) {
  const tree = createTree({ species, planes: 'star', resolution: 512 })
  const group = new T.Group()
  scene.add(group)
  for (const [j, h] of [6, 12, 24, 48].entries()) {
    for (let i = 0; i < Math.floor(245 / h); i++) {
      const m = new T.Group()
      for (const part of tree.children) m.add(part.clone(false))
      m.scale.setScalar(h / tree.recipe.height)
      m.rotation.y = i * 2.4
      m.position.set((i + 0.7) * h, 64 * j + 3 + ((i * 0.623) % 1), 0)
      group.add(m)
    }
  }
  const leaf = tree.children[1].material
  const improved = leaf.map
  const original = new T.DataTexture(improved.image.data, 512, 512)
  Object.assign(original, {
    colorSpace: improved.colorSpace,
    minFilter: improved.minFilter,
    magFilter: improved.magFilter,
    anisotropy: 4,
    generateMipmaps: true,
    needsUpdate: true,
  })
  leaf.map = original
  const before = render()
  leaf.map = improved
  const after = render()
  report[species] = { before, after }
  scene.remove(group)
  original.dispose()
  tree.dispose()
}
if (!Object.values(report).every(({ before, after }) => after.every((n, i) => n >= before[i] && n > 0)))
  throw Error('Reduced cutout coverage')
if (!Object.values(report).some(({ before, after }) => after[0] > before[0]))
  throw Error('No improvement in distant foliage')
fetch('/result', { method: 'POST', body: 'PASS ' + JSON.stringify(report) })
