// End-to-end prompts, separate from the synthetic training templates.
// Pass --mesh to build each creative example in the real geometry generator.
import { readFileSync } from 'node:fs'
import { rules, grow } from '../../src/index.js'
import { loadEncoder } from '../../editor/tree-prompt/encoder.js'
import { describeTree } from '../../editor/tree-prompt/recipe.js'
import assert from 'node:assert/strict'

const encoder = loadEncoder(readFileSync('editor/tree-prompt/english.bin'))
const model = (text) => rules(describeTree(text, encoder).recipe)
const creative = [
  'A tree fit for an enchanted woodland',
  'An alien tree for the edge of a crater',
  'A volcanic tree above a river of lava',
  'A ghostly tree in the fog',
  'A sculptural bonsai tree beside a pond',
  'A tree like living coral',
  'A moonlit tree growing on a rock',
  'A tree from a haunted forest',
  'A candy tree in a garden',
  'An icy tree in a mountain pass',
  'A tree in the shape of a chandelier',
  'A tree with a mushroom shaped crown',
  'A tree full of glowing embers',
  'A tree that looks like stained glass',
  'A tree for an underwater kingdom',
  'A tree suited to a desert canyon',
  'A tree for an elven village',
  'A tree for a magical swamp',
  'A copper tree at the entrance to a temple',
  'A tree shaped like a fountain',
  'A giant tree beside a fairy village',
  'A tree made of crystal',
  'A spiral tree with a twisted trunk',
  'A tree covered in starlight',
]
const models = creative.map(model)
const bases = new Set(models.map((p) => p.species))
const combinations = new Set(models.map((p) => [p.species, p.barkSource, p.leafSource].join('/')))
console.log(
  'Creative requests',
  models.length,
  'bases',
  bases.size,
  'distinct donor combinations',
  combinations.size,
)
assert.ok(bases.size >= 18)
const shapes = {
  mushroom: 'Italian Stone Pine',
  chandelier: 'African Baobab',
  spiral: 'Japanese Maple',
  fountain: 'Weeping Willow',
  layered: 'Deodar Cedar',
  bonsai: 'Japanese Black Pine',
  arched: 'Humboldt Willow',
}
const surfaces = {
  crystal: ['Silver Birch', 'Ginkgo'],
  copper: ['Tibetan Cherry', 'Quaking Aspen'],
  ruby: ['Tibetan Cherry', 'Japanese Maple'],
  moonlit: ['Silver Birch', 'Quaking Aspen'],
  volcanic: ['English Yew', 'Japanese Maple'],
  porcelain: ['Silver Birch', 'Southern Magnolia'],
  icy: ['Himalayan Birch', 'Blue Spruce'],
  neon: ['English Yew', 'Ginkgo'],
}
const failures = []
let requests = 0
for (const [shape, base] of Object.entries(shapes)) {
  for (const [bark, [wood]] of Object.entries(surfaces)) {
    for (const [leaves, [, leaf]] of Object.entries(surfaces)) {
      if (bark === leaves) continue
      for (const text of [
        'A ' + shape + ' tree with ' + bark + ' bark and ' + leaves + ' leaves, seed 42',
        'I want a ' +
          shape +
          ' tree with leaves that look like ' +
          leaves +
          ' and bark that looks like ' +
          bark +
          ', seed 42',
        'Start with a ' +
          shape +
          ' tree. Give the trunk a ' +
          bark +
          ' finish and make the foliage look ' +
          leaves +
          '. Seed 42',
      ]) {
        requests++
        try {
          const p = model(text)
          if (p.species !== base || p.barkSource !== wood || p.leafSource !== leaf || p.seed !== 42)
            failures.push([text, p.species, p.barkSource, p.leafSource])
        } catch (e) {
          failures.push([text, e.message])
        }
      }
    }
  }
}
console.log('Shape, bark, leaf and seed exactly matched', requests - failures.length, 'of', requests)
const wetland = model('A swamp tree with exposed roots and orchids')
assert.ok(wetland.surfaceRoots > 0 && wetland.epiphytes.species === 'Orchids')
assert.throws(() => model('Bald Cypress with exposed roots'), /root system/)
assert.equal(model('English Oak with copper bark').leafSource, 'native')
assert.equal(model('English Oak with crystal foliage').barkSource, 'native')
if (failures.length) console.log(failures.slice(0, 5))
if (process.argv.includes('--mesh')) {
  let maxTriangles = 0
  for (const p of models) {
    const { wood, foliage, leaves } = grow(p)
    assert.ok(leaves > 0, p.species)
    maxTriangles = Math.max(maxTriangles, (wood.index.count + foliage.index.count) / 3)
    for (const geo of [wood, foliage]) {
      for (const name of ['position', 'normal', 'uv'])
        assert.ok(geo.attributes[name].array.every(Number.isFinite), p.species + ' ' + name)
      assert.ok(
        geo.index.count > 0 && geo.index.array.every((i) => i < geo.attributes.position.count),
        p.species,
      )
      geo.dispose()
    }
  }
  console.log('Finite, indexed meshes', models.length, 'peak triangles', maxTriangles)
}
assert.ok(failures.length / requests < 0.025)
