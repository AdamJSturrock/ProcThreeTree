import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {
  createTree,
  createMeshLOD,
  createTreeLODChain,
  planTreeLODs,
  selectTreeLOD,
  grow,
  atlasInfo,
  captureDirection,
  createSpeciesPicker,
  findSpecies,
  speciesCatalog,
} from '../src/index.js'

test('branch sockets blend parent UVs on closed rings and retain grid boundaries', () => {
  const { wood } = grow({ species: 'English Oak', density: 0 })
  const { joint, position, normal } = wood.attributes
  let start = 0,
    joins = 0
  for (let i = 0; i < wood.lodGrids.length; i += 3) {
    const [rows, sides] = wood.lodGrids.subarray(i, i + 2)
    if (joint.getZ(start) > 0) {
      joins++
      assert.equal(joint.getZ(start), 1)
      let last = 1
      for (let j = 0; j <= rows; j++) {
        const id = start + j * (sides + 1)
        assert.ok(joint.getZ(id) <= last)
        last = joint.getZ(id)
        for (const attr of [position, normal, joint]) {
          const a = new T.Vector3().fromBufferAttribute(attr, id)
          const b = new T.Vector3().fromBufferAttribute(attr, id + sides)
          assert.ok(a.distanceTo(b) < 1e-4)
        }
      }
      assert.equal(last, 0)
    }
    start += (rows + 1) * (sides + 1)
  }
  assert.ok(joins > 5)
  assert.equal(start, position.count)
})
test('mesh levels match planned sizes, share materials and preserve valid buffers', () => {
  for (const props of [
    {},
    { species: 'Doum Palm' },
    { species: 'Windmill Palm', detail: 'closeup' },
    { density: 0 },
  ]) {
    const tree = createTree({ ...props, resolution: 128 })
    const plan = planTreeLODs(tree, { count: 6, system: 'none' })
    for (const level of plan.levels.slice(1)) {
      const reduced = createMeshLOD(tree, level.factor)
      assert.equal(reduced.stats.triangles, level.triangles)
      assert.ok(level.triangles < plan.levels[level.level - 1].triangles)
      let tris = 0
      for (const [i, mesh] of reduced.children.entries()) {
        const g = mesh.geometry
        assert.equal(mesh.material, tree.children[i].material)
        assert.ok(g.index.array.every((j) => j < g.attributes.position.count))
        for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite))
        tris += g.index.count / 3
      }
      assert.equal(tris, level.triangles)
      reduced.dispose()
    }
    tree.dispose()
  }
})
test('automatic and custom screen thresholds support camera zoom, scale and hysteresis', () => {
  const tree = createTree({ resolution: 128, density: 0 })
  for (const count of [1, 2, 3, 4, 5, 6])
    for (const system of ['none', 'depth', 'ring', 'nearest', 'billboard']) {
      const plan = planTreeLODs(tree, { count, system })
      assert.equal(plan.levels.length, count + Number(system !== 'none'))
      assert.equal(plan.thresholds.length, plan.levels.length - 1)
      assert.equal(selectTreeLOD(plan, 0), plan.levels.length - 1)
    }
  for (const config of [
    { count: 7 },
    { count: 0 },
    { hysteresis: Infinity },
    { system: 'bad' },
    { thresholds: [20, 30, 1] },
    { thresholds: [1] },
  ])
    assert.throws(() => planTreeLODs(tree, config))
  const group = createTreeLODChain(tree, null, { count: 3, thresholds: [50, 10], hysteresis: 10 })
  assert.equal(selectTreeLOD(group.plan, 51, 1), 1)
  assert.equal(selectTreeLOD(group.plan, 56, 1), 0)
  const h = tree.bounds.max.y - tree.bounds.min.y
  const camera = new T.PerspectiveCamera(90, 1, 0.01, 1000)
  for (const [distance, level] of [
    [0.6, 0],
    [2, 1],
    [8, 2],
    [2, 1],
    [0.5, 0],
  ]) {
    camera.position.z = distance * h
    assert.equal(group.update(camera), level)
    assert.equal(group.children.filter((c) => c.visible).length, 1)
  }
  const ortho = new T.OrthographicCamera(-h, h, 2 * h, -2 * h)
  assert.equal(group.update(ortho), 1)
  group.scale.setScalar(3)
  assert.equal(group.update(ortho), 0)
  group.dispose()
  assert.equal(tree.visible, true)
  tree.dispose()
})
test('one-view billboards and horizon rings have distinct layouts', () => {
  assert.equal(atlasInfo({ system: 'billboard', tile: 64 }).bytes, 32768)
  assert.deepEqual(captureDirection(0, 0, 1).toArray(), [0, 0, 1])
  assert.throws(() => atlasInfo({ system: 'unsupported' }))
  const dirs = new Set()
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      const d = captureDirection(i, j, 3, 'ring')
      assert.equal(d.y, 0)
      dirs.add(d.toArray().join())
    }
  assert.equal(dirs.size, 9)
})
test('every biome addition participates in seeded forest queries', () => {
  for (const item of speciesCatalog.slice(66)) {
    const tags = [item.regions[0], item.habitats[0], item.type.toLowerCase()]
    const first = createSpeciesPicker(tags, 221)
    const second = createSpeciesPicker(tags, 221)
    // Sample in proportion to the pool. A broad farmland query can now
    // contain dozens of matches drawn with replacement.
    const matches = new Set(findSpecies(tags).map((p) => p.name))
    assert.ok(matches.has(item.name), item.name)
    const names = new Set()
    const draws = Math.max(128, matches.size * 16)
    for (let i = 0; i < draws; i++) {
      const pick = first()
      assert.deepEqual(pick, second())
      assert.ok(matches.has(pick.species))
      names.add(pick.species)
    }
    assert.ok(names.has(item.name), item.name)
  }
})
