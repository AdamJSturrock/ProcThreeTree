import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { planTreeLODs, createMeshLOD } from '../src/lod.js'
import { download, glb } from './export.js'
import { lights } from './studio.js'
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

// A separate orbit camera keeps the editor camera, effects, active impostor
// and path-tracing samples untouched. Draw only on change while open.
function preview(host) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  host.replaceChildren(renderer.domElement)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32)
  lights(scene)
  const orbit = new OrbitControls(camera, renderer.domElement)
  orbit.enablePan = false
  const render = () => renderer.render(scene, camera)
  let bounds, object
  function fit() {
    if (!bounds || !host.clientWidth || !host.clientHeight) return
    const w = host.clientWidth,
      h = host.clientHeight
    renderer.setSize(w, h, false)
    const size = bounds.getSize(new T.Vector3())
    const direction = camera.position.clone().sub(orbit.target).normalize()
    orbit.target.copy(bounds.getCenter(new T.Vector3()))
    camera.aspect = w / h
    const distance = Math.max(size.x / camera.aspect, size.y, size.z / camera.aspect) * 2.4
    camera.near = distance * 0.002
    camera.far = distance * 12
    orbit.minDistance = distance * 0.22
    orbit.maxDistance = distance * 4
    camera.position.copy(orbit.target).addScaledVector(direction, distance)
    camera.updateProjectionMatrix()
    orbit.update()
    render()
  }
  orbit.addEventListener('change', render)
  const observer = new ResizeObserver(fit)
  observer.observe(host)
  return {
    show(model) {
      if (object) scene.remove(object)
      if (!model) {
        bounds = object = null
        renderer.clear()
        return
      }
      if (!object) {
        const size = model.bounds.getSize(new T.Vector3())
        const low = size.y * 1.5 < Math.max(size.x, size.z)
        camera.position.copy(orbit.target).add(new T.Vector3(0.58, low ? 0.87 : 0.32, 1))
      }
      object = model.object
      bounds = model.bounds
      scene.add(object)
      fit()
    },
    dispose() {
      observer.disconnect()
      orbit.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      host.replaceChildren()
    },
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
      view = preview(el('View'))
    } catch {
      el('View').textContent = 'Preview unavailable'
    }
    update()
  }
}
