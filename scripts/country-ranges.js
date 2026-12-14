// Rebuild from the two pipe-separated Kew WCVP v16 files. This is a
// maintenance task only. The editor does not download any range data.
import { createReadStream, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { join } from 'node:path'
import { speciesCatalog } from '../src/catalog.js'
import { countryPlans } from '../src/plants/countries.js'

const folder = process.argv[2]
if (!folder) throw Error('Pass the extracted WCVP v16 folder as the first argument.')
const lines = (name) =>
  createInterface({
    input: createReadStream(join(folder, 'wcvp_' + name + '.csv'), { encoding: 'utf8' }),
    crlfDelay: Infinity,
  })
// Only areas wholly in the country. GRB omits the shared island of Ireland.
// Also omit the shared Himalayan areas in India. These are lower bounds.
const areas = {
  usa: 'ASK ALU HAW ILL IOW KAN MIN MSO NDA NEB OKL SDA WIS CNT INI MAI MAS MIC NWH NWJ NWY OHI PEN RHO VER WVA ARI CAL NEV UTA NWM TEX ALA ARK DEL FLA GEO KTY LOU MRY MSI NCA SCA TEN VRG WDC COL IDA MNT ORE WAS WYO',
  canada: 'NUN NWT YUK ABT BRC MAN SAS NBR NSC ONT QUE NFL PEI LAB',
  mexico: 'MXC MXE MXG MXI MXN MXS MXT',
  australia: 'NFK NSW NTA QLD WAU SOA TAS VIC',
  japan: 'JAP NNS OGA KZN',
  china: 'CHC CHH CHI CHM CHN CHQ CHS CHT CHX',
  colombia: 'CLM',
  india: 'ASS IND LDV AND NCB',
  'south-africa': 'CPP NAT OFS TVL',
  uk: 'GRB',
  brazil: 'BZN BZE BZC BZL BZS',
  madagascar: 'MDG',
  ecuador: 'ECU GAL',
}
const country = new Map(Object.entries(areas).flatMap(([k, s]) => s.split(' ').map((a) => [a, k])))
// Resolve synonym targets by name, never by an arbitrary homonym. Unplaced
// Acer floridanum (Chapm.) Pax and the homonym of Prunus dulcis resolving to
// sweet cherry are deliberately excluded. Do not infer a species from a section.
const synonyms = {
  'Coreopsis palmata': 'Anacis palmata',
  'Picea glauca': 'Picea laxa',
  'Morella pensylvanica': 'Myrica pensylvanica',
  'Chamaenerion angustifolium': 'Epilobium angustifolium',
  'Eucalyptus largiflorens': 'Eucalyptus bicolor',
  'Leptospermum laevigatum': 'Gaudium laevigatum',
  'Rhagodia spinescens': 'Chenopodium spinescens',
  'Matteuccia struthiopteris': 'Onoclea struthiopteris',
  'Cinnamomum camphora': 'Camphora officinarum',
  'Anemone hupehensis': 'Eriocapitella hupehensis',
  'Phyllostachys bambusoides': 'Phyllostachys reticulata',
  'Colocasia gigantea': 'Leucocasia gigantea',
  'Echinocactus grusonii': 'Kroenleinia grusonii',
  'Sorbus aria': 'Aria edulis',
  'Ammophila arenaria': 'Calamagrostis arenaria',
  'Sorbus torminalis': 'Aria torminalis',
  'Thaumatophyllum bipinnatifidum': 'Philodendron bipinnatifidum',
  'Hibiscus brackenridgei': 'Sabdariffa brackenridgei',
}
// WCVP uses a single terminal i for Big Bluestem.
const wanted = new Map(
  speciesCatalog.map(({ botanicalName: n }) => [
    synonyms[n] ?? (n === 'Andropogon gerardii' ? 'Andropogon gerardi' : n),
    n,
  ]),
)
const accepted = new Map(),
  redirects = new Map()
for await (const line of lines('names')) {
  const v = line.split('|'),
    n = v[21]
  if (v[2] !== 'Species' || v[5] || v[7]) continue
  if (v[3] === 'Synonym' && synonyms[n]) redirects.set(n, v[23])
  if (v[3] !== 'Accepted' || !wanted.has(n)) continue
  if (accepted.has(n)) throw Error('Ambiguous accepted name ' + n)
  accepted.set(n, { id: v[0], powo: v[28], original: wanted.get(n), tags: new Set() })
}
const byId = new Map()
for (const row of accepted.values()) {
  if (synonyms[row.original] && redirects.get(row.original) !== row.id)
    throw Error('Verify synonym ' + row.original)
  byId.set(row.id, row)
}
for await (const line of lines('distribution')) {
  const v = line.split('|')
  const row = byId.get(v[1])
  if (!row || v[8] !== '0') continue
  // Check every WCVP area, including countries without an editor collection.
  // An uncertain or historical record elsewhere also rules out this narrower filter.
  if (v[6] !== 'MDG') row.outsideMadagascar = true
  if (country.has(v[6]) && v[9] === '0' && v[10] === '0') {
    row.tags.add(country.get(v[6]))
    if (country.get(v[6]) === 'ecuador') (row.ecuador ??= new Set()).add(v[6])
  }
}
const records = [],
  onlyMadagascar = [],
  ecuador = []
for (const { botanicalName } of speciesCatalog) {
  const match = accepted.get(
    synonyms[botanicalName] ??
      (botanicalName === 'Andropogon gerardii' ? 'Andropogon gerardi' : botanicalName),
  )
  if (!match?.tags.size) continue
  if (match.tags.has('madagascar') && !match.outsideMadagascar)
    onlyMadagascar.push('  ' + JSON.stringify(botanicalName) + ',')
  if (match.ecuador)
    ecuador.push(
      '  ' +
        JSON.stringify(botanicalName) +
        ': ' +
        JSON.stringify([...match.ecuador].sort().join(' ')) +
        ',',
    )
  const tags = Object.keys(countryPlans).filter((k) => match.tags.has(k))
  records.push(
    '  ' + JSON.stringify(botanicalName) + ': ' + JSON.stringify([match.powo, tags.join(' ')]) + ',',
  )
}
const output =
  '// Derived from R. Govaerts, WCVP v16, Royal Botanic Gardens, Kew (2026).\n// https://doi.org/10.34885/egs6-cp24 · CC BY 3.0 https://creativecommons.org/licenses/by/3.0/\n// scripts/country-ranges.js selects species, resolves names and groups native areas.\n// Botanical name -> accepted POWO identifier and space-separated country tags.\n// prettier-ignore\nexport const ranges = {\n' +
  records.join('\n') +
  '\n}\n\n// Species with a confirmed native record in MDG and no non-introduced record elsewhere.\n// prettier-ignore\nexport const madagascarOnly = [\n' +
  onlyMadagascar.join('\n') +
  '\n]\n\n// Native areas for Ecuador. Mainland and island records are independent.\n// prettier-ignore\nexport const ecuadorAreas = {\n' +
  ecuador.join('\n') +
  '\n}\n'
const file = 'src/plants/country-ranges.js'
if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8').replaceAll('\r\n', '\n') !== output)
    throw Error('Refresh country ranges')
} else writeFileSync(file, output)
console.log(records.length + ' mapped plants')
