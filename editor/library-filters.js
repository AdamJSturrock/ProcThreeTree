import { natureKinds, newGroups } from '../src/nature/catalog.js'
import { treeGroups } from '../src/plants/tree-records.js'
import { palettes } from '../src/plants/field.js'
import { regions } from '../src/plants/regions.js'
import {
  assetCatalog,
  assetKind,
  assetVariants,
  assetTags,
  assetTagGroups,
  countryCatalog,
  brazilBiomes,
  madagascarCollections,
  ecuadorCollections,
  findAssets,
} from '../src/catalog.js'
import { collections, natureCollections, countryPalettes } from './catalog.js'
import { svg } from './icons.js'
import { syncPicker } from './picker.js'

const $ = (id) => document.getElementById(id)
export const titleCase = (tag) =>
  tag === 'usa' ? 'USA' : tag.replaceAll('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase())
export const conditionLabels = {
  old: 'Old growth',
  winter: 'Winter · leafless',
  dead: 'Dead and decaying',
  charred: 'Fire damaged',
  lightning: 'Lightning struck',
  storm: 'Storm damaged',
  snow: 'Snow covered',
  moss: 'Moss covered',
  pollarded: 'Pollarded',
  pruned: 'Pruned',
  uprooted: 'Uprooted',
}

function addOptions() {
  function addCollections(id, entries) {
    const group = $(id)
    for (const [key, { label, names, plants }] of entries) {
      group.append(new Option(label + ' · ' + (names ?? plants).length, key))
    }
  }
  const alphabetical = (groups) =>
    Object.entries(groups).sort((a, b) => a[1].label.localeCompare(b[1].label))
  for (const [label, values] of Object.entries(assetTagGroups)) {
    const group = document.createElement('optgroup')
    group.label = label
    for (const value of values) group.append(new Option(titleCase(value), value))
    $('addTag').append(group)
  }
  for (const [key, label] of Object.entries(natureKinds)) $('plantKind').append(new Option(label, key))
  for (const [key, [label, , count]] of Object.entries(treeGroups))
    $('treeOptions').append(new Option(label + ' · ' + count, key))
  addCollections('newOptions', Object.entries(newGroups))
  addCollections('natureOptions', alphabetical(natureCollections))
  for (const [key, label] of palettes) $('fieldOptions').append(new Option(label, key))
  for (const [key, label] of regions) $('regionOptions').append(new Option(label, key))
  addCollections('brazilBiomeOptions', Object.entries(brazilBiomes))
  addCollections('ecuadorOptions', Object.entries(ecuadorCollections))
  addCollections('madagascarOptions', Object.entries(madagascarCollections))
  addCollections('countryPaletteOptions', Object.entries(countryPalettes))
  for (const [key, { label, plants, native }] of alphabetical(countryCatalog)) {
    $('countryOptions').append(new Option(label + ' · ' + plants.length, key))
    $('nativeOptions').append(new Option(label + ' · ' + native.length, key + '-native'))
  }
}

export function setupFilters(params, refresh) {
  const activeTags = new Set()
  const favouritesButton = $('favourites')
  const starred = () => favouritesButton.classList.contains('selected')
  let favourites = new Set()
  try {
    favourites = new Set(JSON.parse(localStorage.getItem('tree-favourites') || '[]'))
  } catch {}
  let current,
    expanded = false

  function updateStar() {
    const on = favourites.has(current.name)
    $('star').classList.toggle('selected', on)
    $('star').setAttribute('aria-pressed', String(on))
    $('star').title = on ? 'Remove from favourites' : 'Add to favourites'
  }
  $('star').onclick = () => {
    const { name } = current
    if (favourites.has(name)) favourites.delete(name)
    else favourites.add(name)
    try {
      localStorage.setItem('tree-favourites', JSON.stringify([...favourites]))
    } catch {}
    updateStar()
    if (starred()) filterChanged()
  }
  favouritesButton.onclick = () => {
    favouritesButton.classList.toggle('selected')
    filterChanged()
  }
  $('search').oninput = filterChanged
  function syncVariants(value = $('plantVariant').value) {
    const kind = $('plantKind').value
    const category = $('category')
    for (const option of category.options) {
      const group = collections[option.value]
      const disabled =
        Boolean(option.value && kind) &&
        (group ? !Object.keys(group).some((name) => assetKind[name] === kind) : kind !== 'tree')
      if (option.disabled !== disabled) option.disabled = disabled
      if (disabled && option.selected) category.value = ''
    }
    const choices = assetVariants[kind] ?? [...new Set(Object.values(assetVariants).flat())]
    $('plantVariant').replaceChildren(
      new Option('All variants', ''),
      ...choices.map((v) => new Option(conditionLabels[v] ?? titleCase(v), v)),
    )
    if (choices.includes(value)) $('plantVariant').value = value
  }
  $('plantKind').onchange = () => {
    syncVariants()
    filterChanged()
  }
  $('plantVariant').onchange = filterChanged
  function setTags(tags, variant = '', kind = '') {
    $('plantKind').value = Object.hasOwn(assetVariants, kind) ? kind : ''
    syncVariants(variant)
    activeTags.clear()
    for (const tag of tags) activeTags.add(tag)
    $('category').value = ''
    $('search').value = ''
    favouritesButton.classList.remove('selected')
    filterChanged()
  }
  $('category').onchange = filterChanged
  $('addTag').onchange = () => {
    if ($('addTag').value) activeTags.add($('addTag').value)
    $('addTag').value = ''
    filterChanged()
  }
  function tagChip(tag, removable = false) {
    const btn = document.createElement('button')
    btn.textContent = titleCase(tag)
    const selected = activeTags.has(tag)
    btn.setAttribute('aria-pressed', String(selected))
    btn.title = (selected ? 'Remove tag ' : 'Filter by ') + btn.textContent
    if (removable) btn.insertAdjacentHTML('beforeend', svg('X'))
    btn.onclick = () => {
      if (selected) activeTags.delete(tag)
      else activeTags.add(tag)
      filterChanged()
    }
    return btn
  }
  function speciesLabel({ name, alias }) {
    if (
      alias &&
      ($('category').value === 'kutch' ||
        activeTags.has('kutch') ||
        $('search').value.toLowerCase().includes(alias.toLowerCase()) ||
        params.get('species') === alias)
    )
      return alias
    return name
  }

  function specimenTags() {
    const { kind, type, regions, tags, habitats } = current
    const first = [
      ...new Set([
        kind,
        type.toLowerCase(),
        regions[0],
        tags.includes('edible') ? 'edible' : habitats[0],
      ]),
    ]
    const extra = tags.filter((t) => !first.includes(t)).length
    const container = $('specimenTags')
    container.replaceChildren(...(expanded ? tags : first).map((t) => tagChip(t)))
    if (!extra) return
    const toggle = document.createElement('button')
    toggle.textContent = expanded ? 'Less' : '+' + extra
    toggle.title = expanded ? 'Show fewer tags' : 'Show all tags'
    toggle.setAttribute('aria-expanded', String(expanded))
    toggle.onclick = () => {
      expanded = !expanded
      specimenTags()
    }
    container.append(toggle)
  }

  // Filters in the collapsed drawer should still be visible and removable.
  function activeFilters(count) {
    const bar = $('activeTags')
    bar.replaceChildren(...Array.from(activeTags, (t) => tagChip(t, true)))
    const summary = (label, remove) => {
      const chip = document.createElement('button')
      chip.className = 'filterSummary'
      chip.textContent = label
      chip.title = 'Remove filter · ' + label
      chip.setAttribute('aria-label', chip.title)
      chip.insertAdjacentHTML('beforeend', svg('X'))
      chip.onclick = remove
      bar.append(chip)
    }
    for (const id of ['plantKind', 'plantVariant', 'category']) {
      const select = $(id)
      syncPicker(select)
      if (select.value)
        summary(select.selectedOptions[0].label, () => {
          select.value = ''
          select.onchange()
        })
    }
    favouritesButton.setAttribute('aria-pressed', String(starred()))
    if (starred()) summary('Favourites', () => favouritesButton.click())
    if (bar.childElementCount || $('search').value) {
      const clear = document.createElement('button')
      clear.textContent = 'Clear filters'
      clear.className = 'clearFilters'
      clear.onclick = () => setTags([])
      bar.append(clear)
    }
    if (!activeTags.size && bar.childElementCount)
      bar.dataset.results =
        count.toLocaleString('en-US') + ' of ' + assetCatalog.length.toLocaleString('en-US')
    else delete bar.dataset.results
  }
  function filterChanged() {
    $('name').textContent = speciesLabel(current)
    specimenTags()
    refresh()
  }
  function query() {
    return { kind: $('plantKind').value, variant: $('plantVariant').value, tags: [...activeTags] }
  }
  function matches() {
    const filter = $('category').value
    const collection = Object.hasOwn(collections, filter) ? collections[filter] : null
    const onlyFavourites = starred()
    return findAssets({ ...query(), search: $('search').value }).filter(
      ({ name, type, isTree }) =>
        (!onlyFavourites || favourites.has(name)) &&
        (collection ? Object.hasOwn(collection, name) : !filter || (isTree && type === filter)),
    )
  }

  addOptions()
  const collectionKey = params.get('collection')
  if (Object.hasOwn(collections, collectionKey)) $('category').value = collectionKey
  for (const value of (params.get('tags') || '').split(',')) {
    const tag = value
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, '-')
    if (assetTags.includes(tag)) activeTags.add(tag)
  }
  if (Object.hasOwn(assetVariants, params.get('kind'))) $('plantKind').value = params.get('kind')
  syncVariants(params.get('variant'))

  return {
    matches,
    activeFilters,
    query,
    setTags,
    speciesLabel,
    emptyFavourites: () => starred() && !favourites.size,
    identify(recipe) {
      $('seed').value = recipe.seed
      const changed = current?.name !== recipe.species
      if (changed) current = assetCatalog.find((item) => item.name === recipe.species)
      const donors = []
      for (const [key, part] of [['barkSource', 'bark'], ['leafSource', 'leaves']]) {
        if (recipe[key] && recipe[key] !== 'native' && recipe[key] !== recipe.species)
          donors.push(recipe[key] + ' ' + part)
      }
      $('latin').textContent = donors.length ? donors.join(' · ') : current.botanicalName
      $('latin').classList.toggle('mixed', donors.length > 0)
      if (!changed) return
      $('name').textContent = speciesLabel(current)
      expanded = false
      updateStar()
      specimenTags()
    },
  }
}
