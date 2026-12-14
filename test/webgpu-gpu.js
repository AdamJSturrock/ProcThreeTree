import { createServer } from 'node:http'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const clientCode = `
import * as T from 'three/webgpu'
import { MeshletDrawingPipeline } from 'three/addons/pipelines/MeshletDrawingPipeline.js'
import { createWebGPUForest } from './src/webgpu.js'

const post = (body) => fetch('/result', { method: 'POST', body })
async function main() {
  if (!navigator.gpu) throw Error('WebGPU unavailable')
  const renderer = new T.WebGPURenderer({ antialias: true })
  renderer.setSize(640, 360)
  renderer.shadowMap.enabled = true
  document.body.appendChild(renderer.domElement)
  await renderer.init()
  const meshlet = new MeshletDrawingPipeline({ lodThreshold: 1, shadowLodThreshold: 1 })
  renderer.drawingPipeline = meshlet

  const scene = new T.Scene()
  scene.background = new T.Color(0x98b4d0)
  scene.add(new T.HemisphereLight(0xdceeff, 0x4b4030, 1.3))
  const sun = new T.DirectionalLight(0xfff1d6, 2.8)
  sun.position.set(-40, 65, 35)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(2048)
  const sc = sun.shadow.camera
  sc.left = sc.bottom = -120
  sc.right = sc.top = 120
  sc.near = 1
  sc.far = 300
  scene.add(sun)

  const forest = createWebGPUForest('boreal', {
    count: 2000,
    seed: 734,
    speciesLimit: 2,
    variants: 1,
    resolution: 128,
    detail: 0.08,
    meshlet: true,
    wind: true,
  })
  scene.add(forest)

  const cam = new T.PerspectiveCamera(45, 640 / 360, 0.5, 1000)
  cam.position.set(0, 28, 70)
  cam.lookAt(0, 6, 0)

  await renderer.compileAsync(scene, cam)
  for (let f = 0; f < 50; f++) {
    forest.updateWind(f * 0.1, 0.7, { direction: 35 })
    renderer.render(scene, cam)
    await new Promise((r) => setTimeout(r, 16))
    if (meshlet.info.clusters > 0 && f > 5) break
  }
  const clusters = meshlet.info.clusters
  const tris = meshlet.info.triangles
  const stdTris = renderer.info.render.triangles
  const fullTris = forest.stats.triangles
  if (!(clusters > 0 && tris > 0))
    throw Error('MeshletDrawingPipeline drew no clusters: ' + JSON.stringify(meshlet.info) + ' stdTris=' + stdTris)
  if (stdTris > 1000) throw Error('Trees fell back to standard path: stdTris=' + stdTris + ' fullTris=' + fullTris)

  forest.dispose()
  renderer.dispose()
  await post(
    'PASS webgpu-meshlet trees=2000 sceneTris=' +
      Math.round(fullTris) +
      ' clusters=' +
      clusters +
      ' drawnMeshletTris=' +
      tris +
      ' stdTris=' +
      stdTris,
  )
}
main().catch((e) => post('FAIL ' + (e?.stack || e)))
`

const bundled = (
  await build({
    stdin: { contents: clientCode, resolveDir: process.cwd(), loader: 'js' },
    bundle: true,
    format: 'esm',
    write: false,
  })
).outputFiles[0].text

let resultText = ''
const server = createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/result') {
    const chunks = []
    for await (const c of req) chunks.push(c)
    resultText = Buffer.concat(chunks).toString()
    res.end('ok')
    return
  }
  if (req.url === '/app.js') {
    res.setHeader('Content-Type', 'application/javascript')
    res.end(bundled)
    return
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.end('<!doctype html><body style="margin:0"><script type="module" src="/app.js"></script></body>')
})

await new Promise((r) => server.listen(0, '127.0.0.1', r))
const port = server.address().port
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--use-angle=metal'],
})
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(`http://127.0.0.1:${port}/`)
  const deadline = Date.now() + 60000
  while (!resultText && Date.now() < deadline) await new Promise((r) => setTimeout(r, 150))
  if (!resultText)
    throw Error('Timed out waiting for WebGPU test; console errors: ' + errors.join(' | '))
  console.log(resultText)
  if (!resultText.startsWith('PASS') || errors.length) {
    if (errors.length) console.error('Console errors:', errors)
    process.exitCode = 1
  }
} finally {
  await browser.close()
  server.close()
}
