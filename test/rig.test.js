import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Vector3 } from 'three'
import {
  createTree,
  createTreeRig,
  createWindClip,
  createSkinnedInstances,
  ThreeJSTreeGen,
  rules,
} from '../src/index.js'
import { prepare, hydrate } from '../editor/parts.js'
import { gltfGeometry, skinGeometry } from '../editor/model-export.js'

const oak = { species: 'English Oak', resolution: 128, branches: 8, forks: 3 }

test('glTF bounds bright and negative tints without modifying the editor or OBJ source', () => {
  for (const detail of ['balanced', 'closeup']) {
    const tree = createTree({ ...oak, species: 'Norway Spruce', detail })
    for (const { geometry } of tree.children) {
      const id = geometry.index.getX(0)
      const source = geometry.attributes.color
      source.setXYZ(id, -0.2, 0.5, 1.25)
      const before = source.array.slice()
      const g = gltfGeometry(geometry)
      const color = g.attributes.color
      assert.ok(color.array.every((x) => x >= 0 && x <= 1))
      assert.deepEqual(new Vector3().fromBufferAttribute(color, g.index.getX(0)).toArray(), [0, 0.5, 1])
      assert.deepEqual(source.array, before)
      assert.equal(g.index.count, geometry.index.count)
      g.dispose()
    }
    tree.dispose()
  }
})

function validate(rig) {
  const { bones } = rig.skeleton
  assert.equal(new Set(bones.map((b) => b.name)).size, bones.length)
  assert.ok(
    bones.every((bone, i) => (i === 0 ? bone.parent === rig : bones.slice(0, i).includes(bone.parent))),
  )
  for (const mesh of rig.children.filter((m) => m.isMesh)) {
    assert.ok(mesh.isSkinnedMesh)
    assert.equal(mesh.skeleton, rig.skeleton)
    const { skinWeight: w, skinIndex: index, position } = mesh.geometry.attributes
    assert.equal(w.count, position.count)
    assert.equal(index.count, position.count)
    assert.ok(index.array instanceof Uint16Array)
    assert.ok(w.array.every((n) => n >= 0 && n <= 1))
    assert.ok(index.array.every((id) => id < bones.length))
    for (let i = 0; i < w.count; i++) {
      const sum = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)
      assert.ok(Math.abs(sum - 1) < 1e-6)
    }
    const point = new Vector3()
    for (let i = 0; i < position.count; i += 197) {
      point.fromBufferAttribute(position, i)
      assert.ok(mesh.applyBoneTransform(i, point.clone()).distanceTo(point) < 1e-5)
    }
  }
}
test('worker transfer preserves the growth hierarchy, rooted trunk and close-up attachments across LODs', () => {
  const recipe = rules({ ...oak, species: 'Apple Tree', detail: 'closeup' })
  const { data, buffers } = prepare('geometry', recipe)
  const geometry = hydrate('geometry', recipe, structuredClone(data, { transfer: buffers }))
  const tree = new ThreeJSTreeGen(recipe, { geometry })
  const full = createTreeRig(tree)
  const { bones } = full.skeleton
  assert.equal(bones.length, 64)
  assert.ok(bones.some((b) => b.name.startsWith('Branch') && b.parent.name.startsWith('Branch')))
  assert.ok(bones.some((b) => b.children.length >= 2))
  const bark = full.getObjectByName('bark').geometry
  assert.equal(bark.attributes.skinIndex.getX(0), 0)
  assert.equal(bark.attributes.skinWeight.getX(0), 1)
  const { rigDetails: regions, userData } = geometry.foliage
  const leaf = full.getObjectByName('leaf').geometry
  assert.ok(userData.organCount > 0 && regions.length > 0)
  for (const key of ['skinIndex', 'skinWeight']) {
    const values = leaf.attributes[key].array
    for (let i = 0; i < regions.length; i += 2) {
      const start = regions[i] * 4
      const card = regions[i + 1] * userData.bladeStride * 4
      assert.deepEqual(values.subarray(start, start + 4), values.subarray(card, card + 4))
    }
  }
  validate(full)
  for (const profile of ['game', 'mobile']) {
    const rig = createTreeRig(tree, { profile })
    validate(rig)
    assert.ok(rig.stats.triangles < full.stats.triangles)
    assert.deepEqual(rig.skeleton.boneInverses, full.skeleton.boneInverses)
    rig.dispose()
  }
  const compact = skinGeometry(leaf)
  assert.ok(compact.attributes.position.count < leaf.attributes.position.count)
  assert.ok(compact.attributes.tangent.array.every(Number.isFinite))
  assert.notEqual(compact.attributes.normal, geometry.foliage.attributes.normal)
  compact.dispose()
  full.dispose()
  for (const mesh of tree.children) {
    assert.equal(mesh.geometry.attributes.skinIndex, undefined)
    assert.equal(mesh.geometry.attributes.skinWeight, undefined)
    assert.equal(mesh.geometry.attributes.tangent, undefined)
  }
  tree.dispose()
})

