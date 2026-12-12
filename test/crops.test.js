import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import {
  createTree,
  createMeshLOD,
  grow,
  planForest,
  findSpecies,
  findAssets,
  planTreeLODs,
  rules,
} from '../src/index.js'
import { collections } from '../editor/catalog.js'
import { specimenDetail } from '../editor/detail.js'

const crops = findSpecies({ kind: 'crop' })
const digest = (a) => createHash('sha256').update(a).digest('hex')
test('crops have four disjoint collections and edible is independent of type', () => {
  const names = crops.map((s) => s.name)
  assert.equal(names.length, 32)
  assert.deepEqual(Object.keys(collections.crops), names)
  assert.deepEqual(
    ['grains', 'pulses', 'fruiting', 'vegetables'].flatMap((key) => Object.keys(collections[key])),
    names,
  )
  const foods = findAssets('edible').map((s) => s.name)
  for (const name of [...names, 'Apple Tree', 'Highbush Blueberry', 'Lingonberry'])
    assert.ok(foods.includes(name))
  for (const name of ['Mountain Snowberry', 'English Oak', 'River Basalt'])
    assert.ok(!foods.includes(name))
  const query = { kind: 'crop', tags: ['grain', 'edible'], variant: 'ripe' }
  assert.equal(findSpecies(query).length, 8)
  const plan = planForest(query, { count: 35, seed: 2, planes: 'cross' })
  for (const p of plan.models) {
    assert.ok(Object.hasOwn(collections.grains, p.species))
    assert.equal(p.variant, 'ripe')
    assert.equal(p.planes, 'cross')
  }
})
test('crop models have distinct repeatable 3D structures and populated distant cards', () => {
  const structures = new Set(),
    tiles = new Set()
  for (const { name: species, height } of crops) {
    const detail = specimenDetail(species)
    assert.equal(detail, 'closeup')
    const recipe = rules({ species, detail, seed: 132, resolution: 128 })
    const tree = createTree(recipe)
    const mesh = tree.children[1].geometry
    const { position, normal, uv } = mesh.attributes
    assert.ok(tree.bounds.max.y > height * 0.5, species)
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite))
    assert.ok(uv.array.every((v) => v > 0.5 && v < 1))
    assert.ok(mesh.index.array.every((i) => i < position.count))
    const hash = digest(position.array)
    structures.add(hash)
    assert.equal(hash, digest(grow(recipe).foliage.attributes.position.array))
    const { data, width } = tree.maps.leaf.albedo.image
    for (const quadrant of [0, 1, 2]) {
      let coverage = 0
      for (let j = 0; j < width / 2; j++)
        for (let i = 0; i < width / 2; i++) {
          const k = (j + ((quadrant >> 1) * width) / 2) * width + i + ((quadrant % 2) * width) / 2
          coverage += data[k * 4 + 3] >= 110
        }
      assert.ok(coverage > 35, species + ' tile ' + quadrant)
    }
    tiles.add(digest(data))
    const { levels } = planTreeLODs(tree, { system: 'none', count: 3 })
    const reduced = createMeshLOD(tree, levels[1].factor)
    assert.equal(reduced.stats.triangles, 6)
    assert.equal(levels[1].triangles, 6)
    assert.equal(reduced.children[1].material, tree.children[1].material)
    assert.equal(grow({ ...recipe, density: 0 }).foliage.index.count, 0)
    reduced.dispose()
    tree.dispose()
  }
  assert.equal(structures.size, 32)
  assert.equal(tiles.size, 32)
})
