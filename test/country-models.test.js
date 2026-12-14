import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import {
  assetCatalog,
  createTree,
  createMeshLOD,
  nativeCountries,
  planForest,
  rules,
  studyReference,
} from '../src/index.js'
import { countryPlants } from '../src/plants/countries/index.js'
import { specimenDetail } from '../editor/detail.js'
import { collections, countryPalettes } from '../editor/catalog.js'

test('new country collections append unique presets and retain the original 993 thumbnail and recipe keys', () => {
  const historic = assetCatalog.slice(0, 993).map((s) => [s.id, s.name, s.botanicalName])
  assert.equal(
    createHash('sha256').update(JSON.stringify(historic)).digest('hex'),
    '5cc032c2e566970ccc41b0059392dca777f311efeae8339aa7d711803d112351',
  )
  assert.equal(assetCatalog.length, 993 + countryPlants.length)
  assert.equal(countryPlants.length, 448)
  assert.equal(Object.keys(countryPalettes).length, 67)
  const names = new Set(assetCatalog.slice(0, 993).map((s) => s.botanicalName))
  for (const [i, p] of countryPlants.entries()) {
    assert.equal(p.id, 993 + i)
    assert.ok(!names.has(p.latin), p.latin)
    names.add(p.latin)
    const s = assetCatalog[p.id]
    assert.equal(s.id, p.id)
    assert.equal(s.name, p.name)
    assert.equal(s.botanicalName, p.latin)
    assert.ok(nativeCountries(p.latin).includes(p.country), p.latin)
    assert.ok(Object.hasOwn(collections[p.country + '-native'], p.name))
    const reference = studyReference(p.name)
    assert.ok(reference.sources['photo-' + p.name][1].startsWith('https://'))
    assert.equal(reference.note, p.note)
    assert.deepEqual(
      rules(JSON.parse(JSON.stringify(rules({ species: p.name })))),
      rules({ species: p.name }),
    )
  }
  const seen = []
  for (const [key, group] of Object.entries(countryPalettes)) {
    const species = Object.keys(collections[key])
    assert.deepEqual(species, group.names)
    const plan = planForest({}, { species, speciesLimit: species.length, count: 36, seed: 273 })
    assert.deepEqual(new Set(plan.models.map((m) => m.species)), new Set(species))
    seen.push(...species)
  }
  assert.deepEqual(
    seen,
    countryPlants.map((p) => p.name),
  )
})
test('country presets retain finite geometry, materials and occupied textures in each detail path', () => {
  for (const { name, natureKind } of countryPlants) {
    for (const detail of new Set([specimenDetail(name), 'balanced'])) {
      const t = createTree({ species: name, resolution: 128, detail })
      assert.ok(t.stats.triangles > 0, name)
      const data = t.maps.leaf.albedo.image.data
      assert.ok(
        data.some((x, i) => i % 4 === 3 && x > 126),
        name,
      )
      const lod = createMeshLOD(t, 0.028)
      for (const m of [t, lod]) {
        const mesh = m.children[1]
        assert.ok(mesh.geometry.index.count > 0, name)
        assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite), name)
        assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite), name)
        const weights = mesh.geometry.attributes.wind.array
        assert.equal(
          weights.some((w, i) => i % 4 === 0 && w > 0 && weights[i + 3] > 0),
          !['cactus', 'succulent'].includes(natureKind),
          name + ' wind',
        )
        assert.ok(mesh.material.map, name)
      }
      lod.dispose()
      t.dispose()
    }
  }
})
