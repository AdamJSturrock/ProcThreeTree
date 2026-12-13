import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assetCatalog,
  createMeshLOD,
  createTree,
  foliageProfile,
  generateMaps,
  rules,
  studyReference,
} from '../src/index.js'
import { barkField } from '../src/bark.js'
import { noiseSource } from '../src/noise.js'
import { specimenDetail } from '../editor/detail.js'
import { partKey } from '../editor/parts.js'

test('meadow plants share the first three cutout views with their 3D models', () => {
  for (const { name: species } of assetCatalog.slice(113, 131)) {
    const input = { species, seed: 17, resolution: 128 }
    const detail = specimenDetail(species)
    assert.equal(detail, 'closeup', species)
    const tree = createTree({ ...input, detail })
    const mesh = tree.children[1]
    assert.ok(tree.stats.triangles > 1000, species)
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite), species)
    assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite), species)
    const mobile = createMeshLOD(tree, 0.028)
    assert.equal(mobile.stats.triangles, 4, species)
    assert.equal(mobile.children[1].material, mesh.material)
    const balanced = generateMaps({ ...input, detail: 'balanced' }, 'leaf')
    const image = tree.maps.leaf.albedo.image
    const areas = [0, 0, 0]
    for (let y = 0; y < image.height; y++)
      for (let x = 0; x < image.width; x++) {
        const panel = (x >= image.width / 2 ? 1 : 0) + (y >= image.height / 2 ? 2 : 0)
        if (panel === 3) continue
        const alpha = (y * image.width + x) * 4 + 3
        assert.equal(image.data[alpha], balanced.albedo.image.data[alpha], species)
        if (image.data[alpha] > 110) areas[panel]++
      }
    for (const n of areas) assert.ok(n > 100 && n < 3000, species)
    for (const texture of Object.values(balanced)) texture.dispose?.()
    mobile.dispose()
    tree.dispose()
  }
})

const trees = [1, 131, 649, 59, 33, 89, 18, 31, 67, 202, 24, 165, 17, 160]
test('each revised preset exposes its inspection notes and photograph through Field references', () => {
  const ids = [...assetCatalog.slice(113, 131).map((a) => a.id), ...trees]
  const links = new Set()
  for (const id of ids) {
    const { name } = assetCatalog[id]
    const { note, sources } = studyReference(name)
    assert.ok(note, name)
    const link = Object.values(sources).find(([label]) => label.endsWith(name + ' photo'))
    assert.ok(link, name)
    links.add(link[1])
  }
  assert.equal(links.size, ids.length)
})

test('native bark patterns tile at negative UVs, use independent cache keys and honour bark overrides', () => {
  const noise = noiseSource(33)
  for (const id of trees) {
    const p = rules({ species: assetCatalog[id].name, scars: 1, grooveScale: 1.33 })
    const other = { ...p, species: 'English Oak' }
    assert.notEqual(partKey('bark', p), partKey('bark', other))
    const sample = barkField(p.barkType, noise, 1, p)
    const generic = barkField(p.barkType, noise, 1, other)
    const override = barkField('satin', noise, 1, p)
    const satin = barkField('satin', noise, 1, other)
    let distinct = false
    for (let i = 0; i < 64; i++) {
      const u = i / 64,
        v = ((i * 17) % 64) / 64
      const a = { ...sample(u, v) },
        b = sample(u - 2, v + 1)
      for (const key of ['relief', 'stain', 'fleck', 'groove']) {
        assert.ok(Math.abs(a[key] - b[key]) < 1e-9, p.species + ' ' + key)
      }
      if (a.relief !== generic(u, v).relief) distinct = true
      assert.deepEqual(override(u, v), satin(u, v), p.species)
    }
    assert.ok(distinct, p.species)
  }
})

test('a leaf donor carries its petiole and blade while manual leaf forms take precedence', () => {
  for (const id of trees.slice(0, 7)) {
    const species = assetCatalog[id].name
    const p = rules({ species })
    const profile = foliageProfile(p)
    assert.equal(profile.blade, species)
    assert.ok(profile.petiole > 0.08)
    const donor = foliageProfile(rules({ species: 'English Oak', leafSource: species }))
    assert.equal(donor.blade, species)
    assert.equal(foliageProfile({ ...p, leafForm: 'spoon' }).blade, undefined)
    const oak = foliageProfile({ ...p, leafSource: 'English Oak' })
    assert.equal(oak.blade, 'English Oak')
    assert.equal(oak.petiole, foliageProfile(rules({ species: 'English Oak' })).petiole)
  }
  assert.equal(foliageProfile(rules({ species: 'English Oak', shape: 'round' })).blade, undefined)
})
