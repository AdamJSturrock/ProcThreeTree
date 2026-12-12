import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { assetCatalog, findSpecies, planForest, generateMaps, grow, rules } from '../src/index.js'
import { palettes, floraCrowns, floraLeaves } from '../src/plants/field.js'
import { collections } from '../editor/catalog.js'

const field = assetCatalog.slice(280, 380)
test('ten field collections are selectable by name, location and forest palette', () => {
  assert.deepEqual(
    field.map((p) => p.name),
    Object.keys(collections.flora),
  )
  // Ignore cultivar and subspecies suffixes when comparing new names
  // with one another and with the pre-existing species list.
  const binomial = (p) => p.botanicalName.split(' ').slice(0, 2).join(' ')
  const seen = new Set(
    findSpecies()
      .filter((p) => p.id < 280)
      .map(binomial),
  )
  for (const plant of field) {
    const key = binomial(plant)
    assert.ok(!seen.has(key), key)
    seen.add(key)
  }
  const found = []
  for (const [key, label] of palettes) {
    const species = Object.keys(collections[key])
    const tagged = findSpecies(label).filter((p) => species.includes(p.name))
    assert.deepEqual(
      tagged.map((p) => p.kind),
      ['tree', 'tree', 'tree', 'tree', 'shrub', 'shrub', 'grass', 'grass', 'flower', 'flower'],
    )
    const plan = planForest({}, { species, count: 80, speciesLimit: 10, seed: 1241 })
    assert.deepEqual(new Set(plan.models.map((m) => m.species)), new Set(species))
    found.push(...species)
  }
  assert.deepEqual(
    found,
    field.map((p) => p.name),
  )
})
test('field plants stay distinct with identical seeds, size and colours', () => {
  const unique = new Map()
  const crowns = new Set()
  for (const { name: species, kind } of field) {
    const p = rules({
      species,
      seed: 1241,
      height: kind === 'tree' ? 10 : 1,
      leaf: '#446633',
      tips: '#bcdf55',
      resolution: 128,
      detail: kind === 'flower' ? 'closeup' : 'balanced',
    })
    const hash = createHash('sha256')
    if (kind === 'grass') {
      // Grasses deliberately share plane geometry. Compare just the cutout mask.
      const maps = generateMaps(p, 'leaf')
      const alpha = maps.albedo.image.data.filter((_, i) => i % 4 === 3)
      assert.ok(alpha.includes(0) && alpha.includes(255), species)
      hash.update(alpha)
      for (const map of Object.values(maps)) map.dispose()
    } else {
      if (kind !== 'flower') assert.ok(floraLeaves[species]?.width > 0, species)
      if (kind === 'tree') crowns.add(JSON.stringify(floraCrowns[species].widths))
      const { wood, foliage } = grow(p)
      for (const g of [wood, foliage]) {
        hash.update(g.attributes.position.array)
        g.dispose()
      }
    }
    const digest = hash.digest('hex')
    assert.ok(!unique.has(digest), species + ' duplicates ' + unique.get(digest))
    unique.set(digest, species)
  }
  assert.equal(crowns.size, 40)
})
