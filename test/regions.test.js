import test from 'node:test'
import assert from 'node:assert/strict'
import { assetCatalog, findSpecies, planForest, rockCatalog } from '../src/index.js'
import { regions } from '../src/plants/regions.js'
import { collections } from '../editor/catalog.js'
import { partCache } from '../editor/part-cache.js'
import { defaults } from '../editor/trace/renderer.js'

test('regional palettes retain original asset IDs and support mixed, seeded forests', () => {
  assert.equal(rockCatalog[0].id, 210)
  assert.equal(rockCatalog.at(-1).id, 229)
  assert.equal(assetCatalog.length, 380)
  const plants = findSpecies()
  assert.equal(new Set(plants.map((p) => p.botanicalName)).size, 360)
  assert.deepEqual(
    Object.keys(collections.regions),
    assetCatalog.slice(230, 280).map((item) => item.name),
  )
  const names = []
  for (const [key] of regions) {
    const species = Object.keys(collections[key])
    names.push(...species)
    assert.deepEqual(
      species.map((name) => plants.find((s) => s.name === name).kind),
      ['tree', 'tree', 'shrub', 'grass', 'flower'],
    )
    const plan = planForest({}, { species, speciesLimit: 5, count: 50, seed: 734 })
    assert.deepEqual(new Set(plan.models.map((m) => m.species)), new Set(species))
  }
  assert.deepEqual(names, Object.keys(collections.regions))
})

test('recent parts account for nested buffers, evict oldest and bypass oversized entries', () => {
  const cache = partCache(16)
  const first = { attribs: [['position', new Float32Array(2), 3]], index: new Uint16Array(2) }
  cache.put('first', first)
  cache.put('next', new Uint8Array(4))
  assert.equal(cache.bytes, 16)
  assert.equal(cache.get('first'), first)
  cache.put('huge', new Uint32Array(5))
  assert.equal(cache.bytes, 16)
  assert.equal(cache.get('huge'), undefined)
  cache.put('last', { mips: [new Uint8Array(6)] })
  assert.equal(cache.get('first'), undefined)
  assert.equal(cache.bytes, 10)
  cache.remove('last')
  cache.put('next', new Uint8Array(3))
  assert.equal(cache.bytes, 3)
})

test('tracing starts at native resolution with multiple bounces and foliage transmission', () => {
  assert.equal(defaults.resolution, 0)
  assert.equal(defaults.indirect, 1)
  assert.ok(defaults.bounces >= 4 && defaults.samples >= 128 && defaults.transmission > 0)
})
