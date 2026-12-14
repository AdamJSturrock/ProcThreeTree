import assert from 'node:assert/strict'
import test from 'node:test'
import { createMeshLOD, createTree, createTreeRig, grow, rules } from '../src/index.js'
import { hydrate, partKey, prepare } from '../editor/parts.js'
import { plantProject, readProject } from '../editor/projects.js'
import { supportsSurfaceRoots } from '../src/surface-roots.js'

const oak = { species: 'English Oak', resolution: 128 }

function groundRuns(wood) {
  const { lodGrids: grids, rigLinks, attributes } = wood
  const pos = attributes.position
  const runs = []
  let cursor = (grids[0] + 1) * (grids[1] + 1)
  for (let i = 3; i < grids.length && rigLinks[i] < 0; i += 3) {
    const rows = grids[i],
      sides = grids[i + 1]
    const base = cursor
    const seam = (t) => {
      const j = base + Math.round(t * rows) * (sides + 1)
      return [pos.getX(j), pos.getY(j), pos.getZ(j)]
    }
    for (let y = 0; y <= rows; y++) assert.equal(seam(y / rows)[1], 0)
    runs.push({ level: grids[i + 2], seam })
    cursor += (rows + 1) * (sides + 1)
  }
  return runs
}

test('compact and exposed roots share a grounded collar even on tall and leaning trunks', () => {
  for (const species of ['Silver Birch', 'Red Tingle', 'Moreton Bay Fig', 'Scots Pine']) {
    let original
    for (const surfaceRoots of [0, 0.01, 0.65, 1]) {
      const { wood, foliage } = grow({ species, surfaceRoots, lean: 0.24, height: 29, radius: 0.15 })
      try {
        const runs = groundRuns(wood).filter((r) => r.level === 1)
        assert.equal(runs.length, 9)
        const { position } = wood.attributes
        for (let s = 0; s <= wood.lodGrids[1]; s++) assert.equal(position.getY(s), 0)
        const reach = runs.map(({ seam }) => Math.hypot(...seam(1)))
        const bases = runs.map(({ seam }) => seam(0))
        assert.ok(wood.userData.rootFocus[3] >= Math.max(...reach) - 1e-6)
        if (!original) original = { reach, bases }
        else {
          assert.deepEqual(bases, original.bases, species)
          for (let i = 0; i < reach.length; i++) {
            assert.ok(reach[i] >= original.reach[i])
            if (surfaceRoots === 0.01) assert.ok(reach[i] - original.reach[i] < 0.015)
          }
        }
      } finally {
        wood.dispose()
        foliage.dispose()
      }
    }
  }
})

test('a fork shares its ground anchor with the primary root at every mesh detail', () => {
  const tree = createTree({ ...oak, surfaceRoots: 1 })
  try {
    const runs = groundRuns(tree.children[0].geometry)
    const anchors = []
    for (let i = 0; i < runs.length; i++) {
      if (runs[i].level !== 2) continue
      const fork = runs[i].seam(0)
      assert.deepEqual(fork, runs[i - 1].seam(0.5))
      anchors.push(fork)
    }
    assert.equal(anchors.length, 5)
    for (const factor of [0.35, 0.12, 0.028, 0.01]) {
      const lod = createMeshLOD(tree, factor)
      try {
        const pos = lod.children[0].geometry.attributes.position
        for (const [x, y, z] of anchors) {
          let matches = 0
          for (let i = 0; i < pos.count; i++)
            if (pos.getX(i) === x && pos.getY(i) === y && pos.getZ(i) === z) matches++
          // Both rings have a repeated seam at the shared attachment.
          assert.equal(matches, 4, 'fork anchor at ' + factor)
        }
      } finally {
        lod.dispose()
      }
    }
  } finally {
    tree.dispose()
  }
})

