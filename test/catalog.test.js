import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createSpeciesPicker,
  createTreeByTag,
  findSpecies,
  rules,
  speciesTags,
  speciesCatalog,
  tagGroups,
} from '../src/index.js'
test('all species have searchable regions, habitats and types', () => {
  assert.deepEqual([...new Set(Object.values(tagGroups).flat())].sort(), speciesTags)
  for (const tree of speciesCatalog) {
    assert.ok(tree.regions.length && tree.habitats.length && tree.traits.length)
    assert.equal(tree.height, rules({ species: tree.name }).height)
    assert.ok(findSpecies([tree.type, tree.regions[0], tree.habitats[0]]).includes(tree))
    assert.ok(findSpecies({ search: tree.botanicalName }).includes(tree))
    assert.ok(Object.isFrozen(tree.tags))
  }
})
test('species queries combine required, optional and excluded tags with stable sorting', () => {
  const trees = findSpecies({
    tags: ['North America', 'Conifer'],
    anyTags: ['boreal', 'coastal'],
    excludeTags: ['wetland'],
    sort: 'height-desc',
  })
  assert.deepEqual(
    trees.map((t) => t.name),
    [
      'Coast Redwood',
      'Douglas Fir',
      'Sitka Spruce',
      'Loblolly Pine',
      'Western Redcedar',
      'Radiata Pine',
      'Western Hemlock',
      'Lodgepole Pine',
      'Red Pine',
      'Alaska Yellow Cedar',
      'White Spruce',
      'Balsam Fir',
      'Bishop Pine',
      'Jack Pine',
      'Pitch Pine',
      'Monterey Cypress',
      'Torrey Pine',
      'Creeping Juniper',
    ],
  )
  assert.equal(findSpecies('boreal').length, findSpecies(['BOREAL']).length)
  assert.equal(findSpecies('unknown-tag').length, 0)
  assert.throws(() => findSpecies({ sort: 'unknown' }), RangeError)
  assert.equal(findSpecies()[0].name, 'English Oak')
})
test('a seeded forest picker replays a mixed stand without allocating meshes', () => {
  const draw = (seed) => Array.from({ length: 100 }, createSpeciesPicker(['Europe', 'conifer'], seed))
  const forest = draw(8946)
  assert.deepEqual(forest, draw(8946))
  assert.notDeepEqual(forest, draw(14))
  assert.ok(new Set(forest.map((x) => x.species)).size > 2)
  for (const { species, seed } of forest) {
    assert.ok(findSpecies(['europe', 'conifer']).some((t) => t.name === species))
    assert.ok(Number.isInteger(seed) && seed >= 0 && seed <= 999999)
  }
  assert.throws(() => createSpeciesPicker(['desert', 'wetland']), RangeError)
  assert.throws(() => createTreeByTag('unknown-tag'), RangeError)
  const tree = createTreeByTag(['australia', 'rainforest', 'broadleaf'], { seed: 65, resolution: 128 })
  assert.equal(tree.name, 'Moreton Bay Fig')
  assert.equal(tree.recipe.seed, 65)
  tree.dispose()
})

test('new species support accent-insensitive search and tagged forest selection', () => {
  for (const [search, name] of [
    ['pohutukawa', 'Pōhutukawa'],
    ['parana', 'Paraná Pine'],
    ["Grandidier's", 'Grandidier’s Baobab'],
  ]) {
    assert.deepEqual(
      findSpecies({ search }).map((t) => t.name),
      [name],
    )
  }
  assert.deepEqual(
    findSpecies(['tree', 'new-zealand', 'flowering']).map((t) => t.name),
    ['Pōhutukawa', 'Kōwhai'],
  )
  for (const [tags, name] of [
    [['tree', 'new-zealand', 'flowering', 'red'], 'Pōhutukawa'],
    [['south-america', 'conifer', 'umbrella'], 'Paraná Pine'],
    [['himalayas', 'white-bark'], 'Himalayan Birch'],
    [['africa', 'green-bark'], 'Fever Tree'],
  ])
    assert.equal(createSpeciesPicker(tags, 42)().species, name)
})
