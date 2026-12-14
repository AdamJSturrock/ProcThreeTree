import {
  epiphyteSettings,
  epiphyteOptions,
  epiphyteLimits,
  epiphyteDefaults,
} from '../src/epiphyte-settings.js'
import { choice, slider } from './controls.js'
import { svg } from './icons.js'

export function epiphytesFromURL(params) {
  if (!params.has('epiphytes')) return
  const settings = { species: params.get('epiphytes') || 'Mixed' }
  for (const key of Object.keys(epiphyteLimits)) {
    const param = 'epiphyte' + key[0].toUpperCase() + key.slice(1)
    if (params.has(param)) settings[key] = Number(params.get(param))
  }
  try {
    return epiphyteSettings(settings)
  } catch {
    return undefined
  }
}

export function epiphytePanel(root, target, { change, begin, commit, forest = false, count }) {
  const panel = document.createElement('section')
  panel.className = 'growth epiphytes'
  const id = forest ? 'forestEpiphytes' : 'epiphytes'
  panel.innerHTML = `<button class="growthToggle" role="switch" id="${id}" aria-checked="${!!target.epiphytes}">${svg('Leaf')}Epiphytes<span></span></button><div class="site"></div>`
  root.append(panel)
  const toggle = panel.firstElementChild,
    site = panel.lastElementChild
  const draft = { ...(target.epiphytes ?? epiphyteDefaults) }
  site.hidden = !target.epiphytes
  toggle.onclick = () => {
    begin?.()
    site.hidden = !site.hidden
    toggle.setAttribute('aria-checked', String(!site.hidden))
    if (site.hidden) delete target.epiphytes
    else target.epiphytes = { ...draft }
    change(true)
  }
  function set(key, value, done) {
    if (done && draft[key] !== value) begin?.()
    draft[key] = value
    target.epiphytes = { ...draft }
    change(done)
  }
  choice(
    site,
    'Attached plant',
    draft.species,
    epiphyteOptions.map((x) => [x, x]),
    (v) => set('species', v, true),
  )
  for (const [key, name, step, unit, multiplier] of [
    ['density', 'Attachment density', 1, '%', 100],
    ['minHeight', 'Minimum height', 1, '%', 100],
    ['maxAngle', 'Max branch angle', 1, '°', 1],
    ['scale', 'Plant scale', 0.01, '×', 1],
  ]) {
    slider(
      site,
      name,
      key,
      step,
      unit,
      draft,
      epiphyteLimits[key],
      (v, done) => set(key, +v, done),
      begin,
      commit,
      undefined,
      multiplier,
    )
  }
  const hint = document.createElement('p')
  hint.textContent =
    'Up to 12 per tree. Height is relative to the tree. Angle is measured from horizontal. Trees without suitable branches stay bare.'
  if (!forest) {
    const output = document.createElement('output')
    output.id = 'epiphyteCount'
    if (count != null) output.textContent = count + ' attached. '
    output.setAttribute('aria-live', 'polite')
    hint.prepend(output)
  }
  site.append(hint)
}
