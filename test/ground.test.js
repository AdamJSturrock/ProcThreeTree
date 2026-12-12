import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  createGrassTile,
  grassPresets,
  groundSettings,
  groundSample,
  groundSoils,
  generateGroundMaps,
} from '../src/index.js'
import { grassGeometry } from '../src/grass.js'
import { readProject } from '../editor/projects.js'

test('periodic patches replay in both axes and drive wrapped albedo, surface and mask data', () => {
  const settings = groundSettings({ seed: 987, preset: 'pasture' })
  for (const [u, v] of [
    [0.25, 0.375],
    [0.1875, 0],
    [-0.25, -0.5],
    [1, 1],
  ]) {
    const ref = groundSample(settings, u, v)
    assert.deepEqual(groundSample(settings, u + 1, v - 1), ref)
  }
  function sample(p) {
    const maps = generateGroundMaps(p, 64)
    const hash = createHash('sha256')
    for (const [key, t] of Object.entries(maps)) {
      assert.equal(t.image.data.length, 64 * 64 * 4)
      if (key === 'orm')
        for (let i = 2; i < t.image.data.length; i += 4) assert.equal(t.image.data[i], 0)
      if (key === 'normal')
        for (let i = 2; i < t.image.data.length; i += 4) assert.ok(t.image.data[i] > 127)
      hash.update(t.image.data)
      t.dispose()
    }
    return hash.digest('hex')
  }
  assert.equal(sample(settings), sample(settings))
  assert.notEqual(sample(settings), sample({ ...settings, seed: 988 }))
  const unique = new Set(Object.keys(groundSoils).map((soil) => sample({ preset: 'dirt', soil })))
  assert.equal(unique.size, Object.keys(groundSoils).length)
  for (const bad of [
    { density: -1 },
    { size: 999 },
    { height: NaN },
    { seed: 4.5 },
    { soil: 'constructor' },
    { green: 'orange' },
    { quality: 'bad' },
  ])
    assert.throws(() => groundSettings(bad))
})
test('grass stays within geometry budgets and gusts leave the CPU buffers untouched', () => {
  for (const [quality, max] of [
    ['mobile', 14400],
    ['balanced', 96000],
    ['high', 358400],
  ]) {
    const tile = createGrassTile({ quality, size: 8, density: 300, patchiness: 0 }, 64)
    assert.equal(tile.stats.drawCalls, 2)
    assert.ok(tile.stats.triangles <= max + 2)
    const g = tile.children[1].geometry
    const { position, uv } = g.attributes
    assert.ok(g.index.array.every((i) => i < position.count))
    assert.ok(position.array.every(Number.isFinite))
    const before = position.array.slice()
    tile.updateWind(4)
    assert.deepEqual(position.array, before)
    assert.equal(uv.getY(0), 0)
    assert.equal(uv.getY(uv.count - 1), 1)
    tile.dispose()
    assert.equal(tile.children.length, 0)
  }
  const tile = createGrassTile({ preset: 'dirt' }, 64)
  assert.deepEqual(tile.stats, { triangles: 2, drawCalls: 1, blades: 0 })
  tile.dispose()
  for (const preset of Object.keys(grassPresets)) {
    const g = grassGeometry({ preset, seed: 0, size: 1 })
    const copy = grassGeometry({ preset, seed: 0, size: 1 })
    assert.deepEqual(g.attributes.position.array, copy.attributes.position.array)
    copy.dispose()
    g.dispose()
  }
})
test('forest files persist authored ground and preserve automatic ground on older saves', () => {
  const f = {
    kind: 'treegen-forest',
    version: 1,
    preset: 'mobile',
    tags: [],
    species: ['English Oak'],
    config: { seed: 8 },
  }
  assert.ok(!Object.hasOwn(readProject(f), 'ground'))
  const ground = groundSettings({ soil: 'mud', preset: 'sedge', seed: 172 })
  assert.deepEqual(readProject({ ...f, ground }).ground, ground)
  assert.throws(() => readProject({ ...f, ground: { seed: -1 } }))
})

test('trail frames a dwarf stand below the fog horizon and keeps automatic grass short', async () => {
  const { forestView } = await import('../editor/forest/landscape.js')
  const { defaultGround } = await import('../editor/forest/ground.js')
  const { planForest, forestHeight } = await import('../src/forest/plan.js')
  const { PerspectiveCamera } = await import('three')
  const plan = planForest({}, { species: ['Bearberry', 'Bearberry Cotoneaster'], seed: 194, count: 34 })
  const camera = new PerspectiveCamera()
  const target = forestView({ plan, bounds: { max: { y: 0.27 } } }, camera, 'trail')
  const { x, y, z } = camera.position
  assert.ok(plan.site.spacing > 0.75)
  assert.ok(y - forestHeight(plan.site, x, z) < 0.6)
  assert.ok(target.y < y)
  assert.ok(defaultGround(plan).height < 0.1)
})
