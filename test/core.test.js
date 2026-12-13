import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createTree,
  rules,
  presets,
  rockPresets,
  assetCatalog,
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
    assert.equal(
      tree.maps.bark.albedo.image.width,
      tree.recipe.planes || tree.recipe.asset === 'nature' ? 1 : 128,
    )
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

import { parts, partKey, prepare, hydrate } from '../editor/parts.js'
import {
  catalog,
  globalCollection,
  latestCollection,
  forestCollection,
  canopyCollection,
  biomeCollection,
  centuryCollection,
} from '../editor/catalog.js'
import { options, ThreeJSTreeGen } from '../src/index.js'

test('catalogue matches the module and all growth forms have distinct skeletons', () => {
  const species = Object.keys(presets)
  assert.deepEqual(
    Object.keys(catalog),
    assetCatalog.map((s) => s.name),
  )
  assert.deepEqual(Object.keys(catalog).slice(0, 428), [
    ...species.slice(0, 210),
    ...Object.keys(rockPresets).slice(0, 20),
    ...species.slice(210, 408),
  ])
  // Winter preserves the bare skeleton of the same seed.
  assert.deepEqual(
    grow({ habit: 'winter' }).wood.attributes.position.array,
    grow({ density: 0 }).wood.attributes.position.array,
  )
  const samples = options.habit
    .filter((h) => h !== 'winter')
    .map((habit) => grow({ habit, density: 0 }).wood.attributes.position.array)
  for (let i = 0; i < samples.length; i++)
    for (let j = 0; j < i; j++) assert.notDeepEqual(samples[i], samples[j])
  assert.throws(() => rules({ barkType: 'unknown' }))
  assert.throws(() => rules({ detail: 'unknown' }))
})
test('close-up detail preserves seed layout and leaf count with more curved faces', () => {
  const base = grow({ branches: 7, forks: 4 })
  const detail = grow({ branches: 7, forks: 4, detail: 'closeup' })
  assert.equal(base.leaves, detail.leaves)
  assert.ok(detail.foliage.index.count > 2 * base.foliage.index.count)
  assert.ok(detail.wood.index.count > base.wood.index.count)
  for (let i = 0; i < base.leaves; i += 35) {
    const a = base.foliage.attributes.position.array.slice(i * 18 + 3, i * 18 + 6)
    const b = detail.foliage.attributes.position.array.slice(i * 27 + 3, i * 27 + 6)
    for (let c = 0; c < 3; c++) assert.ok(Math.abs(a[c] - b[c]) < 0.03)
  }
})
test('worker transfers exactly match direct construction, including bare wood', () => {
  for (const density of [0.25, 0]) {
    const spec = rules({ species: 'Weeping Willow', resolution: 128, density })
    const data = {}
    for (const part of parts) {
      const { data: raw, buffers } = prepare(part, spec)
      data[part] = hydrate(part, spec, structuredClone(raw, { transfer: buffers }))
      assert.ok(buffers.every((buffer) => buffer.byteLength === 0))
    }
    const built = new ThreeJSTreeGen(spec, data),
      direct = createTree(spec)
    assert.deepEqual(built.stats, direct.stats)
    assert.deepEqual(built.bounds, direct.bounds)
    for (const kind of ['bark', 'leaf'])
      for (const key in direct.maps[kind]) {
        assert.deepEqual(built.maps[kind][key].image.data, direct.maps[kind][key].image.data)
      }
    direct.dispose()
    built.dispose()
  }
})
test('each recipe field invalidates its generated parts or updates the material directly', () => {
  const spec = rules()
  for (const key of Object.keys(spec)) {
    const changed = parts.filter((p) => partKey(p, spec) !== partKey(p, { ...spec, [key]: 'altered' }))
    if (key === 'leafOpacity') {
      // syncRecipe sets opacity directly on the material, including shared LODs.
      assert.deepEqual(changed, [])
      continue
    }
    assert.ok(changed.length, key)
    if (key === 'height' || key === 'density') assert.deepEqual(changed, ['geometry'])
    if (key === 'ridges') assert.deepEqual(changed, ['bark'])
    if (key === 'resolution') assert.deepEqual(changed, ['bark', 'leaf'])
    if (key === 'seed') assert.deepEqual(changed, parts)
  }
})
test('four leaf silhouettes stay inside their quadrants and vary with profile', () => {
  const set = new Set()
  for (const shape of options.shape) {
    const map = generateMaps({ shape, resolution: 128 }, 'leaf').albedo.image.data
    const coverage = [0, 0, 0, 0]
    for (let i = 0; i < map.length / 4; i++)
      if (map[i * 4 + 3]) coverage[Number(i % 128 >= 64) + 2 * Number(i >= 8192)]++
    assert.ok(coverage.every((c) => c > 120 && c < 4096))
    set.add(coverage.join(','))
  }
  assert.ok(set.size >= 7)
})

