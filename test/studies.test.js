import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import {
  assetCatalog,
  compareStudy,
  createForestModel,
  createTree,
  forestSettings,
  planForest,
  rules,
  studyReference,
} from '../src/index.js'
import { collections } from '../editor/catalog.js'
import { surfaceBounds, stemDiameter } from '../src/studies/measure.js'
import { fieldHeights, context } from '../src/studies/sources.js'
import { observations } from '../src/studies/observations.js'
import { windUniforms } from '../src/wind.js'
import { readProject } from '../editor/projects.js'

test('each asset belongs to one evidence collection, with no orphan or fabricated references', () => {
  const names = new Set(assetCatalog.map((a) => a.name))
  for (const key of [...Object.keys(fieldHeights), ...Object.keys(context)])
    assert.ok(names.has(key), key)
  const taxa = new Set(assetCatalog.map((a) => a.botanicalName))
  for (const name in observations) assert.ok(taxa.has(name), name)
  const groups = [collections.studyTaxa, collections.studyContext, collections.studyGaps]
  for (const a of assetCatalog) {
    const r = studyReference(a.name)
    const group = r.match === 'none' ? 2 : r.match === 'taxon' ? 0 : 1
    assert.equal(groups.filter((g) => Object.hasOwn(g, a.name)).length, 1)
    assert.ok(Object.hasOwn(groups[group], a.name))
    assert.equal(!!Object.keys(r.sources).length, r.match !== 'none')
    for (const [, url] of Object.values(r.sources)) assert.equal(new URL(url).protocol, 'https:')
    if (r.tallo) {
      assert.equal(r.tallo.heightM, a.height)
      for (const s of [r.tallo.height, r.tallo.diameter, r.tallo.crown].filter(Boolean)) {
        const [q1, m, q3] = s.quartiles
        assert.ok(q1 > 0 && q1 <= m && m <= q3 && s.n >= s.sites && s.sites >= 1)
      }
    }
  }
  assert.throws(() => studyReference('missing'), RangeError)
  assert.throws(() => compareStudy({ species: 'English Oak' }, { strength: NaN }), RangeError)
})
test('independent units, duplicate sources and unsupported habitat dimensions stay distinct', () => {
  const r = studyReference('English Oak')
  assert.equal(r.wood.trunk, 0.57)
  assert.equal(r.habitat.salinity, 0)
  assert.equal(r.habitat.temperature, undefined)
  assert.deepEqual(r.aus.lengthMM.range, [50, 120])
  r.aus.lengthMM.range[0] = 0
  r.sources.tallo[1] = ''
  assert.equal(studyReference('English Oak').aus.lengthMM.range[0], 50)
  assert.ok(studyReference('English Oak').sources.tallo[1])
  assert.deepEqual(studyReference('Maize').field.range, [2, 2])
  assert.equal(studyReference('Chickpea').field, undefined)
  assert.equal(studyReference('Blue Mussel Bed').match, 'context')
  assert.equal(studyReference('Sandstone Cliff Face').match, 'none')
})
test('trunk cross sections ignore centre translation and duplicate seams, then interpolate at 1.3 m', () => {
  const g = new BufferGeometry(),
    points = []
  for (const [h, r] of [
    [0, 0.5],
    [2, 0.25],
  ])
    for (let j = 0; j <= 4; j++) {
      const a = (j * Math.PI) / 2
      points.push(3 * h + r * Math.cos(a), h, r * Math.sin(a))
    }
  g.setAttribute('position', new Float32BufferAttribute(points, 3))
  g.lodGrids = [1, 4, 0]
  assert.ok(Math.abs(stemDiameter(g) - 0.675) < 1e-6)
  assert.equal(stemDiameter(g, 2.01), null)
  assert.equal(stemDiameter(new BufferGeometry()), null)
})
test('same-seed comparisons are bounded, reversible and replay as ordinary model recipes', () => {
  const input = Object.freeze({ species: 'English Oak', resolution: 128, seed: 0 })
  const r = compareStudy(input)
  assert.deepEqual(r, compareStudy(input))
  assert.equal(r.original.seed, 0)
  assert.deepEqual(r.changes, ['radius', 'spread', 'leafSize'])
  assert.deepEqual(compareStudy(r.recipe).changes, [])
  assert.deepEqual(r.original, rules(input))
  for (const key of r.changes)
    assert.ok(Math.abs(r.recipe[key] / r.original[key] - 1) <= (key === 'leafSize' ? 0.12 : 0.2) + 1e-8)
  for (const m of r.metrics) assert.ok(m.after < m.before)
  const tree = createTree(r.recipe)
  assert.equal(tree.bounds.max.y, r.after.height)
  assert.equal(tree.stats.triangles, r.after.triangles)
  tree.dispose()
  const off = compareStudy(input, { strength: 0 })
  assert.deepEqual(off.before, off.after)
  assert.deepEqual(off.original, off.recipe)
})
test('custom values, variants, active growth, thin evidence and card envelopes are protected', () => {
  const species = 'English Oak'
  for (const opts of [
    { habit: 'winter' },
    { growth: { age: 12 } },
    { radius: 0.16, spread: 0.36, leafSize: 0.24 },
  ]) {
    const r = compareStudy({ species, ...opts })
    assert.deepEqual(r.changes, [])
    assert.deepEqual(r.original, r.recipe)
  }
  for (const name of [
    'Sitka Spruce',
    'Maize',
    'Blue Mussel Bed',
    'Sandstone Cliff Face',
    'Atlas Cedar',
  ]) {
    const r = compareStudy({ species: name })
    assert.deepEqual(r.changes, [], name)
  }
  for (const species of ['Maize', 'Western Sword Fern']) {
    const r = compareStudy({ species, detail: 'closeup' })
    assert.deepEqual(r.changes, ['height'])
    assert.ok(Math.abs(r.after.height - r.metrics[0].range[0]) < 1e-5)
  }
  const gum = compareStudy({ species: 'Sydney Red Gum' })
  assert.equal(gum.recipe.arrangement, 'opposite')
  assert.equal(
    compareStudy({ species: 'Sydney Red Gum', arrangement: 'spiral' }).recipe.arrangement,
    'spiral',
  )
  assert.equal(
    compareStudy({ species: 'Sydney Red Gum' }, { strength: 0.5 }).recipe.arrangement,
    'native',
  )
})
test('forest review preserves layout and project opt-in, keeping legacy and growth models intact', () => {
  const options = { species: ['English Oak'], count: 10, variants: 1, seed: 34 }
  const a = planForest({}, options),
    b = planForest({}, { ...options, study: true })
  assert.deepEqual(a.instances, b.instances)
  assert.deepEqual(a.models, b.models)
  assert.ok(!Object.hasOwn(forestSettings({ study: false }), 'study'))
  assert.throws(() => forestSettings({ study: 'false' }))
  const file = readProject({
    kind: 'treegen-forest',
    version: 1,
    tags: [],
    species: options.species,
    config: b.config,
    preset: 'mobile',
  })
  assert.equal(file.config.study, true)
  const settings = { resolution: 128, detail: 0.12, meshlets: false }
  const original = createForestModel(a.models[0], settings)
  const trial = createForestModel(a.models[0], { ...settings, study: true })
  assert.ok(trial.userData.studyChanges.includes('radius'))
  assert.ok(original.recipe.radius > trial.recipe.radius)
  const growth = createForestModel({ ...a.models[0], growth: { age: 6 } }, { ...settings, study: true })
  assert.equal(growth.userData.studyChanges, undefined)
  for (const tree of [original, trial, growth]) tree.dispose()
})
test('flutter frequency is optional, bounded, and independent of the time scale', () => {
  const w = windUniforms()
  w.update(5, 1, { flutterHz: 6, speed: 2 })
  assert.equal(w.clock.value, 10)
  assert.equal(w.flutterHz.value, 6)
  for (const flutterHz of [-0.01, 12.1, Infinity, NaN])
    assert.throws(() => w.update(1, 1, { flutterHz }))
  assert.equal(w.flutterHz.value, 6)
  w.update(3)
  assert.equal(w.flutterHz.value, 0)
})

test('refined foliage bounds exclude hidden LOD anchors, as the GLB exporter does', () => {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 2, 0, 1, 0, 1, 12, 9, 14], 3))
  g.setIndex([0, 1, 2])
  g.userData.refinedCards = 1
  assert.deepEqual(surfaceBounds(g).max.toArray(), [1, 2, 1])
  assert.equal(g.attributes.position.count, 4)
})
