import { isNature } from '../src/nature/catalog.js'
import { svg } from './icons.js'
import stats from './library-stats.json'
import './library.css'

const $ = (id) => document.getElementById(id)
const format = new Intl.NumberFormat('en-US')
const region = (value) =>
  value === 'usa' ? 'USA' : value.replaceAll('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase())
const day = new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
const clock = new Intl.DateTimeFormat('en-AU', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const dateCell = (key, value) => {
  const date = new Date(value)
  return (
    '<div class="stamp ' +
    key +
    '"><small>' +
    columns[key][0] +
    '</small><time datetime="' +
    value +
    '" title="' +
    date.toLocaleString() +
    '">' +
    day.format(date) +
    ' <b class="clock">' +
    clock.format(date) +
    '</b></time></div>'
  )
}
const columns = {
  created: ['Created', (item) => item.createdAt],
  updated: ['Last updated', (item) => item.updatedAt],
  name: ['Name', (item) => item.name],
  botanical: ['Scientific / family', (item) => item.botanicalName],
  type: ['Category', (item) => item.type],
  kind: ['Asset type', (item) => item.kind],
  region: ['Region', (item) => item.regions[0]],
  height: ['Height', (item) => item.height],
  triangles: ['Triangles', (item) => stats[item.name].triangles],
  game: ['Game tris', (item) => stats[item.name].game],
  mobile: ['Mobile tris', (item) => stats[item.name].mobile],
  leaves: ['Foliage', (item) => stats[item.name].leaves],
}
const metrics = ['height', 'triangles', 'game', 'mobile']
const descriptions = {
  height: 'Preset height in metres',
  triangles: 'Triangles when opened at the default detail and seed',
  game: 'Triangles at Game LOD 0',
  mobile: 'Triangles at Mobile LOD 0',
  leaves: 'Leaf, stem or card count at the default seed',
  region: 'First listed region',
}
const collator = new Intl.Collator('en', { sensitivity: 'base' })
const compare = (a, b) => (typeof a === 'number' ? a - b : collator.compare(a, b))

export function setupLibrary(refresh, initialSort, initialView) {
  const library = $('library'),
    trees = $('trees'),
    select = $('sortSpecies'),
    header = $('detailHead')
  const views = [...$('libraryViews').children]
  const storage = 'treegen.library.v1'
  let view = 'grid'
  for (const [key, [name]] of Object.entries(columns)) {
    for (const desc of [false, true])
      select.add(new Option(name + (desc ? ' ↓' : ' ↑'), key + (desc ? '-desc' : '')))
  }
  for (const key of ['name', 'type', ...metrics, 'created', 'updated']) {
    const button = document.createElement('button')
    button.dataset.key = key
    button.title = 'Sort by ' + (descriptions[key] ?? columns[key][0]).toLowerCase()
    button.textContent = { triangles: 'Tris', game: 'Game', mobile: 'Mobile' }[key] ?? columns[key][0]
    button.onclick = () => {
      select.value = select.value === key ? key + '-desc' : key
      select.onchange()
    }
    header.append(button)
  }
  function sync() {
    trees.classList.toggle('compact', view === 'list')
    trees.classList.toggle('details', view === 'details')
    header.hidden = view !== 'details'
    for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === view))
    const [field, desc] = select.value.split('-')
    select.title = 'Sort assets · ' + select.selectedOptions[0].textContent
    for (const button of header.children) {
      button.querySelector('svg')?.remove()
      const active = button.dataset.key === field
      button.setAttribute('aria-pressed', String(active))
      if (active) button.insertAdjacentHTML('beforeend', svg(desc ? 'ArrowDown' : 'ArrowUp'))
    }
  }
  function update() {
    sync()
    try {
      localStorage.setItem(storage, JSON.stringify({ view, sort: select.value }))
    } catch {}
    refresh()
    trees.scrollTop = 0
    trees.parentElement.scrollTop = 0
  }
  function show(next) {
    view = next
    update()
  }
  for (const button of views) button.onclick = () => show(button.dataset.view)
  select.onchange = update
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(storage))
  } catch {}
  const preferredView = initialView ?? saved?.view
  if (views.some((b) => b.dataset.view === preferredView)) view = preferredView
  const sort = initialSort ?? saved?.sort
  if ([...select.options].some((option) => option.value === sort)) select.value = sort
  sync()
  const toggle = $('filterToggle')
  function filters(open) {
    library.classList.toggle('foldFilters', !open)
    toggle.setAttribute('aria-expanded', String(open))
  }
  const small = matchMedia('(max-width: 880px), (max-height: 640px)')
  filters(!small.matches)
  small.addEventListener('change', () => filters(!small.matches))
  toggle.onclick = () => filters(library.classList.contains('foldFilters'))
  return {
    show,
    sort(items) {
      const [key, desc] = select.value.split('-')
      if (key === 'default') return items
      const value = columns[key][1]
      return items.sort(
        (a, b) => (desc ? -1 : 1) * compare(value(a), value(b)) || collator.compare(a.name, b.name),
      )
    },
    decorate(button, item) {
      if (view !== 'details') return
      const { name, kind, type, regions, height } = item
      const counts = stats[name]
      const unit = isNature(name)
        ? 'surfaces'
        : kind === 'fern'
          ? 'fronds'
          : ['flower', 'crop'].includes(kind)
            ? 'stems'
            : kind === 'grass'
              ? 'planes'
              : 'leaves'
      const place = region(regions[0]) + (regions.length > 1 ? ' +' + (regions.length - 1) : '')
      const category =
        kind === 'rock' ? 'Rock · ' + type : type.toLowerCase() === kind ? type : 'Tree · ' + type
      const cell = (key, value) =>
        '<div class="cell ' +
        key +
        '" title="' +
        descriptions[key] +
        '"><small>' +
        columns[key][0] +
        '</small>' +
        value +
        '</div>'
      button
        .querySelector('span')
        .insertAdjacentHTML(
          'beforeend',
          kind === 'rock'
            ? '<small>Solid mesh</small>'
            : '<small>' + format.format(counts.leaves) + ' ' + unit + '</small>',
        )
      button.insertAdjacentHTML(
        'beforeend',
        '<div class="classification">' +
          category +
          '<small title="' +
          regions.map(region).join(', ') +
          '">' +
          place +
          '</small></div>' +
          cell('height', height + ' m') +
          metrics
            .slice(1)
            .map((key) => cell(key, format.format(counts[key])))
            .join('') +
          dateCell('created', item.createdAt) +
          dateCell('updated', item.updatedAt),
      )
      button.setAttribute(
        'aria-label',
        [
          name,
          item.botanicalName,
          category,
          place,
          height + ' metres',
          counts.triangles + ' triangles',
          counts.game + ' game triangles',
          counts.mobile + ' mobile triangles',
          kind === 'rock' ? 'solid mesh' : counts.leaves + ' ' + unit,
          'Created ' + new Date(item.createdAt).toLocaleString(),
          'Last updated ' + new Date(item.updatedAt).toLocaleString(),
        ].join(', '),
      )
    },
  }
}
