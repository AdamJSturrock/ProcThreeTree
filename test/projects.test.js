import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createTree, createMeshLOD, createTreeColliders, rules, forestDefaults } from '../src/index.js'
import { defaults, readProject, projectURL, linkedProject } from '../editor/projects.js'

test('migrate old plant recipes and share a complete UTF-8 recipe offline', (t) => {
  globalThis.location = { protocol: 'file:' }
  t.after(() => delete globalThis.location)
  const recipe = rules({ species: 'Pōhutukawa', seed: 93, growth: { age: 23 } })
  const migrated = readProject({ ...recipe, lod: { profile: 'game' } })
  assert.equal(migrated.version, 1)
  assert.deepEqual(migrated.lod, { ...defaults, profile: 'game' })
  migrated.lod.thresholds = [80, 45, 8]
  migrated.lod.collision = 'branches'
  const link = new URL(projectURL(migrated))
  assert.equal(link.origin, 'https://samg-coder.github.io')
  assert.deepEqual(linkedProject(link.hash), migrated)
  assert.deepEqual(rules(migrated), recipe)
  assert.equal(linkedProject('#other'), null)
})
test('reject damaged files before replacing an open project', () => {
  const recipe = rules()
  for (const bad of [
    { version: 2 },
    { species: 'toString' },
    { height: '4' },
    { kind: 'unknown' },
    ...[
      { count: 12 },
      { collision: 'mesh' },
      { thresholds: [6, 7, 9] },
      { grid: 27 },
      { profile: ['game'] },
    ].map((lod) => ({ lod })),
  ]) {
    assert.throws(() => readProject({ ...recipe, ...bad }))
  }
  assert.throws(() => linkedProject('#project=' + 'a'.repeat(95000)))
})
test('forest recovery validates the stored pool and limits', () => {
  const project = {
    version: 1,
    kind: 'treegen-forest',
    preset: 'game',
    species: ['English Oak'],
    tags: [],
    plantKind: 'tree',
    config: { ...forestDefaults },
  }
  assert.deepEqual(readProject(project), project)
  assert.throws(() => readProject({ ...project, plantKind: 'grass' }))
  assert.throws(() => readProject({ ...project, config: { count: 100001 } }))
})
test('bounded collision follows growth rings without altering LOD input', () => {
  for (const growth of [undefined, { age: 3, terrain: 'ridge' }]) {
    const tree = createTree({ resolution: 128, growth })
    const trunk = createTreeColliders(tree)
    assert.equal(trunk.capsules.length, 6)
    const both = createTreeColliders(tree, 'branches')
    assert.deepEqual(both.capsules.slice(0, 6), trunk.capsules)
    assert.ok(both.capsules.length <= 22)
    if (!growth) assert.ok(both.capsules.length > 6)
    for (const { start, end, radius } of both.capsules) {
      assert.ok(radius > 0 && radius < tree.bounds.max.y)
      assert.ok([...start, ...end].every(Number.isFinite))
      assert.notDeepEqual(start, end)
    }
    const lod = createMeshLOD(tree, 0.12)
    assert.throws(() => createTreeColliders(lod), /original tree/)
    assert.deepEqual(createTreeColliders(tree, 'branches'), both)
    assert.equal(createTreeColliders(tree, 'none'), null)
    lod.dispose()
    tree.dispose()
  }
  const flower = createTree({ species: 'Common Poppy', resolution: 128 })
  assert.equal(createTreeColliders(flower), null)
  flower.dispose()
})
