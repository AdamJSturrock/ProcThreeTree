import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createTree } from '../src/index.js'
import { exportCases } from './export-cases.js'
import { glb } from '../editor/export.js'
import { frame, lights } from '../editor/studio.js'

// glTF stores each triangle once. On reload, Three draws transparent
// double-sided materials in two passes unless forceSinglePass is set.
function checkModel(model, tree) {
  const { species, leafOpacity = 1 } = tree.recipe
  let triangles = 0
  let submitted = 0
  model.traverse((mesh) => {
    if (!mesh.isMesh) return
    const { geometry, material } = mesh
    const count = geometry.index.count / 3
    const opacity = material.name === 'leaf' ? leafOpacity : 1
    if (material.opacity !== opacity || material.transparent !== opacity < 1)
      throw Error(`Opacity mismatch for ${species} ${material.name}`)
    const twoPass = material.transparent && material.side === T.DoubleSide && !material.forceSinglePass
    triangles += count
    submitted += twoPass ? count * 2 : count
  })
  if (triangles !== tree.stats.triangles)
    throw Error(`Geometry mismatch for ${species}: ${triangles} vs ${tree.stats.triangles}`)
  return submitted
}

async function run() {
  const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  r.setSize(400, 400)
  const camera = new T.PerspectiveCamera(28, 1, 0.001, 200)
  const results = []
  for (const [id, species] of exportCases(process.env.EXPORT_SHARD)) {
    const t = createTree({ species, detail: 'closeup', resolution: 256 })
    const { scene: model } = await new GLTFLoader().parseAsync(await glb(t), '')
    const submitted = checkModel(model, t)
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
      if (r.info.render.triangles !== submitted)
        throw Error(`Draw mismatch for ${species}: ${r.info.render.triangles} vs ${submitted}`)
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
