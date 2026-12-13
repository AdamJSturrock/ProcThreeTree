// Compatible with BlenderCLI's generator.cjs stdin contract. Also accepts a
// previous PTT1 file as a recipe source, without decompressing its binary body.
import { readFileSync, writeFileSync } from 'node:fs'
import { createTree, createMeshLOD, presets } from '../src/index.js'
import { ptt } from '../editor/engine-pack.js'

function source(file) {
  const data = readFileSync(file || 0)
  if (data.toString('ascii', 0, 4) !== 'PTT1') return JSON.parse(data)
  const size = data.readUInt32LE(4)
  if (size > 1048576 || 8 + size > data.length) throw Error('Invalid PTT header')
  return JSON.parse(data.subarray(8, 8 + size))
}
function generate(input) {
  const recipe = input.recipe ?? input
  const profile = input.profile ?? recipe.lod?.profile ?? 'game'
  if (!Object.hasOwn(presets, recipe.species)) throw Error('Unknown species')
  const factors = { game: 0.12, mobile: 0.028, balanced: 1, closeup: 1, full: 1 }
  if (!Object.hasOwn(factors, profile)) throw Error('Invalid mesh profile')
  const tree = createTree({
    ...recipe,
    detail: profile === 'full' ? recipe.detail : profile === 'closeup' ? 'closeup' : 'balanced',
  })
  const model = factors[profile] === 1 ? tree : createMeshLOD(tree, factors[profile])
  try {
    return ptt(model, profile === 'full' ? tree.recipe.detail : profile)
  } finally {
    if (model !== tree) model.dispose()
    tree.dispose()
  }
}
try {
  const [dest, file] = process.argv.slice(2)
  if (dest === '--catalog') writeFileSync(file, JSON.stringify(Object.keys(presets).sort()))
  else if (dest) writeFileSync(dest, generate(source(file)))
  else throw Error('Usage: node scripts/ptt.js output.ptt [recipe.json | previous.ptt]')
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
