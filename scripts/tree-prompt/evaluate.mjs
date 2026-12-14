// Check the shipped quantized encoder on the separate synthetic validation set.
import { readFileSync } from 'node:fs'
import { loadEncoder } from '../../editor/tree-prompt/encoder.js'
const predict = loadEncoder(readFileSync('editor/tree-prompt/english.bin'))
const rows = JSON.parse(readFileSync('.local/tree-ai/validation.json'))
const { metadata, targets } = JSON.parse(readFileSync('.local/tree-ai/targets.json'))
let intent = 0,
  whole = 0,
  roles = 0,
  rolesCorrect = 0,
  overflow = 0
let designs = 0,
  designsFound = 0,
  donorsCorrect = 0,
  values = 0,
  deviation = 0
for (const [domain, row] of rows) {
  const result = predict(row.map(([word]) => word))
  if (!result) {
    overflow++
    continue
  }
  let ok = result[0].tag === domain
  if (ok) intent++
  for (const { index, tag, concept } of result.slice(1)) {
    const target = row[index][1]
    if (target.startsWith('design/')) {
      designs++
      if (concept) {
        designsFound++
        const expected = targets[target]
        let k = 0
        for (const [role, choices] of Object.entries(metadata.choices))
          if (concept.sources[role] === choices[expected[k++]]) donorsCorrect++
        for (const [field, [lo, hi]] of Object.entries(metadata.fields)) {
          deviation += Math.abs((concept.controls[field] - lo) / (hi - lo) - expected[k++])
          values++
        }
        for (const key of metadata.colours)
          for (const channel of concept.controls[key]) {
            deviation += Math.abs(channel - expected[k++])
            values++
          }
      }
    }
    if (target.startsWith('source/')) {
      roles++
      if (target === tag) rolesCorrect++
    }
    if (target !== tag) ok = false
  }
  if (ok) whole++
}
console.log({
  rows: rows.length,
  intent,
  whole,
  roles,
  rolesCorrect,
  overflow,
  designs,
  designsFound,
  donorsCorrect,
  donors: designs * 3,
  normalisedMeanAbsoluteError: deviation / values,
})
