import assert from 'node:assert/strict'
import test from 'node:test'
import {
  cardLayouts,
  presets,
  speciesCatalog,
  plantKind,
  createForest,
  createMeshLOD,
  createTree,
  createTreeByTag,
  findSpecies,
  generateMaps,
  getForestBuffers,
  grow,
  planForest,
  rules,
} from '../src/index.js'
import { collections } from '../editor/catalog.js'
import { partKey } from '../editor/parts.js'

test('plant types combine with regions, traits and compatible variants', () => {
  for (const [kind, count] of Object.entries({
    tree: 683,
    shrub: 181,
    grass: 93,
    flower: 92,
    crop: 32,
    fern: 16,
  })) {
    const matches = findSpecies({ kind })
    assert.equal(matches.length, count)
    for (const item of matches) {
      assert.equal(item.isTree, kind === 'tree')
      assert.equal(plantKind[item.name], kind)
      assert.ok(item.tags.includes(kind))
      for (const variant of item.variants) {
        const recipe = rules({ species: item.name, ...(item.isTree ? { habit: variant } : { variant }) })
        assert.equal(recipe.variant ?? recipe.habit, variant)
      }
    }
  }
  assert.deepEqual(findSpecies('bush'), findSpecies('shrub'))
  assert.deepEqual(
    findSpecies({ kind: 'shrub', tags: ['new-zealand', 'flowering'] }).map((x) => x.name),
    ['Mānuka'],
  )
  assert.equal(findSpecies({ kind: 'grass', variant: 'peak' }).length, 0)
  const plant = createTreeByTag(
    { kind: 'flower', tags: ['australia', 'blue'], variant: 'buds' },
    { resolution: 128 },
  )
  assert.equal(plant.recipe.species, 'Royal Bluebell')
  assert.equal(plant.recipe.variant, 'buds')
  plant.dispose()
  assert.throws(() => rules({ species: 'Common Box', variant: 'seeded' }))
  assert.throws(() => planForest('grass', { planes: 'unknown' }))
})

test('card layouts use the specified number of quads, with a distinct tile per plane', () => {
  for (const { name: species } of findSpecies('cutout')) {
    for (const [planes, count] of Object.entries(cardLayouts)) {
      const { wood, foliage, leaves } = grow({ species, planes })
      assert.equal(leaves, count)
      assert.equal(wood.index.count, 0)
      assert.equal(foliage.index.count, 6 * count)
      const { uv } = foliage.attributes
      assert.ok(uv.array.every((x) => x >= 0 && x <= 1))
      const origins = Array.from({ length: count }, (_, i) => [uv.getX(i * 4), uv.getY(i * 4)].join(','))
      assert.equal(new Set(origins).size, count)
      wood.dispose()
      foliage.dispose()
    }
  }
  const tree = createTree({ species: 'Common Poppy', planes: 'hash', resolution: 128 })
  for (const [factor, count] of [
    [0.12, 4],
    [0.028, 2],
    [0.003, 1],
  ]) {
    const level = createMeshLOD(tree, factor)
    assert.equal(level.stats.triangles, count * 2)
    assert.equal(level.children[1].geometry.index.count, count * 6)
    assert.equal(level.maps, tree.maps)
    level.dispose()
  }
  tree.dispose()
})

test('cutout textures replay from seed and refresh for density, colour and growth variants', () => {
  for (const [species, variant] of [
    ['Blue Fescue', 'dry'],
    ['Common Poppy', 'peak'],
  ]) {
    const p = rules({ species, seed: 15, resolution: 128 })
    const pixels = (recipe) => {
      const maps = generateMaps(recipe, 'leaf')
      for (const t of Object.values(maps)) t.dispose()
      return maps.albedo.image.data
    }
    const src = pixels(p)
    assert.deepEqual(src, pixels(p))
    for (const edit of [{ seed: 21 }, { density: 0.33 }, { tips: '#0033ff' }, { variant }]) {
      const next = { ...p, ...edit }
      assert.notEqual(partKey('leaf', p), partKey('leaf', next))
      assert.notDeepEqual(pixels(next), src)
    }
    assert.equal(partKey('leaf', p), partKey('leaf', { ...p, planes: 'hash' }))
  }
})

test('groundcover batches share instanced cutouts without an extra distant atlas or bark', () => {
  const stand = createForest(
    { kind: 'grass', variant: 'seeded' },
    { count: 1000, planes: 'hash', resolution: 128, renderer: {} },
  )
  assert.equal(stand.stats.triangles, 8000)
  assert.ok(stand.stats.drawCalls <= 8)
  assert.equal(stand.updateLOD, undefined)
  const buffers = getForestBuffers(stand)
  for (const model of buffers.models.filter(Boolean)) {
    assert.equal(model.recipe.variant, 'seeded')
    assert.equal(model.meshes.length, 1)
    assert.equal(model.meshes[0].name, 'leaf')
    assert.ok(model.meshes[0].meshlets.descriptors.length)
  }
  stand.dispose()
})

