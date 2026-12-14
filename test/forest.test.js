import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { unzipSync, strFromU8 } from 'fflate'
import { meshletBundle } from '../editor/forest/export.js'
import {
  planForest,
  createForestModel,
  assembleForest,
  createForest,
  findSpecies,
  forestHeight,
  trailDistance,
  buildMeshlets,
  expandMeshlets,
  getForestBuffers,
  createTree,
  createTreeLODChain,
} from '../src/index.js'

test('forest respects the full query, spacing, trail and terrain', () => {
  const query = { tags: ['europe', 'conifer'], excludeTags: ['deciduous'] }
  const plan = planForest(query, { count: 240 })
  assert.deepEqual(plan, planForest({ ...query, sort: 'height-desc' }, { count: 240 }))
  assert.equal(plan.instances.length, 240)
  const names = findSpecies(query).map((s) => s.name)
  for (const model of plan.models) assert.ok(names.includes(model.species))
  for (const [i, p] of plan.instances.entries()) {
    assert.equal(p.y, forestHeight(plan.site, p.x, p.z))
    assert.ok(trailDistance(plan.site, p.x, p.z) > plan.site.trailWidth)
    assert.ok(plan.models[p.model] && p.width > 0 && p.height > 0 && p.depth > 0)
    for (let j = 0; j < i; j++) {
      const other = plan.instances[j]
      assert.ok(Math.hypot(other.x - p.x, other.z - p.z) >= plan.site.spacing * 0.52)
    }
  }
  assert.throws(() => planForest(['bogus']), /No species/)
  for (const bad of [
    { count: 0 },
    { seed: 0.01 },
    { grouping: 2 },
    { trail: 'yes' },
    { variants: 9 },
    { spacing: NaN },
  ])
    assert.throws(() => planForest({}, bad))
})

test('related seeds share geometry and layout while varying growth and tint', () => {
  const plan = (seed) => planForest('boreal', { seed, grouping: 1 })
  const a = plan(734),
    b = plan(735),
    c = plan(834)
  assert.deepEqual(a, plan(734))
  const heights = new Set(Array.from({ length: 100 }, (_, i) => plan(700 + i).instances[0].height))
  assert.equal(heights.size, 100)
  assert.deepEqual(a.models, b.models)
  assert.deepEqual(a.site, b.site)
  assert.notDeepEqual(a.site, c.site)
  const groups = new Map()
  for (const [i, p] of a.instances.entries()) {
    const q = b.instances[i]
    for (const k of ['x', 'y', 'z', 'group', 'model']) assert.equal(p[k], q[k])
    assert.notDeepEqual(p.tint, q.tint)
    assert.ok(Math.abs(p.height - q.height) < 0.03)
    const species = a.models[p.model].species
    if (groups.has(p.group)) assert.equal(species, groups.get(p.group))
    groups.set(p.group, species)
  }
  assert.ok(groups.size > 1)
  const flat = planForest('boreal', { variation: 0, trail: false, relief: 0 })
  assert.equal(flat.site.trailWidth, 0)
  for (const p of flat.instances) {
    assert.ok(p.y === 0 && p.width === 1 && p.height === 1 && p.depth === 1)
    assert.deepEqual(p.tint, [1, 1, 1])
  }
})

function faces(indices) {
  const out = []
  for (let i = 0; i < indices.length; i += 3) out.push(indices.slice(i, i + 3).join(','))
  return out.sort()
}
test('meshlet words preserve winding and stay inside local bounds and limits', () => {
  const g = new T.SphereGeometry(2, 31, 17)
  const data = buildMeshlets(g, { maxVertices: 16, maxTriangles: 14 })
  assert.deepEqual(faces(expandMeshlets(data)), faces(g.index.array))
  const { vertices, descriptors, bounds } = data
  for (let i = 0; i < descriptors.length; i += 4) {
    const [start, count, , triangles] = descriptors.subarray(i, i + 4)
    assert.ok(count <= 16 && triangles <= 14)
    const centre = new T.Vector3().fromArray(bounds, i)
    for (const id of vertices.subarray(start, start + count)) {
      const p = new T.Vector3().fromBufferAttribute(g.attributes.position, id)
      assert.ok(p.distanceTo(centre) <= bounds[i + 3])
    }
  }
  assert.throws(() => buildMeshlets(g, { maxVertices: 257 }))
  assert.throws(() => buildMeshlets(g.toNonIndexed()))
  g.dispose()
})

