import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createTree,
  createTreeRig,
  createMeshLOD,
  epiphyteDefaults,
  epiphyteSettings,
  attachmentSpecies,
  planTreeLODs,
  planForest,
  rules,
  createForestModel,
} from '../src/index.js'
import { mountPoint } from '../src/attachments.js'
import { hydrate, partKey, prepare } from '../editor/parts.js'
import { plantProject, readProject } from '../editor/projects.js'
import { enginePack } from '../editor/engine-pack.js'
import { epiphytesFromURL } from '../editor/epiphytes.js'
const source = { species: 'Polylepis reticulata', resolution: 128 }
const attached = { ...source, epiphytes: { species: 'Guzmania conifera', density: 0.5, scale: 1.25 } }
const crown = (t) => t.children[1].geometry
const mounts = (t) => crown(t).userData.epiphytes

test('epiphytes are optional, bounded, validated and serialized in tree and forest projects', () => {
  const plain = rules(source),
    p = rules(attached)
  assert.deepEqual(plain, rules({ ...source, epiphytes: false }))
  assert.equal(plain.epiphytes, undefined)
  assert.deepEqual(rules({ ...source, epiphytes: true }).epiphytes, epiphyteDefaults)
  assert.deepEqual(epiphyteSettings({ density: 4, minHeight: -1, maxAngle: 91, scale: 0 }), {
    species: 'Mixed',
    density: 1,
    minHeight: 0,
    maxAngle: 90,
    scale: 0.25,
  })
  for (const bad of [
    { species: 'Oak' },
    { maxAngle: NaN },
    { density: '1' },
    { extra: false },
    'Mixed',
    [],
  ])
    assert.throws(() => rules({ ...source, epiphytes: bad }))
  assert.deepEqual(
    epiphytesFromURL(new URLSearchParams('epiphytes=Guzmania+conifera&epiphyteScale=1.25')),
    p.epiphytes,
  )
  assert.equal(epiphytesFromURL(new URLSearchParams('epiphytes=bad')), undefined)
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(plantProject(p)))).epiphytes, p.epiphytes)
  for (const key of ['geometry', 'leaf']) assert.notEqual(partKey(key, p), partKey(key, plain))
  assert.equal(partKey('bark', p), partKey('bark', plain))
  const plan = planForest(
    {},
    { species: [source.species, 'Ball Moss'], count: 15, variants: 1, epiphytes: p.epiphytes },
  )
  const host = plan.models.find((m) => m.species === source.species)
  assert.deepEqual(host.epiphytes, p.epiphytes)
  assert.ok(!plan.models.find((m) => m.species === 'Ball Moss').epiphytes)
  const tree = createForestModel(host, { detail: 0.12, resolution: 128 })
  assert.ok(crown(tree).attributes.uv.array.some((v, i) => i % 2 === 1 && v > 0.887))
  tree.dispose()
  const forest = readProject({
    kind: 'treegen-forest',
    version: 1,
    config: plan.config,
    plantKind: '',
    tags: [],
    species: [source.species],
    preset: 'game',
  })
  assert.deepEqual(forest.config.epiphytes, p.epiphytes)
})
test('mounts use real limb surfaces, stay stable as density increases and leave host leaf transforms intact', () => {
  const host = createTree(source),
    t = createTree(attached)
  assert.equal(t.stats.leaves, host.stats.leaves)
  assert.deepEqual(crown(t).leafFrames, crown(host).leafFrames)
  assert.deepEqual(
    t.children[0].geometry.attributes.position.array,
    host.children[0].geometry.attributes.position.array,
  )
  assert.deepEqual(
    crown(t).attributes.position.array.slice(0, 3 * crown(t).userData.hostVertices),
    crown(host).attributes.position.array,
  )
  const sites = mounts(t)
  assert.equal(sites.length, 6)
  for (const s of sites) {
    assert.ok(s.root[1] >= 0.2 * t.recipe.height && s.angle <= 56)
    assert.deepEqual(s.root, mountPoint(t.children[0].geometry.attributes.position, s).toArray())
    assert.equal(s.species, attached.epiphytes.species)
    assert.ok(s.end > s.first)
    assert.ok(
      crown(t)
        .attributes.wind.array.subarray(4 * s.first, 4 * s.end)
        .some((v, i) => i % 4 === 0 && v === 255),
    )
  }
  for (const [opts, n] of [
    [{ density: 0.25 }, 3],
    [{ density: 0 }, 0],
    [{ minHeight: 1 }, 0],
    [{ maxAngle: 0 }, 0],
  ]) {
    const next = createTree({ ...source, epiphytes: { ...attached.epiphytes, ...opts } })
    assert.deepEqual(mounts(next), sites.slice(0, n))
    next.dispose()
  }
  const recipe = rules(attached)
  const { data, buffers } = prepare('geometry', recipe)
  const copy = hydrate('geometry', recipe, structuredClone(data, { transfer: buffers }))
  assert.deepEqual(copy.foliage.userData.epiphytes, sites)
  assert.deepEqual(copy.foliage.lodGrids, crown(t).lodGrids)
  copy.wood.dispose()
  copy.foliage.dispose()
  t.dispose()
  host.dispose()
})
test('adding surface root forks keeps mixed epiphytes on the same branches', () => {
  const a = createTree({ ...source, epiphytes: true })
  const b = createTree({ ...source, epiphytes: true, surfaceRoots: 0.8 })
  assert.ok(mounts(a).length > 0)
  assert.ok(b.stats.triangles > a.stats.triangles)
  const plants = (t) => mounts(t).map(({ root, species, height }) => [root, species, height])
  assert.deepEqual(plants(a), plants(b))
  for (const attr of ['position', 'normal', 'color', 'wind'])
    assert.deepEqual(crown(a).attributes[attr].array, crown(b).attributes[attr].array, attr)
  a.dispose()
  b.dispose()
})

