// Read the Darwin Core archive distributed by Jardim Botânico do Rio de Janeiro.
// Use species records only. An explicit synonym must point to a unique accepted taxon.
import { createReadStream, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { countryCatalog } from '../src/catalog.js'
import { brazil } from '../src/plants/countries/brazil/index.js'

const folder = process.argv[2]
if (!folder || folder.startsWith('--'))
  throw Error('Pass the extracted Flora e Funga do Brasil folder first.')
async function* rows(file, required) {
  const lines = createInterface({
    input: createReadStream(join(folder, file), { encoding: 'utf8' }),
    crlfDelay: Infinity,
  })
  let columns
  for await (const line of lines) {
    if (!line) continue
    const fields = line.split('\t')
    if (!columns) {
      columns = required.map((k) => fields.indexOf(k))
      if (columns.includes(-1)) throw Error('Missing Darwin Core fields in ' + file)
    } else yield columns.map((i) => fields[i])
  }
}

const biomes = new Map([
  ['Amazônia', 'amazon'],
  ['Mata Atlântica', 'atlantic-forest'],
  ['Cerrado', 'cerrado'],
  ['Caatinga', 'caatinga'],
  ['Pantanal', 'pantanal'],
  ['Pampa', 'pampa'],
])
const wanted = new Set(countryCatalog.brazil.native.map((p) => p.botanicalName))
const accepted = new Set(),
  assignments = new Map(),
  records = new Map()
const taxa = [
  'id',
  'acceptedNameUsageID',
  'genus',
  'specificEpithet',
  'taxonRank',
  'taxonomicStatus',
  'scientificName',
]
for await (const [id, alias, genus, epithet, rank, status, scientific] of rows('taxon.txt', taxa)) {
  if (rank !== 'ESPECIE') continue
  const name = genus + ' ' + epithet
  const valid = status === 'NOME_ACEITO'
  if (valid) accepted.add(id)
  if (!wanted.has(name) || (!valid && !alias)) continue
  // WCVP 666941-1 is Martius' species. The later Engel homonym
  // refers to E. precatoria and must not contribute its distribution.
  if (name === 'Euterpe oleracea' && scientific !== 'Euterpe oleracea Mart.') continue
  if (!assignments.has(name)) assignments.set(name, new Set())
  assignments.get(name).add(valid ? id : alias)
}

const distribution = ['id', 'countryCode', 'establishmentMeans', 'occurrenceRemarks']
for await (const [id, country, status, meta] of rows('distribution.txt', distribution)) {
  if (country !== 'BR' || status !== 'Nativa' || !accepted.has(id) || !meta) continue
  const domains = JSON.parse(meta).phytogeographicDomain
  if (!domains?.length) continue
  if (!records.has(id)) records.set(id, new Set())
  for (const domain of domains) {
    if (!biomes.has(domain)) throw Error('Unknown phytogeographic domain ' + domain)
    records.get(id).add(biomes.get(domain))
  }
}

const lines = [],
  used = new Set(),
  mapped = new Set()
for (const name of [...wanted].sort()) {
  const ids = assignments.get(name)
  if (!ids || ids.size !== 1) {
    console.warn('Unresolved name', name, [...(ids ?? [])])
    continue
  }
  const [id] = ids
  const entry = records.get(id)
  if (!entry) {
    console.warn('No native biome record', name)
    continue
  }
  if (!/^\d+$/.test(id) || used.has(id)) throw Error('Duplicate or invalid taxon ' + name + ' ' + id)
  mapped.add(name)
  used.add(id)
  const areas = [...biomes.values()].filter((b) => entry.has(b))
  const plant = brazil.find((p) => p.latin === name)
  if (plant && !areas.some((b) => plant.region.toLowerCase().startsWith(b.replaceAll('-', ' '))))
    throw Error('Check habitat group for ' + name)
  lines.push('  ' + JSON.stringify(name) + ': [' + id + ', ' + JSON.stringify(areas.join(' ')) + '],')
}
for (const p of brazil) {
  if (!mapped.has(p.latin)) throw Error('Missing evidence for ' + p.latin)
}

const source = [
  '// Flora e Funga do Brasil, Jardim Botânico do Rio de Janeiro, v393.434.',
  '// https://doi.org/10.15468/1mtkaw · CC BY 4.0 https://creativecommons.org/licenses/by/4.0/',
  '// scripts/brazil-biomes.js selects native species and groups recorded domains.',
  '// Botanical name -> accepted national taxon number, space-separated biome keys.',
  '// prettier-ignore',
  'export const brazilDomains = {',
  ...lines,
  '}',
  '',
].join('\n')
const path = 'src/plants/brazil-domains.js'
if (process.argv.includes('--check')) {
  if (readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== source)
    throw Error('Refresh Brazil domains')
} else writeFileSync(path, source)
console.log(lines.length + ' Brazilian native species with biome records')
