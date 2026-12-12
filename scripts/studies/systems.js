// Cross-check the generator's downstream behaviour against a clean baseline checkout.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as api from '../../src/index.js'
import { soils, terrain } from '../../src/growth-settings.js'
import { specimenDetail } from '../../editor/detail.js'

if (!process.argv[2]) throw Error('Pass the path to the baseline checkout')
const base = await import(pathToFileURL(resolve(process.argv[2], 'src/index.js')))
const result = { growthScenarios: 0, forestLayouts: 0, groundTextures: 0, examples: [] }
for (const { name, id, isTree } of api.assetCatalog) {
  if (isTree) {
    for (const soil in soils)
      for (const land in terrain) {
        const recipe = { species: name, seed: id, growth: { age: 35, soil, terrain: land } }
        const actual = api.simulateGrowth(recipe)
        assert.deepEqual(actual, base.simulateGrowth(recipe), name + ' ' + land + ' ' + soil)
        assert.ok(actual.height > 0 && actual.radius > 0)
        result.growthScenarios++
      }
  }
  const opts = { species: [name], seed: 734, count: 12 }
  const initial = base.planForest({}, opts)
  const trial = api.planForest({}, { ...opts, study: true })
  assert.deepEqual(api.planForest({}, opts), initial, name)
  for (const key of ['site', 'instances', 'models'])
    assert.deepEqual(trial[key], initial[key], name + ' ' + key)
  result.forestLayouts++
}
for (const soil of Object.keys(api.groundSoils)) {
  const recipe = { soil, preset: 'meadow', seed: 734 }
  const a = base.generateGroundMaps(recipe, 128),
    b = api.generateGroundMaps(recipe, 128)
  for (const key in a) {
    assert.deepEqual(a[key].image.data, b[key].image.data, soil + ' ' + key)
    a[key].dispose()
    b[key].dispose()
    result.groundTextures++
  }
}

function meshHash(model) {
  const h = createHash('sha256')
  for (const m of model.children) {
    if (!m.isMesh) continue
    const g = m.geometry
    for (const attr of [g.index, ...Object.values(g.attributes)]) h.update(attr.array)
  }
  return h.digest('hex')
}
function downstream(lib, recipe) {
  const tree = lib.createTree(recipe)
  const captures = {}
  const profiles = {}
  for (const profile of ['game', 'mobile']) {
    const plan = lib.planTreeLODs(tree, { profile, count: 3, system: 'depth' })
    const lod = lib.createMeshLOD(tree, plan.levels[0].factor)
    assert.ok(lod.stats.triangles > 0)
    captures[profile] = meshHash(lod)
    profiles[profile] = lod.stats.triangles
    lod.dispose()
  }
  const caps = lib.createTreeColliders(tree, 'branches')?.capsules ?? []
  assert.ok(caps.every((c) => c.radius > 0 && [...c.start, ...c.end, c.radius].every(Number.isFinite)))
  const rig = lib.createTreeRig(tree, { profile: 'mobile', maxBones: 32 })
  const clip = lib.createWindClip(rig)
  assert.ok(clip.tracks.length && clip.tracks.every((t) => t.values.every(Number.isFinite)))
  captures.rig = meshHash(rig)
  const stats = {
    triangles: tree.stats.triangles,
    ...profiles,
    capsules: caps.length,
    bones: rig.skeleton.bones.length,
    tracks: clip.tracks.length,
  }
  const tracks = clip.tracks.map((t) => t.values)
  rig.dispose()
  tree.dispose()
  return { captures, caps, tracks, stats }
}

for (const species of [
  'English Oak',
  'Silver Birch',
  'Eastern Redbud',
  'Sydney Red Gum',
  'Maize',
  'Western Sword Fern',
]) {
  const trial = api.compareStudy({ species, detail: specimenDetail(species), resolution: 128 })
  assert.ok(trial.changes.length)
  const before = downstream(api, trial.original)
  assert.deepEqual(before, downstream(base, trial.original), species)
  const after = downstream(api, trial.recipe)
  result.examples.push({ species, changes: trial.changes, before: before.stats, after: after.stats })
}
mkdirSync('dist/studies', { recursive: true })
writeFileSync('dist/studies/systems.json', JSON.stringify(result, null, 2) + '\n')
console.log(
  'PASS',
  result.growthScenarios,
  'growth scenarios,',
  result.forestLayouts,
  'layouts,',
  result.groundTextures,
  'ground maps and',
  result.examples.length,
  'LOD, collider, rig and animation comparisons',
)
