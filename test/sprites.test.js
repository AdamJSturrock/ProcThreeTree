import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, Vector3, Box3, BufferGeometry, Float32BufferAttribute } from 'three'
import { spriteLayout, fitSprite, aim } from '../editor/sprites/layout.js'
import { resolveColour, resolveMaps } from '../editor/sprites/pixels.js'
import { spriteName, engineFiles } from '../editor/sprites/engines.js'
import { windUniforms } from '../src/wind.js'
import { expandBlocks, stylise } from '../editor/sprites/styles.js'

const base = {
  mode: 'loop',
  frameWidth: 128,
  frameHeight: 128,
  count: 8,
  columns: 0,
  fps: 4,
  azimuth: -10,
  elevation: 21,
  padding: 4,
  wind: { strength: 0, flutter: 1 },
  effects: [[], [], [0, 0, 0]],
}
const points = [
  new Vector3(0, 0, 0),
  new Vector3(-1, 4, -2),
  new Vector3(4, 7, 1),
  new Vector3(2, -0.5, 2),
]
const shape = new BufferGeometry()
shape.setAttribute(
  'position',
  new Float32BufferAttribute(
    points.flatMap((v) => v.toArray()),
    3,
  ),
)
const tree = {
  parameters: { height: 7 },
  bounds: new Box3().setFromPoints(points),
  children: [{ visible: true, geometry: shape }],
}
test('a partial last row, a strip and a loop omit duplicate endpoints', () => {
  const layout = spriteLayout(base)
  assert.deepEqual([layout.columns, layout.rows, layout.width, layout.height], [3, 3, 384, 384])
  assert.equal(layout.frames.at(-1).time, 1.75)
  assert.equal(layout.duration, 2)
  assert.equal(layout.frames[7].x, 128)
  assert.equal(layout.frames[7].y, 256)
  assert.equal(spriteLayout({ ...base, target: 'gamemaker' }).width, 1024)
  assert.equal(spriteLayout({ ...base, columns: 1 }).height, 1024)
  assert.equal(spriteLayout({ ...base, mode: 'sprite' }).frames.length, 1)
  for (const invalid of [
    { frameWidth: 2048, frameHeight: 2048 },
    { columns: 10 },
    { fps: 0 },
    { count: NaN },
    { count: 65 },
    { columns: 8, frameWidth: 2048 },
    { elevation: 91 },
  ]) {
    assert.throws(() => spriteLayout({ ...base, ...invalid }), RangeError)
  }
})
test('trunk stays on the same root pixel and the canopy stays inside every view', () => {
  for (const mode of ['views', 'sprite', 'loop'])
    for (const elevation of [-90, 0, 21, 90]) {
      const options = { ...base, mode, elevation }
      const fit = fitSprite(tree, options)
      const camera = new OrthographicCamera()
      const layout = spriteLayout(options)
      if (mode === 'views')
        assert.deepEqual(
          layout.frames.map((f) => f.azimuth),
          [350, 35, 80, 125, 170, 215, 260, 305],
        )
      for (const frame of layout.frames) {
        aim(camera, frame, fit)
        for (const p of points) {
          const v = p.clone().project(camera)
          assert.ok(Math.max(Math.abs(v.x), Math.abs(v.y)) < 0.94 && Math.abs(v.z) < 1)
          if (p === points[0]) {
            assert.ok(Math.abs((v.x + 1) * 64 - fit.pivot.x) < 1e-6)
            assert.ok(Math.abs((1 - v.y) * 64 - fit.pivot.y) < 1e-6)
          }
        }
      }
    }
})
test('RPG Maker MV/MZ event keeps a centred trunk and one stationary facing', () => {
  const opts = { ...base, frameWidth: 144, frameHeight: 144, target: 'rpg', count: 3 }
  const layout = spriteLayout(opts)
  const fit = fitSprite(tree, opts)
  assert.equal(fit.pivot.x, 72)
  assert.equal(layout.width, 432)
  assert.equal(layout.height, 576)
  assert.deepEqual(layout.playback, [1, 2, 1, 0])
  assert.deepEqual(
    layout.frames.map((f) => f.time),
    [0.75, 0, 0.25],
  )
  assert.equal(spriteName('Oak', opts, layout), '!$Oak')
  assert.throws(() => spriteLayout({ ...opts, count: 4 }), RangeError)
  assert.match(engineFiles('!$Oak', opts, layout, fit)['IMPORT.txt'], /img\/characters\/!\$Oak.png/)
})
test('sprite import notes use the actual file, pivot and playback mode', () => {
  function notes(target, mode = 'loop', fps = 8) {
    const options = { ...base, target, mode, fps }
    const layout = spriteLayout(options)
    const name = spriteName('oak-42', options, layout)
    return engineFiles(name, options, layout, { pivot: { x: 73, y: 102 } })['IMPORT.txt']
  }
  assert.match(notes('gamemaker'), /Import and select oak_42_strip8\.png/)
  assert.match(notes('gamemaker'), /Root pixel \(73, 102\)/)
  assert.match(notes('gamemaker', 'views'), /speed to zero/)
  assert.match(notes('sequence'), /Speed to 8.*0\.125 seconds/)
  assert.match(notes('sequence', 'loop', 6), /0\.166667 seconds/)
  for (const mode of ['sprite', 'views']) {
    assert.doesNotMatch(notes('sequence', mode), /enable looping|seconds/i)
    assert.doesNotMatch(notes('gamemaker', mode), /for a loop|frames per second/)
  }
})
test('presets describe exactly the occupied frame rectangles and root', () => {
  const layout = spriteLayout(base),
    fit = fitSprite(tree, base)
  const phaser = engineFiles('oak', { ...base, target: 'phaser' }, layout, fit)
  const { frames } = JSON.parse(phaser['oak.json'])
  assert.equal(Object.keys(frames).length, 8)
  assert.equal(frames.frame_007.frame.y, 256)
  assert.equal(frames.frame_007.pivot.x, fit.pivot.x / 128)
  const godot = engineFiles('oak', { ...base, target: 'godot' }, layout, fit)['oak.tscn']
  assert.equal((godot.match(/region = Rect2/g) ?? []).length, 8)
  assert.ok(godot.includes('autoplay = "default"'))
  assert.equal(spriteName('oak-10', { target: 'gamemaker' }, layout), 'oak_10_strip8')
})
test('linear coverage keeps pale antialiased edges and the image is upright', () => {
  const raw = new Uint8Array(4 * 4 * 4)
  raw.set([255, 255, 255, 255], 48)
  const colour = resolveColour(raw, 2, 2, 2, {})
  assert.deepEqual([...colour.slice(0, 4)], [255, 255, 255, 64])
  assert.equal(colour[11], 0)
  assert.equal(resolveColour(raw, 2, 2, 2, { style: 'pixel' })[3], 0)
  raw.set([255, 255, 255, 255], 52)
  assert.equal(resolveColour(raw, 2, 2, 2, { style: 'pixel' })[3], 255)
  const layer = (value) => {
    const data = new Uint8Array(raw.length)
    data.set(value, 48)
    data.set(value, 52)
    return data
  }
  const maps = resolveMaps(
    raw,
    layer([128, 128, 255, 200]),
    layer([255, 94, 163, 255]),
    layer([0, 0, 0, 45]),
    2,
    2,
    2,
  )
  assert.deepEqual([...maps.albedo.slice(0, 4)], [255, 255, 255, 128])
  assert.deepEqual([...maps.normal.slice(0, 4)], [128, 128, 255, 255])
  assert.deepEqual([...maps.depth.slice(0, 4)], [200, 45, 163, 255])
  assert.deepEqual([...maps.mask.slice(0, 4)], [128, 255, 94, 255])
})
test('loop clocks are opt-in and use wind speed', () => {
  const w = windUniforms()
  w.update(2, 1, { speed: 1.5, loopSeconds: 2 })
  assert.equal(w.clock.value, w.period.value)
  w.update(1)
  assert.equal(w.period.value, 0)
  assert.throws(() => w.update(2, 1, { loopSeconds: -1 }), RangeError)
})