test('surface roots are optional, repeatable and isolated from the trunk and crown', () => {
  assert.equal(rules(oak).surfaceRoots, 0)
  assert.equal(rules({ ...oak, surfaceRoots: -1 }).surfaceRoots, 0)
  assert.equal(rules({ ...oak, surfaceRoots: 2 }).surfaceRoots, 1)
  assert.equal(supportsSurfaceRoots('English Oak'), true)
  assert.equal(supportsSurfaceRoots('Silver Tree Fern'), false)
  assert.equal(supportsSurfaceRoots('Coconut Palm'), false)
  for (const species of [
    'Red Mangrove',
    'Rhizophora racemosa',
    'Bald Cypress',
    'Iriartea deltoidea',
    'Madagascar Cycad',
    'Ravenea xerophila',
  ])
    assert.equal(supportsSurfaceRoots(species), false, species)
  assert.equal(supportsSurfaceRoots('Granite Boulder'), false)
  assert.equal(supportsSurfaceRoots('Hollow Log'), false)
  assert.equal(supportsSurfaceRoots('English Oak', 'uprooted'), false)

  for (const seed of [413, 151, 827]) {
    const input = { ...oak, seed }
    const plain = createTree(input)
    const rooted = createTree({ ...input, surfaceRoots: 1 })
    const replay = createTree({ ...input, surfaceRoots: 1 })
    try {
      assert.equal(plain.recipe.surfaceRoots, 0)
      assert.equal(plain.children.length, 2)
      assert.equal(rooted.children.length, 2)
      assert.ok(rooted.stats.triangles > plain.stats.triangles, `roots were omitted for seed ${seed}`)

      const sourceGrid = (tree) => {
        const [rows, sides] = tree.children[0].geometry.lodGrids
        return tree.children[0].geometry.attributes.position.array.slice(0, (rows + 1) * (sides + 1) * 3)
      }
      assert.deepEqual(sourceGrid(rooted), sourceGrid(plain), `trunk changed for seed ${seed}`)
      const { attributes, lodGrids, rigLinks } = rooted.children[0].geometry
      let end = (lodGrids[0] + 1) * (lodGrids[1] + 1)
      let reach = 0
      const profiles = []
      // The seam on the underside of each pinned root touches the
      // ground at every ring. A collapsed strip would also pass y = 0.
      for (let k = 3; k < lodGrids.length && rigLinks[k] < 0; k += 3) {
        const sides = lodGrids[k + 1]
        for (let row = 0; row <= lodGrids[k]; row++) {
          const pos = attributes.position
          assert.equal(pos.getY(end), 0)
          assert.ok(pos.getY(end + sides / 2) > 0)
          // Compare the crest and width halfway down each primary root.
          if (lodGrids[k + 2] === 1 && row * 2 === lodGrids[k]) {
            const a = end + sides / 4
            const b = end + (3 * sides) / 4
            const width = Math.hypot(pos.getX(a) - pos.getX(b), pos.getZ(a) - pos.getZ(b))
            profiles.push(pos.getY(end + sides / 2) / width)
          }
          reach = Math.max(reach, Math.hypot(pos.getX(end), pos.getZ(end)))
          end += sides + 1
        }
      }
      assert.ok(reach > 4 * rooted.parameters.radius)
      assert.equal(profiles.length, 9)
      assert.equal(profiles.filter((ratio) => ratio < 0.25).length, 3)
      assert.ok(profiles.some((ratio) => ratio > 0.45))
      assert.deepEqual(
        rooted.children[1].geometry.attributes.position.array,
        plain.children[1].geometry.attributes.position.array,
        `crown changed for seed ${seed}`,
      )
      assert.deepEqual(
        rooted.children[0].geometry.attributes.position.array,
        replay.children[0].geometry.attributes.position.array,
        `root replay changed for seed ${seed}`,
      )
    } finally {
      plain.dispose()
      rooted.dispose()
      replay.dispose()
    }
  }
})

test('surface roots survive mesh LODs, rigging, cached geometry and project round trips', () => {
  const recipe = rules({ ...oak, seed: 413, surfaceRoots: 0.65 })
  const plain = createTree({ ...recipe, surfaceRoots: 0 })
  const rooted = createTree(recipe)
  assert.notEqual(partKey('geometry', plain.recipe), partKey('geometry', recipe))
  for (const key of ['bark', 'leaf']) assert.equal(partKey(key, plain.recipe), partKey(key, recipe))
  const levels = []
  let rig
  let cached
  try {
    for (const factor of [0.12, 0.028]) {
      const a = createMeshLOD(plain, factor)
      const b = createMeshLOD(rooted, factor)
      levels.push(a, b)
      assert.ok(b.stats.triangles > a.stats.triangles, `roots missing at LOD ${factor}`)
      assert.equal(b.children.length, 2)
    }

    rig = createTreeRig(rooted, { profile: 'game' })
    const skinned = rig.children.filter((child) => child.isSkinnedMesh)
    assert.equal(skinned.length, 2)
    assert.ok(skinned[0].geometry.attributes.skinWeight.count > 0)

    const data = prepare('geometry', recipe).data
    cached = hydrate('geometry', recipe, data)
    assert.deepEqual(
      cached.wood.attributes.position.array,
      rooted.children[0].geometry.attributes.position.array,
    )

    const restored = readProject(plantProject(recipe))
    assert.equal(restored.surfaceRoots, 0.65)
    assert.equal(restored.seed, recipe.seed)
  } finally {
    plain.dispose()
    rooted.dispose()
    for (const level of levels) level.dispose()
    rig?.dispose()
    cached?.wood.dispose()
    cached?.foliage.dispose()
  }
})
