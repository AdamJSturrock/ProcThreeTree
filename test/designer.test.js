import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  assetCatalog,
  rules,
  options,
  grow,
  createTree,
  createMeshLOD,
  generateMaps,
  foliageProfile,
  createTreeRig,
} from '../src/index.js'
import { partKey } from '../editor/parts.js'
import { plantProject, readProject } from '../editor/projects.js'
const digest = (a) => createHash('sha256').update(a).digest('hex')
const basic = { resolution: 128, branches: 6, forks: 3, seed: 87 }
const maps = (spec, part = 'leaf') => {
  const m = generateMaps({ ...basic, ...spec }, part)
  const result = Object.values(m).map((t) => digest(t.image.data))
  for (const t of Object.values(m)) t.dispose()
  return result
}
test('bark and leaf finishes are independent, including close-up surface tiles and worker keys', () => {
  for (const detail of ['balanced', 'closeup']) {
    const p = rules({ ...basic, detail })
    const bark = { ...p, roughness: 0.25 },
      leaves = { ...p, leafRoughness: 0.14 }
    assert.deepEqual(maps(p), maps(bark))
    assert.deepEqual(maps(p, 'bark'), maps(leaves, 'bark'))
    assert.notDeepEqual(maps(p), maps(leaves))
    assert.notDeepEqual(maps(p, 'bark'), maps(bark, 'bark'))
    assert.equal(partKey('leaf', p), partKey('leaf', bark))
    assert.equal(partKey('bark', p), partKey('bark', leaves))
    delete bark.leafRoughness
    assert.equal(rules(bark).leafRoughness, 0.31 + 0.29 * 0.25)
  }
})
test('species sources retain botanical parameters, geometry edits and project settings', () => {
  const p = rules({
    ...basic,
    leafSource: 'Japanese Maple',
    arrangement: 'opposite',
    organ: 'fruit',
    organDensity: 0.13,
  })
  assert.equal(p.shape, 'maple')
  assert.equal(foliageProfile(p).lobes, 7)
  assert.equal(foliageProfile(p).depth, 0.78)
  assert.deepEqual(rules(readProject(plantProject(p))), p)
  const q = rules({ ...p, leafLobes: 9.3, lobeDepth: 0.21 })
  assert.equal(foliageProfile(q).lobes, 9)
  assert.notDeepEqual(maps(p), maps(q))
  for (const key of ['leafWidth', 'leafTwist', 'leafFold', 'leafCurl', 'leafCup', 'leafSpacing']) {
    assert.notEqual(
      digest(grow(p).foliage.attributes.position.array),
      digest(grow({ ...p, [key]: 0.24 }).foliage.attributes.position.array),
      key,
    )
  }
  assert.throws(() => rules({ leafSource: 'River Basalt' }))
  assert.throws(() => rules({ leafLobes: NaN }))
  assert.throws(() => rules({ venation: 'bad' }))
  for (const item of assetCatalog.filter((x) => x.isTree || x.kind === 'shrub')) {
    const transferred = rules({ species: 'English Oak', leafSource: item.name })
    assert.equal(transferred.shape, item.shape)
    assert.deepEqual(
      foliageProfile(transferred),
      foliageProfile(rules({ species: item.name })),
      item.name,
    )
    assert.ok(foliageProfile(transferred).width > 0, item.name)
  }
})
test('bark families, scale shoots, margins and veins produce distinct maps at fixed seed', () => {
  assert.equal(options.barkType.length, 25)
  for (const [key, list] of [
    ['margin', options.margin],
    ['venation', options.venation],
  ]) {
    const values = list.map(
      (v) => maps({ species: 'Red Maple', shape: 'oval', leafSource: 'American Elm', [key]: v })[0],
    )
    assert.equal(new Set(values).size, list.length, key)
  }
  const scales = assetCatalog.filter((s) => s.shape === 'scale' && s.isTree)
  const images = scales.map(
    (s) => maps({ species: s.name, leaf: '#306730', tips: '#addca2', veins: 0.7, spots: 0.3 })[0],
  )
  assert.equal(new Set(images).size, scales.length)
  const kinds = new Set(assetCatalog.filter((s) => s.kind === 'shrub').map((s) => s.barkType))
  assert.ok(kinds.size >= 7)
})
test('peels are surface-attached, reduce with LODs and inherit skinning from the trunk', () => {
  const p = { ...basic, species: 'Manna Gum', peelAmount: 0.7, peelLift: 1 }
  const tree = createTree(p)
  const wood = tree.children[0].geometry
  const flat = grow({ ...p, peelLift: 0 }).wood
  const pos = wood.attributes.position
  assert.ok(wood.userData.peelStrips > 0)
  assert.ok(pos.count > flat.attributes.position.count)
  assert.deepEqual(
    pos.array.slice(0, flat.attributes.position.count * 3),
    flat.attributes.position.array,
  )
  const rig = createTreeRig(tree)
  const w = rig.children.find((m) => m.isSkinnedMesh).geometry.attributes.skinWeight
  for (let i = flat.attributes.position.count; i < pos.count; i++)
    assert.ok(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) < 1e-6)
  const lod = createMeshLOD(tree, 0.012)
  assert.ok(lod.children[0].geometry.attributes.position.count < pos.count)
  assert.ok(lod.children[0].geometry.attributes.youngSkin.array.every(Number.isFinite))
  rig.dispose()
  lod.dispose()
  tree.dispose()
})
test('custom organs use the selected leaf independently on cards and solid meshes', () => {
  for (const organ of ['none', 'flower', 'fruit', 'cone']) {
    const recipe = { ...basic, species: 'Scots Pine', organ, detail: 'closeup' }
    const { foliage, wood } = grow(recipe)
    assert.equal(!!foliage.userData.organCount, organ !== 'none')
    assert.ok(foliage.index.array.every((i) => i < foliage.attributes.position.count))
    assert.ok(foliage.attributes.position.array.every(Number.isFinite))
    foliage.dispose()
    wood.dispose()
  }
})

test('every profile has a reference blade, new records are appended with distinct names and silhouettes', () => {
  const trees = assetCatalog.filter((item) => item.isTree)
  assert.equal(trees.length, 638)
  assert.equal(
    digest(JSON.stringify(assetCatalog.slice(0, 640).map((t) => t.name))),
    'f56d34808ee415f589f3f30c86ae4d40d8167326acf2d7dca7ff1623abc07c69',
  )
  const names = new Set(assetCatalog.slice(0, 640).map((x) => x.botanicalName))
  for (const item of assetCatalog.slice(640, 935)) {
    assert.equal(item.kind, 'tree')
    assert.ok(!names.has(item.botanicalName), item.botanicalName)
    names.add(item.botanicalName)
  }
  for (const species of [
    'English Oak',
    'Bismarck Palm',
    'Japanese Maple',
    'Norway Spruce',
    'Common Hazel',
  ]) {
    for (const shape of options.shape)
      assert.ok(foliageProfile(rules({ species, shape })).width > 0, shape)
  }
})
