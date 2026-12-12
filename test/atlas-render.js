import * as T from 'three'
import { bakeImpostor, createTree, createImpostor, diagnosticViews, loadAtlas } from '../src/index.js'
import { frame, lights } from '../editor/studio.js'
import { atlasFiles } from '../editor/export.js'
import { unzipSync, strFromU8 } from 'fflate'
const check = (pass, text) => {
  if (!pass) throw Error(text)
}
async function run() {
  const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  r.setSize(288, 288)
  const gl = r.getContext(),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(30, 1, 0.001, 200)
  lights(scene)
  const model = createTree({ species: 'Golden Barrel Cactus', resolution: 128 })
  frame(model, cam)
  let count = 0
  const read = (label, save = false) => {
    r.render(scene, cam)
    const px = new Uint8Array(288 * 288 * 4)
    gl.readPixels(0, 0, 288, 288, gl.RGBA, gl.UNSIGNED_BYTE, px)
    check(
      gl.getError() === gl.NO_ERROR && px.filter((v, i) => i % 4 === 3 && v > 0).length > 700,
      'Empty ' + label,
    )
    if (save) fetch('/' + label, { method: 'POST', body: r.domElement.toDataURL() })
    count++
    return px
  }
  for (const [i, system] of ['sphere', 'latitude', 'depth', 'ringBlend', 'billboard'].entries()) {
    const opts = {
      system,
      grid: 5,
      tile: 64,
      supersample: [4, 2, 3, 1, 1][i],
      yaw: 39,
      pitch: 13,
      padding: 3,
      normalStrength: 1.3,
      occlusion: 0.61,
      pivot: 'trunk',
      blend: i === 2 ? 'adaptive' : 'bilinear',
      parallax: 'iterative',
      iterations: 4,
      alphaMode: 'dither',
      softness: 0.2,
      backlight: 0.32,
      channels: 'separate',
    }
    const atlas = bakeImpostor(r, model, opts),
      q = createImpostor(atlas, { castShadow: true })
    scene.add(q)
    if (i < 2)
      for (const pos of [
        [0, -1, 0.001],
        [0.4, -0.8, -0.3],
        [0, 1, 0.001],
        [0.001, 0, 1],
        [-0.001, 0, 1],
      ]) {
        cam.position
          .fromArray(pos)
          .normalize()
          .multiplyScalar(5 * atlas.radius)
          .add(atlas.center)
        cam.lookAt(atlas.center)
        read(system + ' underside')
      }
    frame(model, cam)
    const pixels = read(system + ' normal')
    const files = unzipSync(await atlasFiles(r, atlas, model.recipe))
    const meta = JSON.parse(strFromU8(files['atlas.json']))
    check(
      meta.settings.yaw === 39 &&
        meta.settings.iterations === 4 &&
        meta.settings.channels === 'separate',
      'Metadata loss',
    )
    for (const map of ['coverage', 'albedo', 'depth', 'normal', 'roughness']) {
      const bytes = files[map + '.png']
      check(
        bytes?.[0] === 137 && new DataView(bytes.buffer, bytes.byteOffset).getUint32(16) === atlas.size,
        map + ' PNG invalid',
      )
    }
    for (const [idx, debug] of diagnosticViews.entries()) {
      q.updateImpostor(opts, debug)
      read('inspect' + idx, i === 0)
    }
    q.updateImpostor(
      {
        ...opts,
        blend: 'nearest',
        parallax: 'none',
        alphaMode: 'cutout',
        depthMode: 'plane',
        brightness: 0.3,
      },
      'lit',
    )
    check(
      read(system + ' live').some((x, j) => Math.abs(x - pixels[j]) > 10),
      'No live change',
    )
    scene.remove(q)
    q.dispose()
    const copy = loadAtlas(meta, files['colour.rgba'], files['surface.rgba'])
    const mesh = createImpostor(copy)
    scene.add(mesh)
    check(
      read(system + ' loaded').every((v, k) => pixels[k] === v),
      'Atlas settings lost ' + system,
    )
    scene.remove(mesh)
    mesh.dispose()
    copy.dispose()
    atlas.dispose()
  }
  model.dispose()
  await fetch('/result', {
    method: 'POST',
    body: 'PASS ' + count + ' advanced atlas views, both poles, exact reloads and separate channels',
  })
}
run()
