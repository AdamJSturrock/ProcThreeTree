import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {
  attachTreeWind,
  createTree,
  createTreeRig,
  createWindClip,
  createSkinnedInstances,
} from '../src/index.js'
import { glb } from '../editor/export.js'
import { lights } from '../editor/studio.js'

function check(condition, message) {
  if (!condition) throw Error(message)
}

async function run() {
  const tree = createTree({ species: 'English Oak', resolution: 128 })
  const rig = createTreeRig(tree, { profile: 'game' })
  const clip = createWindClip(rig)
  const loader = new GLTFLoader()
  const source = await glb(rig, true, null, [clip])
  const { scene: model, animations } = await loader.parseAsync(source, '')
  const json = JSON.parse(await glb(rig, false))
  check(!json.animations && json.skins.length, 'Expected a skinned bind pose')
  check(animations[0]?.name === 'Wind' && animations[0].tracks.length === 63, 'Wind clip')
  const meshes = model.children.filter((m) => m.isSkinnedMesh)
  check(meshes.length === 2 && meshes.every((m) => m.skeleton.bones.length === 64), 'Reloaded skins')
  const { skeleton } = meshes[0]
  check(meshes[1].skeleton.bones[1] === skeleton.bones[1], 'Detached foliage')
  const mixer = new T.AnimationMixer(model)
  mixer.clipAction(animations[0]).play()
  mixer.update(0.5)
  model.updateMatrixWorld(true)
  skeleton.update()
  const center = rig.bounds.getCenter(new T.Vector3())
  const size = rig.bounds.getSize(new T.Vector3())
  const d = Math.max(size.x, size.y, size.z) * 0.67
  const batch = createSkinnedInstances(
    model,
    [-d, d].map((x) => new T.Matrix4().makeTranslation(x, 0, 0)),
  )
  batch.updateWind(0.5)
  check(
    skeleton.boneMatrices.every((v, i) => Math.abs(v - batch.boneTexture.image.data[i]) < 1e-4),
    'Clip and instance pose disagree',
  )
  const renderer = new T.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(512, 256)
  const scene = new T.Scene()
  const { sun } = lights(scene)
  scene.add(batch)
  const camera = new T.OrthographicCamera(-2 * d, 2 * d, d, -d, 0.01, 10 * d)
  camera.position.copy(center)
  camera.position.z += 4 * d
  camera.lookAt(center)
  const gl = renderer.getContext()
  function render(time, strength) {
    batch.updateWind(time, strength)
    renderer.render(scene, camera)
    check(renderer.info.render.calls === 2, 'Expected two instanced draws')
    const bytes = new Uint8Array(512 * 256 * 4)
    gl.readPixels(0, 0, 512, 256, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    return bytes
  }
  const rest = render(0, 0)
  const pixels = [0, 0]
  for (let i = 3; i < rest.length; i += 4) if (rest[i]) pixels[(i >> 10) & 1]++
  check(Math.min(...pixels) > 1200, 'Empty render ' + pixels)
  function changes(frame) {
    const diff = [0, 0]
    for (let i = 0; i < frame.length; i++) if (rest[i] !== frame[i]) diff[(i >> 10) & 1]++
    return diff
  }
  const point = center.clone()
  point.x -= d
  check(batch.push(0, point, new T.Vector3(0.43, 0, 0), d) > 0, 'Missed contact')
  const [left, right] = changes(render(0, 0))
  check(left > 150 && !right, 'Independent contact ' + [left, right])
  check(
    changes(render(2.1, 0)).every((n) => n === 0),
    'Contact failed to settle',
  )
  check(
    changes(render(3, 1)).every((n) => n > 150),
    'Independent wind',
  )
  renderer.shadowMap.enabled = true
  const pointLight = new T.PointLight(0xffffff, 5)
  pointLight.position.copy(center).add(new T.Vector3(0, d, 0))
  scene.add(pointLight)
  const passes = new Set()
  for (const light of [sun, pointLight]) {
    light.shadow.mapSize.set(64, 64)
    light.castShadow = true
  }
  for (const draw of batch.children)
    draw.onBeforeShadow = (_renderer, _object, _camera, _shadowCamera, _geometry, mat) =>
      passes.add(mat.type)
  renderer.render(scene, camera)
  check(passes.has('MeshDistanceMaterial') && passes.has('MeshDepthMaterial'), 'Missing shadow passes')
  check(gl.getError() === gl.NO_ERROR, 'WebGL error')
  scene.remove(batch)
  renderer.shadowMap.enabled = false
  const plain = (await loader.parseAsync(await glb(tree), '')).scene
  check(
    plain.getObjectByName('leaf').geometry.getAttribute('_wind')?.normalized,
    'Lost GLB wind attribute',
  )
  const adapter = attachTreeWind(plain, { height: tree.parameters.height })
  scene.add(plain)
  function flutterFrame(flutter) {
    adapter.update(1.25, 1, { flutter })
    renderer.render(scene, camera)
    const bytes = new Uint8Array(512 * 256 * 4)
    gl.readPixels(0, 0, 512, 256, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    return bytes
  }
  const stationary = flutterFrame(0)
  const moving = flutterFrame(1.6)
  check(
    stationary.some((v, i) => v !== moving[i]),
    'Leaf flutter had no effect on reloaded GLB',
  )
  const flutterFrameZero = flutterFrame(0)
  check(
    stationary.every((v, i) => v === flutterFrameZero[i]),
    'Flutter did not return to the same pose',
  )
  adapter.dispose()
  scene.remove(plain)
  batch.dispose()
  rig.dispose()
  tree.dispose()
  renderer.dispose()
  await fetch('/result', {
    method: 'POST',
    body:
      'PASS shader flutter, skeletal GLB reload, wind clip, two GPU draws, independent contact and recovery (' +
      left +
      ' changed channels)',
  })
}
run()