test('winter, shrubs, stem patches, rigid assets and invalid budgets', () => {
  const bare = createTree({ ...oak, habit: 'winter' })
  const rig = createTreeRig(bare, { maxBones: 16, profile: 'mobile' })
  assert.equal(rig.skeleton.bones.length, 16)
  assert.equal(rig.children.filter((m) => m.isSkinnedMesh).length, 1)
  validate(rig)
  for (const maxBones of [7, 257, 16.5])
    assert.throws(() => createTreeRig(bare, { maxBones }), RangeError)
  rig.dispose()
  bare.dispose()
  for (const species of ['Common Hazel', 'Wood Millet', 'Yellow Flag Iris', 'Moso Bamboo']) {
    const tree = createTree({ species, resolution: 128, detail: 'closeup' })
    const rig = createTreeRig(tree, { maxBones: 32 })
    validate(rig)
    assert.equal(rig.skeleton.bones.length, species === 'Common Hazel' ? 32 : 6, species)
    if (species === 'Wood Millet') {
      const { geometry } = rig.getObjectByName('leaf')
      assert.equal(rig.stats.triangles, tree.stats.triangles * 5)
      assert.equal(new Set(geometry.attributes.skinIndex.array).size, 6)
    }
    assert.ok(rig.children.at(-1).geometry.attributes.skinIndex.array.some((i) => i > 0))
    rig.dispose()
    tree.dispose()
  }
  const stone = createTree({ species: 'River Basalt', resolution: 128 })
  assert.throws(() => createTreeRig(stone), /flexible plant/)
  stone.dispose()
})

test('looping clip and GPU instance palette keep impulses local with transformed instances and parents', () => {
  const tree = createTree(oak),
    rig = createTreeRig(tree, { maxBones: 32, profile: 'game' })
  const opts = { speed: 2, direction: 65 }
  const clip = createWindClip(rig, opts)
  assert.equal(clip.duration, 3)
  for (const { values } of clip.tracks) assert.deepEqual(values.subarray(0, 4), values.subarray(-4))
  const batch = createSkinnedInstances(rig, [new Matrix4(), new Matrix4()])
  const data = batch.boneTexture.image.data
  const stride = 32 * 16
  assert.equal(data.length, stride * 2)
  assert.ok(
    batch.children.every(
      (m) => m.isInstancedMesh && m.count === 2 && m.geometry === rig.getObjectByName(m.name).geometry,
    ),
  )
  batch.updateWind(0.4, 0.7, opts)
  assert.notDeepEqual(data.subarray(0, stride), data.subarray(stride))
  const pose = data.slice()
  batch.updateWind(3.4, 0.7, opts)
  assert.ok(data.every((v, i) => Math.abs(v - pose[i]) < 1e-5))
  batch.position.set(50, 0, -20)
  batch.setMatrixAt(
    1,
    new Matrix4()
      .makeRotationY(Math.PI / 2)
      .scale(new Vector3(2, 2, 2))
      .setPosition(-8, 1, 0),
  )
  batch.updateWind(4, 0)
  const base = data.slice()
  const start = new Vector3(),
    end = new Vector3(),
    force = new Vector3(0, 0, 1)
  batch.getSegmentAt(1, 4, start, end)
  assert.ok(Math.abs(end.x - 42) < 3)
  assert.equal(batch.push(0, end, force, 0.1), 0)
  assert.ok(batch.push(1, end, force, 0.1) > 0)
  batch.updateWind(4, 0)
  assert.deepEqual(data.subarray(0, stride + 16), base.subarray(0, stride + 16))
  assert.notDeepEqual(data.subarray(stride), base.subarray(stride))
  batch.updateWind(6, 0)
  assert.deepEqual(data, base)
  assert.throws(() => batch.push(2, end, force, 1), RangeError)
  assert.throws(() => batch.updateWind(0, -1), RangeError)
  assert.throws(() => createSkinnedInstances(rig, []), RangeError)
  batch.dispose()
  rig.dispose()
  tree.dispose()
})
