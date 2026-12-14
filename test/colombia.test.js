import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  assetCatalog,
  createMeshLOD,
  createTree,
  createTreeRig,
  findSpecies,
  planForest,
  planTreeLODs,
  rules,
} from '../src/index.js'
import { collections } from '../editor/catalog.js'
import { specimenDetail } from '../editor/detail.js'
import { studyReference } from '../src/studies/index.js'
import { readProject, plantProject } from '../editor/projects.js'

const names = (items) => items.map((s) => s.name)
const additions = assetCatalog.slice(987, 993)

test('Páramo Grass projects a 3D tussock onto its reduced cutouts', () => {
  const species = 'Páramo Grass'
  assert.equal(specimenDetail(species), 'closeup')
  for (const variant of additions.find((s) => s.name === species).variants) {
    const tree = createTree({ species, variant, resolution: 128, detail: 'closeup' })
    assert.ok(tree.stats.triangles > 10000)
    assert.ok(tree.bounds.max.y > (variant === 'short' ? 0.5 : 0.8))
    assert.ok(tree.bounds.max.y < (variant === 'short' ? 0.65 : 1.1))
    const mobile = createMeshLOD(tree, 0.028)
    assert.equal(mobile.stats.triangles, 4)
    const { uv } = mobile.children[1].geometry.attributes
    for (let i = 0; i < uv.count; i++) assert.ok(uv.getX(i) < 0.5 || uv.getY(i) < 0.5)
    mobile.dispose()
    tree.dispose()
  }
})

test('Colombia preserves asset IDs and adds country tags at species level', () => {
  const old = JSON.stringify(names(assetCatalog.slice(0, 987)))
  assert.equal(
    createHash('sha256').update(old).digest('hex'),
    'b01cf4d0649879cbc6b46e2bb3d28f410fab425478e74b3309302953be3988cd',
  )
  assert.deepEqual(
    additions.map((s) => s.id),
    [987, 988, 989, 990, 991, 992],
  )
  assert.deepEqual(
    additions.map((s) => s.botanicalName),
    [
      'Ceroxylon quindiuense',
      'Quercus humboldtii',
      'Polylepis quadrijuga',
      'Calamagrostis effusa',
      'Espeletia grandiflora',
      'Chusquea tessellata',
    ],
  )
  const country = findSpecies('colombia')
  assert.deepEqual(names(country), Object.keys(collections.colombia))
  assert.deepEqual(
    country.filter((s) => s.id < 987).map((s) => s.id),
    [
      29, 35, 70, 76, 77, 94, 142, 148, 155, 170, 206, 208, 209, 270, 273, 288, 307, 376, 393, 398, 411,
      413, 416, 422, 426, 435, 464, 466, 467, 475, 521, 523, 552, 553, 555, 556, 560, 598, 618, 622, 892,
      893, 894, 895, 896, 900,
    ],
  )
  for (const s of country) {
    assert.ok(s.regions.includes('south-america') && s.regions.includes('colombia'), s.name)
    assert.equal(new Set(s.regions).size, s.regions.length, s.name)
  }
  for (const other of ['Andean Polylepis', 'Blue Grama', 'Sugarberry', 'Fountain Grass'])
    assert.ok(!names(country).includes(other))
  assert.deepEqual(names(findSpecies({ search: 'colombia quindio' })), ['Quindío Wax Palm'])
  assert.deepEqual(names(findSpecies({ search: 'colombia frailejon' })), ['Frailejón'])
})

