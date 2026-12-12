import './model-dates.js'
import { writeFileSync, readFileSync } from 'node:fs'
import { grow, rules, assetCatalog, planTreeLODs } from '../src/index.js'
import { specimenDetail } from '../editor/detail.js'

// Count real triangles at the default seed, without textures or a GPU. A small
// static index keeps library sorting independent of mesh generation on mobile.
function measure(species, detail) {
  const recipe = rules({ species, detail })
  const { wood, foliage, leaves } = grow(recipe)
  const stats = { triangles: (wood.index.count + foliage.index.count) / 3, leaves }
  return { recipe, stats, children: [{ geometry: wood }, { geometry: foliage }] }
}
const rows = assetCatalog.map(({ name }) => {
  const model = measure(name, specimenDetail(name))
  const reduced = model.recipe.detail === 'balanced' ? model : measure(name, 'balanced')
  const count = (profile) => planTreeLODs(reduced, { profile }).levels[0].triangles
  const { triangles, leaves } = model.stats
  const result = { triangles, leaves, game: count('game'), mobile: count('mobile') }
  for (const tree of new Set([model, reduced])) for (const mesh of tree.children) mesh.geometry.dispose()
  return '  ' + JSON.stringify(name) + ': ' + JSON.stringify(result)
})
const json = '{\n' + rows.join(',\n') + '\n}\n'
const path = 'editor/library-stats.json'
if (process.argv.includes('--check')) {
  if (readFileSync(path, 'utf8') !== json)
    throw Error('Run npm run library:stats after changing the generator or presets.')
} else writeFileSync(path, json)
