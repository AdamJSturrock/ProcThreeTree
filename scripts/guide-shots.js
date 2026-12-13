// Capture the built Studio with its real controls and generated geometry.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const dir = 'docs/screens'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const studio = pathToFileURL('dist/TreeGen.html').href
  const ready = async () => {
    await page.waitForFunction(
      () => window.treeGenStudio && document.querySelector('#busy').hidden && !document.body.inert,
    )
    await page.evaluate(async () => {
      await document.fonts.ready
      for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame)
    })
  }
  async function capture(name) {
    await ready()
    await page.mouse.move(2, 2)
    await page.screenshot({ path: dir + '/' + name + '.png', animations: 'disabled' })
    console.log(name, await page.title())
  }
  await page.goto(studio + '?species=English+Oak&seed=413&theme=light')
  await ready()
  if ((await page.locator('#seed').inputValue()) !== '413') throw Error('Tutorial seed mismatch')
  await capture('studio')
  await page.evaluate(() =>
    window.treeGenStudio.call('treegen_lod', { profile: 'game', count: 3, collision: 'branches' }),
  )
  await ready()
  await page.locator('#impTab').click()
  await capture('levels')
  await page.locator('#export').click()
  await capture('export')
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
