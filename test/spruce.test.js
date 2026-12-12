import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import {
  assetCatalog,
  createMeshLOD,
  createTree,
  foliageProfile,
  generateMaps,
  grow,
  rules,
} from '../src/index.js'
import { spruceShoot } from '../src/spruce.js'

const spruces = assetCatalog.filter((a) => a.botanicalName?.startsWith('Picea '))
const norway = { species: 'Norway Spruce', seed: 2203, resolution: 128 }
const point = (geometry, i) => new Vector3().fromBufferAttribute(geometry.attributes.position, i)

test('all ten spruce presets branch from a common stem and carry individual radial needles', () => {
  assert.equal(spruces.length, 10)
  for (const { name: species } of spruces) {
    const p = rules({ species })
    const profile = foliageProfile(p)
    const { min, max } = profile.spruce
    assert.equal(profile.tuft, 1)
    for (let tile = 0; tile < 4; tile++) {
      const { stems, buds, needles, span, length } = spruceShoot(p, profile, tile)
      const nodes = new Set([stems[0].a])
      assert.equal(stems[0].a.length(), 0)
      for (const { a, b } of stems) {
        assert.ok(nodes.has(a), species)
        nodes.add(b)
      }
      assert.ok(buds.length >= 10 && buds.every(({ b }) => nodes.has(b)), species)
      assert.ok(needles.length > 1000 && needles.length <= 12000, species)
      let front = 0,
        back = 0
      for (const { a, b } of needles) {
        const mm = 1000 * a.distanceTo(b)
        assert.ok(mm >= min && mm <= max, species)
        assert.ok(Math.abs(b.x) < span && b.y > 0 && b.y < length, species)
        if (b.z > a.z + 0.002) front++
        if (b.z < a.z - 0.002) back++
      }
      assert.ok(Math.min(front, back) > needles.length * 0.18, species)
    }
  }
})

test('spruce texture and mesh use seeded variants and respect explicit source selection', () => {
  const profile = foliageProfile(rules(norway))
  const spray = (seed) => spruceShoot(rules({ ...norway, seed }), profile, 0).needles[33].b
  assert.deepEqual(spray(2203), spray(2203))
  assert.notDeepEqual(spray(2203), spray(2204))
  assert.deepEqual(
    foliageProfile(rules({ species: 'English Oak', leafSource: norway.species })).spruce,
    profile.spruce,
  )
  for (const p of [
    { species: 'English Oak', shape: 'needle' },
    { species: 'Scots Pine' },
    { species: 'Douglas Fir' },
    { ...norway, leafSource: 'Scots Pine' },
  ])
    assert.equal(foliageProfile(rules(p)).spruce, undefined)
  const image = (opts) => generateMaps({ ...norway, ...opts }, 'leaf').albedo.image.data
  const a = image({})
  assert.deepEqual(image({}), a)
  for (const edit of [{ needleRise: 0.1 }, { leafPairs: 5 }, { needleBundle: 3 }, { seed: 46 }])
    assert.notDeepEqual(image(edit), a)
})

test('close-up spruce meshes keep the physical needle lengths and stay within the detail budget', () => {
  for (const { name: species } of spruces) {
    const p = rules({ species, detail: 'closeup', branches: 6, forks: 3 })
    const { wood, foliage: g } = grow(p)
    const {
      leafRange: [start, count],
      detailTriangles,
    } = g.userData
    assert.ok(detailTriangles > 0 && detailTriangles <= 64000, species)
    const root = g.rigDetails[1] * 9 + 1,
      { uv } = g.attributes
    const tile = Math.floor(2 * uv.getX(root)) + 2 * Math.floor(2 * uv.getY(root))
    const profile = foliageProfile(p),
      plan = spruceShoot(p, profile, tile)
    assert.equal(plan.triangles * 3, count)
    const indices = g.index.array
    // Four triangles share a pointed tip. Opposite corners locate the root.
    const first = start + count - plan.needles.length * 12
    for (let i = first; i < start + count; i += 12) {
      const a = point(g, indices[i]).lerp(point(g, indices[i + 4]), 0.5)
      const mm = 1000 * a.distanceTo(point(g, indices[i + 2]))
      assert.ok(mm >= profile.spruce.min - 0.01 && mm <= profile.spruce.max + 0.01, species)
    }
    wood.dispose()
    g.dispose()
  }
  const { wood, foliage } = grow({
    species: 'West Himalayan Spruce',
    detail: 'closeup',
    branches: 6,
    forks: 3,
    leafWidth: 0.86,
    leafPairs: 24,
    needleBundle: 8,
    organ: 'cone',
    organDensity: 0.45,
  })
  assert.ok(foliage.userData.organFocus)
  assert.ok(foliage.userData.detailTriangles <= 64000)
  wood.dispose()
  foliage.dispose()
})

test('Game and Mobile sprays remain rooted on a surviving branch at the original fork', () => {
  checkRoots(norway, 154376, 27842)
  checkRoots({ species: 'Blue Spruce', resolution: 128 }, 182888, 33110)
  checkRoots({ species: 'Scots Pine', resolution: 128 }, 143696, 26048)
})

function checkRoots(recipe, full, game) {
  const tree = createTree(recipe)
  const [wood, crown] = tree.children.map((m) => m.geometry)
  assert.equal(tree.stats.triangles, full)
  for (const factor of [0.12, 0.028]) {
    const lod = createMeshLOD(tree, factor)
    if (factor === 0.12) assert.equal(lod.stats.triangles, game)
    const g = lod.children[1].geometry
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    const keep = 1.3 * factor ** 0.65
    const offsets = []
    for (let k = 0, offset = 0; k < wood.lodGrids.length; k += 3) {
      offsets.push(offset)
      offset += (wood.lodGrids[k] + 1) * (wood.lodGrids[k + 1] + 1)
    }
    let n = 0
    for (let i = 0; i < tree.stats.leaves; i++) {
      if ((i * 0.61803398875) % 1 >= keep) continue
      let id = crown.rigLinks[i * 2],
        t = crown.rigLinks[i * 2 + 1]
      if (factor === 0.028) {
        t = wood.rigLinks[id * 3 + 1]
        id = wood.rigLinks[id * 3]
      }
      const rows = wood.lodGrids[id * 3],
        cols = wood.lodGrids[id * 3 + 1]
      function centre(row) {
        const pos = new Vector3()
        for (let j = 0; j < cols; j++) pos.add(point(wood, offsets[id] + row * (cols + 1) + j))
        return pos.divideScalar(cols)
      }
      const base = point(g, n * 4).lerp(point(g, n * 4 + 1), 0.5)
      assert.ok(base.distanceTo(centre(0).lerp(centre(rows), t)) < 1e-5)
      n++
    }
    assert.equal(n, lod.stats.leaves)
    lod.dispose()
  }
  tree.dispose()
}
