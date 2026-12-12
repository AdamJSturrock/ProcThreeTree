import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Color, Vector3 } from 'three'
import { createTree, createMeshLOD } from '../src/index.js'
import { robloxMesh, studsPerMetre } from '../editor/roblox-mesh.js'
import { robloxBlocks, rbxmx } from '../editor/roblox-blocks.js'

test('Studio export splits dense meshes in studs, sharing materials without editing the source', () => {
  const tree = createTree({ species: 'English Oak', resolution: 128 })
  const base = tree.children[0].geometry
  const sourcePositions = base.attributes.position.array.slice()
  tree.children[0].material.wireframe = true
  const group = robloxMesh(tree, 0.5)
  assert.equal(group.triangles, tree.stats.triangles)
  assert.ok(group.children.length > 2)
  assert.equal(new Set(group.children.map((m) => m.material)).size, 2)
  assert.equal(new Set(group.children.map((m) => m.name)).size, group.children.length)
  const a = new Vector3(),
    b = new Vector3()
  for (const [i, part] of group.children.entries()) {
    const { geometry: g, material } = part
    const { position, normal, uv, color, tangent, joint } = g.attributes
    assert.ok(uv && color && normal && tangent && !joint)
    assert.equal(material.wireframe, false)
    assert.ok(g.index.count > 0 && g.index.count <= 60000)
    assert.ok(g.index.array instanceof Uint16Array)
    assert.equal(new Set(g.index.array).size, position.count)
    assert.ok(g.index.array.every((index) => index < position.count))
    assert.ok(color.array.every((c) => c >= 0 && c <= 1))
    for (let k = 0; k < position.count; k += 19) {
      a.fromBufferAttribute(normal, k)
      b.fromBufferAttribute(tangent, k)
      assert.ok(Math.abs(a.length() - 1) < 0.0001 && Math.abs(b.length() - 1) < 0.0001)
      assert.ok(Math.abs(a.dot(b)) < 0.0002)
    }
    if (!i)
      assert.ok(
        a
          .fromBufferAttribute(position, 0)
          .distanceTo(
            b
              .fromBufferAttribute(base.attributes.position, base.index.getX(0))
              .multiplyScalar(0.5 / 0.28),
          ) < 1e-5,
      )
  }
  group.dispose()
  assert.deepEqual(base.attributes.position.array, sourcePositions)
  assert.ok(tree.children[0].material.wireframe)
  tree.dispose()
})

test('Roblox exports handle rocks, collapsed plant tips, bare trees and low-detail cards', () => {
  for (const options of [
    { species: 'Venus Flytrap' },
    { species: 'English Oak', habit: 'winter' },
    { species: 'River Basalt' },
    { species: 'Maize', detail: 'closeup' },
  ]) {
    const tree = createTree({ ...options, resolution: 128 })
    const source = options.species === 'Maize' ? createMeshLOD(tree, 0.028) : tree
    const model = robloxMesh(source)
    assert.ok(model.triangles > 0 && model.triangles <= source.stats.triangles)
    if (options.species === 'Venus Flytrap') assert.ok(model.triangles < source.stats.triangles)
    if (options.species === 'River Basalt')
      assert.ok(model.children.every((m) => m.name.startsWith('Stone')))
    if (options.habit) assert.ok(model.children.every((m) => m.name.startsWith('Wood')))
    const v = new Vector3()
    for (const mesh of model.children) {
      const { normal, tangent } = mesh.geometry.attributes
      for (let j = 0; j < normal.count; j++) {
        assert.ok(v.fromBufferAttribute(normal, j).lengthSq() > 0.999)
        assert.ok(v.fromBufferAttribute(tangent, j).lengthSq() > 0.999)
      }
    }
    assert.ok(robloxBlocks(source, 12).length)
    model.dispose()
    if (source !== tree) source.dispose()
    tree.dispose()
  }
})

test('Editable Roblox parts preserve masks, scale, colour, pivot and collision flags', () => {
  const tree = createTree({ species: 'Common Reed', resolution: 128 })
  const initial = robloxBlocks(tree, 18)
  const larger = robloxBlocks(tree, 18, 2)
  assert.equal(initial.length, larger.length)
  assert.ok(initial.length > 1)
  const size = tree.bounds.getSize(new Vector3())
  const step = (Math.max(...size) * studsPerMetre) / 18
  const occupied = new Set()
  for (const [i, part] of initial.entries()) {
    const { size, center } = part
    assert.ok(larger[i].size.distanceTo(size.clone().multiplyScalar(2)) < 1e-6)
    assert.ok(larger[i].center.distanceTo(center.clone().multiplyScalar(2)) < 1e-6)
    assert.ok(Math.min(...size) > 0)
    const first = center.clone().addScaledVector(size, -0.5).divideScalar(step).round()
    const count = size.clone().divideScalar(step).round()
    for (let z = 0; z < count.z; z++)
      for (let y = 0; y < count.y; y++)
        for (let x = 0; x < count.x; x++) {
          const key = [x + first.x, y + first.y, z + first.z].join()
          assert.ok(!occupied.has(key))
          occupied.add(key)
        }
  }
  assert.ok(occupied.size > initial.length)
  const name = 'Red & <green>'
  const xml = rbxmx(name, initial)
  assert.ok(xml.includes('Red &amp; &lt;green&gt;'))
  assert.match(xml, /<OptionalCoordinateFrame name="WorldPivotData">/)
  assert.doesNotMatch(xml, /Script|rbxassetid|NaN|Infinity/)
  assert.equal((xml.match(/<Item class="Part"/g) || []).length, initial.length)
  assert.equal(new Set(xml.match(/referent="RBX\d+"/g)).size, initial.length + 1)
  assert.equal(xml.split('<bool name="Anchored">true</bool>').length - 1, initial.length)
  assert.equal(xml.split('<bool name="CanCollide">false</bool>').length - 1, initial.length)
  const red = { ...initial[0], color: new Color(0xff0000).getHex() }
  assert.match(rbxmx(name, [red], true), /<Color3uint8 name="Color3uint8">4294901760</)
  assert.match(rbxmx(name, [red], true), /<bool name="CanCollide">true</)
  tree.maps.leaf.albedo.image.data.fill(0)
  assert.throws(() => robloxBlocks(tree), /No opaque/)
  assert.throws(() => robloxBlocks(tree, 999), /grid/)
  tree.dispose()
})
