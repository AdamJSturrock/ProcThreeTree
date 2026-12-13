import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assetCatalog,
  presets,
  countryCatalog,
  countrySource,
  madagascarCollections,
  createTree,
  createMeshLOD,
} from '../src/index.js'
import { madagascar } from '../src/plants/countries/madagascar/index.js'
import { collections, countryPalettes } from '../editor/catalog.js'

test('Madagascar preserves previous IDs and adds a hundred distinct native plants', () => {
  const original = assetCatalog.slice(0, 1221).map((p) => [p.id, p.name, p.botanicalName])
  assert.equal(
    createHash('sha256').update(JSON.stringify(original)).digest('hex'),
    '6d2450683bca0746deae67d41bedba3a62be4c7130ac7d270109875f643a2a61',
  )
  const { plants, native, target } = countryCatalog.madagascar
  assert.equal(target, 130)
  assert.equal(plants.length, 132)
  assert.equal(native.length, 131)
  assert.equal(native.filter((p) => p.id < 1221).length, 31)
  assert.deepEqual(
    plants.filter((p) => !native.includes(p)).map((p) => p.name),
    ['African Baobab'],
  )
  assert.equal(madagascar.length, 100)
  assert.deepEqual(
    Object.keys(presets).slice(1142, 1242),
    madagascar.map((p) => p.name),
  )
  assert.equal(new Set(native.map((p) => countrySource(p.botanicalName))).size, native.length)
  const palettes = Object.entries(countryPalettes).filter(([k]) => k.startsWith('madagascar-'))
  assert.equal(palettes.length, 12)
  assert.deepEqual(
    palettes.flatMap(([, g]) => g.names),
    madagascar.map((p) => p.name),
  )
  for (const [k, { plants }] of Object.entries(madagascarCollections)) {
    assert.deepEqual(
      Object.keys(collections[k]),
      plants.map((p) => p.name),
    )
    for (const p of plants) assert.ok(native.includes(p))
  }
  assert.equal(Object.keys(collections['madagascar-only']).length, 80)
  // A species recorded outside our twelve editor countries must still be excluded.
  assert.ok(!collections['madagascar-only']['Madagascar Cycad'])
  assert.ok(collections['madagascar-only']['Madagascar Ocotillo'])
  const baobabs = Object.keys(collections['madagascar-baobabs'])
  assert.equal(baobabs.length, 6)
  assert.ok(baobabs.includes('Grandidier’s Baobab'))
  assert.ok(baobabs.every((n) => collections['madagascar-only'][n]))
  assert.ok(!baobabs.includes('African Baobab'))
})

test('lace leaves retain open grids and separate ribs when reduced', () => {
  const plant = createTree({ species: 'Madagascar Lace Plant', resolution: 128 })
  const lod = createMeshLOD(plant, 0.028)
  try {
    const source = plant.children[1].geometry
    const grids = source.lodGrids
    const strips = Array.from(grids).filter((v, i) => i % 3 === 1 && v === 1).length
    assert.equal(strips, 11 * 11)
    // All ribs and cross veins survive the transition. None are fine-only detail.
    assert.ok(Array.from(grids).every((flags, i) => i % 3 !== 2 || !(flags & 4096)))
    assert.equal(lod.stats.leaves, plant.stats.leaves)
    assert.ok(lod.stats.triangles < plant.stats.triangles)
  } finally {
    lod.dispose()
    plant.dispose()
  }
})
