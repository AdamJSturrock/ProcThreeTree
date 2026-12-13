import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import {
  createLeafInstances,
  createMeshLOD,
  createTree,
  createTreeRig,
  getLeafTransforms,
  grow,
  rules,
  ThreeJSTreeGen,
} from '../src/index.js'
import { hydrate, prepare } from '../editor/parts.js'
import { leafDocument } from '../editor/leaf-files.js'
import { drawnLeaf, importLeaf } from '../editor/leaf-shape.js'

const oak = { species: 'English Oak', branches: 6, forks: 3, seed: 67, resolution: 128 }
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + ' != ' + b)

test('recorded bases follow the growth grid, including close-up and uprooted trees', () => {
  for (const detail of ['balanced', 'closeup'])
    for (const habit of ['natural', 'uprooted']) {
      const g = grow({ ...oak, detail, habit })
      const rows = getLeafTransforms(g)
      assert.equal(rows.length, g.leaves)
      assert.ok(rows.length > 100)
      const pos = g.foliage.attributes.position
      for (const [i, leaf] of rows.entries()) {
        assert.equal(leaf.id, i)
        assert.equal(leaf.kind, 'leaf')
        const base = new Vector3().fromBufferAttribute(pos, i * (detail === 'balanced' ? 6 : 9) + 1)
        assert.deepEqual(leaf.position, base.toArray())
        near(new Quaternion().fromArray(leaf.quaternion).length(), 1)
        assert.ok(leaf.size.every((x) => x > 0 && Number.isFinite(x)))
      }
      rows[0].position[0] = Infinity
      assert.ok(Number.isFinite(getLeafTransforms(g)[0].position[0]))
      g.wood.dispose()
      g.foliage.dispose()
    }
})

test('worker, skinned trees and JSON preserve original IDs as mesh levels thin out', () => {
  const recipe = rules({ ...oak, species: 'Apple Tree', detail: 'closeup' })
  const { data, buffers } = prepare('geometry', recipe)
  const geometry = hydrate('geometry', recipe, structuredClone(data, { transfer: buffers }))
  const tree = new ThreeJSTreeGen(recipe, { geometry })
  const source = getLeafTransforms(tree, { includeOrgans: true })
  assert.equal(source.length, tree.stats.leaves)
  assert.ok(source.some((l) => l.kind === 'organ'))
  const leaves = getLeafTransforms(tree)
  assert.deepEqual(
    leaves,
    source.filter((l) => l.kind !== 'organ'),
  )
  assert.deepEqual(leaves, getLeafTransforms(grow(recipe)))
  for (const profile of ['full', 'game', 'mobile']) {
    const doc = leafDocument(tree, { profile, count: 4, system: 'depth' })
    const rig = createTreeRig(tree, { profile })
    assert.deepEqual(getLeafTransforms(rig), doc.levels[0].leaves)
    rig.dispose()
    assert.equal(doc.levels.length, 4)
    assert.equal(doc.quaternionOrder, 'xyzw')
    assert.equal(doc.space, 'tree-local')
    let ids = new Set(leaves.map((l) => l.id))
    for (const level of doc.levels) {
      const reduced = level.factor === 1 ? tree : createMeshLOD(tree, level.factor)
      assert.deepEqual(level.leaves, getLeafTransforms(reduced))
      assert.equal(getLeafTransforms(reduced, { includeOrgans: true }).length, reduced.stats.leaves)
      const next = new Set()
      for (const leaf of level.leaves) {
        assert.ok(ids.has(leaf.id))
        assert.deepEqual(leaf.position, source[leaf.id].position)
        assert.deepEqual(leaf.quaternion, source[leaf.id].quaternion)
        assert.ok(leaf.size[1] >= source[leaf.id].size[1])
        next.add(leaf.id)
      }
      assert.equal(next.size, level.leaves.length)
      assert.ok(next.size)
      ids = next
      if (reduced !== tree) reduced.dispose()
    }
    assert.ok(ids.size < leaves.length)
  }
  tree.dispose()
})

