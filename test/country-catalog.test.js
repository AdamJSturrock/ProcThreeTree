import test from 'node:test'
import assert from 'node:assert/strict'
import {
  countryCatalog,
  nativeCountries,
  countrySource,
  speciesCatalog,
  findSpecies,
} from '../src/index.js'
import { collections } from '../editor/catalog.js'

test('country filters count plant presets once and keep native-range evidence separate from scene tags', () => {
  assert.equal(Object.keys(countryCatalog).length, 10)
  const names = (items) => items.map((x) => x.name)
  for (const [key, { plants, native, target }] of Object.entries(countryCatalog)) {
    assert.ok(Number.isInteger(target) && target > 0)
    assert.ok(plants.length >= target, key + ' below country target')
    for (const kind of ['tree', 'shrub', 'flower', 'grass'])
      assert.ok(
        native.some((plant) => plant.kind === kind),
        key + ' lacks native ' + kind,
      )
    assert.deepEqual(plants, findSpecies({ tags: [key] }), key)
    assert.deepEqual(names(plants), Object.keys(collections[key]))
    assert.deepEqual(names(native), Object.keys(collections[key + '-native']))
    assert.equal(new Set(names(plants)).size, plants.length)
    assert.ok(native.length > 0 && native.length <= plants.length)
    for (const s of native) {
      assert.ok(plants.includes(s) && nativeCountries(s.botanicalName).includes(key))
      assert.ok(countrySource(s.botanicalName)?.startsWith('https://powo.science.kew.org/taxon/'))
    }
  }
  for (const s of speciesCatalog) assert.equal(new Set(s.regions).size, s.regions.length, s.name)
  for (const name of ['unknown', 'constructor', '__proto__', 'toString']) {
    assert.deepEqual(nativeCountries(name), [])
    assert.equal(countrySource(name), undefined)
  }
  assert.ok(collections.usa['Apple Tree'])
  assert.ok(!collections['usa-native']['Apple Tree'])
  assert.ok(!collections.australia['Eucalypt Bark Ribbons'])
  assert.ok(!collections['uk-native']['Almond Tree'])
  assert.ok(!collections['canada-native']['Florida Maple'])
  assert.ok(collections['usa-native']['Big Bluestem'])
  assert.ok(collections['canada-native']['Red Elderberry'])
  assert.ok(collections['usa-native']['Grey Alder'])
})
