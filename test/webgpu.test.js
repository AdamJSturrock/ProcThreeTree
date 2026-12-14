import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { createTree } from '../src/index.js'
import {
  createWebGPUWindUniforms,
  makeDoubleFacedGeometry,
  upgradeTreeToWebGPU,
  createWebGPUForest,
} from '../src/webgpu.js'

test('makeDoubleFacedGeometry doubles vertices with negated back normals and reversed winding', () => {
  const g = new T.PlaneGeometry(2, 2, 1, 1)
  const d = makeDoubleFacedGeometry(g)
  const v = g.attributes.position.count
  const ic = g.index.count
  assert.equal(d.attributes.position.count, v * 2)
  assert.equal(d.index.count, ic * 2)
  assert.equal(d.attributes.normal.getZ(0), -d.attributes.normal.getZ(v))
  assert.equal(d.index.getX(ic), g.index.getX(0) + v)
  assert.equal(d.index.getX(ic + 1), g.index.getX(2) + v)
  assert.equal(d.index.getX(ic + 2), g.index.getX(1) + v)
  g.dispose()
  d.dispose()
})

test('upgradeTreeToWebGPU produces MeshletDrawingPipeline-compatible FrontSide NodeMaterials', () => {
  const tree = createTree({ species: 'English Oak', resolution: 128, branches: 5, forks: 2 })
  const leafTrisBefore = tree.children[1].geometry.index.count / 3
  const { wind } = upgradeTreeToWebGPU(tree, { meshlet: true, wind: true })
  assert.ok(wind)
  for (const mesh of tree.children) {
    assert.equal(mesh.material.isNodeMaterial, true)
    assert.equal(mesh.material.side, T.FrontSide)
    assert.equal(mesh.material.vertexColors, false)
    assert.ok(mesh.material.positionNode)
    assert.ok(mesh.material.colorNode)
    assert.equal(mesh.customDepthMaterial, undefined)
  }
  assert.equal(tree.children[1].geometry.index.count / 3, leafTrisBefore * 2)
  tree.updateWind(1.5, 0.8, { direction: 90, speed: 1.2, flutter: 1.1 })
  assert.equal(wind.strength.value, 0.8)
  assert.throws(() => tree.updateWind(1, 5))
  tree.dispose()
})

test('createWebGPUForest builds shared-matrix meshlet-ready instanced batches', () => {
  const forest = createWebGPUForest('boreal', {
    count: 500,
    speciesLimit: 2,
    variants: 1,
    resolution: 128,
    detail: 0.05,
    meshlet: true,
  })
  assert.equal(forest.stats.trees, 500)
  assert.ok(forest.batches.length >= 1)
  for (const batch of forest.batches) {
    assert.equal(batch.draws.length, 2)
    assert.equal(batch.draws[0].instanceMatrix, batch.draws[1].instanceMatrix)
    for (const mesh of batch.draws) {
      assert.equal(mesh.material.isNodeMaterial, true)
      assert.equal(mesh.material.side, T.FrontSide)
      assert.equal(mesh.material.vertexColors, false)
    }
  }
  forest.updateWind(2.0, 0.6, { direction: 45 })
  forest.dispose()
})