test('conifer shoots use the reduced branch anchors and match instanced transforms', () => {
  const tree = createTree({ ...oak, species: 'Douglas Fir', detail: 'closeup' })
  const lod = createMeshLOD(tree, 0.028)
  const source = getLeafTransforms(tree)
  const rows = getLeafTransforms(lod)
  const geometry = drawnLeaf([0, 1, 0.7, 0], 0.22)
  const material = new MeshStandardMaterial()
  const mesh = createLeafInstances(lod, geometry, material)
  assert.ok(mesh.count > 0 && mesh.count < source.length)
  assert.equal(mesh.count, rows.length)
  const grid = lod.children[1].geometry.attributes.position
  const m = new Matrix4(),
    q = new Quaternion(),
    p = new Vector3(),
    s = new Vector3()
  for (const [i, row] of rows.entries()) {
    assert.equal(row.kind, 'shoot')
    assert.equal(row.id, mesh.leafIds[i])
    assert.deepEqual(row.quaternion, source[row.id].quaternion)
    const base = new Vector3()
      .fromBufferAttribute(grid, i * 4)
      .lerp(new Vector3().fromBufferAttribute(grid, i * 4 + 1), 0.5)
    mesh.getMatrixAt(i, m)
    m.decompose(p, q, s)
    near(p.distanceTo(base), 0)
    assert.deepEqual(p.toArray(), row.position)
    near(Math.abs(q.dot(new Quaternion().fromArray(row.quaternion))), 1)
    near(s.x, row.size[0])
    near(s.y, row.size[1])
    near(s.z, row.size[1])
  }
  mesh.dispose()
  geometry.dispose()
  material.dispose()
  lod.dispose()
  tree.dispose()
})

test('fan leaves and paired palm leaflets retain one transform per attachment', () => {
  for (const species of ['California Fan Palm', 'Quindío Wax Palm']) {
    const tree = createTree({ ...oak, species, detail: 'closeup' })
    const source = getLeafTransforms(tree)
    const lod = createMeshLOD(tree, 0.012)
    const leaves = getLeafTransforms(lod)
    assert.equal(source.length, tree.stats.leaves)
    assert.ok(leaves.length > 0)
    assert.equal(leaves.length, lod.stats.leaves)
    for (const leaf of leaves) assert.deepEqual(leaf.quaternion, source[leaf.id].quaternion)
    lod.dispose()
    tree.dispose()
  }
})

test('no fake attachment IDs for bare branches, rocks, patches or image LODs', () => {
  for (const input of [
    { ...oak, habit: 'winter' },
    { species: 'Granite Boulder' },
    { species: 'Páramo Grass', detail: 'closeup' },
  ])
    assert.deepEqual(getLeafTransforms(grow(input)), [])
  assert.deepEqual(getLeafTransforms({ children: [] }), [])
})

test('drawn and imported blades have a base at the origin with a unit width and length', async () => {
  const geom = drawnLeaf([0, 0.7, 1, 0.6, 0], 0.22)
  assert.equal(geom.index.count, 48)
  assert.equal(geom.attributes.uv.count, 15)
  assert.ok(geom.attributes.normal.array.every(Number.isFinite))
  const obj = async (text) => importLeaf({ name: 'blade.obj', text: async () => text })
  const imported = await obj('v 3 1 2\nv 4 2 4\nv 6 5 4\nf 1 2 3\n')
  for (const [g, i] of [
    [geom, 1],
    [imported, 0],
  ]) {
    near(new Vector3().fromBufferAttribute(g.attributes.position, i).length(), 0)
    g.computeBoundingBox()
    const size = g.boundingBox.getSize(new Vector3())
    near(size.x, 1)
    near(size.y, 1)
    assert.ok(size.z > 0)
    g.dispose()
  }
  await assert.rejects(obj('v 0 0 0\nv 1 0 0\nv 0 0 1\nf 1 2 3\n'), /Orient/)
  await assert.rejects(importLeaf({ name: 'branch.fbx' }), /GLB or OBJ/)
})
