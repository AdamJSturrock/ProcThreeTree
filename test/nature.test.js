import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  assetCatalog,
  findAssets,
  findSpecies,
  createTree,
  createMeshLOD,
  createForest,
  planTreeLODs,
  getForestBuffers,
  grow,
  options,
  planForest,
  rules,
  createTreeColliders,
} from '../src/index.js'
import { natureGroups, newGroups, isNature } from '../src/nature/catalog.js'
import { collections } from '../editor/catalog.js'
import { partKey, prepare, hydrate } from '../editor/parts.js'
import { plantProject, readProject } from '../editor/projects.js'
import { objSnapshot } from '../editor/model-export.js'

const hash = (array) => createHash('sha256').update(array).digest('hex')
const additions = assetCatalog.slice(428, 640)
test('all nature collections resolve to stable unique species and scene IDs', () => {
  assert.equal(additions.length, 212)
  assert.equal(Object.keys(collections.nature).length, 140)
  for (const { name, tags } of additions)
    assert.ok(
      findAssets(tags).some((item) => item.name === name),
      name,
    )
  assert.deepEqual(
    [
      ...Object.values(natureGroups).flatMap((g) => g.names),
      ...Object.keys(collections.formations),
      ...Object.values(newGroups).flatMap((g) => g.names),
    ],
    additions.map((s) => s.name),
  )
  assert.equal(new Set(assetCatalog.map((s) => s.name)).size, assetCatalog.length)
  for (const key of ['arid', 'jungle', 'forestFloor'])
    assert.equal(Object.keys(collections[key]).length, 24)
  assert.equal(findSpecies({ kind: 'tree' }).length, 500)
  assert.equal(findSpecies('fungus').length, 0)
  assert.equal(findAssets({ kind: 'fungus' }).length, 16)
  assert.equal(findAssets('formation').length, 5)
  for (const item of additions) {
    const spec = rules({ species: item.name })
    assert.equal(spec.species, item.name)
    assert.deepEqual(rules(readProject(plantProject(spec))), spec)
    const model = planForest(
      { tags: item.tags.slice(0, 2) },
      { species: [item.name], count: 1, variants: 1, variant: item.variants[1] },
    ).models[0]
    assert.equal(model.species, item.name)
    assert.equal(model.habit ?? model.variant, item.variants[1])
  }
})

test('opaque nature meshes are grounded, deterministic and reducible with their materials intact', () => {
  const shapes = new Set()
  const custom = additions.filter((s) => isNature(s.name))
  for (const { name: species, height } of custom) {
    const t = createTree({ species, resolution: 128, detail: 'closeup' })
    const g = t.children[1].geometry
    assert.equal(t.stats.triangles, g.index.count / 3)
    assert.ok(t.stats.triangles > 0 && t.stats.leaves > 0, species)
    assert.ok(Math.abs(t.bounds.min.y) < 1e-5 && Math.abs(t.bounds.max.y - height) < 1e-5, species)
    const signature = hash(g.attributes.position.array)
    shapes.add(signature)
    const repeated = grow(t.recipe)
    assert.equal(signature, hash(repeated.foliage.attributes.position.array))
    repeated.wood.dispose()
    repeated.foliage.dispose()
    assert.ok(
      t.maps.leaf.albedo.image.data.every((a, i) => i % 4 !== 3 || a === 255),
      species,
    )
    assert.ok(t.maps.leaf.normal.image.data.some((v, i) => i % 4 === 0 && Math.abs(v - 128) > 4))
    for (const profile of ['game', 'mobile']) {
      const level = planTreeLODs(t, { profile, count: 3 }).levels[0]
      const model = createMeshLOD(t, level.factor)
      const mesh = model.children[1].geometry
      assert.ok(level.triangles > 0 && level.triangles < t.stats.triangles, species)
      assert.equal(level.triangles, mesh.index.count / 3)
      assert.ok(mesh.index.array.every((i) => i < mesh.attributes.position.count))
      for (const a of Object.values(mesh.attributes)) assert.ok(a.array.every(Number.isFinite), species)
      assert.equal(model.maps, t.maps)
      model.dispose()
    }
    t.dispose()
  }
  assert.equal(shapes.size, custom.length)
})

