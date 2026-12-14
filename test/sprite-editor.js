// Run after npm run build, with CHROME pointing to a Chromium executable.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { delimiter, isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { unzipSync, strFromU8 } from 'fflate'
import { chromium } from 'playwright-core'

const chrome = process.env.CHROME || 'chromium'
const executablePath = isAbsolute(chrome)
  ? chrome
  : process.env.PATH.split(delimiter)
      .map((dir) => join(dir, chrome))
      .find(existsSync)
if (!executablePath) throw Error('Set CHROME to a Chromium executable')
const out = 'dist/test/sprites'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  executablePath,
  args: ['--enable-unsafe-swiftshader', '--use-angle=' + (process.env.SPRITE_ANGLE || 'swiftshader')],
})
const errors = []
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1390, height: 820 },
      isMobile: mobile,
      hasTouch: mobile,
      offline: true,
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(90000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error' || /GL_INVALID|INVALID_OPERATION/.test(m.text()))
        errors.push(m.text().slice(0, 500))
    })
    const click = (id) => page.locator('#' + id).click()
    const fill = (id, value) => page.fill('#sp' + id, String(value))
    const pick = async (id, value) => {
      const idx = await page
        .locator('#sp' + id)
        .evaluate((s, v) => [...s.options].findIndex((o) => o.value === v), String(value))
      assert.ok(idx >= 0, id + ' choice ' + value)
      await page.locator('.choiceFace:has(#sp' + id + ')').click()
      await page.locator('#choiceList [data-index="' + idx + '"]').click()
    }
    const download = async (button) => {
      const [d] = await Promise.all([
        page.waitForEvent('download', { timeout: 90000 }),
        click('sp' + button),
      ])
      const path = out + '/' + d.suggestedFilename()
      await d.saveAs(path)
      await page.waitForFunction(() => document.querySelector('#spStop').hidden)
      return readFileSync(path)
    }
    const pixels = async (data) =>
      page.evaluate(async (base64) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + base64
        await image.decode()
        const canvas = document.createElement('canvas')
        const w = (canvas.width = image.width),
          h = (canvas.height = image.height)
        const ctx = canvas.getContext('2d')
        ctx.drawImage(image, 0, 0)
        return { w, h, data: [...ctx.getImageData(0, 0, w, h).data] }
      }, Buffer.from(data).toString('base64'))
    const model = () =>
      page.evaluate(async () => (await window.treeGenStudio.call('treegen_state')).model)
    const url = pathToFileURL(resolve('dist/TreeGen.html')).href
    await page.goto(url + '?species=English+Oak&seed=42')
    await page.waitForFunction(() => window.treeGenStudio && document.querySelector('#busy').hidden)
    const before = await model()
    if (!mobile) {
      await click('effects')
      await page.click('[data-effect="autumn"]')
      await click('effects')
    }
    await click('export')
    await click('sprites')
    await page.waitForSelector('#spriteDialog[open]')
    assert.equal(await page.inputValue('#spFx0'), mobile ? '-1' : '2')
    await pick('Target', 'rpg')
    await pick('Size', 'custom')
    await fill('Width', 96)
    await fill('Height', 144)
    await pick('Style', 'pixel')
    await pick('Filter', 'lanczos')
    await pick('Step', 2)
    await click('spOutline')
    if (!mobile) await pick('Fx1', 1)
    await page.screenshot({ path: out + '/' + (mobile ? 'mobile' : 'desktop') + '.png' })
    assert.ok(await page.locator('#spriteDialog').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    assert.equal(await page.locator('#spSwatches i').count(), 16)
    if (mobile) {
      await click('spClose')
      assert.deepEqual(await model(), before)
      await page.close()
      continue
    }
    await click('spSheet')
    await page.waitForFunction(
      () =>
        document.querySelector('#spCanvas').width === 288 &&
        document.querySelector('#spCanvas').height === 576,
    )
    await page.screenshot({ path: out + '/sheet.png' })
    await click('spSheet')
    const files = unzipSync(await download('Zip'))
    const spec = JSON.parse(strFromU8(files['sprite.json']))
    assert.equal(spec.images.colour, 'img/characters/!$english-oak-42.png')
    assert.deepEqual(spec.playback, [1, 2, 1, 0])
    const image = await pixels(files[spec.images.colour])
    assert.deepEqual([image.w, image.h], [288, 576])
    const line = 4 * image.w * 144
    for (let row = 1; row < 4; row++)
      assert.deepEqual(image.data.slice(0, line), image.data.slice(line * row, line * (row + 1)))
    const colours = new Set()
    let changed = 0
    for (let y = 0; y < 144; y++)
      for (let x = 0; x < 288; x++) {
        const i = (y * 288 + x) * 4
        const a = image.data[i + 3]
        if (a) colours.add(image.data.slice(i, i + 3).join(','))
        assert.ok(a === 0 || a === 255)
        if (x < 96 && a !== image.data[i + 96 * 4 + 3]) changed++
        if (x % 96 === 0 || x % 96 === 95 || y === 0 || y === 143) assert.equal(a, 0)
        if (x % 2 || y % 2) {
          const j = i - 4 * ((x % 2) + 288 * (y % 2))
          assert.ok(image.data[i] === image.data[j] && a === image.data[j + 3])
        }
      }
    assert.ok(changed > 0 && colours.size > 5 && colours.size <= 16)
    assert.deepEqual(Buffer.from(files[spec.images.colour]), await download('Png'))

    await pick('Target', 'godot')
    await pick('Style', 'lit')
    await pick('Size', 96)
    await page.click('[data-mode="loop"]')
    await fill('Count', 4)
    await fill('Fps', 6)
    await pick('Fx2', 2)
    await click('spMaps')
    const pack = unzipSync(await download('Zip'))
    const manifest = JSON.parse(strFromU8(pack['sprite.json']))
    assert.equal(manifest.frameWidth, 96)
    assert.ok(manifest.effects.Environment.Snow > 0 && manifest.effects.Damage.Storm > 0)
    assert.ok(manifest.wind.strength > 0)
    assert.equal(manifest.frames.length, 4)
    const scene = strFromU8(pack['english-oak-42-loop.tscn'])
    assert.ok(scene.includes('speed": 6.0') && scene.includes('autoplay = "default"'))
    const channels = {}
    for (const [name, file] of Object.entries(manifest.images)) {
      const { w, h, data } = await pixels(pack[file])
      assert.deepEqual([w, h], [192, 192])
      channels[name] = data
    }
    const { albedo, normal, mask, depth, colour } = channels
    let covered = 0,
      leaves = 0,
      bark = 0,
      thick = 0,
      particles = 0,
      variance = 0
    for (let i = 0; i < albedo.length; i += 4) {
      if (mask[i]) {
        covered++
        if (mask[i + 1]) leaves++
        else bark++
        if (depth[i] > depth[i + 1]) thick++
        if (normal[i] !== 128 || normal[i + 1] !== 128) variance++
        assert.equal(mask[i], albedo[i + 3])
      } else if (colour[i + 3] > 45) particles++
    }
    assert.ok(
      covered > 500 && leaves > 80 && bark > 10 && thick > 100 && variance > 100 && particles > 0,
      JSON.stringify({ covered, leaves, bark, thick, variance, particles }),
    )
    await click('spMaps')
    await pick('Target', 'gamemaker')
    await page.click('[data-mode="views"]')
    await pick('Style', 'ink')
    const strip = unzipSync(await download('Zip'))
    const stripImage = await pixels(strip['english_oak_42_strip4.png'])
    assert.deepEqual([stripImage.w, stripImage.h], [384, 96])
    await pick('Target', 'sequence')
    await pick('Style', 'cel')
    await pick('Filter', 'bicubic')
    const frames = unzipSync(await download('Zip'))
    assert.equal(Object.keys(frames).filter((name) => name.startsWith('frames/')).length, 4)
    assert.notDeepEqual(frames['frames/frame_000.png'], frames['frames/frame_001.png'])
    await fill('Count', 64)
    await pick('Size', 1024)
    assert.ok(await page.isDisabled('#spZip'))
    await pick('Size', 64)
    await click('spZip')
    await click('spStop')
    await page.waitForFunction(() => document.querySelector('#spStop').hidden)
    await click('spClose')
    await page.waitForSelector('#spriteDialog', { state: 'hidden' })
    assert.deepEqual(await model(), before)
    await page.close()
    console.log(
      'Verified PNG, RPG Maker poses, loop, G-buffer, directions, separate frames and cancellation.',
    )
  }
  assert.deepEqual(errors, [])
  console.log('Sprite dialog passed on desktop and mobile.')
} finally {
  for (const error of errors.slice(0, 3)) console.error(error)
  await browser.close()
}
