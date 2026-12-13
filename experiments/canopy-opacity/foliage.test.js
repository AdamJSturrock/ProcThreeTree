import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createTree } from '../../src/tree.js'
import { canopy } from './foliage.js'

test('opacity scales the entire leaf pass and leaves the wood alone', () => {
  const tree = createTree({ species: 'Blue Spruce', resolution: 128 })
  const leaf = tree.getObjectByName('leaf')
  const wood = tree.getObjectByName('bark')
  const source = leaf.material
  const geometry = leaf.geometry
  const bark = wood.material
  const camera = new T.PerspectiveCamera()
  const effect = canopy(tree)
  for (const value of [0.75, 0.5, 0.25, 0.01, 0]) {
    for (const keep of [true, false]) {
      effect.set(value, camera, keep)
      assert.equal(leaf.material.transparent, true)
      assert.equal(leaf.material.opacity, value)
      assert.equal(leaf.material.alphaTest, keep ? source.alphaTest * value : 0)
      assert.equal(leaf.material.map, source.map)
      assert.equal(leaf.material.depthWrite, false)
      assert.equal(leaf.material.forceSinglePass, true)
      assert.equal(leaf.visible, value > 0)
      assert.equal(wood.material, bark)
      assert.equal(wood.material.opacity, 1)
      assert.equal(wood.material.transparent, false)
      assert.equal(wood.visible, true)
    }
  }
  effect.set(1, camera, true)
  assert.equal(leaf.material, source)
  assert.equal(leaf.geometry, geometry)
  assert.equal(leaf.visible, true)
  assert.equal(source.alphaTest, 0.43)
  assert.equal(source.transparent, false)
  effect.dispose()
  tree.dispose()
})

test('sorting reverses with the view and never changes the export geometry', () => {
  const tree = new T.Group()
  const geometry = new T.BufferGeometry()
  const points = [-1, -4, -2].flatMap((z) => [0, 0, z, 1, 0, z, 0, 1, z])
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const original = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  geometry.setIndex(original)
  const leaf = new T.Mesh(geometry, new T.MeshStandardMaterial({ alphaTest: 0.43 }))
  leaf.name = 'leaf'
  tree.add(leaf)
  const camera = new T.PerspectiveCamera()
  const effect = canopy(tree)
  effect.set(0.5, camera)
  assert.deepEqual([...leaf.geometry.index.array], [3, 4, 5, 6, 7, 8, 0, 1, 2])
  camera.position.z = -8
  camera.lookAt(0, 0, 0)
  effect.set(0.5, camera)
  assert.deepEqual([...leaf.geometry.index.array], [0, 1, 2, 6, 7, 8, 3, 4, 5])
  effect.set(0.5)
  assert.equal(leaf.geometry, geometry)
  assert.deepEqual([...geometry.index.array], original)
  effect.dispose()
  leaf.material.dispose()
  geometry.dispose()
})
