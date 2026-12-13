import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inflateSync } from 'node:zlib'
import { createTree, createMeshLOD } from '../src/index.js'
import { enginePack, ptt } from '../editor/engine-pack.js'
import { visibleGeometry } from '../editor/model-export.js'

function decode(bytes, magic) {
  const buffer = Buffer.from(bytes)
  assert.equal(buffer.toString('ascii', 0, 4), magic)
  const end = buffer.readUInt32LE(4) + 8
  const header = JSON.parse(buffer.subarray(8, end))
  const raw = buffer.subarray(end)
  const data = magic === 'PTT1' ? inflateSync(raw) : raw
  let offset = 0
  function read(n) {
    const chunk = data.subarray(offset, offset + n)
    assert.equal(chunk.length, n)
    offset += n
    return chunk
  }
  return { header, read, done: () => assert.equal(offset, data.length) }
}
function checkMaps(maps, material, read) {
  assert.equal(maps.length, 3)
  const textures = [material.map, material.normalMap, material.roughnessMap]
  for (const [j, meta] of maps.entries()) {
    const { width, height, data } = textures[j].image
    assert.deepEqual(Array.isArray(meta) ? meta : [meta.width, meta.height], [width, height])
    assert.ok(read(width * height * 4).equals(data))
  }
}
function checkMesh(meta, mesh, read, wind) {
  const geometry = visibleGeometry(mesh.geometry)
  assert.equal(meta.name, mesh.name)
  assert.equal(meta.n, geometry.attributes.position.count)
  assert.equal(meta.i, geometry.index.count)
  for (const key of ['position', 'normal', 'color', 'uv']) {
    const a = geometry.attributes[key].array
    assert.ok(read(a.byteLength).equals(Buffer.from(a.buffer, a.byteOffset, a.byteLength)))
  }
  if (wind)
    assert.ok(read(4 * meta.n).equals(geometry.attributes.wind?.array ?? Buffer.alloc(4 * meta.n)))
  const indices = new Uint32Array(geometry.index.array)
  assert.ok(read(4 * meta.i).equals(Buffer.from(indices.buffer)))
}
test('Engine bundle shares maps across generated LODs and retains wind and capsule data', () => {
  const tree = createTree({
    species: 'English Oak',
    seed: 413,
    resolution: 128,
    height: 9.3,
    radius: 0.33,
  })
  const opts = { profile: 'mobile', count: 3, system: 'none', collision: 'branches' }
  for (const nanite of [false, true]) {
    const {
      header: h,
      read,
      done,
    } = decode(enginePack(tree, { ...opts, nanite }, { strength: 0, flutterHz: 3 }), 'TGE1')
    assert.equal(h.nanite, nanite)
    assert.equal(h.wind.strength, 0)
    assert.equal(h.wind.flutterHz, 3)
    assert.equal(h.capsules.length, 22)
    assert.equal(h.materials.length, 2)
    for (const m of h.materials) checkMaps(m.maps, tree.getObjectByName(m.name).material, read)
    assert.deepEqual(
      h.levels.map((l) => l.parts.reduce((n, p) => n + p.i / 3, 0)),
      nanite ? [216384] : [11496, 6166, 3700],
    )
    assert.equal(h.levels[0].below, 1)
    for (const [index, l] of h.levels.entries()) {
      if (index > 0) assert.ok(l.below < h.levels[index - 1].below)
      for (const p of l.parts) {
        if (nanite) checkMesh(p, tree.getObjectByName(p.name), read, true)
        else {
          read(44 * p.n)
          const wind = read(4 * p.n)
          if (p.name === 'leaf') assert.ok(wind.includes(255))
          read(p.i * 4)
        }
      }
    }
    done()
  }
  tree.dispose()
})
test('PTT1 has interleaved parts and six original maps with no extra data', () => {
  const tree = createTree({ species: 'English Oak', seed: 413, resolution: 128 })
  const model = createMeshLOD(tree, 0.028)
  const { header, read, done } = decode(ptt(model, 'mobile'), 'PTT1')
  assert.equal(header.profile, 'mobile')
  assert.equal(header.parts.length, 2)
  for (const p of header.parts) {
    const mesh = model.getObjectByName(p.name)
    checkMesh(p, mesh, read, false)
    checkMaps(p.maps, mesh.material, read)
  }
  done()
  model.dispose()
  tree.dispose()
})
test('Single-material engine files omit empty parts and disable wind on stone', () => {
  for (const [species, part] of [
    ['Wood Millet', 'leaf'],
    ['Red Sandstone', 'bark'],
  ]) {
    const tree = createTree({ species, resolution: 128 })
    const { header, read, done } = decode(
      enginePack(tree, { profile: 'full', count: 1, system: 'none' }),
      'TGE1',
    )
    assert.deepEqual(
      header.materials.map((m) => m.name),
      [part],
    )
    assert.equal(header.wind.rigid, part === 'bark')
    const mesh = tree.getObjectByName(part)
    checkMaps(header.materials[0].maps, mesh.material, read)
    checkMesh(header.levels[0].parts[0], mesh, read, true)
    done()
    tree.dispose()
  }
})
