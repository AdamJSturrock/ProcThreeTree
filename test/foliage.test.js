import { cover } from '../src/plants/catalog.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import { generateMaps, rules, speciesCatalog } from '../src/index.js'
import { foliageProfiles, foliageProfile } from '../src/foliage.js'
import { partKey } from '../editor/parts.js'

test('all four atlas tiles stay populated and separated for every species at 128px', () => {
  for (const { name } of speciesCatalog) {
    const recipe = rules({ species: name, resolution: 128 })
    if (recipe.asset === 'nature') continue // These have opaque surface maps, checked in nature.test.js
    assert.ok(foliageProfiles[name] || cover[name], name)
    const maps = generateMaps(recipe, 'leaf')
    const { data, width } = maps.albedo.image,
      cell = width / 2
    const area = [0, 0, 0, 0]
    for (let y = 0; y < width; y++)
      for (let x = 0; x < width; x++) {
        if (!data[(y * width + x) * 4 + 3]) continue
        assert.ok(
          x % cell > 0 && x % cell < cell - 1 && y % cell > 0 && y % cell < cell - 1,
          name + ' atlas padding',
        )
        area[Number(x >= cell) + 2 * Number(y >= cell)]++
      }
    assert.ok(
      area.every((a) => a > 170 && a < cell * cell * 0.93),
      name + ': ' + area,
    )
    for (const texture of Object.values(maps)) texture.dispose()
  }
})
test('flowering canopies keep independently coloured foliage and blossoms', () => {
  for (const species of ['Cherry Bloom', 'Jacaranda', 'Golden Trumpet Tree']) {
    const { data } = generateMaps({ species, resolution: 128, leaf: '#00ff00', tips: '#ff0000' }, 'leaf')
      .albedo.image
    const sums = [0, 0, 0, 0]
    for (let i = 0; i < 128 * 128; i++)
      if (data[4 * i + 3]) {
        const tile = Number(i % 128 >= 64) + 2 * Number(i >= 8192)
        sums[tile] += data[4 * i] - data[4 * i + 1]
      }
    assert.deepEqual(sums.map(Math.sign), [-1, -1, 1, 1], species)
  }
})
test('native profiles invalidate shared shape textures and respect user overrides', () => {
  const red = rules({ species: 'Red Maple' })
  const japanese = rules({ ...red, species: 'Japanese Maple' })
  assert.notEqual(partKey('leaf', red), partKey('leaf', japanese))
  assert.notEqual(foliageProfile(red).lobes, foliageProfile(japanese).lobes)
  assert.equal(foliageProfile({ ...red, shape: 'lance' }).lobes, undefined)
})