test('shared models, per-cell transforms and meshlet archive agree', () => {
  const forest = createForest('boreal', {
    count: 200,
    resolution: 128,
    variants: 1,
    speciesLimit: 1,
    detail: 0.023,
  })
  const data = getForestBuffers(forest)
  assert.equal(data.models.length, 1)
  assert.equal(data.batches.length, 4)
  assert.equal(forest.stats.drawCalls, 8)
  assert.equal(
    data.batches.reduce((n, b) => n + b.matrices.length / 16, 0),
    200,
  )
  assert.ok(forest.stats.meshlets > 0)
  for (const [i, part] of data.models[0].meshes.entries()) {
    assert.equal(part.index, forest.models[0].children[i].geometry.index.array)
    assert.deepEqual([...expandMeshlets(part.meshlets)], [...part.index])
    assert.equal(part.textures.albedo.data.length, 128 * 128 * 4)
  }
  const files = unzipSync(meshletBundle(forest))
  const manifest = JSON.parse(strFromU8(files['scene.json']))
  assert.equal(manifest.plan.instances.length, 200)
  const triangles = manifest.models[0].meshes[0].meshlets.triangles
  assert.equal(files[triangles.file].length, triangles.byteLength)
  assert.deepEqual(
    new Uint32Array(files[triangles.file].buffer),
    data.models[0].meshes[0].meshlets.triangles,
  )
  let disposed = 0
  forest.models[0].children[0].geometry.addEventListener('dispose', () => disposed++)
  forest.dispose()
  assert.equal(disposed, 1)
  assert.equal(forest.children.length, 0)
})

test('game and mobile profiles reduce the first mesh and release all levels', () => {
  const tree = createTree({ resolution: 128 })
  for (const profile of ['game', 'mobile']) {
    const group = createTreeLODChain(tree, null, { profile })
    assert.equal(tree.visible, false)
    let triangles = tree.stats.triangles,
      released = 0
    for (const [i, mesh] of group.children.entries()) {
      const actual = mesh.children.reduce((n, m) => n + m.geometry.index.count / 3, 0)
      assert.equal(actual, group.plan.levels[i].triangles)
      assert.ok(actual < triangles)
      triangles = actual
      mesh.children[0].geometry.addEventListener('dispose', () => released++)
    }
    group.dispose()
    assert.equal(released, 3)
    assert.equal(tree.visible, true)
  }
  assert.throws(() => createTreeLODChain(tree, null, { profile: 'unknown' }))
  tree.dispose()
})

test('100,000 placements preserve the requested count and reject oversized plans', () => {
  const plan = planForest('boreal', { count: 100000 })
  assert.equal(plan.instances.length, 100000)
  assert.ok(
    plan.instances.every(
      (p) =>
        Number.isFinite(p.y) &&
        Math.hypot(p.x, p.z) <= plan.site.radius &&
        trailDistance(plan.site, p.x, p.z) > plan.site.trailWidth,
    ),
  )
  assert.throws(() => planForest('boreal', { count: 100001 }), /count/)
})

test('adaptive draws promote nearby trees and keep the exported transforms stable', () => {
  const plan = planForest('boreal', { count: 2048, speciesLimit: 1, variants: 1, spacing: 0.6 })
  const model = createForestModel(plan.models[0], { resolution: 128, detail: 0.023 })
  const atlas = {
    center: model.bounds.getCenter(new T.Vector3()),
    radius: 15,
    grid: 5,
    tile: 96,
    system: 'nearest',
    target: { textures: [null, null] },
  }
  const forest = assembleForest(plan, [model], [atlas])
  const camera = new T.PerspectiveCamera()
  const batch = forest.batches[0]
  const before = batch.matrices.slice()
  camera.position.set(0, 500, 0)
  forest.updateLOD(camera)
  assert.equal(forest.stats.nearTrees, 0)
  assert.equal(forest.stats.drawCalls, 1)
  camera.position.set(0, 0, 0)
  forest.updateLOD(camera)
  assert.ok(forest.stats.nearTrees > 0 && forest.stats.nearTrees <= 80)
  assert.equal(forest.stats.drawCalls, 3)
  for (const id of batch.active) assert.equal(batch.far.instanceColor.getY(id), 0)
  camera.position.set(0, 500, 0)
  forest.updateLOD(camera)
  assert.equal(forest.stats.drawCalls, 1)
  assert.equal(batch.active.length, 0)
  assert.deepEqual(batch.matrices, before)
  for (let i = 0; i < batch.far.count; i++)
    assert.equal(batch.far.instanceColor.getY(i), batch.colours[i * 4 + 1])
  forest.dispose()
  model.dispose()
})

