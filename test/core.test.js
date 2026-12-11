import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createTree,
  rules,
  presets,
  generateMaps,
  grow,
  atlasInfo,
  loadAtlas,
  captureDirection,
} from '../src/index.js'

test('recipes are deterministic, bounded and validated', () => {
  assert.deepEqual(rules(rules()), rules())
  assert.equal(rules({ branches: 500 }).branches, 56)
  assert.throws(() => rules({ height: NaN }))
  assert.throws(() => rules({ leaf: 'red' }))
  assert.throws(() => rules({ resolution: 8192 }))
  assert.deepEqual(grow().wood.attributes.position.array, grow().wood.attributes.position.array)
  assert.notDeepEqual(
    grow().wood.attributes.position.array,
    grow({ seed: 0 }).wood.attributes.position.array,
  )
})
test('leaf density never changes limb positions', () => {
  const bare = grow({ density: 0 })
  assert.equal(bare.leaves, 0)
  assert.deepEqual(bare.wood.attributes.position.array, grow().wood.attributes.position.array)
})
test('all species produce finite indexed meshes and valid materials', () => {
  for (const species of Object.keys(presets)) {
    const tree = createTree({ species, resolution: 128 })
    assert.ok(tree.stats.leaves > 0 && tree.stats.triangles > 0)
    for (const { geometry: g } of tree.children) {
      assert.ok(g.index.array.every((i) => i < g.attributes.position.count))
      for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite))
    }
    assert.equal(tree.maps.bark.albedo.image.width, 128)
    tree.dispose()
  }
})
test('albedo, coverage, normal and roughness respond to edits', () => {
  const input = { resolution: 128 },
    standard = generateMaps(input, 'leaf')
  const red = generateMaps({ ...input, leaf: '#ff0000', veins: 0, roughness: 0.25 }, 'leaf')
  for (const key in red) assert.notDeepEqual(standard[key].image.data, red[key].image.data)
  const alpha = standard.albedo.image.data.filter((v, i) => i % 4 === 3)
  assert.ok(alpha.includes(0) && alpha.includes(255))
})
test('hemisphere spans horizon, pole and intermediate elevations', () => {
  for (const g of [3, 5, 9, 11]) {
    for (let x = 0; x < g; x++)
      for (let y = 0; y < g; y++) {
        const d = captureDirection(x, y, g)
        assert.ok(d.y >= 0 && Math.abs(d.length() - 1) < 1e-7)
        const den = Math.abs(d.x) + d.y + Math.abs(d.z)
        assert.ok(Math.abs((1 + (d.x + d.z) / den) * 0.5 * (g - 1) - x) < 1e-7)
        assert.ok(Math.abs((1 + (d.x - d.z) / den) * 0.5 * (g - 1) - y) < 1e-7)
      }
  }
})
test('exact atlas allocation, malformed inputs rejected', () => {
  assert.equal(atlasInfo().bytes, 7372800)
  assert.throws(() => atlasInfo({ tile: -1 }))
  assert.throws(() => atlasInfo({ grid: Infinity }))
  assert.throws(() =>
    loadAtlas({ version: 1, center: [0, 0, 0], radius: 2 }, new Uint8Array(), new Uint8Array()),
  )
})
test('geometry edits retain textures and match a fresh tree', () => {
  const tree = createTree({ resolution: 128 })
  const map = tree.maps.leaf.normal
  tree.rebuildGeometry({ height: 8, density: 0.2 })
  const fresh = createTree({ resolution: 128, height: 8, density: 0.2 })
  assert.equal(tree.maps.leaf.normal, map)
  assert.deepEqual(tree.stats, fresh.stats)
  assert.deepEqual(tree.bounds, fresh.bounds)
  assert.throws(() => tree.rebuildGeometry({ seed: 99 }))
  fresh.dispose()
  tree.dispose()
})
