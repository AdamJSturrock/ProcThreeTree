import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera } from 'three'
import { assetCatalog, createTree, createMeshLOD, rules } from '../src/index.js'
import { partKey } from '../editor/parts.js'
import { plantProject, readProject } from '../editor/projects.js'

test('every tree has adjustable opacity with 60% for pines and 100% for the other trees', () => {
  let trees = 0,
    pineCount = 0
  for (const { name: species, isTree, botanicalName } of assetCatalog) {
    const p = rules({ species })
    if (!isTree && !botanicalName.startsWith('Pinus ')) {
      assert.equal(p.leafOpacity, undefined, species)
      continue
    }
    const pine =
      botanicalName.startsWith('Pinus ') ||
      [
        'Norfolk Island Pine',
        'Paraná Pine',
        'Bunya Pine',
        'Wollemi Pine',
        'Japanese Umbrella Pine',
      ].includes(species)
    assert.equal(p.leafOpacity, pine ? 0.6 : 1, species)
    assert.equal(rules({ species, leafOpacity: 0.23 }).leafOpacity, 0.23)
    if (isTree) trees++
    if (pine) pineCount++
  }
  assert.equal(trees, 504)
  assert.equal(pineCount, 49)
  assert.equal(rules({ species: 'Blue Spruce', leafSource: 'Scots Pine' }).leafOpacity, 1)
  assert.equal(rules({ species: 'Scots Pine', leafSource: 'English Oak' }).leafOpacity, 0.6)
  assert.throws(() => rules({ leafOpacity: NaN }), /Invalid leafOpacity/)
  assert.equal(rules({ leafOpacity: -1 }).leafOpacity, 0)
  assert.equal(rules({ leafOpacity: 2 }).leafOpacity, 1)
})

test('opacity survives project edits, LODs and material reuse without changing the stem or textures', () => {
  const tree = createTree({ species: 'Scots Pine', resolution: 128, branches: 6, forks: 3 })
  const [bark, leaf] = tree.children
  const recipe = { ...tree.recipe }
  const reduced = createMeshLOD(tree, 0.12)
  const camera = new PerspectiveCamera()
  camera.position.z = 30
  for (const opacity of [0.6, 0.25, 0, 1, 0.85]) {
    const next = rules({ ...recipe, leafOpacity: opacity })
    for (const part of ['bark', 'leaf', 'geometry'])
      assert.equal(partKey(part, next), partKey(part, recipe))
    assert.equal(readProject(plantProject(next)).leafOpacity, opacity)
    tree.syncRecipe(next)
    assert.equal(leaf.material.opacity, opacity)
    assert.equal(leaf.material.visible, opacity > 0)
    assert.equal(leaf.material.alphaTest, 0.43 * opacity)
    assert.equal(leaf.material.depthWrite, opacity === 1)
    assert.equal(leaf.material.transparent, opacity < 1)
    assert.equal(bark.material.opacity, 1)
    assert.equal(bark.material.transparent, false)
    assert.equal(reduced.children[1].material, leaf.material)
    for (const m of [leaf, reduced.children[1]]) {
      const g = m.geometry,
        source = g.index
      m.onBeforeRender(null, null, camera, g, m.material)
      if (opacity > 0 && opacity < 1) assert.notEqual(g.index, source)
      if (opacity === 1) assert.equal(g.index, source)
      m.onAfterRender(null, null, camera, g, m.material)
      assert.equal(g.index, source)
      g.setDrawRange(0, 3)
      m.onBeforeRender(null, null, camera, g, m.material)
      assert.equal(g.index, source)
      m.onAfterRender(null, null, camera, g, m.material)
      g.setDrawRange(0, Infinity)
    }
  }
  reduced.dispose()
  tree.dispose()
})
