import test from 'node:test'
import assert from 'node:assert/strict'
import { grow } from '../src/index.js'
import { buildBVH, traceInput } from '../editor/trace/bvh.js'

test('path tracer uploads complete, bounded BVH leaves for cutouts, collars and bare wood', () => {
  for (const density of [0, 0.36]) {
    const { wood, foliage } = grow({ branches: 6, forks: 3, density })
    const input = traceInput({ children: [{ geometry: wood }, { geometry: foliage }] })
    const { nodeCount, boxes, faces, attributes, bark, vertices } = buildBVH(input)
    const count = (wood.index.count + foliage.index.count) / 3
    assert.equal(bark, wood.attributes.position.count)
    assert.equal(vertices, bark + foliage.attributes.position.count)
    for (const buffer of [boxes, faces, attributes]) {
      assert.equal(buffer.length % 8192, 0)
      assert.ok(buffer.every(Number.isFinite))
    }
    assert.equal(boxes[3], nodeCount)
    let next = 0
    for (let i = 0; i < nodeCount; i++) {
      const offset = i * 8,
        escape = boxes[offset + 3],
        header = boxes[offset + 7]
      assert.ok(escape > i && escape <= nodeCount)
      if (!header) {
        assert.ok(escape >= i + 3)
        const right = boxes[offset + 11]
        assert.equal(boxes[right * 8 + 3], escape)
        continue
      }
      assert.equal(escape, i + 1)
      assert.equal(header >> 3, next)
      const end = next + (header & 7)
      for (; next < end; next++)
        for (let j = next * 12; j < (next + 1) * 12; j += 4) {
          const id = faces[j + 3]
          assert.ok(id >= 0 && id < vertices)
          const source = input[Number(id >= bark)],
            local = id >= bark ? id - bark : id
          for (let a = 0; a < 3; a++) {
            assert.equal(faces[j + a], source.position[local * 3 + a])
            assert.ok(faces[j + a] >= boxes[offset + a] && faces[j + a] <= boxes[offset + 4 + a])
          }
          assert.equal(attributes[id * 8], source.uv[local * 2])
          assert.equal(attributes[id * 8 + 7], source.joint?.[local * 3 + 2] ?? 0)
        }
    }
    assert.equal(next, count)
    assert.deepEqual(faces, buildBVH(input).faces)
  }
})