test('camera direction, canopy height and zoom determine the active trees in a transformed grove', () => {
  const plan = planForest('boreal', { count: 2, speciesLimit: 1, variants: 1 })
  const model = createForestModel(plan.models[0], { resolution: 128, detail: 0.023 })
  const atlas = {
    center: new T.Vector3(0, 12, 0),
    radius: 12,
    grid: 5,
    tile: 128,
    system: 'depth',
    target: { textures: [null, null] },
  }
  for (const [i, item] of plan.instances.entries())
    Object.assign(item, { x: 0, y: 0, z: i ? 62 : -62, width: 0.8, height: 1.25, depth: 1 })
  const forest = assembleForest(plan, [model], [atlas])
  forest.position.set(120, 20, 45)
  forest.rotation.y = Math.PI / 2
  forest.scale.setScalar(2)
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 1000)
  camera.position.copy(forest.localToWorld(new T.Vector3(0, 15, 0)))
  const batch = forest.batches[0]
  assert.equal(batch.far.material.defines.ADAPTIVE_VIEW, 1)
  assert.deepEqual([...batch.spheres.slice(0, 3)], [0, 15, -62])
  for (const i of [0, 1]) {
    camera.lookAt(forest.localToWorld(new T.Vector3(0, 15, i ? 62 : -62)))
    assert.ok(forest.updateLOD(camera))
    assert.deepEqual(batch.active, [i])
    assert.equal(forest.updateLOD(camera), false)
  }
  camera.zoom = 0.45
  camera.updateProjectionMatrix()
  forest.updateLOD(camera)
  assert.deepEqual(batch.active, [])
  const map = new T.OrthographicCamera(-100, 100, 100, -100, 1, 2000)
  map.position.copy(camera.position)
  map.quaternion.copy(camera.quaternion)
  forest.updateLOD(map)
  assert.deepEqual(batch.active, [])
  map.zoom = 2
  map.updateProjectionMatrix()
  forest.updateLOD(map)
  assert.deepEqual(batch.active, [1])
  forest.dispose()
  model.dispose()
})

test('a coastal grove keeps a common prevailing wind across variants', () => {
  const plan = planForest(['california', 'coastal', 'windswept'], { count: 200 })
  assert.deepEqual(
    new Set(plan.models.map((m) => m.species)),
    new Set(['Bishop Pine', 'Monterey Cypress', 'Torrey Pine']),
  )
  assert.ok(plan.instances.every((item) => Math.abs(item.yaw) <= 0.24))
})

test('mixed wetland stands switch tree LODs without baking or dropping reed cards', () => {
  const plan = planForest('wetland', {
    species: ['Common Reed', 'Black Tupelo'],
    speciesLimit: 2,
    variants: 1,
    count: 320,
    planes: 'star',
    spacing: 1,
  })
  assert.deepEqual(
    plan.models.map((m) => m.species),
    ['Black Tupelo', 'Common Reed'],
  )
  const models = plan.models.map((p) => createForestModel(p, { resolution: 128, detail: 0.023 }))
  const atlas = {
    center: models[0].bounds.getCenter(new T.Vector3()),
    radius: 15,
    grid: 5,
    tile: 96,
    system: 'nearest',
    target: { textures: [null, null] },
  }
  const forest = assembleForest(plan, models, [atlas])
  assert.equal(forest.batches.length, 2)
  const reeds = forest.batches.find((b) => b.model === 1)
  assert.equal(reeds.far, undefined)
  const n = plan.instances.filter((x) => x.model === 1).length
  const camera = new T.PerspectiveCamera()
  for (const y of [500, 0, 500]) {
    camera.position.set(0, y, 0)
    forest.updateLOD(camera)
    assert.equal(reeds.draws[0].count, n)
    if (y === 0) {
      assert.ok(forest.stats.nearTrees > 0)
      assert.equal(forest.stats.drawCalls, 4)
    } else {
      assert.equal(forest.stats.triangles, 2 * (320 - n) + 6 * n)
      assert.equal(forest.stats.drawCalls, 2)
    }
  }
  forest.dispose()
  models.forEach((model) => model.dispose())
})

