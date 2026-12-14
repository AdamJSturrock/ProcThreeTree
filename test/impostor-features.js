import * as T from 'three'
import { createTree, bakeImpostor, createImpostor } from '../src/index.js'
import { lights, frame } from '../editor/studio.js'

const post = (name, body) => fetch('/' + name, { method: 'POST', body })
const check = (ok, msg) => {
  if (!ok) throw Error(msg)
}

function readPixels(renderer, scene, cam, size) {
  renderer.render(scene, cam)
  const gl = renderer.getContext()
  const buf = new Uint8Array(size * size * 4)
  gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, buf)
  check(gl.getError() === gl.NO_ERROR, 'GL error')
  return buf
}

function meanLuma(buf) {
  let sum = 0,
    count = 0
  for (let i = 0; i < buf.length; i += 4) {
    if (buf[i + 3] > 128) {
      sum += 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2]
      count++
    }
  }
  return { count, luma: count ? sum / count : 0 }
}

async function run() {
  const size = 256
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true })
  renderer.setSize(size, size)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap

  const scene = new T.Scene()
  const cam = new T.PerspectiveCamera(28, 1, 0.1, 200)
  const { sun } = lights(scene)
  sun.position.set(-24, 40, 20)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(1024)
  sun.shadow.camera.left = sun.shadow.camera.bottom = -25
  sun.shadow.camera.right = sun.shadow.camera.top = 25
  sun.shadow.camera.near = 1
  sun.shadow.camera.far = 120

  const tree = createTree({ species: 'English Oak', resolution: 128, branches: 6, forks: 3 })
  const atlas = bakeImpostor(renderer, tree, { grid: 5, tile: 128, supersample: 1 })
  const imp = createImpostor(atlas, { castShadow: true, receiveShadow: true })
  scene.add(imp)
  const center = frame(tree, cam)
  sun.target.position.copy(center)
  scene.add(sun.target)

  // 1. Shadow receiving: place a large shadow-casting wall between sun and impostor.
  const litStats = meanLuma(readPixels(renderer, scene, cam, size))
  const sunDir = sun.position.clone().sub(center).normalize()
  const blocker = new T.Mesh(
    new T.BoxGeometry(30, 30, 1),
    new T.MeshStandardMaterial({ color: 0x444444 }),
  )
  blocker.position.copy(center).addScaledVector(sunDir, 20)
  blocker.lookAt(center)
  blocker.castShadow = true
  scene.add(blocker)
  const shadowStats = meanLuma(readPixels(renderer, scene, cam, size))
  scene.remove(blocker)
  blocker.geometry.dispose()
  blocker.material.dispose()
  const prevSun = sun.intensity
  sun.intensity = 0
  const hemiOnlyStats = meanLuma(readPixels(renderer, scene, cam, size))
  sun.intensity = prevSun
  check(
    litStats.count > 1000 &&
      shadowStats.luma < litStats.luma * 0.8 &&
      Math.abs(shadowStats.luma - hemiOnlyStats.luma) < 3,
    `Impostor shadow receiving failed: lit=${litStats.luma.toFixed(1)} shadowed=${shadowStats.luma.toFixed(1)} hemiOnly=${hemiOnlyStats.luma.toFixed(1)}`,
  )

  // 2. Bayer dithered cross-fade.
  imp.setFade(0.5)
  const halfStats = meanLuma(readPixels(renderer, scene, cam, size))
  check(
    Math.abs(halfStats.count / litStats.count - 0.5) < 0.08,
    `Impostor fade(0.5) mismatch: ${halfStats.count}/${litStats.count}`,
  )
  imp.setFade(0)
  const zeroStats = meanLuma(readPixels(renderer, scene, cam, size))
  check(zeroStats.count === 0, `Impostor fade(0) left ${zeroStats.count} pixels`)
  imp.setFade(1)

  imp.dispose()
  atlas.dispose()
  renderer.dispose()

  // 3. Reversed-depth buffer bake + render + depth intersection test.
  const revRenderer = new T.WebGLRenderer({
    alpha: true,
    antialias: false,
    preserveDrawingBuffer: true,
    reversedDepthBuffer: true,
  })
  revRenderer.setSize(size, size)
  const revAtlas = bakeImpostor(revRenderer, tree, { grid: 5, tile: 128, supersample: 1 })
  const revImp = createImpostor(revAtlas)
  const revScene = new T.Scene()
  lights(revScene)
  revScene.add(revImp)
  cam.position.copy(center).add(new T.Vector3(0, 0, 40))
  cam.lookAt(center)
  const plane = new T.Mesh(new T.PlaneGeometry(100, 100), new T.MeshBasicMaterial({ color: 0x0000ff }))
  plane.position.copy(center)
  revScene.add(plane)
  const blue = () =>
    readPixels(revRenderer, revScene, cam, size).filter((v, i) => i % 4 === 2 && v === 255).length
  const pixels = size * size
  const counts = []
  for (const dz of [-10, 0.5, 10]) {
    plane.position.z = center.z + dz
    counts.push(pixels - blue())
  }
  check(
    counts[0] > counts[1] && counts[1] > 100 && counts[2] === 0,
    `Reversed-depth intersection failed: ${counts}`,
  )
  plane.geometry.dispose()
  plane.material.dispose()
  revImp.dispose()
  revAtlas.dispose()
  tree.dispose()
  revRenderer.dispose()

  await post(
    'result',
    `PASS shadow(lit=${litStats.luma.toFixed(1)},shadowed=${shadowStats.luma.toFixed(1)}) fade(0.5=${(halfStats.count / litStats.count).toFixed(2)},0=0) revZ(${counts.join(',')})`,
  )
}
run()
