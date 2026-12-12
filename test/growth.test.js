import assert from 'node:assert/strict'
import test from 'node:test'
import {
  rules,
  growthSettings,
  simulateGrowth,
  speciesCatalog,
  createTree,
  createMeshLOD,
  planForest,
  grow,
} from '../src/index.js'
import { partKey, parts, prepare, hydrate } from '../editor/parts.js'

const oak = { species: 'English Oak', height: 12, seed: 130, resolution: 128 }
const sample = (growth) => simulateGrowth({ ...oak, growth }, { history: true })

test('growth is optional and restricted to the 186 tree presets', () => {
  for (const { name: species, isTree } of speciesCatalog) {
    const input = rules({ species, growth: { age: 10 } })
    assert.equal(!!input.growth, isTree, species)
    assert.deepEqual(rules(input), input)
    if (!isTree) assert.deepEqual(input, rules({ species }))
    else assert.ok(simulateGrowth(input).height > 0)
  }
  assert.equal(simulateGrowth(oak), null)
  assert.deepEqual(rules({ ...oak, growth: false }), rules(oak))
  for (const invalid of [
    { age: 0 },
    { age: 501 },
    { age: 1.5 },
    { water: -1 },
    { sunlight: 101 },
    { soil: 'constructor' },
    { terrain: 'ocean' },
    { wind: NaN },
    { unknown: 1 },
  ])
    assert.throws(() => growthSettings(invalid))
})

test('seasonal simulation replays the same early years without rescaling a saved recipe', () => {
  const young = sample({ age: 4 })
  const veteran = sample({ age: 225 })
  assert.deepEqual(veteran.years.slice(0, 4), young.years)
  assert.equal(veteran.stage, 'Veteran')
  assert.ok(veteran.radius > young.radius && veteran.height > young.height)
  assert.ok(veteran.parameters.ridges > young.parameters.ridges)
  assert.ok(veteran.parameters.scars > young.parameters.scars)
  const recipe = rules({ ...oak, growth: { age: 4 } })
  assert.equal(recipe.height, 12)
  assert.ok(young.height < 3)
  assert.deepEqual(simulateGrowth(JSON.parse(JSON.stringify(recipe)), { history: true }), young)
  assert.ok(grow(recipe).leaves < grow({ ...recipe, growth: { age: 40 } }).leaves)
})

test('water storage, nutrients, light and exposure affect growth and map invalidation', () => {
  const normal = sample({})
  const dry = sample({ water: 4 })
  assert.ok(dry.height < normal.height && dry.parameters.density < normal.parameters.density)
  assert.ok(sample({ sunlight: 8 }).height < normal.height)
  assert.ok(sample({ fertility: 5 }).height < normal.height)
  assert.ok(sample({ terrain: 'ridge' }).height < normal.height)
  assert.ok(sample({ wind: 90 }).radius < normal.radius)
  assert.ok(sample({ soil: 'sand' }).height < normal.height)
  assert.ok(sample({ soil: 'clay', water: 80 }).vigour < normal.vigour)
  assert.ok(sample({ sunAngle: 270 }).leanZ < 0)
  assert.ok(sample({ sunAngle: 90 }).leanZ > 0)
  for (const part of parts) {
    const key = (g) => partKey(part, rules({ ...oak, growth: g }))
    assert.notEqual(key({}), key({ water: 4 }), part)
    assert.equal(key({}) === key({ sunAngle: 50 }), part !== 'geometry')
  }
})

test('direct, worker and LOD paths share one grown model and unscaled recipe', () => {
  const input = rules({ ...oak, growth: { age: 6, soil: 'rocky', terrain: 'slope' } })
  const tree = createTree(input)
  const lod = createMeshLOD(tree, 0.12)
  try {
    assert.deepEqual(tree.recipe, input)
    assert.equal(tree.parameters.height, sample(input.growth).height)
    assert.equal(lod.parameters, tree.parameters)
    assert.deepEqual(lod.recipe.growth, input.growth)
    assert.ok(lod.stats.triangles < tree.stats.triangles)
    assert.throws(() => tree.rebuildGeometry({ growth: { age: 12 } }), /Material/)
    for (const part of parts) {
      const data = hydrate(part, input, prepare(part, input).data)
      if (part === 'geometry') {
        assert.deepEqual(
          data.wood.attributes.position.array,
          tree.children[0].geometry.attributes.position.array,
        )
        assert.equal(data.leaves, tree.stats.leaves)
        data.wood.dispose()
        data.foliage.dispose()
      } else {
        assert.deepEqual(data.albedo.image.data, tree.maps[part].albedo.image.data)
        for (const map of Object.values(data)) map.dispose()
      }
    }
  } finally {
    lod.dispose()
    tree.dispose()
  }
})

test('forest age changes only tree models, keeping the original placement and neighbours', () => {
  const options = {
    count: 40,
    species: ['English Oak', 'Wood Millet', 'Common Hazel', 'English Bluebell'],
    speciesLimit: 4,
  }
  const a = planForest({}, options)
  const b = planForest({}, { ...options, growth: { age: 11 } })
  assert.deepEqual(b.instances, a.instances)
  assert.ok(b.models.some((m) => m.growth))
  for (const m of b.models) assert.equal(m.growth?.age, m.species === 'English Oak' ? 11 : undefined)
})

test('saplings keep viable foliage before veteran snags appear', () => {
  for (const { name: species, isTree } of speciesCatalog) {
    if (!isTree) continue
    const { wood, foliage, leaves } = grow({ species, growth: { age: 1 } })
    assert.ok(leaves && wood.index.count && foliage.index.count, species)
    wood.dispose()
    foliage.dispose()
  }
})

test('extended starvation produces a dormant crown and a valid trunk', () => {
  const input = { ...oak, growth: { age: 80, sunlight: 0, water: 0 } }
  assert.equal(simulateGrowth(input).stage, 'Dormant')
  const tree = createTree(input)
  assert.ok(tree.children[0].visible)
  assert.equal(tree.stats.leaves, 0)
  assert.equal(tree.children[1].visible, false)
  tree.dispose()
})
