import test from 'node:test'
import assert from 'node:assert/strict'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { createMeshLOD, createTree } from '../src/index.js'
import { objMesh } from '../editor/export.js'

test('standalone Wavefront is self-contained, with original vertex tint, UVs and normals', () => {
  for (const species of ['English Oak', 'Red Sandstone', 'Wood Millet']) {
    const tree = createTree({ species, resolution: 128 })
    const model = createMeshLOD(tree, 0.028)
    const text = new TextDecoder().decode(objMesh(model))
    assert.doesNotMatch(text, /^(mtllib|usemtl) |NaN|Infinity/m)
    const loaded = new OBJLoader().parse(text)
    const parts = model.children.filter((m) => m.geometry.index.count)
    assert.equal(loaded.children.length, parts.length)
    loaded.children.forEach(({ name, geometry: g }, i) => {
      const source = parts[i].geometry
      assert.equal(name, parts[i].name)
      for (const attr of ['position', 'color', 'normal', 'uv']) {
        assert.equal(g.attributes[attr].count, source.index.count)
        const a = g.attributes[attr],
          b = source.attributes[attr]
        assert.ok(Math.abs(a.getX(0) - b.getX(source.index.getX(0))) < 0.0001)
      }
    })
    assert.match(new TextDecoder().decode(objMesh(model, true)), /^mtllib tree.mtl\n[\s\S]*usemtl /)
    model.dispose()
    tree.dispose()
  }
})
