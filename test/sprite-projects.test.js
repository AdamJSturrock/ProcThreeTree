import { test } from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { spriteProjects } from '../scripts/sprite-projects.js'

const files = spriteProjects()
function dimensions(png) {
  assert.equal(png.toString('ascii', 1, 4), 'PNG')
  return [png.readUInt32BE(16), png.readUInt32BE(20)]
}

test('GDevelop and Construct play the same 16 images at a fixed root for two seconds', () => {
  const c3 = unzipSync(files['Construct/TreeGen.c3p'])
  const tree = JSON.parse(Buffer.from(c3['objectTypes/RiverRedGum.json']))
  const loop = tree.animations.items.find((a) => a.name === 'Sway')
  const gd = JSON.parse(files['GDevelop/game.json'])
  const sprite = gd.layouts[0].objects.find((o) => o.name === 'Sway')
  const animation = sprite.animations[0].directions[0]
  assert.equal(loop.frames.length, 16)
  assert.equal(animation.sprites.length, 16)
  assert.ok(loop.isLooping && animation.looping)
  assert.equal(loop.speed, 8)
  assert.equal(animation.timeBetweenFrames, 1 / loop.speed)
  for (const [index, frame] of loop.frames.entries()) {
    const tag = String(index).padStart(3, '0')
    const gdFrame = animation.sprites[index]
    const resource = gd.resources.resources.find((r) => r.name === gdFrame.image)
    assert.equal(resource.file, 'frames/frame_' + tag + '.png')
    const png = files['GDevelop/' + resource.file]
    assert.deepEqual(dimensions(png), [256, 256])
    assert.ok(png.equals(c3['images/riverredgum-sway-' + tag + '.png']))
    assert.deepEqual([gdFrame.originPoint.x, gdFrame.originPoint.y], [149, 213])
    assert.deepEqual([frame.originX * frame.width, frame.originY * frame.height], [149, 213])
  }
})

test('GameMaker includes both the raw strip and all editable frames', () => {
  const path = 'GameMaker/sprites/Sprite1/'
  const sprite = JSON.parse(files[path + 'Sprite1.yy'].toString().replace(/,\s*([}\]])/g, '$1'))
  const { xorigin, yorigin, playbackSpeed } = sprite.sequence
  assert.deepEqual([xorigin, yorigin, playbackSpeed], [149, 213, 8])
  assert.equal(sprite.frames.length, 16)
  assert.deepEqual(dimensions(files['GameMaker/datafiles/river_red_gum_42_strip16.png']), [4096, 256])
  for (const { name } of sprite.frames) {
    assert.deepEqual(dimensions(files[path + name + '.png']), [256, 256])
    assert.ok(files[path + 'layers/' + name + '/' + sprite.layers[0].name + '.png'])
  }
})

test('MZ ships a map and a character PNG with a still event and two stepping events', () => {
  const root = 'RPG Maker MZ/'
  const map = JSON.parse(files[root + 'data/Map001.json'])
  assert.equal(Object.keys(files).filter((path) => path.startsWith(root)).length, 2)
  assert.equal(map.data.length, 6 * map.width * map.height)
  const pages = map.events.slice(1).map((event) => event.pages[0])
  assert.deepEqual(
    pages.map((p) => p.stepAnime),
    [false, true, true],
  )
  assert.deepEqual(
    pages.map((p) => p.moveSpeed),
    [3, 3, 5],
  )
  for (const { image, directionFix } of pages) {
    assert.ok(directionFix)
    assert.equal(image.pattern, 1)
    assert.equal(image.characterName, '!$english-oak-42')
    assert.deepEqual(
      dimensions(files[root + 'img/characters/' + image.characterName + '.png']),
      [432, 768],
    )
  }
})
