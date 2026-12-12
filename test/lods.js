import * as T from 'three'
import {
  createTree,
  bakeImpostor,
  createImpostor,
  loadAtlas,
  createTreeLODChain,
  impostorSystems,
} from '../src/index.js'
import { lodBundle } from '../editor/export.js'
import { unzipSync, strFromU8 } from 'fflate'
import { lights, frame } from '../editor/studio.js'
const check = (ok, message) => {
  if (!ok) throw Error(message)
}
async function run() {
  const renderer = new T.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(192, 192)
  const tree = createTree({ species: 'Quiver Tree', resolution: 128, branches: 8 })
  const cam = new T.PerspectiveCamera(28, 1, 0.01, 2000)
  const scene = new T.Scene()
  lights(scene)
  frame(tree, cam)
  const gl = renderer.getContext()
  function read() {
    renderer.render(scene, cam)
    const pixels = new Uint8Array(192 * 192 * 4)
    gl.readPixels(0, 0, 192, 192, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    check(gl.getError() === gl.NO_ERROR, 'GL error')
    check(pixels.filter((v, i) => i % 4 === 3 && v > 0).length > 130, 'Empty view')
    return pixels
  }
  for (const [i, system] of impostorSystems.entries()) {
    const format = ['glb', 'gltf', 'obj', 'glb'][i]
    const settings = {
      count: 3,
      system,
      format,
      collision: 'branches',
      grid: 3,
      tile: 96,
      supersample: 1,
    }
    const atlas = bakeImpostor(renderer, tree, settings)
    const group = createTreeLODChain(tree, atlas, settings)
    scene.add(group)
    for (let j = 0; j < 3; j++) {
      group.showLevel(j)
      read()
      check(
        renderer.info.render.triangles === group.plan.levels[j].triangles,
        'Incorrect triangle count',
      )
    }
    group.showLevel(3)
    const pixels = read()
    await fetch('/' + system, { method: 'POST', body: renderer.domElement.toDataURL() })
    scene.remove(group)
    group.dispose()
    const files = unzipSync(await lodBundle(renderer, tree, atlas, settings))
    const json = (file) => JSON.parse(strFromU8(files[file]))
    const plan = json('lod.json')
    const collision = json(plan.collision)
    check(collision.capsules.length >= 6 && collision.mode === 'branches', 'Missing collision')
    check(json('recipe.json').version === 1, 'Missing recipe version')
    check(plan.system === system && plan.levels.length === 4, 'Invalid manifest')
    for (const level of plan.levels.slice(0, 3)) {
      const data = files[level.file]
      if (format === 'glb')
        check(
          new DataView(data.buffer, data.byteOffset).getUint32(0, true) === 0x46546c67,
          'Invalid GLB',
        )
      if (format === 'gltf')
        check(json(level.file).buffers[0].uri.startsWith('data:'), 'Missing embedded buffer')
      if (format !== 'obj') {
        const gltf =
          format === 'glb'
            ? JSON.parse(
                strFromU8(
                  data.subarray(20, 20 + new DataView(data.buffer, data.byteOffset).getUint32(12, true)),
                ),
              )
            : json(level.file)
        check(
          gltf.nodes.some(
            (node) => JSON.stringify(node.extras?.treegenCollision) === JSON.stringify(collision),
          ),
          'Collider mismatch',
        )
      }
      if (format === 'obj')
        check(
          strFromU8(data).includes('usemtl bark') && files['tree.mtl'] && files['leaf-opacity.png'],
          'Invalid OBJ',
        )
    }
    const loaded = loadAtlas(json('atlas.json'), files['colour.rgba'], files['surface.rgba'])
    const quad = createImpostor(loaded)
    scene.add(quad)
    const reloaded = read()
    check(
      pixels.every((v, index) => v === reloaded[index]),
      'Atlas mismatch ' + system,
    )
    scene.remove(quad)
    quad.dispose()
    loaded.dispose()
    atlas.dispose()
  }
  const files = unzipSync(await lodBundle(renderer, tree, null, { count: 1, system: 'none' }))
  check(
    !files['collision.json'] && files['LOD0.glb'] && !files['LOD1.glb'] && !files['atlas.json'],
    'Mesh-only export',
  )
  const oak = createTree({ resolution: 128 })
  for (const profile of ['game', 'mobile']) {
    const data = unzipSync(await lodBundle(renderer, oak, null, { profile, count: 3, system: 'none' }))
    const plan = JSON.parse(strFromU8(data['lod.json']))
    let previous = oak.stats.triangles
    for (const level of plan.levels) {
      const glb = data[level.file]
      const length = new DataView(glb.buffer, glb.byteOffset).getUint32(12, true)
      const doc = JSON.parse(strFromU8(glb.subarray(20, 20 + length)))
      const count = doc.meshes
        .flatMap((m) => m.primitives)
        .reduce((n, p) => n + doc.accessors[p.indices].count / 3, 0)
      check(count === level.triangles && count < previous, profile + ' exported triangle count')
      previous = count
    }
  }
  const flower = createTree({ species: 'Yellow Flag Iris', detail: 'closeup', resolution: 128 })
  const bundle = unzipSync(await lodBundle(renderer, flower, null, { count: 3, system: 'none' }))
  const flowerPlan = JSON.parse(strFromU8(bundle['lod.json']))
  for (const level of flowerPlan.levels) {
    const bytes = bundle[level.file]
    const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true)
    const doc = JSON.parse(strFromU8(bytes.subarray(20, 20 + length)))
    const primitive = doc.meshes[0].primitives[0]
    const count = doc.accessors[primitive.indices].count / 3
    check(
      count === level.triangles && (level.level ? count <= 6 : count > 1000),
      'Flower geometry missing',
    )
    check(
      primitive.attributes.COLOR_0 !== undefined && doc.images.length >= 3,
      'Flower materials missing',
    )
  }
  flower.dispose()
  oak.dispose()
  tree.dispose()
  await fetch('/result', { method: 'POST', body: 'PASS all impostor modes, mesh levels and bundles' })
}
run()