test('rectangular output preserves scale, with correctly oriented Unity and atlas slices', () => {
  const opts = { ...base, frameWidth: 96, frameHeight: 144, columns: 4, target: 'unity', style: 'pixel' }
  const fit = fitSprite(tree, opts)
  const layout = spriteLayout(opts)
  assert.equal(layout.width, 384)
  assert.equal(layout.height, 288)
  assert.equal(layout.frames[4].y, 144)
  const camera = new OrthographicCamera()
  aim(camera, layout.frames[0], fit)
  assert.ok(Math.abs((camera.right - camera.left) / (camera.top - camera.bottom) - 96 / 144) < 1e-6)
  const meta = engineFiles('tree', opts, layout, fit)['tree.png.meta']
  assert.equal(meta.match(/spriteID:/g).length, 8)
  assert.match(meta, /filterMode: 0/)
  assert.ok(meta.includes('pivot: {x: ' + fit.pivot.x / 96 + ', y: ' + (1 - fit.pivot.y / 144) + '}'))
  assert.match(meta, /name: frame_000[\s\S]+?y: 144/)
  assert.match(meta, /name: frame_004[\s\S]+?y: 0/)
})
test('each resize filter resolves to straight alpha with distinct weights and no dark fringe', () => {
  const raw = new Uint8Array(18 * 14 * 4)
  for (let j = 4; j < 11; j++) for (let i = 5; i < 12; i++) raw.set([245, 99, 11, 255], (j * 18 + i) * 4)
  const seen = new Set()
  for (const filter of ['nearest', 'area', 'bilinear', 'bicubic', 'lanczos']) {
    const data = resolveColour(raw, 9, 7, 2, { filter })
    assert.equal(data.length, 9 * 7 * 4)
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3]) assert.deepEqual([...data.slice(i, i + 3)], [245, 99, 11])
    seen.add(data.toString())
  }
  assert.equal(seen.size, 5)
})
test('a pixel palette is fixed across poses and scaling repeats complete pixels', () => {
  const options = { style: 'pixel', palette: 'auto', colours: 8, dither: 35 }
  const input = Uint8Array.from({ length: 32 * 16 * 4 }, (_, i) => (i % 4 === 3 ? 255 : (i * 19) % 253))
  const first = stylise(input, 32, 16, options)
  const palette = options.swatches
  const second = stylise(input.slice().fill(249), 32, 16, options)
  assert.equal(options.swatches, palette)
  assert.equal(palette.length, 8)
  for (let i = 0; i < second.length; i += 4)
    assert.ok(palette.some((p) => p.every((v, c) => v === second[i + c])))
  const enlarged = expandBlocks(first, 32, 16, 4)
  assert.equal(enlarged.length, 128 * 64 * 4)
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 128; x++) {
      const src = ((y >> 2) * 32 + (x >> 2)) * 4
      assert.equal(enlarged[(y * 128 + x) * 4], first[src])
    }
})