test('habitat filters cover all growth forms and preserve thumbnail order', () => {
  assert.deepEqual(
    speciesCatalog.map((s) => s.name),
    Object.keys(presets),
  )
  for (const tag of ['boreal', 'wetland', 'alpine', 'tropical', 'rainforest', 'south-america']) {
    const kinds = new Set(findSpecies(tag).map((s) => s.kind))
    assert.deepEqual(
      kinds,
      new Set([
        'tree',
        'grass',
        'shrub',
        'flower',
        ...(['tropical', 'rainforest', 'alpine', 'south-america'].includes(tag) ? ['bamboo'] : []),
        ...(['tropical', 'rainforest', 'south-america', 'wetland'].includes(tag) ? ['tropical'] : []),
        ...(['tropical', 'rainforest', 'south-america'].includes(tag) ? ['climber'] : []),
        ...(['tropical', 'south-america'].includes(tag) ? ['plantation'] : []),
        ...(['tropical', 'south-america', 'wetland'].includes(tag) ? ['aquatic'] : []),
        ...(['wetland', 'alpine', 'south-america'].includes(tag) ? ['herb'] : []),
        ...(tag === 'wetland' ? ['moss', 'carnivorous', 'liverwort'] : []),
        ...(['boreal', 'wetland'].includes(tag) ? ['berry'] : []),
        ...(['tropical', 'wetland', 'south-america'].includes(tag) ? ['marsh'] : []),
        ...(['tropical', 'rainforest', 'south-america'].includes(tag) ? ['epiphyte'] : []),
        ...(['alpine', 'south-america'].includes(tag) ? ['succulent'] : []),
        ...(tag === 'south-america' ? ['cactus', 'scrub'] : []),
        ...(tag === 'south-america' ? ['crop'] : []),
        ...(['wetland', 'tropical', 'rainforest', 'south-america'].includes(tag) ? ['fern'] : []),
      ]),
      tag,
    )
  }
})

test('cutout edges retain colour outside the alpha silhouette', () => {
  const maps = generateMaps(rules({ species: 'Fireweed', resolution: 128 }), 'leaf')
  const { data } = maps.albedo.image
  let padded = 0,
    empty = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]) continue
    if (data[i] || data[i + 1] || data[i + 2]) padded++
    else empty++
  }
  assert.ok(padded > 0 && empty > 0)
  for (const t of Object.values(maps)) t.dispose()
})

test('understorey regions mix three plant types in a seeded forest without shifting existing IDs', () => {
  assert.equal(speciesCatalog[170].name, 'Rubber Tree')
  const additions = speciesCatalog.slice(171, 186)
  const regions = ['uk', 'mediterranean', 'california', 'japan', 'south-africa']
  for (const [i, region] of regions.entries()) {
    // An original trio can now overlap another country, e.g. Wood Millet in Japan.
    const names = additions.slice(i * 3, i * 3 + 3).map((s) => s.name)
    const matches = findSpecies(region).filter((item) => names.includes(item.name))
    assert.deepEqual(
      matches.map((s) => s.kind),
      ['shrub', 'grass', 'flower'],
      region,
    )
    const plan = planForest(region, { species: names, count: 120, seed: 93, speciesLimit: 3 })
    assert.deepEqual(
      new Set(plan.models.map((m) => m.species)),
      new Set(matches.map((s) => s.name)),
      region,
    )
  }
})

test('landscape palettes retain legacy IDs and support mixed forest generation', () => {
  assert.equal(speciesCatalog[185].name, 'Red Hot Poker')
  const added = speciesCatalog.slice(186, 210)
  assert.deepEqual(
    Object.keys(collections.landscapes),
    added.map((item) => item.name),
  )
  for (const item of added)
    assert.equal(
      speciesCatalog.filter((other) => other.botanicalName === item.botanicalName).length,
      1,
      item.botanicalName,
    )
  for (const [key, habitat, region] of [
    ['prairieMix', 'prairie', 'north-america'],
    ['heathMix', 'heathland', 'europe'],
    ['duneMix', 'dunes', 'australia'],
    ['savannaMix', 'savanna', 'africa'],
    ['montaneMix', 'montane', 'japan'],
    ['floodplainMix', 'floodplain', 'south-america'],
  ]) {
    const species = Object.keys(collections[key])
    const matches = findSpecies({ tags: [habitat, region] }).filter((s) => species.includes(s.name))
    assert.deepEqual(
      matches.map((s) => s.kind),
      ['tree', 'shrub', 'grass', 'flower'],
      key,
    )
    const plan = planForest(habitat, { species, count: 100, seed: 734, speciesLimit: 4 })
    assert.deepEqual(new Set(plan.models.map((m) => m.species)), new Set(species), key)
  }
})