test('adaptive forests share near matrices, preserve zero-green tints, coalesce ranges and prewarm cleanly', () => {
  const plan = planForest('boreal', { count: 1024, speciesLimit: 1, variants: 1, spacing: 0.7 })
  for (const item of plan.instances) item.tint = [1, 0, 0]
  const model = createForestModel(plan.models[0], { resolution: 128, detail: 0.023 })
  const atlas = {
    center: model.bounds.getCenter(new T.Vector3()),
    radius: 15,
    grid: 5,
    tile: 96,
    system: 'nearest',
    target: { textures: [null, null] },
  }
  const forest = assembleForest(plan, [model], [atlas], { nearBudget: 16 })
  const batch = forest.batches[0]
  assert.ok(batch.spatial && batch.spatial.cells.length > 1)
  assert.equal(batch.near.length, 2)
  assert.equal(batch.near[0].instanceMatrix, batch.near[1].instanceMatrix)

  // Every inactive red tree keeps tint.r === 1 (never mistaken for hidden).
  for (let i = 0; i < batch.far.count; i++) {
    assert.equal(batch.far.instanceColor.getX(i), 1)
    assert.equal(batch.far.instanceColor.getY(i), 0)
  }

  // prewarm reveals near meshes during compile and restores hidden state even on throw.
  let seenVisible = 0
  forest.prewarm(
    {
      compile() {
        for (const m of batch.near) if (m.visible && m.count === 1) seenVisible++
      },
    },
    new T.PerspectiveCamera(),
  )
  assert.equal(seenVisible, batch.near.length)
  for (const m of batch.near) assert.equal(m.visible, false)
  assert.throws(() =>
    forest.prewarm(
      {
        compile() {
          throw Error('boom')
        },
      },
      new T.PerspectiveCamera(),
    ),
  )
  for (const m of batch.near) {
    assert.equal(m.visible, false)
    assert.equal(m.count, 0)
  }

  const camera = new T.PerspectiveCamera(60, 1, 0.1, 1000)
  camera.position.set(0, 10, 0)
  camera.lookAt(0, 10, -40)
  forest.updateLOD(camera)
  assert.ok(batch.active.length > 0 && batch.active.length <= 16)
  assert.equal(batch.near[0].instanceMatrix.updateRanges.length, 1)
  assert.deepEqual(batch.near[0].instanceMatrix.updateRanges[0], {
    start: 0,
    count: batch.active.length * 16,
  })
  for (const id of batch.active) assert.equal(batch.far.instanceColor.getX(id), -1)

  // Moving camera multiple times without rendering clears stale updateRanges rather than accumulating.
  camera.position.set(15, 10, 0)
  camera.lookAt(15, 10, -40)
  forest.updateLOD(camera)
  const rangesAfterMove = batch.far.instanceColor.updateRanges.length
  assert.ok(rangesAfterMove > 0 && rangesAfterMove <= 16)

  // Moving away restores the original [1, 0, 0] tint.
  camera.position.set(0, 600, 0)
  camera.lookAt(0, 0, 0)
  forest.updateLOD(camera)
  assert.equal(batch.active.length, 0)
  for (let i = 0; i < batch.far.count; i++) assert.equal(batch.far.instanceColor.getX(i), 1)

  assert.throws(() => assembleForest(plan, [model], [atlas], { nearBudget: -1 }))
  forest.dispose()
  model.dispose()
})

test('wind shader projects world breeze through modelMatrix with safe tilt guard', () => {
  const tree = createTree({ species: 'English Oak', resolution: 128, branches: 4, forks: 2 })
  const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '' }
  tree.children[0].material.onBeforeCompile(shader, {})
  assert.match(shader.vertexShader, /mat4 tgMat=modelMatrix;/)
  assert.match(shader.vertexShader, /tgXL>1e-5/)
  assert.match(shader.vertexShader, /tgZL>1e-5/)
  tree.dispose()
})
