import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  assetCatalog,
  presets,
  brazilBiomes,
  brazilSource,
  countryCatalog,
  countrySource,
} from '../src/index.js'
import { brazil } from '../src/plants/countries/brazil/index.js'
import { collections } from '../editor/catalog.js'

test('Brazil additions preserve all previous IDs and distinct Kew and national records', () => {
  const original = assetCatalog.slice(0, 1093).map((s) => [s.id, s.name, s.botanicalName])
  assert.equal(
    createHash('sha256').update(JSON.stringify(original)).digest('hex'),
    'a545111ca46d1260a84946e2437ade0a81e32f5b9c9768844bde296ec44383c2',
  )
  const { native, plants, target } = countryCatalog.brazil
  assert.equal(target, 180)
  assert.equal(plants.length, 234)
  assert.equal(native.length, 232)
  assert.equal(new Set(native.map((p) => countrySource(p.botanicalName))).size, native.length)
  assert.deepEqual(
    plants.filter((s) => !native.includes(s)).map((s) => s.name),
    ['Sweet Orange', 'Sulphur Cosmos'],
  )
  assert.equal(brazil.length, 128)
  assert.deepEqual(
    Object.keys(presets).slice(1014, 1142),
    brazil.map((s) => s.name),
  )
  const types = brazil.map((p) => assetCatalog[p.id].kind)
  for (const kind of ['tree', 'shrub', 'flower', 'grass', 'epiphyte', 'cactus', 'marsh', 'aquatic'])
    assert.ok(types.includes(kind), kind)
  assert.equal(brazilSource('Euterpe oleracea'), 'https://floradobrasil.jbrj.gov.br/FB15713')
  for (const name of [
    'constructor',
    '__proto__',
    'unknown',
    'Gossypium hirsutum',
    'Calliandra dysantha',
  ])
    assert.equal(brazilSource(name), undefined)
})

test('the six overlapping Brazilian biome filters include verified older and new models', () => {
  const evidence = new Set()
  const expected = [130, 141, 115, 84, 49, 66]
  assert.equal(Object.keys(brazilBiomes).length, 6)
  for (const [key, { plants }] of Object.entries(brazilBiomes)) {
    assert.equal(plants.length, expected.shift(), key)
    assert.deepEqual(
      Object.keys(collections[key]),
      plants.map((s) => s.name),
    )
    assert.ok(plants.some((p) => p.id < 1093))
    for (const p of plants) {
      assert.ok(countryCatalog.brazil.native.includes(p))
      const source = brazilSource(p.botanicalName)
      assert.match(source, /\/FB\d+$/)
      evidence.add(source)
    }
  }
  assert.equal(evidence.size, 223)
  for (const p of brazil) {
    const habitat = Object.values(brazilBiomes).find((b) => p.region.startsWith(b.label))
    assert.ok(habitat.plants.includes(assetCatalog[p.id]), p.name)
  }
})