test('worker cache, material editing, OBJ baking, meshlets and forest export preserve the nature mesh', () => {
  for (const species of [
    'Fly Agaric',
    'Moso Bamboo',
    'Saw Cut Stump',
    'Sacred Lotus',
    'Venus Flytrap',
    'Saguaro',
    'White Moth Orchid',
    'Redcurrant',
    'Red Sea Fan',
    'Scallop Shells',
  ]) {
    const spec = rules({ species, resolution: 128 })
    const t = createTree(spec),
      g = t.children[1].geometry
    const signature = hash(g.attributes.position.array)
    const { data, buffers } = prepare('geometry', spec)
    const restored = hydrate('geometry', spec, structuredClone(data, { transfer: buffers }))
    assert.deepEqual(restored.foliage.lodGrids, g.lodGrids)
    assert.equal(hash(restored.foliage.attributes.position.array), signature)
    const uv = hash(g.attributes.uv.array)
    const snapshot = objSnapshot(t)
    assert.notEqual(hash(snapshot.maps.leaf.albedo.image.data), hash(t.maps.leaf.albedo.image.data))
    assert.equal(hash(g.attributes.uv.array), uv)
    assert.notEqual(partKey('geometry', spec), partKey('geometry', { ...spec, leaf: '#123456' }))
    assert.notEqual(partKey('leaf', spec), partKey('leaf', { ...spec, roughness: 0.4 }))
    assert.throws(() => rules({ species, variant: 'not-a-form' }))
    const stand = createForest({}, { species: [species], count: 4, variants: 1, resolution: 128 })
    const buffersOut = getForestBuffers(stand)
    assert.ok(buffersOut.models[0].meshes[0].meshlets.triangles.length)
    assert.equal(buffersOut.models[0].meshes[0].index.length * 4, stand.stats.triangles * 3)
    stand.dispose()
    t.dispose()
  }
})

test('tree conditions are reversible, leave saved recipes intact and support collision, growth and variants', () => {
  const source = rules({
    species: 'English Oak',
    seed: 78,
    branches: 9,
    forks: 3,
    resolution: 128,
    growth: { age: 37 },
  })
  const reference = hash(grow(source).wood.attributes.position.array)
  for (const habit of options.habit.slice(4)) {
    const t = createTree({ ...source, habit })
    assert.equal(t.recipe.habit, habit)
    assert.deepEqual(rules({ ...t.recipe, habit: 'natural' }), source)
    assert.equal(hash(grow({ ...t.recipe, habit: 'natural' }).wood.attributes.position.array), reference)
    assert.equal(t.stats.leaves === 0, ['winter', 'dead', 'charred'].includes(habit), habit)
    assert.ok(createTreeColliders(t, 'branches').capsules.length)
    assert.ok(t.bounds.min.y >= -1e-5)
    if (habit === 'uprooted') assert.ok(t.bounds.max.x > t.bounds.max.y)
    if (['charred', 'dead', 'snow', 'moss'].includes(habit))
      assert.notEqual(partKey('bark', source), partKey('bark', t.recipe))
    assert.ok(planForest({ variant: habit }, { count: 3 }).models.every((m) => m.habit === habit))
    t.dispose()
  }
})

test('forest spacing respects actual span and compact forms', () => {
  const site = (species, variant = 'natural') =>
    planForest({}, { species: [species], variant, count: 5 }).site
  const log = site('Fallen Oak Log')
  assert.ok(log.spacing > 2)
  assert.ok(site('Moso Bamboo').spacing < 14)
  assert.ok(site('Fallen Pine Needles').spacing < 1)
  assert.ok(site('Fallen Oak Log', 'compact').spacing < log.spacing)
  assert.ok(site('Fallen Oak Log', 'spreading').spacing > log.spacing)
})

test('geometry-only habits can reuse materials and appearance changes request a fresh model', () => {
  const model = createTree({ species: 'English Oak', resolution: 128, branches: 6, forks: 3 })
  model.rebuildGeometry({ habit: 'sapling' })
  model.rebuildGeometry({ habit: 'winter' })
  assert.equal(model.stats.leaves, 0)
  model.rebuildGeometry({ habit: 'natural' })
  assert.ok(model.stats.leaves > 0)
  assert.throws(() => model.rebuildGeometry({ habit: 'snow' }), /Material changes/)
  model.dispose()
})
