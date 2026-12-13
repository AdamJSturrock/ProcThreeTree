import { svg } from './icons.js'
export function section(parent, name, icon) {
  const box = document.createElement('details')
  box.open = true
  box.innerHTML = `<summary>${svg(icon)}${name}${svg('ChevronDown')}</summary>`
  parent.append(box)
  return box
}
export function slider(
  parent,
  title,
  key,
  step,
  unit,
  source,
  bounds,
  change,
  begin,
  commit,
  fallback,
  scale = 1,
) {
  const box = document.createElement('div')
  box.className = 'field'
  const [min, max] = bounds.map((bound) => bound * scale)
  box.innerHTML = `<label class="row">${title}<div><input type="number" min="${min}" max="${max}" step="${step}"><em>${unit}</em></div></label><input aria-label="${title}" type="range" min="${min}" max="${max}" step="${step}">`
  const [num, range] = box.querySelectorAll('input')
  const show = () => {
    const value = (source[key] ?? fallback) * scale
    num.value = value.toFixed(step < 0.01 ? 3 : step < 0.1 ? 2 : step < 1 ? 1 : 0)
    range.value = value
    range.style.setProperty('--pct', (100 * (value - min)) / (max - min) + '%')
  }
  function set(v, done) {
    change(Math.max(min, Math.min(max, Math.round(+v / step) * step)) / scale, done)
    show()
  }
  range.onpointerdown = begin
  range.onkeydown = (e) => {
    if (!e.repeat) begin?.()
  }
  range.oninput = () => set(range.value, false)
  range.onchange = commit
  num.onchange = () => set(num.value, true)
  parent.append(box)
  show()
  return show
}
export function choice(parent, title, value, values, set) {
  const row = document.createElement('label')
  row.className = 'row field'
  row.textContent = title
  const sel = document.createElement('select')
  sel.setAttribute('aria-label', title)
  for (const [v, name] of values) sel.add(new Option(name, v, false, v === value))
  sel.onchange = () => set(values[sel.selectedIndex][0])
  row.append(sel)
  parent.append(row)
}

export const cardOptions = [
  ['flat', 'Flat · 2 tris'],
  ['cross', 'X cross · 4 tris'],
  ['star', 'Star · 6 tris'],
  ['hash', 'Hash # · 8 tris'],
]
