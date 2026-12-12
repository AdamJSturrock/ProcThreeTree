import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createTree, findSpecies, rockCatalog, assetCatalog } from '../src/index.js'
import { glb } from '../editor/export.js'
import { frame, lights } from '../editor/studio.js'
async function run() {
  const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  r.setSize(400, 400)
  const camera = new T.PerspectiveCamera(28, 1, 0.001, 200)
  const plants = [
    ...findSpecies({ kind: 'flower' }).map((s) => s.name),
    'Apple Tree',
    'Sweet Orange',
    'Cherry Bloom',
    'Golden Wattle',
    'Flowering Dogwood',
    'Kousa Dogwood',
    'Coast Banksia',
    ...rockCatalog.map((s) => s.name),
    ...assetCatalog
      .slice(428)
      .filter((s) => s.kind !== 'rock')
      .map((s) => s.name),
    ...findSpecies({ kind: 'crop' }).map((s) => s.name),
    ...findSpecies({ kind: 'fern' }).map((s) => s.name),
  ]
  const results = []
  for (const [id, species] of plants.entries()) {
    const t = createTree({ species, detail: 'closeup', resolution: 256 })
    const { scene: model } = await new GLTFLoader().parseAsync(await glb(t), '')
    const scene = new T.Scene()
    lights(scene)
    scene.add(model)
    frame(t, camera)
    for (const focus of [false, true]) {
      if (focus) {
        const f = t.children[1].geometry.userData.organFocus
        if (!f) break
        const pt = new T.Vector3().fromArray(f)
        camera.position.copy(pt).addScaledVector(new T.Vector3(0.31, 0.42, 1).normalize(), f[3] * 16)
        camera.lookAt(pt)
        camera.near = 0.002
        camera.updateProjectionMatrix()
      }
      r.render(scene, camera)
      if (r.info.render.triangles !== t.stats.triangles) throw Error('geometry mismatch ' + species)
      await fetch('/' + (focus ? 'branch' : 'whole') + id, {
        method: 'POST',
        body: r.domElement.toDataURL(),
      })
    }
    results.push([species, t.stats.triangles])
    model.traverse((m) => {
      if (m.isMesh) {
        m.geometry.dispose()
        for (const v of Object.values(m.material)) if (v?.isTexture) v.dispose()
        m.material.dispose()
      }
    })
    t.dispose()
  }
  await fetch('/result', { method: 'POST', body: 'PASS ' + JSON.stringify(results) })
}
run()
