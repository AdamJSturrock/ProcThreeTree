// Rebuild the country table and model links from the same records as the editor.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { brazilBiomes, brazilSource, countryCatalog, countrySource } from '../src/index.js'
import { countryPlants, countryPhotos } from '../src/plants/countries/index.js'
import { countryPalettes } from '../editor/catalog.js'

const starting = {
  usa: 213,
  canada: 95,
  mexico: 49,
  australia: 116,
  japan: 62,
  china: 62,
  colombia: 52,
  india: 41,
  'south-africa': 40,
  uk: 34,
  brazil: 30,
  madagascar: 5,
  ecuador: 1,
}
const url = (key, species) =>
  'https://samg-coder.github.io/ProcThreeTree/?' +
  new URLSearchParams(species ? { collection: key, species } : { collection: key })
const link = (name, href) => '[' + name + '](' + href + ')'
const row = (...fields) => '| ' + fields.join(' | ') + ' |'
const table = [
  '| Collection | Starting count | Minimum | Current | Kew native | New models |',
  '| --- | ---: | ---: | ---: | ---: | ---: |',
]
const guides = []
const biomeRows = []
const brazilGuide = []
const galleries = { madagascar: [], ecuador: [] }
for (const [key, { label, plants }] of Object.entries(brazilBiomes)) {
  const added = countryPlants.filter((p) => p.country === 'brazil' && p.region.startsWith(label))
  const habitats = Object.entries(countryPalettes).filter(([, g]) =>
    added.some((p) => g.names.includes(p.name)),
  )
  const slug = key.slice('brazil-'.length)
  biomeRows.push(
    row(link(label, '#' + slug), added.length, link(plants.length, url(key, added[0].name))),
  )
  brazilGuide.push(
    '## ' + label,
    '',
    habitats
      .map(([k, g]) => link(g.label.split(' / ')[1] + ' (' + g.names.length + ')', url(k, g.names[0])))
      .join(' · '),
    '',
    '![' + label + ' plants at full detail](brazil-' + slug.replace('-forest', '') + '.webp)',
    '',
    '<details>',
    '<summary>Compare ' + added.length + ' presets with the reference material</summary>',
    '',
    '| Model | Kew | Brazil | Reference | What to compare |',
    '| --- | --- | --- | --- | --- |',
  )
  for (const { name, latin } of added) {
    const [provider, photo, note] = countryPhotos[name]
    const [group] = habitats.find(([, g]) => g.names.includes(name))
    const source = brazilSource(latin)
    if (!source || !countrySource(latin) || !plants.some((p) => p.name === name))
      throw Error('Check Brazil record for ' + latin)
    brazilGuide.push(
      row(
        link(name, url(group, name)),
        link('*' + latin + '*', countrySource(latin)),
        link('Flora', source),
        link(provider, photo),
        note,
      ),
    )
  }
  brazilGuide.push('', '</details>', '')
}
for (const [key, { label, plants, native, target }] of Object.entries(countryCatalog)) {
  const added = countryPlants.filter((p) => p.country === key)
  const anchor = label.toLowerCase().replaceAll(' ', '-')
  table.push(
    row(
      link(label, key === 'brazil' || galleries[key] ? key + '.md' : '#' + anchor),
      starting[key] ?? '–',
      target,
      link(plants.length, url(key)),
      link(native.length, url(key + '-native')),
      added.length,
    ),
  )
  if (key === 'brazil') continue
  const palettes = Object.entries(countryPalettes).filter(([, group]) =>
    added.some((p) => group.names.includes(p.name)),
  )
  if (galleries[key]) {
    const guide = galleries[key]
    guide.push('| Group | New models |', '| --- | ---: |')
    for (const [, { label, names }] of palettes) {
      const section = label.split(' / ')[1]
      guide.push(row(link(section, '#' + section.toLowerCase().replaceAll(' ', '-')), names.length))
    }
    guide.push('')
    for (const [group, { label, names }] of palettes) {
      const section = label.split(' / ')[1]
      const image = group + '.webp'
      if (!existsSync('docs/' + image)) throw Error('Missing gallery ' + image)
      guide.push(
        '### ' + section,
        '',
        link('Open all ' + names.length + ' presets', url(group, names[0])),
        '',
        '![' + section + ' at full detail](' + image + ')',
        '',
        '<details>',
        '<summary>Compare models, native ranges and reference photos</summary>',
        '',
        '| Model | Botanical name and native range | Reference | What to compare |',
        '| --- | --- | --- | --- |',
      )
      for (const name of names) {
        const { latin } = added.find((p) => p.name === name)
        const [provider, photo, note] = countryPhotos[name]
        const source = countrySource(latin)
        if (!source || !native.some((p) => p.name === name))
          throw Error('Check ' + label + ' record for ' + latin)
        guide.push(
          row(
            link(name, url(group, name)),
            link('*' + latin + '*', source),
            link(provider, photo),
            note,
          ),
        )
      }
      guide.push('', '</details>', '')
    }
    continue
  }
  guides.push(
    '## ' + label,
    '',
    palettes
      .map(([groupKey, { label, names }]) => {
        const habitat = label.split(' / ')[1]
        return link(habitat + ' (' + names.length + ')', url(groupKey, names[0]))
      })
      .join(' · '),
    '',
    '![' + label + ' additions at Full detail](country-' + key + '.webp)',
    '',
    '<details>',
    '<summary>Open the ' + added.length + ' models and their references</summary>',
    '',
    '| Model | Botanical name and native range | Reference | What to compare |',
    '| --- | --- | --- | --- |',
  )
  for (const { name, latin } of added) {
    const [provider, photo, note] = countryPhotos[name]
    const [group] = palettes.find(([, g]) => g.names.includes(name))
    const source = countrySource(latin)
    if (!source) throw Error('Missing Kew identifier for ' + latin)
    guides.push(
      row(link(name, url(group, name)), link('*' + latin + '*', source), link(provider, photo), note),
    )
  }
  guides.push('', '</details>', '')
}
function update(file, content) {
  const previous = readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
  const start = previous.indexOf('## Coverage\n')
  const end = previous.indexOf('## Range data\n')
  if (start < 0 || end <= start) throw Error('Missing Coverage or Range data heading')
  const text =
    previous.slice(0, start) + ['## Coverage', '', ...content].join('\n') + '\n' + previous.slice(end)
  if (process.argv.includes('--check')) {
    if (text !== previous)
      throw Error('Refresh country totals and links with node scripts/country-guide.js')
  } else writeFileSync(file, text)
}
update('docs/countries.md', [...table, '', ...guides])
for (const [country, guide] of Object.entries(galleries)) update('docs/' + country + '.md', guide)
update('docs/brazil.md', [
  '| Biome | New models | All recorded plants |',
  '| --- | ---: | ---: |',
  ...biomeRows,
  '',
  ...brazilGuide,
])
