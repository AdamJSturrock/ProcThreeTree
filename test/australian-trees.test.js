import assert from 'node:assert/strict'
import test from 'node:test'
import { assetCatalog, foliageProfile, grow, rules } from '../src/index.js'
import { barkField, barkSettings } from '../src/bark.js'
import { noiseSource } from '../src/noise.js'
import { australianCrowns, australianDefaults, eucalypts } from '../src/plants/australian-trees.js'
import { gumSkin } from '../src/plants/gum-bark.js'

test('Australian crowns use named catalogue trees and editable specimen settings', () => {
  const native = assetCatalog.filter((a) => a.isTree && a.tags.includes('australia'))
  const gums = native.filter((a) => /^(Angophora|Corymbia|Eucalyptus) /.test(a.botanicalName))
  assert.deepEqual(Object.keys(eucalypts).sort(), gums.map((a) => a.name).sort())
  for (const species of Object.keys(australianCrowns)) {
    assert.ok(
      native.some((a) => a.name === species),
      species,
    )
    const recipe = rules({ species })
    assert.deepEqual(rules(recipe), recipe)
    for (const [k, v] of Object.entries(australianDefaults[species] ?? {}))
      assert.equal(recipe[k], v, species + ' ' + k)
  }
})

test('basal stems, woodland forks and tall clear boles have different attachment heights', () => {
  for (const [species, low, start] of [
    ['Red Mallee', 7, 0],
    ['Snow Gum', 3, 0],
    ['River Red Gum', 0, 0.2],
    ['Mountain Ash Eucalypt', 0, 0.55],
  ]) {
    const { wood, foliage } = grow({ species })
    try {
      const { rigLinks: links, lodGrids: grids } = wood
      const primary = []
      for (let k = 3; k < links.length; k += 3) {
        assert.ok(links[k] < k / 3, species + ' forward link')
        if (grids[k + 2] === 1 && links[k] === 0) primary.push(links[k + 1])
      }
      const stems = primary.slice(0, australianCrowns[species].arms)
      assert.equal(stems.filter((t) => t < 0.08).length, low, species)
      assert.ok(
        stems.every((t) => t >= start),
        species,
      )
      assert.ok(stems.at(-1) > stems[0])
      assert.ok(wood.attributes.position.array.every(Number.isFinite))
      assert.ok(foliage.attributes.position.array.every(Number.isFinite))
    } finally {
      wood.dispose()
      foliage.dispose()
    }
  }
})

test('gum leaves hang and flower heads face upwards on the seeded shoots', () => {
  for (const species of ['Coral Gum', 'Red Flowering Gum']) {
    const { wood, foliage } = grow({ species })
    try {
      const f = foliage.leafFrames
      const sum = [0, 0],
        count = [0, 0]
      for (let i = 0; i < f.length; i += 11) {
        const flower = f[i + 10] === 2 ? 1 : 0
        sum[flower] += 1 - 2 * (f[i + 4] ** 2 + f[i + 6] ** 2)
        count[flower]++
      }
      assert.ok(sum[0] / count[0] < -0.1, species)
      assert.ok(sum[1] / count[1] > 0.4, species)
    } finally {
      wood.dispose()
      foliage.dispose()
    }
  }
  const recipe = rules({ species: 'English Oak', leafSource: 'Ghost Gum' })
  assert.equal(foliageProfile(recipe).blade, 'Ghost Gum')
  assert.equal(foliageProfile({ ...recipe, leafForm: 'oval' }).blade, undefined)
})

test('shedding bark is periodic, follows the bark source and yields to a manual finish', () => {
  const noise = noiseSource(34)
  for (const species of Object.keys(eucalypts)) {
    const p = rules({ species, grooveScale: 1.17 })
    if (!gumSkin(p.barkType, species)) continue
    assert.equal(gumSkin('ringed', species), null)
    const field = barkField(p.barkType, noise, 0.3, p)
    for (let i = 0; i < 19; i++) {
      const u = i / 19,
        v = ((i * 7) % 17) / 17
      const a = { ...field(u, v) },
        b = field(u + 1, v - 1)
      for (const k of ['relief', 'stain', 'groove', 'fleck'])
        assert.ok(Math.abs(a[k] - b[k]) < 1e-7, species + ' ' + k)
    }
  }
  const donor = barkSettings(rules({ species: 'English Oak', barkSource: 'Snow Gum' }))
  assert.ok(gumSkin(donor.barkType, donor.species))
})
