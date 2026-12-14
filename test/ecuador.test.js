import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  assetCatalog,
  countryCatalog,
  countrySource,
  ecuadorCollections,
  presets,
  createTree,
  createMeshLOD,
} from '../src/index.js'
import { ecuador } from '../src/plants/countries/ecuador/index.js'
import { collections, countryPalettes } from '../editor/catalog.js'

test('Ecuador preserves existing asset IDs and separates mainland and Galápagos evidence', () => {
  const original = assetCatalog.slice(0, 1321).map((p) => [p.id, p.name, p.botanicalName])
  assert.equal(
    createHash('sha256').update(JSON.stringify(original)).digest('hex'),
    '789afb99af78543ee3f9b202ab0430c1635cfcbc68e87c4b1c156c79321563eb',
  )
  const { native, plants, target } = countryCatalog.ecuador
  assert.equal(target, 190)
  assert.deepEqual(plants, native)
  assert.equal(native.filter((x) => x.id < 1321).length, 70)
  assert.equal(new Set(native.map((p) => countrySource(p.botanicalName))).size, 190)
  assert.equal(ecuador.length, 120)
  assert.deepEqual(
    Object.keys(presets).slice(1242, 1362),
    ecuador.map((p) => p.name),
  )
  const groups = Object.entries(countryPalettes).filter(([key]) => key.startsWith('ecuador-'))
  assert.deepEqual(
    groups.map(([, p]) => p.names.length),
    [14, 10, 12, 8, 10, 10, 8, 8, 12, 8, 6, 14],
  )
  const [mainland, islands] = Object.entries(ecuadorCollections).map(([key, group]) => {
    const names = group.plants.map((p) => p.name)
    assert.deepEqual(names, Object.keys(collections[key]))
    return new Set(names)
  })
  assert.equal(mainland.size, 177)
  assert.equal(islands.size, 34)
  assert.equal(new Set([...mainland, ...islands]).size, 190)
  assert.ok(!mainland.has('Lava Cactus'))
  assert.ok(!islands.has('Dracula vampira'))
  for (const name of countryPalettes['ecuador-galapagos'].names) assert.ok(islands.has(name), name)
})

test('Ecuador keeps the structural features of the mangroves and the new tree forms at distance', () => {
  for (const [species, level, minBranches] of [
    ['Black Mangrove', 2, 220],
    ['Rhizophora racemosa', 1, 39],
    ['Iriartea deltoidea', 1, 31],
    ['Polylepis incana', 1, 24],
  ]) {
    const t = createTree({ species, resolution: 128 })
    const g = t.children[0].geometry
    const limbs = Array.from(g.lodGrids).filter((v, i) => i % 3 === 2 && v === level)
    assert.ok(limbs.length >= minBranches, species)
    const low = createMeshLOD(t, 0.028)
    assert.ok(low.children[0].geometry.index.count >= limbs.length * 6, species)
    low.dispose()
    t.dispose()
  }
})