test('all collections preserve branch placement when foliage is removed', () => {
  assert.equal(Object.keys(presets).length, 1006)
  assert.equal(Object.keys(globalCollection).length, 10)
  assert.equal(Object.keys(latestCollection).length, 10)
  assert.equal(Object.keys(forestCollection).length, 20)
  assert.deepEqual(Object.keys(canopyCollection), Object.keys(presets).slice(56, 66))
  assert.deepEqual(Object.keys(biomeCollection), Object.keys(presets).slice(66, 86))
  assert.deepEqual(Object.keys(centuryCollection), Object.keys(presets).slice(86, 100))
  for (const species of Object.keys(presets)) {
    const recipe = rules({ species, branches: 9, forks: 5, seed: 1241 })
    assert.deepEqual(rules(JSON.parse(JSON.stringify(recipe))), recipe)
    if (recipe.asset === 'nature') continue // Fully modelled surfaces have no leaf-density switch.
    const bare = grow({ ...recipe, density: 0 })
    const full = grow(recipe)
    assert.equal(bare.leaves, 0, species)
    assert.ok(full.leaves > 0, species)
    assert.deepEqual(bare.wood.attributes.position.array, full.wood.attributes.position.array, species)
  }
})

test('poinciana atlas has two green foliage tiles and two red flower tiles', () => {
  const { data, width } = generateMaps({ species: 'Royal Poinciana', resolution: 128 }, 'leaf').albedo
    .image
  const balance = [0, 0, 0, 0]
  for (let i = 0; i < width * width; i++) {
    if (!data[4 * i + 3]) continue
    const tile = Number(i % width >= width / 2) + 2 * Number(i >= (width * width) / 2)
    balance[tile] += data[4 * i] - data[4 * i + 1]
  }
  assert.deepEqual(balance.map(Math.sign), [-1, -1, 1, 1])
})

test('bark scale preserves leaf positions, closes the UV seam and reuses materials', () => {
  const recipe = rules({ resolution: 128, branches: 6 })
  const tree = createTree(recipe)
  const bark = tree.maps.bark
  const oldUV = tree.children[0].geometry.attributes.uv.array
  const foliage = tree.children[1].geometry.attributes.position.array
  tree.rebuildGeometry({ barkScale: 1.75 })
  assert.equal(tree.maps.bark, bark)
  assert.deepEqual(tree.children[1].geometry.attributes.position.array, foliage)
  const { position, uv } = tree.children[0].geometry.attributes
  assert.notDeepEqual(oldUV, uv.array)
  for (let ring = 0; ring <= 72; ring++) {
    const start = ring * 65,
      end = start + 64
    const turns = uv.getX(end) - uv.getX(start)
    assert.ok(Math.abs(turns - Math.round(turns)) < 1e-5)
    assert.equal(uv.getY(start), uv.getY(end))
    for (const get of ['getX', 'getY', 'getZ'])
      assert.ok(Math.abs(position[get](start) - position[get](end)) < 1e-6)
  }
  tree.dispose()
})

