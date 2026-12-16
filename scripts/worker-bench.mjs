#!/usr/bin/env node
/**
 * Remote worker build, test, and Metal Chrome WebGPU multi-zoom benchmark pipeline
 * for examples/million-tree-forest.
 *
 * Default mode (run on laptop/local machine):
 *   1. Incrementally rsyncs examples/million-tree-forest/, src/, test/, and this script to `worker`.
 *   2. Runs unit tests + esbuild bundle + Metal Chrome WebGPU 12-shot capture on `worker`.
 *   3. Syncs rendered PNGs + metrics.json back into <outDir>.
 *
 * Usage:
 *   node scripts/worker-bench.mjs [outDir] [options]
 *
 * Options:
 *   --local              Run build/test/capture directly on this machine (used internally on worker)
 *   --host=<host>        SSH host (default: worker)
 *   --remote-dir=<dir>   Remote repo path (default: ~/Documents/GitHub/ProcThreeTree)
 *   --fast-tests         Run only planet & weather unit tests (~0.5s) instead of full test/*.test.js
 *   --skip-tests         Skip unit tests
 *   --skip-build         Skip esbuild bundling of dist-million/main.js
 *   --shots=a,b,c        Comma-separated subset of shots to capture
 *   --headed             Launch visible Chrome window instead of --headless=new
 *   --settle-ms=<ms>     Settle wait per shot in ms (default: 1200)
 */

import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const REPO_ROOT = resolve(__dirname, '..')

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const R_PLANET = 6371000.0
const DEFAULT_SHOTS = [
  'meadow',
  'canopy',
  'gorge',
  'coast',
  'dive',
  'sky',
  'highsky-40km',
  'farland-80km',
  'other-continent',
  'leo',
  'orbit',
  'zoom-out',
  'zoom-back-in',
]

function parseArgs(argv) {
  const opts = {
    local: false,
    host: 'worker',
    remoteDir: '~/Documents/GitHub/ProcThreeTree',
    fastTests: false,
    skipTests: false,
    skipBuild: false,
    headed: false,
    settleMs: 1200,
    shots: null,
    outDir: null,
  }
  for (const arg of argv) {
    if (arg === '--local') opts.local = true
    else if (arg === '--fast-tests') opts.fastTests = true
    else if (arg === '--skip-tests') opts.skipTests = true
    else if (arg === '--skip-build') opts.skipBuild = true
    else if (arg === '--headed') opts.headed = true
    else if (arg.startsWith('--host=')) opts.host = arg.slice('--host='.length)
    else if (arg.startsWith('--remote-dir=')) opts.remoteDir = arg.slice('--remote-dir='.length)
    else if (arg.startsWith('--settle-ms=')) opts.settleMs = Math.max(300, Number(arg.slice('--settle-ms='.length)) || 1200)
    else if (arg.startsWith('--shots=')) {
      opts.shots = arg
        .slice('--shots='.length)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    } else if (!arg.startsWith('-')) {
      opts.outDir = arg
    } else {
      throw new Error(`Unknown option: ${arg}`)
    }
  }
  return opts
}

function runOrThrow(cmd, args, { cwd = REPO_ROOT, label = cmd } = {}) {
  const t0 = performance.now()
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit' })
  const ms = Math.round(performance.now() - t0)
  if (res.error) throw res.error
  if (res.status !== 0) {
    throw new Error(`${label} failed with exit code ${res.status} (${ms} ms)`)
  }
  return ms
}

