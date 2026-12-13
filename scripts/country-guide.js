// Rebuild the country table and model links from the same records as the editor.
import { readFileSync, writeFileSync } from 'node:fs'
import { countryCatalog, countrySource } from '../src/index.js'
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
for (const [key, { label, plants, native, target }] of Object.entries(countryCatalog)) {
  const added = countryPlants.filter((p) => p.country === key)
  const anchor = label.toLowerCase().replaceAll(' ', '-')
  table.push(
    row(
      link(label, '#' + anchor),
      starting[key] ?? '–',
      target,
      link(plants.length, url(key)),
      link(native.length, url(key + '-native')),
      added.length,
    ),
  )
  const palettes = Object.entries(countryPalettes).filter(([, group]) =>
    added.some((p) => group.names.includes(p.name)),
  )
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
const file = 'docs/countries.md'
const previous = readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
const start = previous.indexOf('## Coverage\n')
const end = previous.indexOf('## Range data\n')
if (start < 0 || end <= start) throw Error('Missing Coverage or Range data heading')
const text =
  previous.slice(0, start) +
  ['## Coverage', '', ...table, '', ...guides].join('\n') +
  '\n' +
  previous.slice(end)
if (process.argv.includes('--check')) {
  if (text !== previous)
    throw Error('Refresh country totals and links with node scripts/country-guide.js')
} else writeFileSync(file, text)
