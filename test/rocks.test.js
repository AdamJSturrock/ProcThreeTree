import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assetCatalog,
  findAssets,
  findRocks,
  findSpecies,
  rockCatalog,
  createRock,
  createMeshLOD,
  planTreeLODs,
  createForestModel,
  planForest,
  rules,
} from '../src/index.js'
import { partKey, prepare, hydrate } from '../editor/parts.js'
import { plantProject, readProject } from '../editor/projects.js'

test('dated asset library preserves plant IDs and keeps geological filters separate', () => {
  assert.equal(findSpecies().length, 1006)
  assert.equal(findSpecies('rock').length, 0)
  assert.deepEqual(
    ['boulder', 'stone', 'pebble'].map((t) => findRocks(t).length),
    [8, 6, 6],
  )
  assert.equal(findAssets({ kind: 'rock', tags: ['riverbed'], variant: 'polished' }).length, 6)
  for (const [id, item] of assetCatalog.entries()) {
    assert.equal(id, item.id)
    assert.ok(Date.parse(item.createdAt) <= Date.parse(item.updatedAt), item.name)
  }
  for (const key of ['created', 'updated']) {
    const times = findAssets({ sort: key + '-desc' }).map((s) => Date.parse(s[key + 'At']))
    assert.ok(times.every((t, i) => !i || t <= times[i - 1]))
    assert.ok(times[0] > times.at(-1))
  }
})
test('all stone recipes round-trip with finite grounded meshes and PBR maps', () => {
  const signatures = new Set()
  for (const item of rockCatalog) {
    const rock = createRock({ species: item.name, resolution: 128 })
    const { recipe, bounds } = rock
    assert.deepEqual(rules(readProject(plantProject(recipe))), recipe)
    assert.equal(rock.children.filter((m) => m.visible).length, 1)
    assert.ok(Math.abs(bounds.min.y) < 1e-6 && Math.abs(bounds.max.y - item.height) < 1e-6)
    const g = rock.children[0].geometry
    for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite))
    for (const tex of Object.values(rock.maps.bark)) {
      assert.equal(tex.image.width, 128)
      assert.ok(tex.name.startsWith('stone-'))
      assert.ok(
        tex.image.data.some((byte, i, a) => i > 3 && byte !== a[i % 4]),
        item.name + ' ' + tex.name,
      )
    }
    signatures.add(rock.maps.bark.albedo.image.data.slice(0, 64).join())
    rock.dispose()
  }
  assert.equal(signatures.size, 25)
  assert.throws(() => createRock({ species: 'English Oak' }))
  assert.throws(() => rules({ species: 'Sea Flint', variant: 'old' }))
})
function checkSeams(geometry) {
  const pos = geometry.attributes.position
  const n = Math.sqrt(pos.count / 6) - 1
  const boundary = new Map()
  for (let face = 0; face < 6; face++)
    for (let y = 0; y <= n; y++)
      for (let x = 0; x <= n; x++) {
        if (x !== 0 && y !== 0 && x !== n && y !== n) continue
        const id = (face * (n + 1) + y) * (n + 1) + x
        const key = [pos.getX(id), pos.getY(id), pos.getZ(id)].join()
        boundary.set(key, (boundary.get(key) ?? 0) + 1)
      }
  assert.equal(boundary.size, 12 * (n - 1) + 8)
  assert.ok([...boundary.values()].every((c) => c === 2 || c === 3))
}
test('opposing UV chart edges coincide at every LOD, including the last Mobile level', () => {
  for (const detail of ['closeup', 'balanced']) {
    const rock = createRock({ species: 'Slate Slab', detail, resolution: 128 })
    for (const profile of ['full', 'game', 'mobile']) {
      const plan = planTreeLODs(rock, { profile, count: 6, system: 'none' })
      for (const level of plan.levels) {
        const mesh = level.factor === 1 ? rock : createMeshLOD(rock, level.factor)
        assert.equal(mesh.children[0].geometry.index.count, 3 * level.triangles)
        checkSeams(mesh.children[0].geometry)
        if (mesh !== rock) mesh.dispose()
      }
    }
    rock.dispose()
  }
})
test('stone seeds, worker transport, surface cache and forest models', () => {
  const p = rules({ species: 'Green Serpentinite', resolution: 128, variant: 'worn' })
  const r = createRock(p)
  const raw = prepare('geometry', p)
  const rebuilt = hydrate('geometry', p, structuredClone(raw.data, { transfer: raw.buffers }))
  assert.deepEqual(
    rebuilt.wood.attributes.position.array,
    r.children[0].geometry.attributes.position.array,
  )
  const changed = { ...p, matrix: '#924068' }
  assert.equal(partKey('geometry', p), partKey('geometry', changed))
  assert.notEqual(partKey('bark', p), partKey('bark', changed))
  const next = createRock({ ...p, seed: p.seed + 1 })
  assert.notDeepEqual(
    next.children[0].geometry.attributes.position.array,
    rebuilt.wood.attributes.position.array,
  )
  const plan = planForest('rock', { count: 30, seed: 167, variant: 'worn' })
  assert.equal(plan.site.rockOnly, true)
  assert.ok(plan.instances.every((m) => Number.isFinite(m.x + m.y + m.z)))
  const model = createForestModel(plan.models[0], { resolution: 128 })
  assert.ok(model.children[0].geometry.meshlets.descriptors.length)
  model.dispose()
  next.dispose()
  r.dispose()
})
