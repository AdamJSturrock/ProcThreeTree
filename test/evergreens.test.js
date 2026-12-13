import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assetCatalog,
  createMeshLOD,
  createTree,
  foliageProfile,
  getLeafTransforms,
  rules,
  studyReference,
} from '../src/index.js'
import { evergreenPresets } from '../src/plants/evergreens.js'
import { fronds } from '../src/plants/fronds.js'
import { evergreenPhotos } from '../src/studies/evergreen-photos.js'
import { barkField } from '../src/bark.js'
import { noiseSource } from '../src/noise.js'

const names = Object.keys(evergreenPresets)
test('the 23 evergreen treatments retain their editor settings and individual references', () => {
  assert.equal(names.length, 23)
  assert.deepEqual(Object.keys(evergreenPhotos).sort(), names.slice().sort())
  for (const species of names) {
    const p = rules({ species })
    assert.equal(assetCatalog.find((a) => a.name === species).kind, 'tree')
    assert.deepEqual(rules(JSON.parse(JSON.stringify(p))), p, species)
    const [site, url, note] = evergreenPhotos[species]
    const review = studyReference(species)
    assert.deepEqual(review.sources['photo-' + species], [site + ' · ' + species + ' photo', url])
    assert.equal(review.note, note)
    const donor = rules({ species: 'English Oak', leafSource: species })
    assert.equal(foliageProfile(donor).blade, species)
    assert.equal(foliageProfile({ ...donor, leafForm: 'ellipse' }).blade, undefined)
    assert.equal(donor.barkType, rules({ species: 'English Oak' }).barkType)
  }
})

test('trunk relief and pigment wrap along both axes and respect bark family overrides', () => {
  const noise = noiseSource(714)
  for (const species of names) {
    const p = rules({ species, grooveScale: 1.203, scars: 0.66 })
    const sample = barkField(p.barkType, noise, p.scars, p)
    const custom = barkField('cork', noise, p.scars, p)
    const generic = barkField('cork', noise, p.scars, { ...p, species: 'English Oak' })
    let lowest = Infinity,
      highest = -Infinity
    for (let i = 0; i < 45; i++) {
      const x = i / 45,
        y = ((i * 23) % 41) / 41
      const a = { ...sample(x, y) },
        b = sample(x + 1, y - 1)
      for (const channel of ['relief', 'stain', 'groove', 'fleck'])
        assert.ok(Math.abs(a[channel] - b[channel]) < 1e-7, species + ' ' + channel)
      lowest = Math.min(lowest, a.relief)
      highest = Math.max(highest, a.relief)
      assert.deepEqual(custom(x, y), generic(x, y), species)
    }
    assert.ok(highest - lowest > 0.05, species)
  }
})

test('reduced crowns retain opposing leaflet pairs, paddle attachments and rosette proportions', () => {
  for (const species of [
    ...Object.keys(fronds),
    'Traveller’s Tree',
    'Joshua Tree',
    'Quiver Tree',
    'Cabbage Tree',
    "Dragon's Blood Tree",
  ]) {
    const tree = createTree({ species, resolution: 128, branches: 6, forks: 4, seed: 73 })
    const original = getLeafTransforms(tree)
    assert.ok(original.length > 0, species)
    for (const factor of [0.12, 0.028, 0.003]) {
      const lod = createMeshLOD(tree, factor)
      const leaves = getLeafTransforms(lod)
      assert.ok(leaves.length > 0)
      if (species === 'Traveller’s Tree') assert.equal(leaves.length, original.length)
      if (fronds[species]) {
        assert.equal(leaves.length % 2, 0)
        for (let i = 0; i < leaves.length; i += 2) {
          assert.equal(leaves[i].id % 2, 0)
          assert.equal(leaves[i].id + 1, leaves[i + 1].id)
        }
      } else
        for (const leaf of leaves) assert.ok(leaf.size[1] <= original[leaf.id].size[1] * 1.241, species)
      for (const leaf of leaves) {
        assert.ok(leaf.position.every(Number.isFinite))
        assert.deepEqual(leaf.quaternion, original[leaf.id].quaternion)
      }
      lod.dispose()
    }
    tree.dispose()
  }
})
