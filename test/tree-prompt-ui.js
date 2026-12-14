// npm run build, then run with CHROME pointing to a Chromium executable.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const out = 'dist/test'
mkdirSync(out, { recursive: true })
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
      offline: true,
    })
    const errors = []
    page.on('pageerror', (err) => {
      console.error(err.message)
      errors.push(err.message)
    })
    page.on('request', (request) => {
      if (/^https?:/.test(request.url())) errors.push(request.url())
    })
    const idle = () =>
      page.waitForFunction(() => window.treeGenStudio && document.getElementById('busy').hidden)
    const model = () =>
      page.evaluate(async () => (await window.treeGenStudio.call('treegen_state')).model)
    const click = (id) => page.locator('#' + id).click()
    const screenshot = (name) =>
      page.screenshot({ path: out + '/' + name + (mobile ? '-mobile' : '') + '.png' })
    await page.goto(pathToFileURL(resolve('dist/TreeGen.html')).href)
    await idle()
    const original = await model()
    if (mobile) await click('showTrees')
    await click('describeTree')
    const field = page.locator('#treeDescription')
    await field.fill('Write me a song about an oak')
    await page.getByText('Describe one tree in English. Try', { exact: false }).waitFor()
    assert.ok(await page.locator('#generateTree').isDisabled())
    await click('cancelTreePrompt')
    assert.deepEqual(await model(), original)
    if (mobile && !(await page.locator('#describeTree').isVisible())) await click('showTrees')
    await click('describeTree')
    for (const example of await page.locator('#treeExamples button').all()) {
      await example.click()
      assert.ok(
        await page.locator('#generateTree').isEnabled(),
        await page.locator('#treeInterpretation').innerText(),
      )
    }
    await page.locator('#treeExamples button').first().click()
    if (!mobile) {
      const timings = await page.evaluate(() => {
        const button = document.querySelector('#treeExamples button')
        const durations = []
        for (let i = 0; i < 55; i++) {
          const start = performance.now()
          button.click()
          if (i >= 5) durations.push(performance.now() - start)
        }
        return durations.sort((a, b) => a - b)
      })
      console.log('50 warm prompt+preview runs (ms)', { median: timings[24], p95: timings[47] })
    }
    const summary = await page.locator('#treeInterpretation').innerText()
    assert.match(summary, /Silver Birch/)
    assert.match(summary, /Japanese Maple/)
    assert.ok(await page.locator('#treePrompt').evaluate((el) => el.scrollWidth <= el.clientWidth))
    await screenshot('tree-prompt')
    if (mobile) await field.press('Control+Enter')
    else await click('generateTree')
    await idle()
    const tree = await model()
    assert.equal(tree.species, 'English Oak')
    assert.equal(tree.barkSource, 'Silver Birch')
    assert.equal(tree.leafSource, 'Japanese Maple')
    assert.equal(tree.height, 12)
    assert.equal(tree.seed, 42)
    assert.match(await page.locator('#latin').textContent(), /Silver Birch bark · Japanese Maple leaves/)
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    await screenshot('tree-hybrid')
    if (!mobile) {
      await click('export')
      const [file] = await Promise.all([page.waitForEvent('download'), click('glb')])
      const bytes = readFileSync(await file.path())
      assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
      const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
      assert.ok(doc.meshes.length >= 2 && doc.textures.length > 0)
      console.log('GLB', bytes.length, 'bytes', doc.meshes.length, 'meshes')
      await click('undo')
      await idle()
      assert.deepEqual(await model(), original)
      await click('redo')
      await idle()
      assert.deepEqual(await model(), tree)
    }
    assert.deepEqual(errors, [])
    console.log('PASS offline ' + (mobile ? 'mobile' : 'desktop'), summary.replaceAll('\n', ' '))
    await page.close()
  }
} finally {
  await browser.close()
}
