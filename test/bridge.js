import { chromium } from 'playwright-core'
import { once } from 'node:events'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { delimiter, isAbsolute, join } from 'node:path'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { bridge } from '../scripts/bridge.js'

const address = 'http://127.0.0.1:47831/'
const root = process.env.TREEGEN_OUT || 'dist/check'
const chrome = process.env.CHROME || 'chromium'
const executablePath = isAbsolute(chrome)
  ? chrome
  : process.env.PATH.split(delimiter)
      .map((dir) => join(dir, chrome))
      .find(existsSync)
if (!executablePath) throw Error('Set CHROME to a Chromium executable')
mkdirSync(root, { recursive: true })
const server = bridge().listen(47831, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({
  executablePath,
  args: [
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--disable-background-timer-throttling',
  ],
})
const errors = []
try {
  for (const engine of ['unity', 'unreal', 'godot', 'blender']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.on('pageerror', (e) => errors.push(e.message))
    const url = address + engine
    const request = (name, args = {}, headers = {}) =>
      fetch(url + '/call', {
        method: 'POST',
        headers: { 'X-TreeGen': '1', ...headers },
        body: JSON.stringify({ name, args }),
      })
    const call = async (name, args) => {
      const res = await request(name, args)
      if (!res.ok) throw Error(name + ' ' + (await res.text()))
      return res.headers.get('content-type') === 'application/json'
        ? res.json()
        : new Uint8Array(await res.arrayBuffer())
    }
    await page.goto(url + '?species=English+Oak&seed=413&profile=mobile')
    await page.waitForFunction(() => window.treeGenStudio && document.querySelector('#busy').hidden)
    assert.equal((await request('treegen_state', {}, { Origin: 'https://example.org' })).status, 403)
    assert.equal((await request('treegen_edit', { bad: 1 })).status, 422)
    assert.equal((await request('treegen_missing')).status, 422)
    assert.ok((await call('treegen_list')).length >= 17)
    const initial = (await call('treegen_state')).model
    assert.equal(initial.species, 'English Oak')
    assert.equal(initial.seed, 413)
    await call('treegen_edit', { height: 9.3, radius: 0.33 })
    await call('treegen_wind', { strength: 0.6, flutterHz: 3, enabled: false })
    await call('treegen_lod', { profile: 'mobile', count: 3, collision: 'branches' })
    const pack = await call('treegen_pack')
    const header = (bytes) => {
      assert.equal(Buffer.from(bytes).toString('ascii', 0, 4), 'TGE1')
      return JSON.parse(
        Buffer.from(bytes).toString('utf8', 8, 8 + new DataView(bytes.buffer).getUint32(4, true)),
      )
    }
    const h = header(pack)
    assert.equal(h.recipe.seed, 413)
    assert.equal(h.wind.strength, 0.6)
    assert.equal(h.wind.flutterHz, 3)
    assert.equal(h.levels.length, 3)
    assert.equal(h.recipe.height, 9.3)
    assert.ok(h.capsules.length)
    if (engine === 'unreal') {
      const nano = header(await call('treegen_nanite'))
      assert.ok(
        nano.nanite && nano.levels.length === 1 && nano.levels[0].parts[1].i > h.levels[0].parts[1].i,
      )
    }
    console.log('PASS local RPC', engine, pack.length)
    if (engine === 'unity' && !process.argv.includes('--serve')) {
      for (const [id, ext] of Object.entries({
        objFile: 'obj',
        obj: 'zip',
        glb: 'glb',
        gltf: 'gltf',
        fbx: 'fbx',
        usdz: 'usdz',
        ply: 'ply',
        stl: 'stl',
        ptt: 'ptt',
        leafTransforms: 'json',
        engine: 'treegen',
        nanite: 'treegen',
      })) {
        await page.locator('#export').click()
        if (['usdz', 'ply', 'stl', 'ptt', 'leafTransforms'].includes(id)) {
          assert.equal(await page.locator('#' + id).isVisible(), false)
          await page.locator('#exportMisc summary').click()
        }
        const [download] = await Promise.all([
          page.waitForEvent('download', { timeout: 45000 }),
          page.locator('#' + id).click(),
        ])
        assert.ok(download.suggestedFilename().endsWith('.' + ext))
        const output = join(root, (id === 'nanite' ? 'OakNanite' : 'Oak') + '.' + ext)
        await download.saveAs(output)
        const bytes = readFileSync(output)
        assert.ok(bytes.length > 1024)
        if (id === 'obj') {
          const files = unzipSync(bytes)
          for (const name of [
            'tree.obj',
            'tree.mtl',
            'bark-albedo.png',
            'leaf-opacity.png',
            'leaf-albedo.png',
          ])
            assert.ok(files[name]?.length)
          mkdirSync(join(root, 'textured'), { recursive: true })
          for (const [name, data] of Object.entries(files))
            writeFileSync(join(root, 'textured', name), data)
        }
        if (id === 'ptt') assert.equal(bytes.toString('ascii', 0, 4), 'PTT1')
        if (id === 'usdz')
          assert.ok(Object.keys(unzipSync(bytes)).some((file) => file.endsWith('.usda')))
        if (id === 'ply')
          assert.match(bytes.toString('ascii', 0, 40), /^ply\s+format binary_little_endian/)
        if (id === 'stl') assert.equal(bytes.length, 84 + 50 * bytes.readUInt32LE(80))
        if (id === 'leafTransforms') {
          const doc = JSON.parse(bytes)
          assert.equal(doc.seed, 413)
          assert.equal(doc.profile, 'mobile')
          assert.equal(doc.levels.length, 3)
          let ids
          for (const { leaves } of doc.levels) {
            assert.ok(leaves.length)
            if (ids) assert.ok(leaves.every((leaf) => ids.has(leaf.id)))
            ids = new Set(leaves.map((leaf) => leaf.id))
            assert.equal(ids.size, leaves.length)
          }
        }
        if (id === 'engine') assert.deepEqual(bytes, Buffer.from(pack))
        if (id === 'nanite') assert.equal(header(bytes).nanite, true)
        console.log('PASS download', id, bytes.length)
      }
    }
    if (!process.argv.includes('--serve')) await page.close()
  }
  assert.deepEqual(errors, [])
  if (process.argv.includes('--serve')) {
    console.log('READY')
    await new Promise((resolve) => process.on('SIGINT', resolve))
  }
} finally {
  await browser.close()
  server.closeAllConnections()
  server.close()
}