test('all 25 bark finishes produce distinct seeded PBR surfaces', () => {
  const hashes = new Set()
  for (const barkType of options.barkType) {
    const recipe = { barkType, resolution: 128 }
    const maps = generateMaps(recipe)
    const copy = generateMaps(recipe)
    for (const key of Object.keys(maps)) {
      const { data } = maps[key].image
      assert.deepEqual(data, copy[key].image.data)
      assert.ok(data.some((v, i) => i % 4 === 0 && v !== data[0]))
      if (key === 'orm') {
        assert.ok(data.every((v, i) => i % 4 !== 2 || v === 0))
        assert.ok(data.some((v, i) => i % 4 === 3 && v !== data[3]))
      } else assert.ok(data.every((v, i) => i % 4 !== 3 || v === 255))
      maps[key].dispose()
      copy[key].dispose()
    }
    hashes.add(maps.albedo.image.data.slice(0, 64).join(','))
  }
  assert.equal(hashes.size, options.barkType.length)
})

import { barkField } from '../src/bark.js'
import { noiseSource } from '../src/noise.js'

test('scarred bark repeats at both UV seams, including negative turns', () => {
  for (const type of options.barkType) {
    const sample = barkField(type, noiseSource(33), 1)
    for (let x = 0; x <= 64; x++) {
      const u = x / 64,
        v = ((x * 17) % 64) / 64
      const a = { ...sample(u, v) },
        b = sample(u - 2, v + 3)
      for (const key of ['relief', 'scar', 'edge', 'face', 'rings'])
        assert.ok(Math.abs(a[key] - b[key]) < 1e-9, type + ' ' + key)
    }
  }
})

test('bark size and lichen are independent of foliage and geometry', () => {
  const spec = rules({ resolution: 128, barkResolution: 256 })
  assert.equal(partKey('bark', spec), partKey('bark', { ...spec, resolution: 512 }))
  for (const key of ['barkResolution', 'lichen']) {
    const other = { ...spec, [key]: 0 }
    assert.deepEqual(
      parts.filter((part) => partKey(part, other) !== partKey(part, spec)),
      ['bark'],
    )
  }
  for (const kind of ['bark', 'leaf']) {
    const maps = hydrate(kind, spec, prepare(kind, spec).data)
    assert.equal(maps.orm.image.width, kind === 'bark' ? 256 : 128)
    assert.ok(maps.albedo.image.data.at(-1) > 0 || kind === 'leaf')
    if (kind === 'bark')
      assert.deepEqual(maps.orm.image.data, generateMaps({ resolution: 256 }).orm.image.data)
    assert.deepEqual(maps.orm.image.data, generateMaps(spec, kind).orm.image.data)
  }
  const clean = generateMaps({ ...spec, lichen: 0, scars: 0 })
  for (const key of ['lichen', 'scars']) {
    const edited = generateMaps({ ...spec, lichen: 0, scars: 0, [key]: 1 })
    assert.notDeepEqual(clean.albedo.image.data, edited.albedo.image.data)
    assert.notDeepEqual(clean.orm.image.data, edited.orm.image.data)
  }
})

test('Monterey Cypress responds to shelter and reversed prevailing winds', () => {
  const species = 'Monterey Cypress'
  const form = (coastalExposure, windAngle) => {
    const { foliage, leaves } = grow({ species, coastalExposure, windAngle })
    const positions = foliage.attributes.position
    let x = 0
    for (let i = 0; i < positions.count; i++) x += positions.getX(i)
    foliage.computeBoundingBox()
    return { x: x / positions.count, top: foliage.boundingBox.max.y, leaves }
  }
  const sheltered = form(0, 0)
  const exposed = form(1, 0)
  assert.deepEqual(form(0, 180), sheltered)
  assert.ok(exposed.top < sheltered.top && exposed.leaves < sheltered.leaves)
  assert.ok(exposed.x > 3 && form(1, 180).x < -3)
  assert.throws(() => rules({ species, windAngle: NaN }))
  assert.equal(rules({ species, coastalExposure: -1 }).coastalExposure, 0)
})
