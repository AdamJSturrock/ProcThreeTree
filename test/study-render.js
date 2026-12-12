// Render real exported GLBs. The two cameras in a pair are identical, including clipping and fit.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { assetCatalog, createTree, compareStudy } from '../src/index.js'
import { glb } from '../editor/export.js'
import { frame, lights } from '../editor/studio.js'
import { specimenDetail } from '../editor/detail.js'

const examples = [
  ['English Oak', 'diameter', 'Trunk at 1.3 m'],
  ['Silver Birch', 'crown', 'Crown radius'],
  ['River Red Gum', 'blade', 'Leaf chord'],
  ['Lombardy', 'crown', 'Crown radius'],
  ['Maize', 'height', 'Canopy height'],
  ['Western Sword Fern', 'height', 'Plant height'],
]

const group = process.env.STUDY_ASSETS
const labels = {
  radius: ['diameter', 'Trunk Ø'],
  spread: ['crown', 'Crown radius'],
  leafSize: ['blade', 'Blade chord'],
  height: ['height', 'Height'],
  arrangement: ['arrangement', 'Leaf pairs'],
}
async function run() {
  const items = group ? group.rows.map(([id, key]) => [assetCatalog[id].name, ...labels[key]]) : examples
  const columns = group ? 3 : 2
  const scale = group ? 0.5 : 1
  const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  r.setSize(520 * scale, 456 * scale)
  const camera = new T.PerspectiveCamera(28, 1, 0.001, 200)
  const sheet = document.createElement('canvas')
  sheet.width = (24 + columns * 1080) * scale
  sheet.height = (24 + Math.ceil(items.length / columns) * 600) * scale
  const ctx = sheet.getContext('2d')
  ctx.fillStyle = '#e4e8e3'
  ctx.fillRect(0, 0, sheet.width, sheet.height)
  ctx.scale(scale, scale)
  for (const [n, [species, metric, label]] of items.entries()) {
    const x = 24 + (n % columns) * 1080,
      y = 24 + Math.floor(n / columns) * 600
    const result = compareStudy({
      species,
      detail: specimenDetail(species),
      resolution: group ? 256 : 512,
    })
    if (!result.changes.length) throw Error('Missing trial ' + species)
    const pair = [createTree(result.original), createTree(result.recipe)]
    const union = {
      bounds: pair[0].bounds.clone().union(pair[1].bounds),
      recipe: pair[0].recipe,
      children: pair.flatMap((t) => t.children),
    }
    frame(union, camera, 520 / 456)
    ctx.fillStyle = '#fafbf8'
    ctx.fillRect(x, y, 1056, 576)
    ctx.fillStyle = '#202e28'
    ctx.font = group ? '600 32px sans-serif' : '600 30px sans-serif'
    ctx.fillText(species, x + 24, y + 45, 565)
    ctx.font = group ? '27px sans-serif' : '24px sans-serif'
    ctx.fillStyle = '#53655d'
    ctx.textAlign = 'right'
    ctx.fillText(label + '  /  Seed ' + result.recipe.seed, x + 1032, y + 45, 425)
    ctx.textAlign = 'left'
    let originalPixels
    for (const [i, t] of pair.entries()) {
      const data = i ? result.after : result.before
      const { scene: model } = await new GLTFLoader().parseAsync(await glb(t), '')
      const scene = new T.Scene()
      lights(scene)
      scene.add(model)
      r.render(scene, camera)
      const bounds = new T.Box3().setFromObject(model, true)
      const extent = bounds.getSize(new T.Vector3())
      if (
        r.info.render.triangles !== data.triangles ||
        Math.abs(bounds.max.y - data.height) > 1e-5 ||
        Math.abs(extent.x - data.width) > 1e-5 ||
        Math.abs(extent.z - data.depth) > 1e-5
      )
        throw Error('GLB mismatch ' + species + (i ? ' trial' : ' original'))
      const left = x + 4 + i * 528
      ctx.drawImage(r.domElement, left, y + 58, 520, 456)
      const pixels = ctx.getImageData(left * scale, (y + 58) * scale, 520 * scale, 456 * scale).data
      if (!pixels.some((v, j) => j % 4 === 0 && v < 220)) throw Error('Empty render ' + species)
      if (i && !pixels.some((v, j) => v !== originalPixels[j]))
        throw Error('Identical renders ' + species)
      originalPixels = pixels
      ctx.fillStyle = i ? '#006648' : '#35403a'
      ctx.font = group ? '600 29px sans-serif' : '600 26px sans-serif'
      ctx.textAlign = 'center'
      const v = data[metric]
      const text =
        metric === 'arrangement'
          ? i
            ? 'Opposite'
            : 'Native'
          : v < 1
            ? (v * 1000).toFixed(0) + ' mm'
            : v.toFixed(2) + ' m'
      ctx.fillText((i ? 'Trial   ' : 'Original   ') + text, x + 264 + i * 528, y + 548)
      ctx.textAlign = 'left'
      model.traverse((m) => {
        if (!m.isMesh) return
        m.geometry.dispose()
        for (const v of Object.values(m.material)) if (v?.isTexture) v.dispose()
        m.material.dispose()
      })
      t.dispose()
    }
    ctx.fillStyle = '#e4e8e3'
    ctx.fillRect(x + 527, y + 68, 2, 486)
  }
  await fetch('/' + (group?.name ?? 'study-comparisons'), { method: 'POST', body: sheet.toDataURL() })
  await fetch('/result', {
    method: 'POST',
    body:
      'PASS ' + 2 * items.length + ' exported GLBs, reloaded dimensions, triangle counts and renders',
  })
}
run()
