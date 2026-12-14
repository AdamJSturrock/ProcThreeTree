import { isNature } from '../src/nature/catalog.js'
import { setupFilters, titleCase } from './library-filters.js'
import { svg } from './icons.js'
import { syncPicker } from './picker.js'
import stats from './library-stats.json'
import './library.css'

const $ = (id) => document.getElementById(id)
const format = new Intl.NumberFormat('en-US')
const day = new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
const clock = new Intl.DateTimeFormat('en-AU', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
function dateCell(key, value) {
  const date = new Date(value)
  const title = date.toLocaleString()
  const html = `<div class="stamp ${key}"><small>${columns[key][0]}</small><time datetime="${value}" title="${title}">${day.format(date)} <b class="clock">${clock.format(date)}</b></time></div>`
  return { html, title }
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

function addDetails(button, item, label) {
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
  const place = titleCase(regions[0]) + (regions.length > 1 ? ' +' + (regions.length - 1) : '')
  const category = kind === 'rock' ? 'Rock · ' + type : item.isTree ? 'Tree · ' + type : type
  const created = dateCell('created', item.createdAt)
  const updated = dateCell('updated', item.updatedAt)
  const cells = metrics.map((key) => {
    const value = key === 'height' ? height + ' m' : format.format(counts[key])
    return `<div class="cell ${key}" title="${descriptions[key]}"><small>${columns[key][0]}</small>${value}</div>`
  })
  const foliage = kind === 'rock' ? 'Solid mesh' : format.format(counts.leaves) + ' ' + unit
  button.querySelector('span').insertAdjacentHTML('beforeend', `<small>${foliage}</small>`)
  button.insertAdjacentHTML(
    'beforeend',
    `<div class="classification">${category}<small title="${regions.map(titleCase).join(', ')}">${place}</small></div>` +
      cells.join('') +
      created.html +
      updated.html,
  )
  return [
    label,
    item.botanicalName,
    category,
    place,
    height + ' metres',
    counts.triangles + ' triangles',
    counts.game + ' game triangles',
    counts.mobile + ' mobile triangles',
    foliage,
    'Created ' + created.title,
    'Last updated ' + updated.title,
  ].join(', ')
}

// Vite resolves the image table once. In the single-file build its values
// are data URLs, so avoid interpolating them into markup on every keystroke.
const thumbnails = import.meta.glob('./images/*.webp', { eager: true, query: '?url', import: 'default' })
function assetCards(trees, openAsset) {
  const cards = new Map()
  let selected = new Set(),
    forest = false
  const template = document.createElement('button')
  template.className = 'tree'
  template.setAttribute('aria-pressed', 'false')
  template.innerHTML = '<img draggable="false" alt="" loading="lazy" decoding="async"><span></span>'

  function mark(button, active) {
    button.classList.toggle('selected', active)
    button.setAttribute('aria-pressed', String(active))
    if (active) button.insertAdjacentHTML('beforeend', svg('Check'))
    else button.querySelector('svg')?.remove()
  }
  const title = (card) => card.title + (forest ? '\nOpen individual asset' : '')
  function create(item, label) {
    const { id, name, tags, height } = item
    const button = template.cloneNode(true)
    button.firstChild.src = thumbnails['./images/' + id + '.webp']
    const text = button.querySelector('span')
    const latin = document.createElement('em')
    latin.textContent = item.botanicalName
    text.append(label, latin)
    if (selected.has(name)) mark(button, true)
    button.onclick = () => openAsset(item)
    const card = {
      button,
      label,
      title: label + ' · ' + height + ' m\n' + tags.map(titleCase).join(' · '),
    }
    button.title = title(card)
    cards.set(name, card)
    return card
  }

  return {
    select(species, models) {
      const next = new Set(models ? models.map((m) => m.species) : [species])
      if (forest !== !!models) {
        forest = !!models
        for (const card of cards.values()) card.button.title = title(card)
      }
      for (const name of new Set([...selected, ...next])) {
        if (selected.has(name) === next.has(name)) continue
        const card = cards.get(name)
        if (card) mark(card.button, next.has(name))
      }
      selected = next
    },
    render(items, filters, detailed) {
      if (!items.length) {
        const empty = document.createElement('p')
        empty.className = 'empty'
        empty.textContent = filters.emptyFavourites()
          ? 'Star an asset to keep it here.'
          : 'No matching assets. Try a different name or remove a filter.'
        trees.replaceChildren(empty)
        return
      }
      const buttons = new Set()
      for (const item of items) {
        const label = filters.speciesLabel(item)
        let card = cards.get(item.name)
        if (card?.label !== label) card = create(item, label)
        const { button } = card
        if (detailed && !card.description) card.description = addDetails(button, item, label)
        if (detailed && !button.hasAttribute('aria-label'))
          button.setAttribute('aria-label', card.description)
        else if (!detailed && button.hasAttribute('aria-label')) button.removeAttribute('aria-label')
        buttons.add(button)
      }
      // Keep the DOM order identical to the keyboard and forest order. In
      // particular, narrowing a search only removes the rows that disappeared.
      for (const child of Array.from(trees.children)) if (!buttons.has(child)) child.remove()
      let cursor = trees.firstElementChild
      for (const button of buttons) {
        if (button === cursor) cursor = cursor.nextElementSibling
        else trees.insertBefore(button, cursor)
      }
    },
  }
}

export function setupLibrary(params, openAsset, onFilter) {
  const library = $('library'),
    trees = $('trees'),
    select = $('sortSpecies'),
    header = $('detailHead')
  const views = [...$('libraryViews').children]
  const storage = 'treegen.library.v1'
  let view = 'grid',
    items
  const cards = assetCards(trees, openAsset)
  const filters = setupFilters(params, () => {
    refresh()
    onFilter()
  })

  function refresh() {
    items = filters.matches()
    const [key, desc] = select.value.split('-')
    if (key !== 'default') {
      const value = columns[key][1]
      items.sort(
        (a, b) => (desc ? -1 : 1) * compare(value(a), value(b)) || collator.compare(a.name, b.name),
      )
    }
    $('count').textContent = items.length
    filters.activeFilters(items.length)
    cards.render(items, filters, view === 'details')
    trees.scrollTop = 0
  }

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
    syncPicker(select)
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
    trees.parentElement.scrollTop = 0
  }
  function show(next) {
    if (view === next) return
    view = next
    update()
  }
  for (const button of views) button.onclick = () => show(button.dataset.view)
  select.onchange = update
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(storage))
  } catch {}
  const preferredView = params.get('library') ?? saved?.view
  if (views.some((b) => b.dataset.view === preferredView)) view = preferredView
  const sort = params.get('sort') ?? saved?.sort
  if ([...select.options].some((option) => option.value === sort)) select.value = sort
  sync()
  refresh()
  const toggle = $('filterToggle')
  function expandFilters(open) {
    library.classList.toggle('foldFilters', !open)
    toggle.setAttribute('aria-expanded', String(open))
  }
  const small = matchMedia('(max-width: 880px), (max-height: 640px)')
  expandFilters(!small.matches)
  small.addEventListener('change', () => expandFilters(!small.matches))
  toggle.onclick = () => expandFilters(library.classList.contains('foldFilters'))
  return {
    show,
    get items() {
      return items
    },
    setTags: filters.setTags,
    forestFilters: () => ({ ...filters.query(), species: items.map((item) => item.name) }),
    select(recipe, models) {
      filters.identify(recipe)
      cards.select(recipe.species, models)
    },
  }
}
