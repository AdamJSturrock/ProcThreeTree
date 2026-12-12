import { createTreeRig, createWindClip, createTreeColliders } from '../src/index.js'
import { glb, download } from './export.js'
import { svg } from './icons.js'
import { rigView } from './rig-view.js'
import './rig.css'

const el = (id) => document.getElementById('rig' + id)

export function rigPanel(notify) {
  const dialog = el('Dialog'),
    save = el('Download'),
    label = save.querySelector('span')
  let tree,
    rig,
    file,
    view,
    collision,
    saving = false
  const motion = { showBones: true, paused: matchMedia('(prefers-reduced-motion: reduce)').matches }
  function fail(error) {
    el('Error').textContent = error.message
    el('Error').hidden = false
  }
  function preview() {
    if (!rig) return
    const count = +el('Count').value
    const draws = rig.children.filter((m) => m.isSkinnedMesh).length
    el('Stats').textContent =
      rig.skeleton.bones.length +
      ' bones · ' +
      rig.stats.triangles.toLocaleString('en-US') +
      (count === 1 ? ' tris · ' : ' tris each · ') +
      draws +
      ' mesh draw' +
      (draws === 1 ? '' : 's')
    view?.show(rig, count)
  }
  function rebuild() {
    el('Error').hidden = true
    save.disabled = true
    rig?.dispose()
    rig = null
    el('Stats').textContent = ''
    try {
      rig = createTreeRig(tree, { profile: el('Detail').value, maxBones: +el('Budget').value })
      save.disabled = false
      preview()
    } catch (error) {
      view?.clear()
      fail(error)
    }
  }
  function settings() {
    motion.strength = +el('Strength').value / 100
    motion.speed = +el('Speed').value
    motion.direction = +el('Direction').value
    motion.radius = +el('Radius').value / 100
    for (const input of dialog.querySelectorAll('input[type=range]')) {
      input.style.setProperty('--pct', (100 * (input.value - input.min)) / (input.max - input.min) + '%')
      input.nextElementSibling.value =
        input.value + (input === el('Speed') ? '×' : input === el('Direction') ? '°' : '%')
    }
    el('Duration').textContent = el('Clip').checked ? +(6 / motion.speed).toFixed(2) + ' s' : 'Bind pose'
    el('Bones').setAttribute('aria-pressed', motion.showBones)
    el('Pause').setAttribute('aria-label', motion.paused ? 'Play motion' : 'Pause motion')
    el('Pause').innerHTML = svg(motion.paused ? 'Play' : 'Pause')
    label.textContent = 'Download ' + el('Format').selectedOptions[0].textContent
    view?.invalidate()
  }
  el('Budget').onchange = el('Detail').onchange = rebuild
  el('Count').onchange = preview
  for (const input of dialog.querySelectorAll('input')) input.oninput = settings
  el('Format').onchange = settings
  el('Bones').onclick = () => {
    motion.showBones = !motion.showBones
    settings()
  }
  el('Pause').onclick = () => {
    motion.paused = !motion.paused
    settings()
  }
  el('Push').onclick = () => view?.push()
  el('Close').onclick = () => dialog.close()
  dialog.oncancel = (e) => {
    if (saving) e.preventDefault()
  }
  dialog.onclose = () => {
    view?.dispose()
    rig?.dispose()
    view = rig = tree = null
    document.getElementById('export').focus()
  }
  save.onclick = async () => {
    if (!rig || saving) return
    dialog.inert = saving = true
    label.textContent = 'Preparing…'
    try {
      const format = el('Format').value
      const clips = el('Clip').checked ? [createWindClip(rig, motion)] : []
      const data = await glb(rig, format === 'glb', createTreeColliders(tree, collision), clips)
      download(data, file + '-rig.' + format)
      dialog.close()
      notify('Skeletal mesh exported')
    } catch (error) {
      fail(error)
    } finally {
      dialog.inert = saving = false
      settings()
    }
  }
  return (model, lod, filename) => {
    if (dialog.open) return
    tree = model
    file = filename
    collision = lod.collision
    el('Name').textContent = tree.name
    el('Detail').options[0].textContent = tree.recipe.detail === 'closeup' ? 'Close-up' : 'Balanced'
    el('Detail').value = lod.profile
    const stem = !!(tree.recipe.asset || tree.recipe.planes)
    el('BudgetRow').hidden = stem
    el('Stem').hidden = !stem
    settings()
    dialog.showModal()
    try {
      view = rigView(el('View'), motion)
    } catch {
      el('View').textContent = 'WebGL preview unavailable'
    }
    rebuild()
  }
}
