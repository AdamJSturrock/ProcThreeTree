import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  assetCatalog,
  createMeshLOD,
  createTree,
  createTreeRig,
  findSpecies,
  grow,
  planForest,
  planTreeLODs,
  rules,
} from '../src/index.js'
import { collections } from '../editor/catalog.js'
import { readProject, plantProject } from '../editor/projects.js'
import { specimenDetail } from '../editor/detail.js'

const plants = findSpecies('kutch')
const names = plants.map((s) => s.name)

test('Kutch adds twelve taxa after the original 975 assets and reuses the Ghaf recipe', () => {
  const legacy = JSON.stringify(assetCatalog.slice(0, 975).map((s) => s.name))
  assert.equal(
    createHash('sha256').update(legacy).digest('hex'),
    '519950dc219f7a4b5c02a862da4cbdc9818e724f959464a657120120d125b111',
  )
  assert.deepEqual(names, Object.keys(collections.kutch))
  assert.deepEqual(
    plants.map((s) => s.botanicalName),
    [
      'Prosopis cineraria',
      'Vachellia nilotica',
      'Ziziphus nummularia',
      'Ziziphus mauritiana',
      'Salvadora persica',
      'Capparis decidua',
      'Commiphora wightii',
      'Calotropis procera',
      'Balanites aegyptiaca',
      'Cenchrus ciliaris',
      'Lasiurus scindicus',
      'Avicennia marina',
      'Euphorbia caducifolia',
    ],
  )
  assert.equal(plants[0].id, 98)
  assert.deepEqual(plants.slice(1), assetCatalog.slice(975, 987))
  assert.deepEqual(findSpecies({ search: 'Kutch Khejri' }), [plants[0]])
  assert.deepEqual(
    findSpecies({ search: 'Kutch Ber' }).map((s) => s.name),
    ['Ber', 'Ber Tree'],
  )
  assert.deepEqual(rules({ species: 'Khejri' }), rules({ species: 'Ghaf Tree' }))
  assert.equal(readProject({ species: 'Khejri' }).species, 'Ghaf Tree')
  const scene = planForest('kutch', {
    count: 56,
    speciesLimit: 13,
    species: ['Khejri', ...names.slice(1)],
  })
  assert.deepEqual(new Set(scene.models.map((m) => m.species)), new Set(names))
  assert.deepEqual(
    findSpecies(['kutch', 'intertidal']).map((s) => s.name),
    ['Grey Mangrove'],
  )
})

test('Kutch presets round-trip and retain grounded, finite meshes in Game and Mobile', () => {
  for (const { name: species, height, kind } of plants) {
    const recipe = rules({ species, resolution: 128, detail: specimenDetail(species) })
    assert.deepEqual(rules(readProject(plantProject(recipe))), recipe)
    const tree = createTree(recipe)
    assert.ok(Math.abs(tree.bounds.min.y) < height * 0.04, species)
    assert.ok(Math.abs(tree.bounds.max.y - height) < height * 0.15, species)
    for (const profile of ['game', 'mobile']) {
      const level = planTreeLODs(tree, { profile }).levels[0]
      const lod = createMeshLOD(tree, level.factor)
      assert.equal(lod.stats.triangles, level.triangles, species)
      assert.ok(lod.stats.triangles > 0 && lod.stats.triangles <= tree.stats.triangles, species)
      if (kind !== 'grass') assert.ok(lod.stats.triangles < tree.stats.triangles, species)
      for (const { geometry } of lod.children) {
        for (const attr of Object.values(geometry.attributes))
          assert.ok(attr.array.every(Number.isFinite), species)
        assert.ok(
          geometry.index.array.every((i) => i < geometry.attributes.position.count),
          species,
        )
      }
      if (kind === 'grass') assert.equal(lod.stats.triangles, profile === 'game' ? 6 : 4)
      lod.dispose()
    }
    if (kind === 'succulent') assert.throws(() => createTreeRig(tree), /flexible/)
    else {
      const rig = createTreeRig(tree, { profile: 'mobile', maxBones: 16 })
      assert.ok(rig.skeleton.bones.length > 1, species)
      rig.dispose()
    }
    tree.dispose()
  }
})

test('Ber forms a low mound, Pilu hangs to the ground and Babul has a rounded crown', () => {
  for (const species of ['Ber', 'Pilu', 'Babul']) {
    const { height } = rules({ species })
    const { wood, foliage } = grow({ species })
    foliage.computeBoundingBox()
    const { min, max } = foliage.boundingBox
    if (species === 'Ber') assert.ok(max.x - min.x > 1.65 * (max.y - min.y))
    if (species === 'Pilu') assert.ok(min.y < height * 0.05 && max.x - min.x > 1.55 * height)
    if (species === 'Babul') {
      const pos = foliage.attributes.position
      const radii = [0, 0]
      for (let i = 0; i < pos.count; i++) {
        const band = pos.getY(i) / max.y > 0.9 ? 1 : 0
        radii[band] = Math.max(radii[band], Math.hypot(pos.getX(i), pos.getZ(i)))
      }
      assert.ok(radii[1] < radii[0] * 0.85)
      assert.ok(max.y - min.y > 0.5 * height)
    }
    wood.dispose()
    foliage.dispose()
  }
})

test('Kerda has flower cards only, with woody stems retained when flowers are off', () => {
  const spring = grow({ species: 'Kerda' })
  const bare = grow({ species: 'Kerda', organ: 'none' })
  assert.ok(spring.leaves > 0)
  const { uv } = spring.foliage.attributes
  for (let i = 0; i < uv.count; i++) assert.ok(uv.getY(i) > 0.5)
  assert.equal(bare.leaves, 0)
  assert.deepEqual(bare.wood.attributes.position.array, spring.wood.attributes.position.array)
  assert.ok(spring.foliage.userData.anchorShoots)
  const tree = createTree({ species: 'Kerda', resolution: 128 })
  const lod = createMeshLOD(tree, 0.028)
  assert.ok(lod.children[0].geometry.index.count / 3 > 7500)
  lod.dispose()
  tree.dispose()
})

test('Grey Mangrove pencil roots are vertical, grounded and pinned in the wind rig', () => {
  const { wood } = grow({ species: 'Grey Mangrove' })
  const {
    lodGrids: grid,
    rigLinks: links,
    attributes: { position },
  } = wood
  let start = 0,
    roots = 0
  for (let i = 0; i < grid.length; i += 3) {
    const rows = grid[i],
      cols = grid[i + 1]
    if (links[i] < 0 && grid[i + 2] === 2) {
      const top = start + rows * (cols + 1)
      const rise = position.getY(top) - position.getY(start)
      const run = Math.hypot(
        position.getX(top) - position.getX(start),
        position.getZ(top) - position.getZ(start),
      )
      assert.ok(position.getY(start) < 0.01 && rise > 0.07 && rise > 3 * run)
      roots++
    }
    start += (rows + 1) * (cols + 1)
  }
  assert.ok(roots >= 100)
})