test('the two Colombian habitat filters produce separate, repeatable plantings', () => {
  for (const [group, habitat, expected] of [
    ['colombia-forest', 'mountain-forest', ['Quindío Wax Palm', 'Andean Oak', 'Polylepis']],
    [
      'colombia-paramo',
      'paramo',
      [
        'Páramo Grass',
        'Frailejón',
        'Páramo Bamboo',
        'Espeletia pycnophylla',
        'Chuquiraga jussieui',
        'Puya clava-herculis',
        'Plantago rigida',
        'Puya hamata',
      ],
    ],
  ]) {
    const query = { tags: ['colombia', habitat] }
    assert.deepEqual(Object.keys(collections[group]), expected)
    assert.deepEqual(names(findSpecies(query)), expected)
    const plan = () => planForest(query, { seed: 66, count: 24, speciesLimit: expected.length })
    const stand = plan()
    assert.deepEqual(new Set(stand.models.map((m) => m.species)), new Set(expected))
    assert.deepEqual(stand, plan())
    assert.ok(Number.isFinite(stand.site.spacing) && stand.site.spacing > 0)
  }
})

test('Colombia presets round-trip and keep finite, rooted geometry, wind rigs and crown shapes', () => {
  for (const { name: species, height, kind } of additions) {
    const reference = studyReference(species)
    assert.equal(reference.match, 'context', species)
    assert.ok(reference.note && Object.keys(reference.sources).length, species)
    const recipe = rules({ species, resolution: 128 })
    assert.deepEqual(rules(readProject(plantProject(recipe))), recipe)
    const tree = createTree(recipe)
    assert.ok(Math.abs(tree.bounds.min.y) < height * 0.04, species)
    assert.ok(Math.abs(tree.bounds.max.y - height) < height * 0.12, species)
    for (const profile of ['game', 'mobile']) {
      const level = planTreeLODs(tree, { profile }).levels[0]
      const lod = createMeshLOD(tree, level.factor)
      assert.equal(lod.stats.triangles, level.triangles, species)
      if (kind === 'grass') assert.equal(lod.stats.triangles, profile === 'game' ? 6 : 4)
      else assert.ok(lod.stats.triangles > 0 && lod.stats.triangles < tree.stats.triangles, species)
      for (const { geometry } of lod.children) {
        for (const attr of Object.values(geometry.attributes))
          assert.ok(attr.array.every(Number.isFinite), species)
        assert.ok(
          geometry.index.array.every((i) => i < geometry.attributes.position.count),
          species,
        )
      }
      const foliage = lod.children[1].geometry
      const weights = foliage.attributes.wind.array
      assert.ok(
        weights.some((w, i) => i % 4 === 0 && w > 0 && weights[i + 3] > 0),
        species,
      )
      foliage.computeBoundingBox()
      const { min, max } = foliage.boundingBox
      if (species === 'Quindío Wax Palm') {
        assert.ok(min.y > height * 0.65 && max.x - min.x < height * 0.4)
        assert.equal(lod.stats.leaves % 2, 0)
        assert.ok(lod.stats.leaves > tree.stats.leaves * 0.55)
      }
      if (species === 'Andean Oak') assert.ok(min.y < height * 0.2)
      if (species === 'Polylepis') assert.ok(min.y > height * 0.32)
      lod.dispose()
    }
    const rig = createTreeRig(tree, { profile: 'mobile', maxBones: 16 })
    assert.ok(rig.skeleton.bones.length > 1 && rig.skeleton.bones.length <= 16, species)
    rig.dispose()
    tree.dispose()
  }
})

test('individual páramo blades flutter from a fixed base while woody and dry patches stay pinned', () => {
  for (const species of ['Frailejón', 'Páramo Bamboo']) {
    const tree = createTree({ species, resolution: 128 })
    const {
      lodGrids: grids,
      attributes: { wind },
    } = tree.children[1].geometry
    let start = 0,
      live = 0,
      fixed = 0
    for (let k = 0; k < grids.length; k += 3) {
      const rows = grids[k],
        width = grids[k + 1] + 1
      assert.equal(wind.getX(start), 0)
      const tip = start + rows * width
      if (wind.getX(tip)) {
        assert.equal(wind.getX(tip), 1)
        assert.ok(wind.getW(tip) > 0)
        assert.equal(wind.getY(start), wind.getY(tip))
        live++
      } else fixed++
      start = tip + width
    }
    assert.equal(start, wind.count)
    assert.ok(live > 60 && fixed > 100, species)
    tree.dispose()
  }
})
