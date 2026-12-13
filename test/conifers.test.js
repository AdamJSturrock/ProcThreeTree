import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { assetCatalog, foliageProfile, generateMaps, grow, rules } from '../src/index.js'
import { pineShoot } from '../src/pine.js'
import { shootLayout } from '../src/shoot-layout.js'
import { random } from '../src/rules.js'

test('native conifer branchlets follow the parent with two flanks and a terminal leader', () => {
  for (const species of ['Blue Spruce', 'Norway Spruce', 'Scots Pine', 'Eastern White Pine']) {
    const p = rules({ species })
    const profile = foliageProfile(p)
    const axis = new Vector3(),
      across = new Vector3()
    const rand = random(p.seed)
    const layout = shootLayout(p, profile, axis, across, () => 2 * rand() - 1)
    for (const chord of [
      new Vector3(1, 0, 0),
      new Vector3(0, -1, 0),
      new Vector3(0.4, 0.2, -1).normalize(),
    ]) {
      const line = [new Vector3(), chord]
      const lateral = chord
        .clone()
        .cross(Math.abs(chord.y) > 0.95 ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0))
        .normalize()
      layout.start(line, chord, 0)
      for (let i = 0; i < 10; i++) {
        const size = layout.place(0, i, (i + 1) / 10)
        assert.ok(size > 0)
        assert.ok(axis.dot(chord) > 0.38, species)
        assert.ok(Math.abs(axis.dot(across)) < 1e-6)
        const side = axis.dot(lateral)
        if (i < 9) assert.ok((i % 2 ? -1 : 1) * side > 0, species)
        else assert.ok(Math.abs(side) < 0.08, species)
      }
    }
  }
})

test('all Pinus presets share fascicle bases, leave visible wood and fit the atlas', () => {
  const pines = assetCatalog.filter((a) => a.botanicalName?.startsWith('Pinus '))
  assert.equal(pines.length, 45)
  for (const { name: species } of pines) {
    const p = rules({ species })
    const profile = foliageProfile(p)
    const { tuft } = profile
    assert.ok([2, 3, 5].includes(tuft), species)
    if (species === 'Dwarf Stone Pine' || species === 'Mexican Blue Pine') assert.equal(tuft, 5)
    for (let tile = 0; tile < 4; tile++) {
      const { stems, buds, needles, span, length, triangles } = pineShoot(p, profile, tile)
      const nodes = new Set([stems[0].a])
      assert.equal(stems[0].a.length(), 0)
      for (const { a, b } of stems) {
        assert.ok(nodes.has(a), species)
        nodes.add(b)
      }
      assert.ok(buds.every(({ b }) => nodes.has(b)))
      assert.ok(needles.length > 10 && needles.length % tuft === 0)
      assert.ok(triangles < 55000)
      assert.ok(needles[0].a.y > 0)
      for (let i = 0; i < needles.length; i++) {
        const { a, mid, b } = needles[i]
        if (i % tuft) assert.equal(a, needles[i - 1].a, species)
        else if (i > 0) assert.notEqual(a, needles[i - 1].a, species)
        assert.ok(b.distanceToSquared(a) > 0)
        assert.ok(Math.abs(b.x) < span && b.y > 0 && b.y < length, species)
        if (mid) assert.ok(Math.abs(mid.x) < span && mid.y > 0 && mid.y < length, species)
      }
    }
  }
})

test('native placement stays on the twig and respects explicit arrangements and leaf sources', () => {
  for (const species of ['Blue Spruce', 'Scots Pine']) {
    const opts = { species, branches: 6, forks: 3 }
    const native = grow(opts),
      opposite = grow({ ...opts, arrangement: 'opposite' })
    assert.deepEqual(native.wood.attributes.position.array, opposite.wood.attributes.position.array)
    for (const { wood, foliage: g, leaves } of [native, opposite]) {
      assert.ok(g.userData.coniferShoots)
      for (let i = 0; i < leaves; i++) {
        const t = g.rigLinks[i * 2 + 1]
        assert.ok(t > 0 && t <= 1)
        const end = i === leaves - 1 || g.rigLinks[2 * i] !== g.rigLinks[2 * i + 2]
        if (end) assert.equal(t === 1, g === native.foliage)
      }
      wood.dispose()
      g.dispose()
    }
  }
  const profile = (species, opts = {}) => foliageProfile(rules({ species, ...opts }))
  assert.deepEqual(profile('English Oak', { leafSource: 'Scots Pine' }).pine, profile('Scots Pine').pine)
  for (const species of [
    'Douglas Fir',
    'Wollemi Pine',
    'Norfolk Island Pine',
    'Atlas Cedar',
    'English Oak',
  ]) {
    assert.equal(profile(species).pine, undefined)
  }
  assert.equal(profile('Scots Pine', { leafSource: 'English Oak' }).pine, undefined)
})

test('pine maps and focused 3D needles share a seeded layout within the existing budget', () => {
  const opts = { species: 'Eastern White Pine', resolution: 128 }
  const image = (edit) => generateMaps({ ...opts, ...edit }, 'leaf').albedo.image.data
  const first = image({})
  assert.deepEqual(first, image({}))
  for (const edit of [
    { needleBundle: 2 },
    { leafPairs: 3 },
    { needleRise: 0.18 },
    { seed: 513 },
    { leafBend: 0.32 },
  ])
    assert.notDeepEqual(first, image(edit))
  for (const species of ['Scots Pine', 'Eastern White Pine', 'Longleaf Pine', 'Radiata Pine']) {
    const p = rules({ species, detail: 'closeup', branches: 6, forks: 3 })
    const { wood, foliage: g } = grow(p)
    const { detailTriangles, leafRange } = g.userData
    const { uv, position } = g.attributes
    const root = g.rigDetails[1] * 9 + 1
    const tile = Math.floor(2 * uv.getX(root)) + 2 * Math.floor(2 * uv.getY(root))
    const plan = pineShoot(p, foliageProfile(p), tile)
    assert.equal(leafRange[1], 3 * plan.triangles)
    assert.ok(detailTriangles > 0 && detailTriangles <= 64000)
    assert.ok(position.array.every(Number.isFinite))
    wood.dispose()
    g.dispose()
  }
})
