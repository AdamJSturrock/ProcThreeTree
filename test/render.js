import * as T from 'three'
import { checkFoliagePass } from './foliage-render.js'
import { specimenDetail } from '../editor/detail.js'
import {
  createTree,
  assetCatalog,
  bakeImpostor,
  bakeImpostorAsync,
  createImpostor,
  loadAtlas,
  createTreeLOD,
} from '../src/index.js'
import { lights, frame } from '../editor/studio.js'
import { textures, atlasFiles } from '../editor/export.js'
import { unzipSync, strFromU8 } from 'fflate'
const post = (name, body) => fetch('/' + name, { method: 'POST', body })
const makeThumbs = process.env.THUMBS
const check = (ok, msg) => {
  if (!ok) throw Error(msg)
}
async function run() {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  const size = makeThumbs ? 240 : 256
  renderer.setSize(size, size)
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(28, 1, 0.01, 100)
  const { sun } = lights(scene)
  const read = () => {
    renderer.render(scene, cam)
    const gl = renderer.getContext(),
      buf = new Uint8Array(size * size * 4)
    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, buf)
    check(gl.getError() === gl.NO_ERROR, 'GL error')
    return buf
  }
  if (makeThumbs) {
    for (const [id, species] of assetCatalog.map((s) => s.name).entries()) {
      if (makeThumbs.includes('-')) {
        const [low, high] = makeThumbs.split('-').map(Number)
        if (id < low || id > high) continue
      }
      const tree = createTree({
        species,
        detail: specimenDetail(species),
        resolution: assetCatalog[id].kind === 'rock' ? 1024 : 256,
      })
      scene.add(tree)
      frame(tree, cam)
      read()
      await post('tree' + id, renderer.domElement.toDataURL())
      scene.remove(tree)
      tree.dispose()
    }
    return post('result', 'PASS preset thumbnails')
  }
  const tree = createTree()
  const bundle = unzipSync(await textures(tree))
  check(Object.keys(bundle).filter((name) => name.endsWith('.png')).length === 7, 'Missing PBR maps')
  const { width, height, data } = tree.maps.bark.orm.image
  const ctx = document.createElement('canvas').getContext('2d')
  ctx.canvas.width = width
  ctx.canvas.height = height
  for (const channel of ['orm', 'height']) {
    const bitmap = await createImageBitmap(
      new Blob([bundle['bark-' + channel + '.png']], { type: 'image/png' }),
    )
    ctx.drawImage(bitmap, 0, 0)
    bitmap.close()
    const pixels = ctx.getImageData(0, 0, width, height).data
    for (let y = 0; y < height; y += 17)
      for (let x = 0; x < width; x += 13) {
        const src = 4 * ((height - 1 - y) * width + x)
        const dst = 4 * (y * width + x)
        check(pixels[dst + 3] === 255, 'Unexpected PBR alpha')
        for (let c = 0; c < 3; c++)
          check(
            pixels[dst + c] === data[src + (channel === 'height' ? 3 : c)],
            'Corrupt bark ' + channel,
          )
      }
  }
  const center = frame(tree, cam),
    original = cam.position.clone()
  const abort = new AbortController()
  let cancelled = false
  try {
    await bakeImpostorAsync(renderer, tree, {
      grid: 3,
      tile: 64,
      signal: abort.signal,
      onProgress() {
        check(renderer.getRenderTarget() === null && renderer.autoClear, 'Yielded with leaked state')
        abort.abort()
      },
    })
  } catch (err) {
    if (err.name !== 'AbortError') throw err
    cancelled = true
  }
  check(cancelled, 'Cancellation ignored')
  const atlas = bakeImpostor(renderer, tree)
  check(renderer.getRenderTarget() === null && renderer.autoClear, 'Renderer state leaked')
  const files = unzipSync(await atlasFiles(renderer, atlas, tree.recipe))
  const loaded = loadAtlas(
    JSON.parse(strFromU8(files['atlas.json'])),
    files['colour.rgba'],
    files['surface.rgba'],
  )
  const mesh = createImpostor(atlas),
    standalone = createImpostor(loaded)
  scene.add(tree, mesh)
  const scores = []
  for (const [i, dir] of [
    [0.32, 0.14, 1],
    [1, 0.01, 0],
    [-0.5, 0.38, 0.74],
    [-1, 1.8, -0.27],
    [0, 1, 0.0001],
  ].entries()) {
    cam.position.copy(center).addScaledVector(new T.Vector3(...dir).normalize(), tree.recipe.height * 4)
    cam.lookAt(center)
    tree.visible = true
    mesh.visible = false
    const a = read()
    if (!i) await post('mesh', renderer.domElement.toDataURL())
    tree.visible = false
    mesh.visible = true
    const b = read()
    if (!i) await post('impostor', renderer.domElement.toDataURL())
    let intersection = 0,
      union = 0,
      diff = 0
    for (let k = 0; k < b.length; k += 4) {
      const x = a[k + 3] > 110,
        y = b[k + 3] > 110
      if (x && y) {
        intersection++
        for (let c = 0; c < 3; c++) diff += Math.abs(a[k + c] - b[k + c])
      }
      if (x || y) union++
    }
    const iou = intersection / union,
      mae = diff / (intersection * 3)
    scores.push([iou.toFixed(3), mae.toFixed(1)])
    check(iou > 0.6 && mae < 55, 'Silhouette / colour mismatch ' + JSON.stringify(scores))
  }
  // A plane through the billboard centre must cut the crown, not cover all or none.
  cam.position.copy(center).add(new T.Vector3(0, 0, 40))
  cam.lookAt(center)
  const plane = new T.Mesh(new T.PlaneGeometry(100, 100), new T.MeshBasicMaterial({ color: 0x0000ff }))
  plane.position.copy(center)
  const blue = () => read().filter((v, i) => i % 4 === 2 && v === 255).length
  const pixels = size * size
  scene.add(plane)
  const count = []
  for (const dz of [-10, 0.5, 10]) {
    plane.position.z = center.z + dz
    count.push(pixels - blue())
  }
  check(count[0] > count[1] && count[1] > 100 && count[2] === 0, 'Flat or missing depth ' + count)
  scene.remove(plane)
  plane.geometry.dispose()
  plane.material.dispose()
  const before = read()
  sun.intensity = 0
  const after = read()
  check(after.filter((v, k) => Math.abs(v - before[k]) > 8).length > 1000, 'Relighting failed')
  scene.remove(tree, mesh)
  scene.add(standalone)
  const restored = read()
  check(
    restored.every((v, k) => Math.abs(v - after[k]) <= 2),
    'Atlas reload changed pixels',
  )
  scene.remove(standalone)
  standalone.dispose()
  loaded.dispose()
  sun.intensity = 3.28
  // A transformed instance should choose the same views as a separate
  // depth impostor, even when the eye moves without turning the camera.
  const pose = new T.Matrix4()
    .makeRotationY(1.4)
    .scale(new T.Vector3(0.8, 1.2, 1))
    .setPosition(3, 0, -2)
  const adaptive = createImpostor(atlas, { matrices: [pose], adaptive: true })
  const reference = createImpostor(atlas)
  reference.applyMatrix4(pose)
  scene.add(adaptive, reference)
  const aim = atlas.center.clone().applyMatrix4(pose)
  cam.position.copy(aim).add(new T.Vector3(0, 0, 52))
  cam.lookAt(aim)
  for (const offset of [
    [-5, 0, 52],
    [5, 4, 52],
    [0, 44, 11],
  ]) {
    cam.position.copy(aim).add(new T.Vector3(...offset))
    if (offset[1] > 10) cam.lookAt(aim)
    reference.visible = true
    adaptive.visible = false
    const expected = read()
    reference.visible = false
    adaptive.visible = true
    const actual = read()
    const visible = expected.filter((v, i) => i % 4 === 3 && v > 0).length
    const errors = actual.filter((v, i) => Math.abs(v - expected[i]) > 8).length
    check(
      visible > 200 && errors < visible * 0.05,
      'Eye-relative sampling failed ' + offset + ' ' + errors,
    )
  }
  scene.remove(adaptive, reference)
  adaptive.dispose()
  reference.dispose()
  const matrices = Array.from({ length: 100 }, (_, i) =>
    new T.Matrix4()
      .makeRotationY(i)
      .scale(new T.Vector3(0.24, 0.24, 0.24))
      .setPosition((i % 10) * 2 - 9, 0, Math.floor(i / 10) * 2 - 9),
  )
  const batch = createImpostor(atlas, { matrices, fast: true })
  scene.add(batch)
  cam.position.set(12, 14, 41)
  cam.lookAt(0, 0, 0)
  const forest = read()
  check(
    renderer.info.render.calls === 1 &&
      renderer.info.render.triangles === 200 &&
      forest.some((v) => v > 0),
    'Instancing failed',
  )
  await post('forest', renderer.domElement.toDataURL())
  scene.remove(batch)
  batch.dispose()
  const lod = createTreeLOD(tree, atlas, 35)
  scene.add(lod)
  cam.position.copy(original)
  cam.lookAt(center)
  read()
  check(tree.visible, 'Near LOD failed')
  cam.position.multiplyScalar(3)
  cam.lookAt(center)
  read()
  check(!tree.visible, 'Far LOD failed')
  lod.levels[1].object.dispose()
  mesh.dispose()
  atlas.dispose()
  tree.dispose()
  checkFoliagePass(renderer)
  renderer.dispose()
  await post(
    'result',
    'PASS depth ' +
      count +
      '; silhouette IoU / RGB MAE ' +
      JSON.stringify(scores) +
      '; atlas reload, relight, near/far LOD and 100 instances in one draw',
  )
}
run()
