import assert from 'node:assert/strict'
import test from 'node:test'
import { assetCatalog, foliageProfile, generateMaps, rules, studyReference } from '../src/index.js'
import { broadleaves } from '../src/plants/broadleaves.js'
import { broadleafPhotos } from '../src/studies/broadleaf-photos.js'
import { barkField } from '../src/bark.js'
import { noiseSource } from '../src/noise.js'

const names = Object.keys(broadleaves)
test('broadleaf presets, photos and inspection notes identify the same 78 trees and four shrubs', () => {
  const reviewed = assetCatalog.filter((a) => Object.hasOwn(broadleaves, a.name))
  assert.equal(reviewed.filter((a) => a.kind === 'tree').length, 78)
  assert.equal(reviewed.filter((a) => a.kind === 'shrub').length, 4)
  assert.equal(names.length, reviewed.length)
  assert.deepEqual(Object.keys(broadleafPhotos).sort(), names.slice().sort())
  for (const species of names) {
    const recipe = rules({ species })
    assert.deepEqual(rules(recipe), recipe, species)
    const { sources, note } = studyReference(species)
    const [site, url, description] = broadleafPhotos[species]
    assert.equal(note, description, species)
    assert.deepEqual(sources['photo-' + species], [site + ' · ' + species + ' photo', url])
    assert.equal(new URL(url).protocol, 'https:')
  }
})

test('native blade settings follow explicit donors and yield to hand-edited outlines', () => {
  for (const species of names) {
    const native = rules({ species })
    const profile = foliageProfile(native)
    assert.equal(profile.blade, species)
    const host = rules({ species: 'Paper Birch', leafSource: species })
    assert.equal(foliageProfile(host).blade, species)
    assert.equal(foliageProfile({ ...native, leafForm: 'spoon' }).blade, undefined)
    assert.equal(
      foliageProfile({ ...native, leafWidth: 0.222, leafAge: 1, development: 1 }).width,
      0.222,
    )
    // The editor restores the host shape as well as the source selector.
    const restored = { ...host, leafSource: 'native', shape: rules({ species: host.species }).shape }
    assert.equal(foliageProfile(restored).blade, 'Paper Birch')
  }
})

test('broadleaf bark tiles when wrapping both UV axes and keeps custom finishes independent', () => {
  const noise = noiseSource(55)
  const keys = ['groove', 'relief', 'stain', 'fleck']
  for (const species of names) {
    const p = rules({ species, grooveScale: 1.317, scars: 1 })
    const native = barkField(p.barkType, noise, 1, p)
    const manual = barkField('ringed', noise, 1, p)
    const generic = barkField('ringed', noise, 1, { ...p, species: 'Paper Birch' })
    for (let i = 1; i < 34; i++) {
      const u = i / 35,
        v = ((i * 17) % 32) / 32
      const a = { ...native(u, v) },
        b = native(u - 1, v + 2)
      for (const key of keys)
        if (a[key] !== undefined) assert.ok(Math.abs(a[key] - b[key]) < 1e-8, species + ' ' + key)
      assert.deepEqual(manual(u, v), generic(u, v), species)
    }
  }
})

test('maples retain distinct lobes and compound sprays have separate leaflets on each pinna', () => {
  const mask = (species) => {
    const maps = generateMaps({ species, resolution: 256 }, 'leaf')
    const { data, width } = maps.albedo.image
    const opaque = (x, y) => data[(x + y * width) * 4 + 3] > 127
    let runs = 0,
      area = 0
    for (let y = 0; y < width / 2; y++) {
      let n = 0
      for (let x = 0; x < width / 2; x++)
        if (opaque(x, y)) {
          area++
          if (x === 0 || !opaque(x - 1, y)) n++
        }
      runs = Math.max(n, runs)
    }
    for (const map of Object.values(maps)) map.dispose?.()
    assert.ok(area > 500 && area < 13500, species)
    return { runs, area }
  }
  const maple = ['Red Maple', 'Japanese Maple', 'Sugar Maple', 'Silver Maple'].map(mask)
  assert.equal(new Set(maple.map((m) => m.area)).size, 4)
  assert.ok(maple[1].area < maple[2].area)
  for (const name of [
    'Blue Palo Verde',
    'Silver Wattle',
    'Flat-top Acacia',
    'Fever Tree',
    'Royal Poinciana',
    'Persian Silk Tree',
  ])
    assert.ok(mask(name).runs >= 5, name)
})