test('each mount has a branch contact, preserves its habit and moves only flexible surfaces', () => {
  for (const species of attachmentSpecies) {
    const t = createTree({ ...source, epiphytes: { species, density: 1 / 12 } })
    const sites = mounts(t)
    assert.equal(sites.length, 1, species)
    const [s] = sites
    assert.equal(s.species, species)
    const { position, wind } = crown(t).attributes
    const flutter = wind.array.subarray(4 * s.first, 4 * s.end)
    assert.equal(
      flutter.some((v, i) => i % 4 === 0 && v === 255),
      species !== 'Cushion Moss',
      species,
    )
    let contact = Infinity,
      bottom = Infinity,
      top = -Infinity
    for (let i = s.first; i < s.end; i++) {
      const x = position.getX(i) - s.root[0]
      const y = position.getY(i) - s.root[1]
      const z = position.getZ(i) - s.root[2]
      contact = Math.min(contact, Math.hypot(x, y, z))
      bottom = Math.min(bottom, y)
      top = Math.max(top, y)
    }
    assert.ok(contact < 0.12 * s.height, species)
    if (species === 'Spanish Moss') assert.ok(bottom < -0.95 * s.height && top < 0.01 * s.height)
    const lod = createMeshLOD(t, 0.028)
    const reduced = crown(lod)
    assert.ok(reduced.attributes.position.array.every(Number.isFinite), species)
    assert.ok(
      reduced.index.array.every((i) => i < reduced.attributes.position.count),
      species,
    )
    assert.ok(
      reduced.attributes.uv.array.some((v, i) => i % 2 && v > 0.887),
      species,
    )
    lod.dispose()
    t.dispose()
  }
})
test('attached patches survive close-up flowers, game and mobile LODs, rig weights and engine packing', () => {
  const t = createTree({
    ...attached,
    species: 'Red Cinchona',
    detail: 'closeup',
    epiphytes: { species: 'Mixed', density: 0.417 },
  })
  assert.equal(mounts(t).length, 5)
  assert.ok(mounts(t).every((s) => attachmentSpecies.includes(s.species)))
  for (const profile of ['game', 'mobile']) {
    for (const { factor, triangles } of planTreeLODs(t, { count: 3, system: 'none', profile }).levels) {
      const lod = createMeshLOD(t, factor)
      const g = crown(lod)
      assert.equal(lod.stats.triangles, triangles)
      assert.ok(g.attributes.position.array.every(Number.isFinite))
      assert.ok(g.index.array.every((x) => x < g.attributes.position.count))
      assert.ok(g.attributes.uv.array.some((v, i) => i % 2 && v > 0.887))
      lod.dispose()
    }
  }
  const rig = createTreeRig(t, { profile: 'mobile' })
  const { skinWeight, uv } = rig.children.find((m) => m.name === 'leaf').geometry.attributes
  let bound = 0
  for (let i = 0; i < uv.count; i++)
    if (uv.getY(i) > 0.887) {
      bound++
      assert.ok(
        Math.abs(skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i) - 1) <
          1e-5,
      )
    }
  assert.ok(bound > 0)
  rig.dispose()
  const bytes = Buffer.from(
    enginePack(t, { profile: 'game', count: 3, system: 'none', collision: 'none' }, { strength: 0.48 }),
  )
  const pack = JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4)))
  assert.deepEqual(pack.recipe.epiphytes, t.recipe.epiphytes)
  assert.equal(pack.levels.length, 3)
  assert.equal(pack.materials.length, 2)
  t.dispose()
})
