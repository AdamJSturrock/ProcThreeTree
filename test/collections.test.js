import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
  assetCatalog,
  findSpecies,
  findAssets,
  grow,
  rules,
  planForest,
  sceneryCatalog,
} from '../src/index.js'
import { collections, newCollections } from '../editor/catalog.js'

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const added = assetCatalog.slice(568, 640)
test('every model has a collection and the original 568 IDs retain their names', () => {
  // v2.1.0 names in thumbnail order. Changing an ID breaks projects and forest families.
  assert.equal(
    hash(JSON.stringify(assetCatalog.slice(0, 568).map((s) => s.name))),
    '25a8de0ba207bc748325463fcd744ee351e8b19e3028cedcdbb9bba92ed0482d',
  )
  const all = new Set(Object.values(collections).flatMap((group) => Object.keys(group)))
  assert.deepEqual(all, new Set(assetCatalog.map((s) => s.name)))
  assert.equal(Object.keys(newCollections).length, 9)
  assert.equal(sceneryCatalog.length, 54)
  const names = added.map((s) => s.name)
  assert.deepEqual(Object.keys(collections.expansion), names)
  assert.deepEqual(
    Object.values(newCollections).flatMap((group) => Object.keys(group)),
    names,
  )
  for (const group of Object.values(newCollections)) {
    const species = Object.keys(group)
    assert.equal(species.length, 8)
    const forest = planForest({}, { species, seed: 16, count: 24, speciesLimit: 8, variants: 1 })
    assert.deepEqual(new Set(forest.models.map((m) => m.species)), new Set(species))
    assert.ok(Number.isFinite(forest.site.spacing) && forest.site.spacing > 0)
  }
  const thumbnails = new Set()
  for (const { id } of assetCatalog) {
    const image = readFileSync(new URL('../editor/images/' + id + '.webp', import.meta.url))
    assert.equal(image.toString('ascii', 8, 12), 'WEBP')
    thumbnails.add(hash(image))
  }
  assert.equal(thumbnails.size, assetCatalog.length)
})

test('search combines words from tags and names, and botanical and scenery filters stay separate', () => {
  for (const [search, ...matches] of [
    ['red fan', 'Red Sea Fan'],
    ['Australia orchid', 'White Moth Orchid', 'Cooktown Orchid'],
    ['lions mane', 'Lion’s Mane'],
    ['purple kitchen', 'Chives'],
    ['amabilis orchid', 'White Moth Orchid'],
  ])
    assert.deepEqual(
      findAssets({ search }).map((s) => s.name),
      matches,
    )
  for (const kind of ['reef', 'shore', 'lichen', 'fungus']) assert.equal(findSpecies({ kind }).length, 0)
  assert.equal(findAssets({ kind: 'reef' }).length, 8)
  assert.equal(findSpecies({ kind: 'berry' }).length, 8)
  assert.deepEqual(
    findAssets({ kind: 'reef', tags: ['blue'] }).map((s) => s.name),
    ['Blue Tube Sponge'],
  )
})

test('each new preset has distinct geometry at a common seed, height and palette', () => {
  const shapes = new Map()
  for (const { name: species, isTree } of added) {
    const p = rules({
      species,
      seed: 12749,
      height: isTree ? 10 : 1,
      leaf: '#586c41',
      tips: '#cdb296',
      detail: 'balanced',
    })
    const { wood, foliage } = grow(p)
    const fingerprint = createHash('sha256')
    for (const mesh of [wood, foliage]) {
      fingerprint.update(mesh.attributes.position.array)
      mesh.dispose()
    }
    const key = fingerprint.digest('hex')
    assert.ok(!shapes.has(key), species + ' duplicates ' + shapes.get(key))
    shapes.set(key, species)
  }
  assert.equal(shapes.size, 72)
})
