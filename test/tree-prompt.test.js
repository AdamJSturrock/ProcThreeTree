import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { assetCatalog, rules, generateMaps, foliageProfile, grow, options } from '../src/index.js'
import { barkKeys, bladeDefaults } from '../src/designer.js'
import { barkPreset } from '../src/rules.js'
import { partKey } from '../editor/parts.js'
import { readProject, plantProject } from '../editor/projects.js'
import { loadEncoder } from '../editor/tree-prompt/encoder.js'
import { describeTree } from '../editor/tree-prompt/recipe.js'
import { readSettings } from '../editor/tree-prompt/settings.js'

const bytes = readFileSync(new URL('../editor/tree-prompt/english.bin', import.meta.url))
const predict = loadEncoder(bytes)
const prompt = (text) => describeTree(text, predict)
const generate = (text) => rules(prompt(text).recipe)
const sample = 'A 12 m English Oak with Silver Birch bark and Japanese Maple leaves, seed 42'

test('the shipped, quantized English encoder is bounded and recognises the entire tree catalogue', () => {
  assert.ok(bytes.length < 750000)
  assert.throws(() => loadEncoder(bytes.subarray(0, 100)))
  for (const a of assetCatalog.filter((a) => a.isTree)) {
    for (const name of [a.name, a.botanicalName, a.alias].filter(Boolean)) {
      assert.deepEqual(prompt(name).recipe, { species: a.name }, name)
    }
  }
})
test('the model assigns source roles in English, independent of name, order and punctuation', () => {
  const expected = { base: 'English Oak', bark: 'Silver Birch', leaf: 'Japanese Maple' }
  for (const text of [
    sample,
    'Oak shape, Silver Birch bark and Japanese Maple leaves',
    'A Quercus robur with the bark of a Betula pendula and the leaves of an Acer palmatum',
    'An oak with leaves like a Japanese Maple and bark like a Silver Birch',
    'Mix the leaves of a Japanese maple with the bark of a birch on an oak',
  ])
    assert.deepEqual(prompt(text).sources, expected, text)
  assert.deepEqual(prompt('mix Scots Pine and English Oak').sources, {
    base: 'Scots Pine',
    leaf: 'English Oak',
  })
  const mixed = generate(
    'A 9 m oak with a baobab trunk, willow branches, birch bark and red maple leaves',
  )
  assert.equal(mixed.height, 9)
  assert.equal(mixed.radius, rules({ species: 'African Baobab' }).radius)
  assert.equal(mixed.droop, rules({ species: 'Weeping Willow' }).droop)
  assert.equal(mixed.leafSource, 'Red Maple')
  assert.equal(mixed.barkSource, 'Silver Birch')
  const crown = generate('a pine with an oak crown and cedar bark')
  assert.equal(crown.spread, rules({ species: 'English Oak' }).spread)
  assert.equal(crown.barkSource, 'Atlas Cedar')
})
test('material donors use the same resolved settings, profile and actual map pixels as the originals', () => {
  const p = generate(sample)
  const native = (species) => rules({ species, seed: 42, resolution: 128 })
  const birch = native('Silver Birch')
  const maple = native('Japanese Maple')
  assert.equal(p.species, 'English Oak')
  assert.equal(p.height, 12)
  assert.equal(p.seed, 42)
  for (const key of barkKeys) assert.equal(p[key], birch[key], key)
  for (const key of [
    ...Object.keys(bladeDefaults),
    'leaf',
    'tips',
    'leafSize',
    'underside',
    'transmission',
    'leafRoughness',
  ])
    assert.equal(p[key], maple[key], key)
  assert.deepEqual(foliageProfile(p), foliageProfile(maple))
  for (const [kind, donor] of [
    ['bark', birch],
    ['leaf', maple],
  ]) {
    const a = generateMaps({ ...p, resolution: 128 }, kind)
    const b = generateMaps(donor, kind)
    for (const key of Object.keys(a)) {
      assert.deepEqual(a[key].image.data, b[key].image.data, kind + ' ' + key)
      a[key].dispose()
      b[key].dispose()
    }
  }
  assert.deepEqual(rules(readProject(JSON.parse(JSON.stringify(plantProject(p))))), p)
  const reset = rules({ ...p, ...barkPreset(p.species, 'native') })
  for (const key of barkKeys) assert.equal(reset[key], rules()[key])
  const changed = { ...p, barkSource: 'Paper Birch' }
  for (const part of ['bark', 'geometry']) assert.notEqual(partKey(part, p), partKey(part, changed))
  assert.equal(partKey('leaf', p), partKey('leaf', changed))
  assert.throws(() => rules({ barkSource: 'River Basalt' }))
  for (const species of options.barkSource.slice(1)) {
    const donor = rules({ species })
    const host = rules({ barkSource: species })
    for (const key of barkKeys) assert.equal(host[key], donor[key], species + ' ' + key)
  }
})
test('English modifiers affect separate leaf, bark, organ and site controls', () => {
  const p = generate(
    'An ancient tree with dark brown bark, curled glossy leaves with serrated edges, and red flowers',
  )
  assert.equal(p.habit, 'old')
  assert.equal(p.bark, '#362e28')
  assert.ok(p.leafCurl > 0.2 && p.leafRoughness < 0.3)
  assert.equal(p.margin, 'serrate')
  assert.equal(p.organ, 'flower')
  assert.equal(p.organColour, '#a31e21')
  const site = generate('A small oak with orchids and sandy soil')
  assert.equal(site.epiphytes.species, 'Orchids')
  assert.equal(site.growth.soil, 'sand')
  const dark = generate('A birch with white bark and black leaves')
  assert.equal(dark.leaf, '#17191b')
  assert.equal(dark.bark, '#e3ddcf')
  const detail = generate('A tree with opposite leaves and parallel veins')
  assert.equal(detail.arrangement, 'opposite')
  assert.equal(detail.venation, 'parallel')
  const other = generate('a tree with heart shaped leaves and peeling bark')
  assert.equal(other.leafForm, 'cordate')
  assert.equal(other.barkType, 'paper')
  assert.equal(generate('a twisted oak with no leaves').habit, 'winter')
  const winter = generate('A tall Scots Pine with snow on the branches, a narrow crown and cones')
  assert.equal(winter.habit, 'snow')
  assert.ok(winter.spread < 0.25)
  assert.equal(winter.organ, 'cone')
})
test('explicit recipe inputs win over donors and descriptive predictions', () => {
  const p = generate(
    'A tall oak with birch bark, Japanese Maple leaves, 55 feet tall, seed 0, 15 branches, leafCurl=0.22, leafWidth=0.3, bark=#555555, grooveDepth=1.8, growth.age=101 and epiphytes.density=0.3',
  )
  assert.equal(p.height, 16.764)
  assert.equal(p.seed, 0)
  assert.equal(p.branches, 15)
  assert.equal(p.leafCurl, 0.22)
  assert.equal(p.leafWidth, 0.3)
  assert.equal(p.bark, '#555555')
  assert.equal(p.grooveDepth, 1.8)
  assert.equal(p.growth.age, 101)
  assert.equal(p.epiphytes.density, 0.3)
  const exact = readSettings(
    'height=9m, 40cm radius, 12 branches, 65% leaf opacity, 6 lobes, 15 teeth, 100% sunlight, seed 8.',
  )
  assert.deepEqual(exact.settings, {
    height: 9,
    radius: 0.4,
    branches: 12,
    leafOpacity: 0.65,
    leafLobes: 6,
    leafTeeth: 15,
    growth: { sunlight: 100 },
    seed: 8,
  })
})
test('a mixed conifer profile builds real geometry', () => {
  const tree = generate(
    'An oak with Scots Pine needles and a narrow crown, needleBundle=4, 7 branches, forks=3',
  )
  assert.ok(foliageProfile(tree).pine)
  assert.equal(tree.needleBundle, 4)
  const { wood, foliage, leaves } = grow(tree)
  assert.ok(wood.index.count > 0 && foliage.index.count > 0 && leaves > 0)
  assert.ok(Number.isFinite(foliage.boundingSphere.radius))
  wood.dispose()
  foliage.dispose()
})
test('invalid, ambiguous, oversized and out-of-domain requests cannot apply a recipe', () => {
  for (const text of [
    '',
    'a cat',
    'a rock',
    'a green shrub',
    'write a poem about an oak tree',
    'delete the tree',
    'a binary search tree',
    'a family tree',
    'a chair made of oak wood',
    'Cocoa Tree',
    'an oak with maple leaves and birch leaves',
    'oak with 1000 branches',
    'an oak seed -1',
    'a 0 m oak',
    'a tree with 2.2 forks',
    'a tree with bark=#abc',
    'tree leafCurl=80',
    'tree wind=120',
    'oak seed 1 seed 2',
    'oak with script=1',
    'a tree with ' + 'tall '.repeat(48),
    'a tree with ' + 'tall '.repeat(99),
  ])
    assert.throws(() => prompt(text), Error, text)
})
