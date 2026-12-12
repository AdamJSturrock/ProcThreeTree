import assert from 'node:assert/strict'
import test from 'node:test'
import { createMeshLOD, createTree, grow, rules } from '../src/index.js'
import { prepare, hydrate, partKey } from '../editor/parts.js'
import { floweringShape, fruitShape } from '../src/plants/catalog.js'

test('close-up tree shoots stay inside the mesh and mesh LODs sample only card tiles', () => {
  for (const species of [
    'English Oak',
    'Norway Spruce',
    'Monterey Cypress',
    'Windmill Palm',
    'Jacaranda',
    'Southern Magnolia',
    'Apple Tree',
    'Sweet Orange',
    'Golden Wattle',
    'Silver Tree Fern',
  ]) {
    const tree = createTree({ species, detail: 'closeup', resolution: 128 })
    const { geometry: g } = tree.children[1]
    const m = g.userData
    assert.ok(m.bladeStride === 9 || m.bladeStride === 873, species)
    if (m.bladeStride === 9) {
      assert.ok(m.detailTriangles > 0 && m.detailTriangles <= 64000)
      assert.equal(g.index.count / 3, (tree.stats.leaves - m.refinedCards) * 8 + m.detailTriangles)
    }
    const hasOrgan = fruitShape(tree.recipe.shape) || floweringShape(tree.recipe.shape)
    assert.equal(!!m.organFocus, hasOrgan, species)
    for (const key of hasOrgan ? ['leaf', 'organ'] : ['leaf']) {
      const f = m[key + 'Focus']
      const [start, n] = m[key + 'Range']
      assert.ok(f.length === 7 && f.every(Number.isFinite) && f[3] > 0)
      assert.ok(start >= 0 && n > 0 && n % 3 === 0 && start + n <= g.index.count)
      assert.ok(g.index.array.subarray(start, start + n).every((i) => i < g.attributes.position.count))
    }
    const lod = createMeshLOD(tree, 0.028)
    const { uv, position } = lod.children[1].geometry.attributes
    assert.ok(position.array.every(Number.isFinite))
    for (let i = 0; i < uv.count; i++) assert.ok(uv.getX(i) < 0.5 || uv.getY(i) < 0.5, species)
    assert.equal(lod.children[1].material, tree.children[1].material)
    assert.throws(() => tree.rebuildGeometry({ detail: 'balanced' }), /Material/)
    lod.dispose()
    tree.dispose()
  }
})

test('close-up foliage survives worker transfer, cache changes and bare recipes', () => {
  const p = rules({ species: 'Cherry Bloom', detail: 'closeup', branches: 6, forks: 3, resolution: 128 })
  assert.notEqual(partKey('leaf', p), partKey('leaf', { ...p, detail: 'balanced' }))
  const { data, buffers } = prepare('geometry', p)
  const worker = hydrate('geometry', p, structuredClone(data, { transfer: buffers }))
  const direct = grow(p)
  assert.deepEqual(worker.foliage.userData, direct.foliage.userData)
  assert.deepEqual(worker.foliage.index.array, direct.foliage.index.array)
  const bare = grow({ ...p, density: 0 })
  assert.equal(bare.foliage.userData.leafFocus, undefined)
  for (const g of [worker, direct, bare]) {
    g.wood.dispose()
    g.foliage.dispose()
  }
})