function shellQuote(str) {
  return `'${String(str).replace(/'/g, `'\\''`)}'`
}

// ============================================================================
// Remote Orchestrator Mode (local machine -> worker -> local outDir)
// ============================================================================
async function runRemote(opts) {
  const localOutDir = resolve(opts.outDir || join(REPO_ROOT, 'dist-million', 'bench-shots'))
  mkdirSync(localOutDir, { recursive: true })

  const remoteRunId = `bench-${Date.now()}-${process.pid}`
  const remoteOutDir = `/tmp/ptt-${remoteRunId}`

  console.log(`[worker-bench] Syncing source to ${opts.host}:${opts.remoteDir} ...`)
  const syncT0 = performance.now()
  // Incremental rsync of examples/million-tree-forest/, src/, test/, and this script.
  // Note: omit --delete with --relative so sibling directories (e.g. examples/sprites/) are preserved.
  runOrThrow(
    'rsync',
    [
      '-az',
      '--relative',
      'examples/million-tree-forest/',
      'src/',
      'test/',
      'scripts/worker-bench.mjs',
      `${opts.host}:${opts.remoteDir}/`,
    ],
    { label: 'rsync sources' },
  )
  const syncMs = Math.round(performance.now() - syncT0)
  console.log(`[worker-bench] Sync complete in ${syncMs} ms`)

  const forwarded = ['--local', remoteOutDir, `--settle-ms=${opts.settleMs}`]
  if (opts.fastTests) forwarded.push('--fast-tests')
  if (opts.skipTests) forwarded.push('--skip-tests')
  if (opts.skipBuild) forwarded.push('--skip-build')
  if (opts.headed) forwarded.push('--headed')
  if (opts.shots) forwarded.push(`--shots=${opts.shots.join(',')}`)

  const remoteCmd = [
    'export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH',
    `cd ${opts.remoteDir}`,
    `node scripts/worker-bench.mjs ${forwarded.map(shellQuote).join(' ')}`,
  ].join(' && ')

  console.log(`[worker-bench] Executing build/test/WebGPU benchmark on ${opts.host} ...`)
  let remoteErr = null
  try {
    runOrThrow('ssh', [opts.host, remoteCmd], { label: 'ssh worker bench' })
  } catch (err) {
    remoteErr = err
  }

  // Always copy back whatever screenshots/metrics were produced (useful even on failure)
  console.log(`[worker-bench] Copying screenshots & metrics back to ${localOutDir} ...`)
  const pullRes = spawnSync('rsync', ['-az', `${opts.host}:${remoteOutDir}/`, `${localOutDir}/`], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
  })
  spawnSync('ssh', [opts.host, `rm -rf ${shellQuote(remoteOutDir)}`], { stdio: 'ignore' })

  if (remoteErr) throw remoteErr
  if (pullRes.status !== 0) {
    throw new Error(`rsync pull from ${opts.host}:${remoteOutDir} failed with exit code ${pullRes.status}`)
  }

  const pngs = readdirSync(localOutDir)
    .filter((f) => f.endsWith('.png'))
    .sort()
  console.log(`[worker-bench] Done! ${pngs.length} PNG(s) saved in ${localOutDir}`)
}

// ============================================================================
// Spherical Geometry Helpers for Planet-Scale Camera Poses
// ============================================================================
function spherePos(n, alt) {
  const r = R_PLANET + alt
  return [n[0] * r, -R_PLANET + n[1] * r, n[2] * r]
}

function tangentFrame(n) {
  // Local tangent basis matching planetSurface.js evalSphereTangentFrameJS
  let sx = 0,
    sy = 0,
    sz = 1
  if (Math.abs(n[2]) > 0.92) {
    sx = 1
    sy = 0
    sz = 0
  }
  // east = normalize(cross(up, southRef))? Actually verify right-handed tangent vectors:
  const ex = n[1] * sz - n[2] * sy
  const ey = n[2] * sx - n[0] * sz
  const ez = n[0] * sy - n[1] * sx
  const eLen = Math.hypot(ex, ey, ez) || 1
  const east = [ex / eLen, ey / eLen, ez / eLen]
  const fx = east[1] * n[2] - east[2] * n[1]
  const fy = east[2] * n[0] - east[0] * n[2]
  const fz = east[0] * n[1] - east[1] * n[0]
  const fLen = Math.hypot(fx, fy, fz) || 1
  const north = [fx / fLen, fy / fLen, fz / fLen]
  return { east, north, up: n }
}

function lookAlongTangent(n, camAlt, forwardDistM, targetElevM, azimuthRad = 0) {
  const fr = tangentFrame(n)
  const dir = [
    fr.north[0] * Math.cos(azimuthRad) + fr.east[0] * Math.sin(azimuthRad),
    fr.north[1] * Math.cos(azimuthRad) + fr.east[1] * Math.sin(azimuthRad),
    fr.north[2] * Math.cos(azimuthRad) + fr.east[2] * Math.sin(azimuthRad),
  ]
  const ang = forwardDistM / R_PLANET
  const cosA = Math.cos(ang)
  const sinA = Math.sin(ang)
  const nTarget = [
    n[0] * cosA + dir[0] * sinA,
    n[1] * cosA + dir[1] * sinA,
    n[2] * cosA + dir[2] * sinA,
  ]
  const nLen = Math.hypot(nTarget[0], nTarget[1], nTarget[2]) || 1
  const nt = [nTarget[0] / nLen, nTarget[1] / nLen, nTarget[2] / nLen]
  return {
    camPos: spherePos(n, camAlt),
    lookAt: spherePos(nt, targetElevM),
  }
}

async function computeCustomPoses() {
  const { evalPlanetElevationJS } = await import('../examples/million-tree-forest/planetSurface.js')
  const seed = 4281
  const sunRaw = [-0.55, 0.58, 0.6]
  const sLen = Math.hypot(...sunRaw)
  const sun = sunRaw.map((v) => v / sLen)

  // 1. highsky-40km: 40 km altitude over the hero region looking obliquely across mountains & horizon
  const thetaHigh = 34000 / R_PLANET
  const nHigh = [Math.sin(thetaHigh) * 0.42, Math.cos(thetaHigh), Math.sin(thetaHigh) * 0.9075]
  const highskyPose = {
    camPos: spherePos(nHigh, 40000),
    lookAt: [0, 0, -24000],
  }

  // 2. farland-80km: find a forested landmass ~80 km from North Pole at low scenic canopy altitude (65 m)
  const theta80 = 80000 / R_PLANET
  let best80 = null
  for (let a = 0; a < 360; a += 10) {
    const rad = (a * Math.PI) / 180
    const n = [Math.sin(theta80) * Math.cos(rad), Math.cos(theta80), Math.sin(theta80) * Math.sin(rad)]
    const h = evalPlanetElevationJS(n, null, seed)
    if (h > 25 && h < 220 && (!best80 || Math.abs(h - 90) < Math.abs(best80.h - 90))) {
      best80 = { n, h }
    }
  }
  const n80 = best80 ? best80.n : [-Math.sin(theta80), Math.cos(theta80), 0]
  const elev80 = Math.max(0, best80 ? best80.h : evalPlanetElevationJS(n80, null, seed))
  const farlandPose = lookAlongTangent(n80, elev80 + 75, 1600, elev80 + 18, 0.35)

  // 3. other-continent: find a sunlit temperate forested valley 25-60 deg away from North Pole (> 2,800 km away!)
  let best = null
  for (let lat = 25; lat <= 60; lat += 2) {
    for (let lon = 0; lon < 360; lon += 4) {
      const t = (lat * Math.PI) / 180
      const p = (lon * Math.PI) / 180
      const n = [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)]
      const nds = n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]
      if (nds < 0.45) continue
      const h = evalPlanetElevationJS(n, null, seed)
      if (h > 35 && h < 190) {
        const sc = nds * 200 - Math.abs(h - 95)
        if (!best || sc > best.sc) best = { lat, lon, h, nds, n, sc }
      }
    }
  }
  const nOther = best ? best.n : [-0.5131, 0.8572, -0.0449]
  const elevOther = Math.max(0, best ? best.h : 95)
  const otherContinentPose = lookAlongTangent(nOther, elevOther + 65, 1400, elevOther + 16, 0.6)

  return {
    'highsky-40km': highskyPose,
    'farland-80km': farlandPose,
    'other-continent': otherContinentPose,
  }
}

// ============================================================================
// Local / Worker Execution Mode (tests + esbuild + HTTP server + Metal Chrome)
// ============================================================================
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
}

function startStaticServer(rootDir) {
  const server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0]
    let relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '')
    const fullPath = resolve(rootDir, relPath)
    if (!fullPath.startsWith(rootDir) || !existsSync(fullPath) || statSync(fullPath).isDirectory()) {
      res.writeHead(404)
      res.end('Not found')
      return
    }
    const ext = extname(fullPath).toLowerCase()
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' })
    res.end(readFileSync(fullPath))
  })
  return new Promise((resolveReady, rejectReady) => {
    server.once('error', rejectReady)
    server.listen(0, '127.0.0.1', () => resolveReady(server))
  })
}

async function waitForFreshStats(page, settleMs) {
  // Let WebGPU render frames and refresh HUD stats (updates every 250 ms)
  await page.waitForTimeout(Math.max(400, settleMs))
  await page.evaluate(
    () =>
      new Promise((r) => {
        let frames = 0
        const step = () => {
          if (++frames >= 12) r()
          else requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
  )
  // Wait briefly if fps hasn't populated yet after reset
  try {
    await page.waitForFunction(() => (window.__showcaseStats?.fps ?? 0) > 0, { timeout: 5000 })
  } catch {
    // Proceed and report whatever stats are present
  }
  return page.evaluate(() => ({
    stats: window.__showcaseStats ? { ...window.__showcaseStats } : null,
    pose: window.__camPose ? window.__camPose() : null,
    errText: document.getElementById('err')?.textContent?.trim() || '',
  }))
}

function fmtAlt(alt) {
  if (alt == null) return '--'
  if (alt >= 1_000_000) return `${(alt / 1_000_000).toFixed(2)}k km`
  if (alt >= 1000) return `${(alt / 1000).toFixed(1)} km`
  return `${Math.round(alt)} m`
}

function fmtTrees(s) {
  if (!s) return '--'
  const parts = [
    `hero=${s.hero ?? 0}`,
    `near=${s.near ?? 0}`,
    `mid=${s.mid ?? 0}`,
    `far=${s.far ?? 0}`,
    `vista=${s.vista ?? 0}`,
    `flora=${s.flora ?? 0}`,
  ]
  return parts.join(' ')
}

async function runLocal(opts) {
  const outDir = resolve(opts.outDir || join(REPO_ROOT, 'dist-million', 'bench-shots'))
  mkdirSync(outDir, { recursive: true })

  // 1. Run unit tests
  let testMs = 0
  if (!opts.skipTests) {
    const allTestFiles = readdirSync(join(REPO_ROOT, 'test'))
      .filter((f) => f.endsWith('.test.js'))
      .sort()
    const selected = opts.fastTests
      ? allTestFiles.filter(
          (f) =>
            f.startsWith('planet-') ||
            f === 'weather-system.test.js' ||
            f === 'global-forest.test.js' ||
            f === 'ocean-underwater.test.js' ||
            f === 'sierra-water.test.js',
        )
      : allTestFiles
    const testFiles = selected.map((f) => join('test', f))
    console.log(`[bench] Running node --test across ${testFiles.length} test file(s) ...`)
    testMs = runOrThrow(process.execPath, ['--test', ...testFiles], { label: 'node --test' })
    console.log(`[bench] Unit tests passed in ${testMs} ms`)
  }

  // 2. Build dist-million/
  const distDir = join(REPO_ROOT, 'dist-million')
  mkdirSync(distDir, { recursive: true })
  let buildMs = 0
  if (!opts.skipBuild) {
    copyFileSync(join(REPO_ROOT, 'examples/million-tree-forest/index.html'), join(distDir, 'index.html'))
    console.log('[bench] Bundling dist-million/main.js with esbuild ...')
    buildMs = runOrThrow(
      'npx',
      [
        'esbuild',
        'examples/million-tree-forest/main.js',
        '--bundle',
        '--format=esm',
        '--minify',
        '--outfile=dist-million/main.js',
      ],
      { label: 'esbuild' },
    )
    const sizeKB = Math.round(statSync(join(distDir, 'main.js')).size / 1024)
    console.log(`[bench] Bundle ready (${sizeKB} KB) in ${buildMs} ms`)
  }

  // 3. Compute deterministic planet poses for custom shots
  const customPoses = await computeCustomPoses()

  // 4. Serve dist-million/ & launch Metal Chrome via playwright-core
  const { chromium } = await import('playwright-core')
  const server = await startStaticServer(distDir)
  const port = server.address().port
  const url = `http://127.0.0.1:${port}/index.html`

  const chromeArgs = [
    '--enable-unsafe-webgpu',
    '--use-angle=metal',
    '--window-size=1280,720',
    '--ignore-gpu-blocklist',
  ]
  if (!opts.headed) chromeArgs.push('--headless=new')

  console.log(`[bench] Launching Metal Chrome (${opts.headed ? 'headed' : 'headless=new'}) -> ${url}`)
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: false,
    args: chromeArgs,
  })

  const errors = []
  const results = []

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    const page = await context.newPage()

    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`)
    })
    page.on('requestfailed', (req) => {
      errors.push(`requestfailed: ${req.url()} (${req.failure()?.errorText || 'unknown'})`)
    })

    const loadT0 = performance.now()
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => {
        const el = document.getElementById('loading')
        const hidden = !el || getComputedStyle(el).display === 'none'
        return hidden && typeof window.__setShowcase === 'function' && (window.__showcaseStats?.fps ?? 0) > 0
      },
      { timeout: 60000 },
    )
    const loadMs = Math.round(performance.now() - loadT0)

    const adapterInfo = await page.evaluate(async () => {
      if (!navigator.gpu) return null
      const a = await navigator.gpu.requestAdapter()
      return a
        ? {
            vendor: a.info?.vendor,
            architecture: a.info?.architecture,
            device: a.info?.device,
            bc3: a.features.has('texture-compression-bc'),
            timestamp: a.features.has('timestamp-query'),
          }
        : null
    })
    console.log(`[bench] Loaded in ${loadMs} ms · WebGPU adapter: ${JSON.stringify(adapterInfo)}`)

    const shots = opts.shots || DEFAULT_SHOTS
    console.log('')
    console.log(
      `${'SHOT'.padEnd(17)} ${'ALT'.padStart(9)} ${'FPS'.padStart(6)} ${'GPUms'.padStart(7)} ${'CPUms'.padStart(7)} ${'CDLOD'.padStart(9)}  TREES`,
    )
    console.log('-'.repeat(118))

    for (const shot of shots) {
      if (shot === 'zoom-out') {
        // Start from canopy in fly mode, then wheel-scroll out smoothly into high sky / orbit!
        await page.evaluate(async () => {
          await window.__setShowcase({ view: 'canopy', fly: false, nav: 'fly' })
        })
        await page.waitForTimeout(350)
        await page.mouse.move(640, 360)
        for (let i = 0; i < 65; i++) {
          await page.mouse.wheel(0, 120)
          await page.waitForTimeout(35)
          if (i >= 20 && i % 5 === 0) {
            const alt = await page.evaluate(() => window.__showcaseStats?.altitude ?? 0)
            if (alt >= 350_000) break
          }
        }
      } else if (shot === 'zoom-back-in') {
        // If zoom-out wasn't just run, start from LEO so zoom-back-in always tests orbital descent
        if (!results.some((r) => r.shot === 'zoom-out')) {
          await page.evaluate(async () => {
            await window.__setShowcase({ view: 'leo', fly: false, nav: 'fly' })
          })
          await page.waitForTimeout(350)
        }
        await page.mouse.move(640, 360)
        for (let i = 0; i < 95; i++) {
          await page.mouse.wheel(0, -120)
          await page.waitForTimeout(35)
          if (i >= 15 && i % 5 === 0) {
            const alt = await page.evaluate(() => window.__showcaseStats?.altitude ?? 999999)
            if (alt <= 220) break
          }
        }
      } else if (customPoses[shot]) {
        const pose = customPoses[shot]
        await page.evaluate(async (p) => {
          await window.__setShowcase({ view: 'sky', fly: false, nav: 'fly', camPos: p.camPos, lookAt: p.lookAt })
        }, pose)
      } else {
        await page.evaluate(async (v) => {
          await window.__setShowcase({ view: v, fly: false })
        }, shot)
      }

      const { stats, pose, errText } = await waitForFreshStats(page, opts.settleMs)
      if (errText) errors.push(`#err[${shot}]: ${errText}`)

      const pngPath = join(outDir, `${shot}.png`)
      await page.screenshot({ path: pngPath })

      const row = {
        shot,
        file: `${shot}.png`,
        altitude: stats?.altitude ?? null,
        fps: stats?.fps ?? null,
        gpuMs: stats?.gpuMs ?? null,
        cpuMs: stats?.cpuMs ?? null,
        planetPatches: stats?.planetPatches ?? null,
        planetMinLevel: stats?.planetMinLevel ?? null,
        planetMaxLevel: stats?.planetMaxLevel ?? null,
        trees: stats
          ? {
              total: stats.count,
              hero: stats.hero,
              near: stats.near,
              mid: stats.mid,
              far: stats.far,
              vista: stats.vista,
              flora: stats.flora,
              mDrawn: stats.mDrawn,
              mCulled: stats.mCulled,
              occluded: stats.occluded,
              frustum: stats.frustum,
            }
          : null,
        pose,
      }
      results.push(row)

      const cdlodStr =
        row.planetPatches != null ? `${row.planetPatches} (L${row.planetMinLevel}-${row.planetMaxLevel})` : '--'
      console.log(
        `${shot.padEnd(17)} ${fmtAlt(row.altitude).padStart(9)} ${String(row.fps ?? '--').padStart(6)} ${String(row.gpuMs ?? '--').padStart(7)} ${String(row.cpuMs ?? '--').padStart(7)} ${cdlodStr.padStart(9)}  ${fmtTrees(stats)}`,
      )
    }

    const summary = {
      timestamp: new Date().toISOString(),
      adapter: adapterInfo,
      timings: { testMs, buildMs, loadMs },
      shots: results,
      errors,
    }
    writeFileSync(join(outDir, 'metrics.json'), JSON.stringify(summary, null, 2) + '\n')

    console.log('')
    console.log(`ERRORS: ${JSON.stringify(errors)}`)
    if (errors.length > 0) {
      process.exitCode = 1
    }
  } finally {
    await browser.close()
    server.close()
  }
}

const opts = parseArgs(process.argv.slice(2))
if (opts.local) {
  await runLocal(opts)
} else {
  await runRemote(opts)
}
