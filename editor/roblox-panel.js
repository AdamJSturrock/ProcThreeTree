import * as T from 'three'
import { meshPreview } from './mesh-preview.js'
import { planTreeLODs, createMeshLOD } from '../src/lod.js'
import { download, glb } from './export.js'
import { robloxMesh } from './roblox-mesh.js'
import { robloxBlocks, rbxmx } from './roblox-blocks.js'
import './roblox.css'

const el = (id) => document.getElementById('roblox' + id)
const format = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 3 })

function blockPreview(parts) {
  const boxes = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), parts.length)
  const matrix = new T.Matrix4(),
    colour = new T.Color()
  parts.forEach(({ size, center, color }, i) => {
    boxes.setMatrixAt(i, matrix.makeScale(...size).setPosition(center))
    boxes.setColorAt(i, colour.setHex(color))
  })
  boxes.computeBoundingBox()
  return {
    object: boxes,
    bounds: boxes.boundingBox,
    parts,
    dispose() {
      boxes.dispose()
      boxes.geometry.dispose()
      boxes.material.dispose()
    },
  }
}

function build(tree, blocks) {
  const scale = +el('Scale').value
  if (blocks) return blockPreview(robloxBlocks(tree, +el('Grid').value, scale))
  const profile = el('Detail').value
  const factor = planTreeLODs(tree, { profile, count: 1, system: 'none' }).levels[0].factor
  const source = factor === 1 ? tree : createMeshLOD(tree, factor)
  try {
    const object = robloxMesh(source, scale)
    return { object, bounds: object.bounds, triangles: object.triangles, dispose: object.dispose }
  } finally {
    if (source !== tree) source.dispose()
  }
}

export function robloxPanel(notify) {
  const dialog = el('Dialog'),
    save = el('Download'),
    label = save.querySelector('span')
  let tree,
    file,
    view,
    result,
    saving = false,
    blocks = false
  function fail(error) {
    el('Error').textContent = error.message
    el('Error').hidden = false
  }
  function update() {
    el('Glb').setAttribute('aria-pressed', String(!blocks))
    el('Xml').setAttribute('aria-pressed', String(blocks))
    el('MeshRow').hidden = el('MeshHelp').hidden = blocks
    el('BlockRow').hidden = el('BlockHelp').hidden = el('CollisionRow').hidden = !blocks
    el('Error').hidden = true
    label.textContent = blocks ? 'Download RBXMX' : 'Download GLB'
    result?.dispose()
    result = null
    save.disabled = true
    el('Stats').textContent = ''
    try {
      result = build(tree, blocks)
      const count = blocks ? result.parts.length : result.object.children.length
      const height = result.bounds.max.y - result.bounds.min.y
      const kind = blocks ? 'part' : 'MeshPart'
      const stats =
        format(count) +
        ' ' +
        kind +
        (count === 1 ? '' : 's') +
        (blocks ? '' : ' · ' + format(result.triangles) + ' tris')
      el('Stats').textContent = stats + ' · ' + format(height) + ' studs tall'
      save.disabled = false
      view?.show(result)
    } catch (error) {
      if (!result) view?.show(null)
      fail(error)
    }
  }
  el('Grid').onchange = el('Scale').onchange = el('Detail').onchange = update
  el('Glb').onclick = () => {
    if (blocks) {
      blocks = false
      update()
    }
  }
  el('Xml').onclick = () => {
    if (!blocks) {
      blocks = true
      update()
    }
  }
  el('Close').onclick = () => dialog.close()
  dialog.oncancel = (e) => {
    if (saving) e.preventDefault()
  }
  dialog.onclose = () => {
    result?.dispose()
    view?.dispose()
    tree = result = view = null
    document.getElementById('export').focus()
  }
  save.onclick = async () => {
    if (!result || saving) return
    dialog.inert = saving = true
    const title = label.textContent
    label.textContent = 'Preparing…'
    try {
      const data = blocks
        ? rbxmx(tree.name, result.parts, el('Collision').checked)
        : await glb(result.object)
      download(data, file + '-roblox.' + (blocks ? 'rbxmx' : 'glb'))
      dialog.close()
      notify('Roblox model exported')
    } catch (error) {
      fail(error)
    } finally {
      dialog.inert = saving = false
      label.textContent = title
    }
  }
  return (model, profile, filename) => {
    if (dialog.open) return
    tree = model
    file = filename
    el('Name').textContent = tree.name
    el('Detail').options[0].textContent = tree.recipe.detail === 'closeup' ? 'Close-up' : 'Balanced'
    el('Detail').value = profile
    dialog.showModal()
    try {
      view = meshPreview(el('View'))
    } catch {
      el('View').textContent = 'Preview unavailable'
    }
    update()
  }
}
