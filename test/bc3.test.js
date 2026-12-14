import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { bc3ByteLength, encodeBC3, decodeBC3, loadAtlas } from '../src/index.js'

test('BC3 encodes premultiplied colour+alpha at 4x compression and preserves edge alpha', () => {
  const w = 16,
    h = 16
  assert.equal(bc3ByteLength(w, h), (w * h * 4) / 4)
  const rgba = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      // Sharp foliage edge with transparent, partial and opaque pixels in one block
      const a = x < 4 ? 0 : x < 6 ? 110 : x < 8 ? 190 : 255
      rgba[i] = Math.round((70 + y * 5) * (a / 255))
      rgba[i + 1] = Math.round((140 + x * 4) * (a / 255))
      rgba[i + 2] = Math.round((50 + y * 3) * (a / 255))
      rgba[i + 3] = a
    }
  }
  const blocks = encodeBC3(rgba, w, h, { premultiplied: true })
  assert.equal(blocks.byteLength, rgba.byteLength / 4)
  const decoded = decodeBC3(blocks, w, h)
  let errRGB = 0,
    errA = 0
  for (let i = 0; i < rgba.length; i += 4) {
    // Clear and opaque texels remain exact with 6-step BC3 alpha
    if (rgba[i + 3] === 0) assert.equal(decoded[i + 3], 0)
    if (rgba[i + 3] === 255) assert.equal(decoded[i + 3], 255)
    errRGB +=
      Math.abs(rgba[i] - decoded[i]) +
      Math.abs(rgba[i + 1] - decoded[i + 1]) +
      Math.abs(rgba[i + 2] - decoded[i + 2])
    errA += Math.abs(rgba[i + 3] - decoded[i + 3])
  }
  const maeRGB = errRGB / (w * h * 3)
  const maeA = errA / (w * h)
  assert.ok(maeRGB < 3.5, `BC3 RGB MAE too high: ${maeRGB}`)
  assert.ok(maeA < 2.0, `BC3 alpha MAE too high: ${maeA}`)
  assert.throws(() => encodeBC3(new Uint8Array(10), 4, 4))
  assert.throws(() => bc3ByteLength(0, 4))
})

test('loadAtlas accepts BC3-compressed colour buffers alongside RGBA8 surface maps', () => {
  const grid = 3,
    tile = 32,
    size = grid * tile
  const colour = new Uint8Array(bc3ByteLength(size, size))
  const surface = new Uint8Array(size * size * 4)
  const atlas = loadAtlas(
    { version: 1, system: 'depth', grid, tile, radius: 10, center: [0, 5, 0], colourFormat: 'bc3' },
    colour,
    surface,
  )
  assert.equal(atlas.colourFormat, 'bc3')
  assert.equal(atlas.target.textures[0].isCompressedTexture, true)
  assert.equal(atlas.target.textures[0].format, T.RGBA_S3TC_DXT5_Format)
  assert.equal(atlas.bytes, colour.byteLength + surface.byteLength)
  assert.throws(() =>
    loadAtlas(
      { version: 1, system: 'depth', grid, tile, radius: 10, center: [0, 5, 0], colourFormat: 'bc3' },
      new Uint8Array(16),
      surface,
    ),
  )
  atlas.dispose()
})
