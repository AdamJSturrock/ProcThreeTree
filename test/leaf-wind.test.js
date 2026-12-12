import test from 'node:test'
import assert from 'node:assert/strict'
import { createTree, createMeshLOD, createTreeRig } from '../src/index.js'
import { visibleGeometry } from '../editor/model-export.js'

test('leaf anchors, tips and phase survive curve refinement, LOD, rebuilds, skinning and export', () => {
  for (const detail of ['balanced', 'closeup']) {
    const tree = createTree({ species: 'English Oak', detail, resolution: 128, branches: 6, forks: 3 })
    const leaf = tree.children[1]
    const g = leaf.geometry,
      a = g.attributes.wind
    const stride = g.userData.bladeStride ?? a.count / tree.stats.leaves
    assert.equal(a.normalized, true)
    assert.equal(a.itemSize, 4)
    assert.equal(a.count, g.attributes.position.count)
    assert.equal(a.getX(1), 0)
    assert.equal(a.getX(stride - 2), 1)
    assert.equal(a.getY(0), a.getY(stride - 1))
    assert.notEqual(a.getY(0), a.getY(stride))
    assert.ok(visibleGeometry(g).attributes.wind.array.some((x) => x > 0))
    const low = createMeshLOD(tree, 0.2)
    assert.ok(low.children[1].geometry.attributes.wind.normalized)
    assert.equal(low.children[1].customDepthMaterial, leaf.customDepthMaterial)
    const rig = createTreeRig(tree, { profile: 'mobile', maxBones: 24 })
    assert.ok(rig.children.some((mesh) => mesh.geometry?.attributes.wind))
    tree.updateWind(10, 1, { flutter: 2, direction: 120 })
    assert.throws(() => tree.updateWind(2, 1, { flutter: NaN }))
    tree.updateWind(0, 0)
    rig.dispose()
    low.dispose()
    tree.rebuildGeometry({ branches: 8 })
    assert.ok(leaf.geometry.attributes.wind.count > 0)
    tree.dispose()
  }
})
