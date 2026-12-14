import { pinePreset } from '../src/rules.js'
import { closeExportMenu } from './export-menu.js'

const key = 'treegen-foliage-v1'
const defaults = { pine: 100, tree: 100, cutout: false }
const percent = (n) => (Number.isInteger(n) && n >= 0 && n <= 100 ? n : 100)
export function readPreferences() {
  try {
    const value = JSON.parse(localStorage.getItem(key))
    if (value)
      return { pine: percent(value.pine), tree: percent(value.tree), cutout: value.cutout === true }
  } catch {
    // Browser storage may be disabled for an offline file or embedded editor.
  }
  return { ...defaults }
}
const current = readPreferences()
export const exportCutout = () => current.cutout

// Called only when starting a fresh specimen. Projects, undo, edits and
// the package API stay independent of this browser's preferences.
export function presetOpacity(species) {
  if (!species) return {}
  return { leafOpacity: (pinePreset(species) ? current.pine : current.tree) / 100 }
}

export function setupPreferences(notify) {
  const el = (id) => document.getElementById(id)
  const dialog = el('preferences')
  const types = ['pine', 'tree']
  function fill(values) {
    for (const type of types) {
      const input = el(type + 'Opacity')
      input.value = values[type]
      input.oninput()
    }
    el('forceCutout').checked = values.cutout
  }
  for (const type of types) {
    const input = el(type + 'Opacity')
    input.oninput = () => {
      el(type + 'Mode').value = !input.validity.valid
        ? '0–100'
        : input.valueAsNumber === 100
          ? 'MASK'
          : 'BLEND'
    }
  }
  el('openSettings').onclick = el('exportSettings').onclick = () => {
    closeExportMenu()
    fill(current)
    dialog.showModal()
  }
  el('cancelPreferences').onclick = () => dialog.close()
  el('restorePreferences').onclick = () => fill(defaults)
  el('preferencesForm').onsubmit = (event) => {
    event.preventDefault()
    for (const type of types) current[type] = el(type + 'Opacity').valueAsNumber
    current.cutout = el('forceCutout').checked
    dialog.close()
    try {
      localStorage.setItem(key, JSON.stringify(current))
      notify('Settings saved. Select or reset a tree to use its new opacity.')
    } catch {
      notify('Browser storage unavailable. Settings apply to this session only.')
    }
  }
}
