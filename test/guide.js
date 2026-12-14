import { chromium } from 'playwright-core'
import { delimiter, join, isAbsolute } from 'node:path'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const path = process.env.CHROME || 'chromium'
const executablePath = isAbsolute(path)
  ? path
  : process.env.PATH.split(delimiter)
      .map((dir) => join(dir, path))
      .find(existsSync)
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const readme = readFileSync('README.md', 'utf8')
const root = process.env.GUIDE_URL || pathToFileURL('dist/site/docs/index.html').href
const dest = process.env.GUIDE_SHOTS || 'dist/guide-check'
mkdirSync(dest, { recursive: true })
const browser = await chromium.launch({ executablePath })
try {
  for (const width of [1440, 390, 768, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 910 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await page.goto(root)
    await page.locator('#studio-shot').evaluate((img) => img.decode())
    assert.equal(await page.locator('.version').textContent(), 'v' + version)
    const broken = await page.evaluate(() =>
      [...document.links]
        .filter(
          (a) =>
            a.hash &&
            a.getAttribute('href').startsWith('#') &&
            !document.getElementById(a.hash.slice(1)),
        )
        .map((a) => a.href),
    )
    assert.deepEqual(broken, [])
    await page.screenshot({ path: join(dest, 'guide-' + width + '.png') })
    for (const name of ['levels', 'export', 'studio']) {
      await page.locator('[data-shot="' + name + '"]').click()
      const info = await page.evaluate(async () => {
        const img = document.querySelector('#studio-shot')
        await img.decode()
        return [img.src, document.querySelector('#enlarge').href]
      })
      assert.ok(info[0].endsWith(name + '.png') && info[0] === info[1])
    }
    for (const anchor of [
      'describe',
      'roots',
      'detail',
      'formats',
      'sprites',
      'videos',
      'engines',
      'unity',
      'unreal',
      'godot',
      'blender',
      'bridge',
      'fixes',
      'downloads',
    ]) {
      const target = '#' + anchor
      await page.locator('nav [href="' + target + '"]').click()
      await page.waitForFunction((id) => location.hash === id, target)
      const section = page.locator(target)
      const bounds = await section.boundingBox()
      assert.ok(bounds.y >= 0 && bounds.y < 240, 'unreachable ' + anchor + ' ' + bounds.y)
      if (anchor === 'videos') {
        await section.locator('img').evaluate((img) => img.decode())
        const videos = await section
          .locator('a[href^="https://youtu.be/"]')
          .evaluateAll((nodes) => nodes.map((node) => node.href))
        assert.equal(videos.length, 5)
        assert.equal(new Set(videos).size, 5)
        for (const url of videos) {
          assert.match(url, /^https:\/\/youtu\.be\/[\w-]{11}$/)
          assert.ok(readme.includes(url))
        }
        for (const [i, editor] of ['unity', 'unreal', 'godot', 'blender'].entries()) {
          const link = await page.locator('#' + editor + ' .watch a').getAttribute('href')
          assert.equal(link, videos[i + 1])
        }
        const grove = await section.locator('a[href$="/TreeGen-Grove.zip"]').getAttribute('href')
        assert.ok(readme.includes(grove))
        const time = section.locator('.video-preview b')
        assert.equal(
          await time.evaluate(
            (el) => el.scrollHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1,
          ),
          true,
        )
        await page.screenshot({ path: join(dest, 'videos-' + width + '.png') })
      }
      if (anchor === 'detail') {
        await page.getByRole('slider').press('End')
        assert.equal(
          await page.locator('.compare').evaluate((n) => n.style.getPropertyValue('--cut')),
          '100%',
        )
      }
      if (await section.locator('[data-wind]').count()) {
        for (const wind of [true, false]) {
          await section.locator('[data-wind]').click()
          assert.equal(
            await section.locator('img').evaluate(async (node) => {
              await node.decode()
              return node.src.includes('-wind.png')
            }),
            wind,
          )
        }
      }
      if (anchor === 'unity' && width >= 390)
        await page.screenshot({ path: join(dest, 'unity-' + width + '.png') })
    }
    await page.locator('summary').first().click()
    assert.equal(await page.locator('details[open]').count(), 1)
    for (const channel of ['unity', 'unreal', 'godot', 'blender']) {
      await page.locator('#channel').selectOption(channel)
      for (const command of ['state', 'edit', 'lod', 'wind', 'list']) {
        await page.locator('#command').selectOption(command)
        const code = await page.locator('#example').textContent()
        assert.ok(code.includes('/' + channel + '/call') && code.includes('treegen_' + command))
      }
    }
    await page.evaluate(() =>
      Promise.all(
        [...document.images].map((img) => {
          img.loading = 'eager'
          return img.decode()
        }),
      ),
    )
    const layout = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ])
    assert.equal(layout[0], layout[1], 'horizontal overflow ' + width)
    assert.deepEqual(errors, [])
    console.log('PASS guide', width)
    await page.close()
  }
} finally {
  await browser.close()
}
