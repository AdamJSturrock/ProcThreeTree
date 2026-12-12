import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import {
  createTree,
  createMeshLOD,
  findSpecies,
  grow,
  planForest,
  rules,
  generateMaps,
} from '../src/index.js'
import { collections } from '../editor/catalog.js'
import { specimenDetail } from '../editor/detail.js'
import { prepare, hydrate, partKey } from '../editor/parts.js'
import { objSnapshot } from '../editor/model-export.js'

const ferns = findSpecies({ kind: 'fern' })
const digest = (a) => createHash('sha256').update(a).digest('hex')
test('fern collections and seeded understorey filters preserve older asset IDs', () => {
  assert.equal(ferns.length, 16)
  const names = ferns.map((s) => s.name)
  assert.deepEqual(
    ferns.map((f) => f.id),
    Array.from({ length: 16 }, (_, i) => 412 + i),
  )
  assert.deepEqual(Object.keys(collections.ferns), names)
  assert.deepEqual(
    ['featherFerns', 'colourFerns', 'dividedFerns', 'bladeFerns'].flatMap((k) =>
      Object.keys(collections[k]),
    ),
    names,
  )
  const query = { kind: 'fern', tags: ['understorey', 'rainforest'], variant: 'unfurling' }
  const eligible = findSpecies(query)
  assert.ok(eligible.length >= 5)
  assert.ok(eligible.every((s) => s.tags.includes('groundcover')))
  const opts = { count: 300, planes: 'hash', seed: 43 }
  const stand = planForest(query, opts)
  assert.deepEqual(stand.models, planForest(query, opts).models)
  assert.ok(
    stand.models.every(
      (m) =>
        m.planes === 'hash' && m.variant === 'unfurling' && eligible.some((s) => s.name === m.species),
    ),
  )
})

test('every fern produces a distinct 3D crown, a focus range and projected cards', () => {
  const meshes = new Set(),
    maps = new Set()
  for (const { name: species, height } of ferns) {
    const detail = specimenDetail(species)
    assert.equal(detail, 'closeup')
    const p = rules({ species, detail, resolution: 128, seed: 18 })
    const tree = createTree(p)
    const g = tree.children[1].geometry
    const { position, normal, uv } = g.attributes
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite))
    assert.ok(uv.array.every((u) => u > 0.5 && u < 1))
    assert.ok(g.index.array.every((i) => i < position.count))
    const {
      frondRange: [start, count],
      frondFocus: focus,
    } = g.userData
    assert.ok(start >= 0 && count > 0 && start + count <= g.index.count)
    assert.ok(
      focus.every(Number.isFinite) && focus[3] > 0 && Math.abs(Math.hypot(...focus.slice(4)) - 1) < 1e-5,
    )
    assert.ok(tree.bounds.max.y > height * 0.62 && Math.abs(tree.bounds.min.y) < height * 0.03, species)
    const hash = digest(position.array)
    meshes.add(hash)
    assert.equal(hash, digest(grow(p).foliage.attributes.position.array))
    const data = tree.maps.leaf.albedo.image.data
    maps.add(digest(data))
    for (const tile of [0, 1, 2]) {
      let hits = 0
      for (let y = 0; y < 64; y++)
        for (let x = 0; x < 64; x++)
          hits += data[4 * ((y + (tile >> 1) * 64) * 128 + x + 64 * (tile % 2)) + 3] > 110
      assert.ok(hits > 80, species + ' view ' + tile)
    }
    const lod = createMeshLOD(tree, 0.12)
    assert.equal(lod.stats.triangles, 6)
    assert.equal(lod.children[1].material, tree.children[1].material)
    assert.equal(grow({ ...p, density: 0 }).foliage.index.count, 0)
    lod.dispose()
    tree.dispose()
  }
  assert.equal(meshes.size, 16)
  assert.equal(maps.size, 16)
})

test('unfurl, arch and width update the full plant and the LOD texture through the worker', () => {
  const p = rules({ species: 'Japanese Painted Fern', detail: 'closeup', resolution: 128 })
  const worker = hydrate('geometry', p, prepare('geometry', p).data)
  const mesh = worker.foliage
  assert.deepEqual(mesh.userData, grow(p).foliage.userData)
  const rgba = digest(generateMaps(p, 'leaf').albedo.image.data)
  for (const edit of [{ unfurl: 0.2 }, { frondArch: 0.5 }, { frondWidth: 1.36 }]) {
    const next = rules({ ...p, ...edit })
    for (const part of ['leaf', 'geometry']) assert.notEqual(partKey(part, p), partKey(part, next))
    assert.notEqual(
      digest(mesh.attributes.position.array),
      digest(grow(next).foliage.attributes.position.array),
    )
    assert.notEqual(digest(generateMaps(next, 'leaf').albedo.image.data), rgba)
  }
  const tree = createTree(p)
  const snapshot = objSnapshot(tree)
  assert.notEqual(snapshot, tree)
  assert.equal(snapshot.children[1].geometry.index.count, mesh.index.count)
  assert.ok(snapshot.children[1].geometry.attributes.color.array.every((x) => x === 1))
  assert.ok(mesh.attributes.color.array.some((x) => x !== 1))
  tree.dispose()
})

test('fern vein and wear controls survive projection without changing the cutout', () => {
  for (const detail of ['closeup', 'balanced']) {
    const p = rules({ species: 'Bird’s Nest Fern', resolution: 256, detail })
    function sample(recipe) {
      const { albedo, orm, normal } = generateMaps(recipe, 'leaf')
      const rgba = albedo.image.data
      // Only inspect the first two projections. Changes to the close-up
      // tiles alone must not make this check pass.
      const views = rgba.subarray(0, rgba.length / 2)
      const rough = orm.image.data.filter((_, i) => i % 4 === 1 && rgba[i + 2] === 255)
      return {
        alpha: digest(views.filter((_, i) => i % 4 === 3)),
        colour: digest(views),
        normal: digest(normal.image.data),
        roughness: rough.reduce((a, v) => a + v, 0) / rough.length,
        range: Math.max(...rough) - Math.min(...rough),
      }
    }
    const base = sample(p)
    assert.ok(base.roughness > 155 && base.range > 32)
    assert.deepEqual(sample(p), base)
    for (const key of ['spots', 'veins']) {
      const edit = { ...p, [key]: 0 }
      const changed = sample(edit)
      assert.equal(changed.alpha, base.alpha)
      assert.notEqual(changed.colour, base.colour)
      if (detail === 'closeup') assert.notEqual(changed.normal, base.normal)
      assert.equal(partKey('geometry', p), partKey('geometry', edit))
      assert.notEqual(partKey('leaf', p), partKey('leaf', edit))
    }
    const smooth = sample({ ...p, roughness: 0.25 })
    assert.equal(smooth.colour, base.colour)
    assert.ok(base.roughness - smooth.roughness > 70)
  }
})

test('broad fronds have continuous positions and shading across texture boundaries', () => {
  for (const { name: species } of ferns.slice(-4)) {
    const { position, normal, uv } = grow({ species, detail: 'closeup' }).foliage.attributes
    const positions = new Map()
    let shared = 0
    for (let i = 0; i < position.count; i++) {
      const key = position.array.subarray(i * 3, i * 3 + 3).join(',')
      const other = positions.get(key)
      if (other !== undefined && Math.abs(uv.getY(i) - uv.getY(other)) > 0.2) {
        shared++
        assert.deepEqual(
          normal.array.slice(i * 3, i * 3 + 3),
          normal.array.slice(other * 3, other * 3 + 3),
        )
      }
      positions.set(key, i)
    }
    assert.ok(shared > 0, species)
  }
})
