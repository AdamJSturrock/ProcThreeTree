import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const REPO = process.cwd()
const OUT_DIR = resolve(REPO, 'examples/webgpu-showcase/shots')
const ARTIFACT_SHOTS = process.env.ARTIFACT_SHOTS || ''
mkdirSync(OUT_DIR, { recursive: true })
if (ARTIFACT_SHOTS) mkdirSync(ARTIFACT_SHOTS, { recursive: true })

// Create a clean temporary worktree of untouched `main` for authentic BEFORE captures/benchmarks.
const mainWorktree = mkdtempSync(join(tmpdir(), 'procthreetree-main-'))
execFileSync('git', ['worktree', 'add', '--detach', mainWorktree, 'main'], { cwd: REPO, stdio: 'pipe' })

function cleanup() {
  try {
    execFileSync('git', ['worktree', 'remove', '--force', mainWorktree], { cwd: REPO, stdio: 'pipe' })
  } catch {
    rmSync(mainWorktree, { recursive: true, force: true })
  }
}

async function bundleInline(code, resolveDir) {
  const res = await build({
    stdin: { contents: code, resolveDir, loader: 'js' },
    bundle: true,
    format: 'esm',
    nodePaths: [join(REPO, 'node_modules')],
    write: false,
  })
  return res.outputFiles[0].text
}

// ── 1. PR 1 CPU scaling benchmark (Node: untouched main vs PR 1) ─────────────
async function runPR1CpuBench() {
  const runForRoot = async (rootDir) => {
    const code = `
      import * as T from 'three'
      import { planForest, createForestModel, assembleForest } from './src/index.js'
      const counts = [2000, 10000, 30000, 60000]
      const rows = []
      const basePlan = planForest('boreal', { count: 2000, speciesLimit: 2, variants: 1, seed: 734 })
      const models = basePlan.models.map((m) => createForestModel(m, { resolution: 128, detail: 0.023 }))
      const atlases = models.map((m) => ({
        center: m.bounds.getCenter(new T.Vector3()),
        radius: 15,
        grid: 5,
        tile: 96,
        system: 'depth',
        target: { textures: [null, null] },
      }))
      const cam = new T.PerspectiveCamera(50, 16 / 9, 0.5, 1500)
      for (const count of counts) {
        const plan = planForest('boreal', { count, speciesLimit: 2, variants: 1, seed: 734 })
        const forest = assembleForest(plan, models, atlases)
        const r = plan.site.radius * 0.55
        const times = []
        let maxRanges = 0
        // Warmup 10 frames
        for (let f = 0; f < 10; f++) {
          const a = f * 0.08
          cam.position.set(Math.sin(a) * r, 24, Math.cos(a) * r)
          cam.lookAt(0, 6, 0)
          cam.updateMatrixWorld()
          forest.updateLOD(cam)
        }
        for (let f = 0; f < 120; f++) {
          const a = (f + 10) * 0.05
          cam.position.set(Math.sin(a) * r, 22 + Math.sin(a * 2) * 6, Math.cos(a) * r)
          cam.lookAt(Math.sin(a + 0.3) * r * 0.3, 6, Math.cos(a + 0.3) * r * 0.3)
          cam.updateMatrixWorld()
          const t0 = performance.now()
          forest.updateLOD(cam)
          times.push(performance.now() - t0)
          for (const b of forest.batches) {
            const c = b.far?.instanceColor?.updateRanges?.length ?? 0
            if (c > maxRanges) maxRanges = c
          }
        }
        times.sort((a, b) => a - b)
        const medianMs = times[times.length >> 1]
        const p95Ms = times[Math.floor(times.length * 0.95)]
        const uniqueNearMatrixBuffers = new Set(forest.batches.flatMap((b) => (b.near ?? []).map((m) => m.instanceMatrix))).size
        const nearMatrixBytes = [...new Set(forest.batches.flatMap((b) => (b.near ?? []).map((m) => m.instanceMatrix)))].reduce((s, a) => s + a.array.byteLength, 0)
        rows.push({ count, medianMs: +medianMs.toFixed(3), p95Ms: +p95Ms.toFixed(3), maxRanges, uniqueNearMatrixBuffers, nearMatrixBytes })
        forest.dispose()
      }
      models.forEach((m) => m.dispose())
      console.log(JSON.stringify(rows))
    `
    const bundled = await bundleInline(code, rootDir)
    const out = execFileSync(process.execPath, ['--input-type=module'], {
      input: bundled,
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
    })
    return JSON.parse(out.trim().split('\n').at(-1))
  }
  const before = await runForRoot(mainWorktree)
  const after = await runForRoot(REPO)
  return { before, after }
}

// ── 2. Browser visual captures & GPU benchmarks ──────────────────────────────
async function runBrowserSuite() {
  // Bundle BEFORE (main) and AFTER (showcase) scripts for each visual comparison & benchmark.
  const pr1SceneCode = (label) => `
    import * as T from 'three'
    import { createTree, createForestModel, planForest, assembleForest, bakeImpostor } from './src/index.js'
    window.renderShot = async () => {
      const W = 640, H = 480
      const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
      renderer.setSize(W, H)
      document.body.appendChild(renderer.domElement)
      const scene = new T.Scene()
      scene.background = new T.Color(0xa6c4df)
      scene.add(new T.HemisphereLight(0xe4f3ff, 0x524838, 1.3))
      const sun = new T.DirectionalLight(0xfff2d8, 2.8)
      sun.position.set(-25, 45, 25)
      scene.add(sun)
      const ground = new T.Mesh(
        new T.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
        new T.MeshStandardMaterial({ color: 0x5a6e3e, roughness: 0.95 })
      )
      scene.add(ground)

      // Foreground: 5 identical English Oaks rotated at 0°, 72°, 144°, 216°, 288°
      // under strong +X wind (direction = 0°). On main, each tree leans in its OWN local X!
      const oaks = []
      const yaws = [0, 1.25, 2.5, 3.8, 5.1]
      for (let i = 0; i < 5; i++) {
        const oak = createTree({ species: 'English Oak', seed: 42, resolution: 128, branches: 7, forks: 3, height: 11 })
        oak.position.set((i - 2) * 11, 0, 10)
        oak.rotation.y = yaws[i]
        oak.updateWind(0.85, 1.85, { direction: 0, speed: 1, flutter: 1.2 })
        scene.add(oak)
        oaks.push(oak)
      }

      // Background: Crimson autumn maple grove with tint = [1, 0, 0] (g === 0).
      // On main, every distant crimson impostor vanishes because tint.g == 0 hides it!
      const plan = planForest('temperate', {
        species: ['Japanese Maple'],
        speciesLimit: 1,
        variants: 1,
        count: 60,
        seed: 7,
        relief: 0,
        trail: false,
        spacing: 0.75,
      })
      for (let i = 0; i < plan.instances.length; i++) {
        const it = plan.instances[i]
        it.x = ((i % 15) - 7) * 5.2 + ((i * 7) % 3) * 0.6
        it.z = -18 - Math.floor(i / 15) * 6.5
        it.y = 0
        it.tint = [1, 0, 0]
      }
      const maple = createForestModel(plan.models[0], { resolution: 128, detail: 0.08 })
      const atlas = bakeImpostor(renderer, maple, { system: 'depth', grid: 5, tile: 128, supersample: 1 })
      const grove = assembleForest(plan, [maple], [atlas])
      scene.add(grove)

      const cam = new T.PerspectiveCamera(42, W / H, 0.5, 400)
      cam.position.set(0, 14, 52)
      cam.lookAt(0, 6.5, -2)
      // Keep grove in impostor mode by running updateLOD from far, then render from real cam
      const farCam = new T.PerspectiveCamera(42, W / H, 0.5, 400)
      farCam.position.set(0, 400, 0)
      farCam.lookAt(0, 0, 0)
      farCam.updateMatrixWorld()
      grove.updateLOD(farCam)

      renderer.render(scene, cam)
      const dataUrl = renderer.domElement.toDataURL('image/png')
      grove.dispose(); atlas.dispose(); maple.dispose(); oaks.forEach((o) => o.dispose()); renderer.dispose()
      return { label: ${JSON.stringify(label)}, dataUrl }
    }
  `

  const pr2SceneCode = (isAfter) => `
    import * as T from 'three'
    import { createTree, bakeImpostor, createImpostor } from './src/index.js'
    window.renderShot = async () => {
      const W = 640, H = 480
      const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
      renderer.setSize(W, H)
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = T.PCFShadowMap
      document.body.appendChild(renderer.domElement)

      const scene = new T.Scene()
      scene.background = new T.Color(0xa6c4df)
      scene.add(new T.HemisphereLight(0xdceeff, 0x4c4434, 0.95))
      const sun = new T.DirectionalLight(0xfff1d6, 3.6)
      sun.position.set(-32, 36, 18)
      sun.castShadow = true
      sun.shadow.mapSize.setScalar(2048)
      const sc = sun.shadow.camera
      sc.left = sc.bottom = -45
      sc.right = sc.top = 45
      sc.near = 1
      sc.far = 140
      scene.add(sun)

      const ground = new T.Mesh(
        new T.PlaneGeometry(200, 200).rotateX(-Math.PI / 2),
        new T.MeshStandardMaterial({ color: 0x5c7240, roughness: 0.96 })
      )
      ground.receiveShadow = true
      scene.add(ground)

      // Tall cliff wall casting a crisp directional shadow across the left-centre grove.
      const cliff = new T.Mesh(
        new T.BoxGeometry(10, 26, 34),
        new T.MeshStandardMaterial({ color: 0x565a62, roughness: 0.95 })
      )
      cliff.position.set(-22, 13, 0)
      cliff.castShadow = true
      cliff.receiveShadow = true
      scene.add(cliff)

      const tree = createTree({ species: 'English Oak', seed: 413, resolution: 128, branches: 7, forks: 3, height: 11 })
      const atlas = bakeImpostor(renderer, tree, { grid: 5, tile: 160, supersample: 2 })

      // Row of 4 impostors: left 2 sit inside the cliff shadow, right 2 sit in sunlight.
      // Front-right adds 2 fade-ramp impostors (fade=0.55, 0.28) on PR 2.
      const xs = [-10, -2, 7, 16]
      const imps = []
      for (let i = 0; i < xs.length; i++) {
        const opts = ${isAfter ? '{ castShadow: true, receiveShadow: true }' : '{ castShadow: true }'}
        const imp = createImpostor(atlas, opts)
        imp.position.set(xs[i], 0, i % 2 ? -3 : 2)
        scene.add(imp)
        imps.push(imp)
      }
      // Also place a real reference mesh in the shadow beside the first impostor so shadow parity is obvious!
      tree.position.set(-10, 0, 11)
      scene.add(tree)

      // Fade showcase pair on the right foreground
      const fades = [0.6, 0.3]
      for (let i = 0; i < fades.length; i++) {
        const opts = ${isAfter ? '{ castShadow: true, receiveShadow: true }' : '{ castShadow: true }'}
        const imp = createImpostor(atlas, opts)
        imp.position.set(6 + i * 9, 0, 12)
        if (${isAfter ? 'true' : 'false'} && imp.setFade) imp.setFade(fades[i])
        scene.add(imp)
        imps.push(imp)
      }

      const cam = new T.PerspectiveCamera(40, W / H, 0.5, 300)
      cam.position.set(2, 16, 44)
      cam.lookAt(1, 5.5, 2)
      renderer.render(scene, cam)
      const dataUrl = renderer.domElement.toDataURL('image/png')
      imps.forEach((m) => m.dispose()); atlas.dispose(); tree.dispose(); renderer.dispose()
      return { dataUrl }
    }
  `

  const pr3Code = `
    import * as T from 'three'
    import { createTree, bakeImpostor, compressImpostorAtlas, createImpostor } from './src/index.js'
    import { lights, frame } from './editor/studio.js'
    window.runPR3 = async () => {
      const W = 512, H = 512
      const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
      renderer.setSize(W, H)
      document.body.appendChild(renderer.domElement)
      const scene = new T.Scene()
      scene.background = new T.Color(0x1f2630)
      lights(scene)
      const cam = new T.PerspectiveCamera(28, 1, 0.1, 200)
      const tree = createTree({ species: 'English Oak', seed: 413, resolution: 256, branches: 8, forks: 3 })
      frame(tree, cam)

      const bench = []
      let rawShot = '', bc3Shot = ''
      for (const cfg of [
        { grid: 5, tile: 128, supersample: 1 },
        { grid: 7, tile: 192, supersample: 1 },
        { grid: 9, tile: 256, supersample: 1 },
      ]) {
        const raw = bakeImpostor(renderer, tree, cfg)
        const t0 = performance.now()
        const comp = compressImpostorAtlas(renderer, raw)
        const encodeMs = performance.now() - t0

        const rawMesh = createImpostor(raw)
        const compMesh = createImpostor(comp)
        scene.add(rawMesh, compMesh)

        rawMesh.visible = true; compMesh.visible = false
        renderer.render(scene, cam)
        const gl = renderer.getContext()
        const a = new Uint8Array(W * H * 4)
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a)
        if (cfg.grid === 5) rawShot = renderer.domElement.toDataURL('image/png')

        rawMesh.visible = false; compMesh.visible = true
        renderer.render(scene, cam)
        const b = new Uint8Array(W * H * 4)
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b)
        if (cfg.grid === 5) bc3Shot = renderer.domElement.toDataURL('image/png')

        let inter = 0, union = 0, diff = 0
        for (let i = 0; i < a.length; i += 4) {
          // Compare foreground pixels (non-background)
          const bgA = Math.abs(a[i] - 31) + Math.abs(a[i + 1] - 38) + Math.abs(a[i + 2] - 48) < 12
          const bgB = Math.abs(b[i] - 31) + Math.abs(b[i + 1] - 38) + Math.abs(b[i + 2] - 48) < 12
          if (!bgA && !bgB) {
            inter++
            diff += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
          }
          if (!bgA || !bgB) union++
        }
        bench.push({
          preset: cfg.grid + 'x' + cfg.grid + ' @ ' + cfg.tile + 'px',
          atlasPx: raw.size,
          rawColourKB: Math.round(comp.rawColourBytes / 1024),
          bc3ColourKB: Math.round(comp.colourBytes / 1024),
          ratio: +(comp.rawColourBytes / comp.colourBytes).toFixed(2),
          encodeMs: +encodeMs.toFixed(1),
          iou: +(inter / union).toFixed(4),
          rgbMae: +(diff / (inter * 3)).toFixed(2),
        })
        scene.remove(rawMesh, compMesh)
        rawMesh.dispose(); compMesh.dispose(); comp.dispose(); raw.dispose()
      }
      tree.dispose(); renderer.dispose()
      return { bench, rawShot, bc3Shot }
    }
  `

  // PR 4: Side-by-side WebGL2 Adaptive vs WebGPU Standard vs WebGPU Meshlets benchmark + 5k-tree showcase shots!
  const pr4WebGPUCode = `
    import * as T from 'three/webgpu'
    import { MeshletDrawingPipeline } from 'three/addons/pipelines/MeshletDrawingPipeline.js'
    import { createWebGPUForest } from './src/webgpu.js'

    const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] }

    window.runWebGPUBench = async () => {
      const W = 1280, H = 720
      const renderer = new T.WebGPURenderer({ antialias: true, trackTimestamp: true })
      renderer.setPixelRatio(1)
      renderer.setSize(W, H)
      renderer.shadowMap.enabled = true
      document.body.appendChild(renderer.domElement)
      await renderer.init()
      const hasTs = renderer.backend.hasFeature?.('timestamp-query') ?? false
      const pipelines = {
        webgpu: renderer.drawingPipeline,
        meshlet: new MeshletDrawingPipeline({ lodThreshold: 1, shadowLodThreshold: 1 }),
      }

      const scene = new T.Scene()
      scene.background = new T.Color(0x8faac7)
      scene.fog = new T.FogExp2(0x8faac7, 0.0022)
      scene.add(new T.HemisphereLight(0xd9ecff, 0x4b4432, 1.35))
      const sun = new T.DirectionalLight(0xfff1d6, 2.8)
      sun.position.set(-70, 110, 60)
      sun.castShadow = true
      sun.shadow.mapSize.setScalar(2048)
      const sc = sun.shadow.camera
      sc.left = sc.bottom = -160; sc.right = sc.top = 160; sc.near = 1; sc.far = 420
      scene.add(sun)
      const ground = new T.Mesh(
        new T.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2),
        new T.MeshStandardNodeMaterial({ color: 0x455834, roughness: 0.96 })
      )
      ground.receiveShadow = true
      scene.add(ground)
      const cam = new T.PerspectiveCamera(45, W / H, 0.5, 1600)

      const rows = []
      const counts = [500, 2000, 5000, 15000]
      for (const count of counts) {
        const forest = createWebGPUForest('boreal', {
          count,
          seed: 734,
          speciesLimit: 3,
          variants: 1,
          resolution: 128,
          detail: 0.08,
          meshlet: true,
          wind: true,
        })
        scene.add(forest)
        const r = Math.min(220, Math.max(55, forest.plan.site.radius * 0.65))
        for (const mode of ['webgpu', 'meshlet']) {
          pipelines.meshlet.debug = false
          renderer.drawingPipeline = pipelines[mode]
          cam.position.set(0, 34, r)
          cam.lookAt(0, 6, 0)
          await renderer.compileAsync(scene, cam)
          // Warmup 35 frames (also lets meshlet stats settle)
          for (let f = 0; f < 35; f++) {
            const a = f * 0.02
            cam.position.set(Math.sin(a) * r, 34, Math.cos(a) * r)
            cam.lookAt(0, 6, 0)
            forest.updateWind(f * 0.016, 0.65, { direction: 35 })
            renderer.render(scene, cam)
            await new Promise((res) => requestAnimationFrame(res))
          }
          const dts = [], cpus = [], gpus = []
          let prev = performance.now()
          for (let f = 0; f < 75; f++) {
            await new Promise((res) => requestAnimationFrame(res))
            const now = performance.now()
            dts.push(now - prev)
            prev = now
            const a = (f + 35) * 0.02
            cam.position.set(Math.sin(a) * r, 34, Math.cos(a) * r)
            cam.lookAt(0, 6, 0)
            const t0 = performance.now()
            forest.updateWind(now * 0.001, 0.65, { direction: 35 })
            renderer.render(scene, cam)
            cpus.push(performance.now() - t0)
            if (hasTs) {
              try {
                const [rt, ct] = await Promise.all([
                  renderer.resolveTimestampsAsync('render'),
                  renderer.resolveTimestampsAsync('compute'),
                ])
                if (rt != null) gpus.push(rt + (ct || 0))
              } catch {}
            }
          }
          rows.push({
            count,
            mode,
            fps: +(1000 / median(dts)).toFixed(1),
            cpuMs: +median(cpus).toFixed(2),
            gpuMs: gpus.length ? +median(gpus).toFixed(2) : null,
            sceneTris: Math.round(forest.stats.triangles),
            drawnTris: mode === 'meshlet' ? pipelines.meshlet.info.triangles : renderer.info.render.triangles,
            clusters: mode === 'meshlet' ? pipelines.meshlet.info.clusters : 0,
            stdCalls: renderer.info.render.drawCalls,
          })
        }
        scene.remove(forest)
        forest.dispose()
      }

      // Capture 5,000-tree shaded + cluster-LOD debug shots via Playwright screenshot (triggered from host)
      const hero = createWebGPUForest('boreal', {
        count: 5000,
        seed: 734,
        speciesLimit: 3,
        variants: 1,
        resolution: 128,
        detail: 0.08,
        meshlet: true,
        wind: true,
      })
      scene.add(hero)
      renderer.drawingPipeline = pipelines.meshlet
      cam.position.set(0, 32, 95)
      cam.lookAt(0, 8, 0)
      window.__renderHero = async (debug) => {
        pipelines.meshlet.debug = debug
        await renderer.compileAsync(scene, cam)
        for (let f = 0; f < 35; f++) {
          hero.updateWind(1.2, 0.65, { direction: 35 })
          renderer.render(scene, cam)
          await new Promise((res) => requestAnimationFrame(res))
        }
        return { sceneTris: Math.round(hero.stats.triangles), clusters: pipelines.meshlet.info.clusters, drawnTris: pipelines.meshlet.info.triangles }
      }
      return rows
    }
  `

  const webgl2BenchCode = `
    import * as T from 'three'
    import { createForest } from './src/index.js'
    const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] }
    window.runWebGL2Bench = async () => {
      const W = 1280, H = 720
      const renderer = new T.WebGLRenderer({ antialias: true })
      renderer.setPixelRatio(1)
      renderer.setSize(W, H)
      renderer.shadowMap.enabled = true
      document.body.appendChild(renderer.domElement)
      const scene = new T.Scene()
      scene.background = new T.Color(0x8faac7)
      scene.fog = new T.FogExp2(0x8faac7, 0.0022)
      scene.add(new T.HemisphereLight(0xd9ecff, 0x4b4432, 1.35))
      const sun = new T.DirectionalLight(0xfff1d6, 2.8)
      sun.position.set(-70, 110, 60)
      sun.castShadow = true
      sun.shadow.mapSize.setScalar(2048)
      const sc = sun.shadow.camera
      sc.left = sc.bottom = -160; sc.right = sc.top = 160; sc.near = 1; sc.far = 420
      scene.add(sun)
      const ground = new T.Mesh(
        new T.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2),
        new T.MeshStandardMaterial({ color: 0x455834, roughness: 0.96 })
      )
      ground.receiveShadow = true
      scene.add(ground)
      const cam = new T.PerspectiveCamera(45, W / H, 0.5, 1600)

      const rows = []
      for (const count of [500, 2000, 5000, 15000]) {
        const forest = createForest('boreal', {
          count,
          seed: 734,
          speciesLimit: 3,
          variants: 1,
          resolution: 128,
          detail: 0.08,
          renderer,
        })
        scene.add(forest)
        forest.prewarm?.(renderer, cam, scene)
        const r = Math.min(220, Math.max(55, forest.plan.site.radius * 0.65))
        for (let f = 0; f < 15; f++) {
          const a = f * 0.02
          cam.position.set(Math.sin(a) * r, 34, Math.cos(a) * r)
          cam.lookAt(0, 6, 0)
          cam.updateMatrixWorld()
          forest.updateLOD?.(cam)
          forest.updateWind(f * 0.016, 0.65, { direction: 35 })
          renderer.render(scene, cam)
          await new Promise((res) => requestAnimationFrame(res))
        }
        const dts = [], cpus = [], lods = []
        let prev = performance.now()
        for (let f = 0; f < 75; f++) {
          await new Promise((res) => requestAnimationFrame(res))
          const now = performance.now()
          dts.push(now - prev)
          prev = now
          const a = (f + 15) * 0.02
          cam.position.set(Math.sin(a) * r, 34, Math.cos(a) * r)
          cam.lookAt(0, 6, 0)
          cam.updateMatrixWorld()
          const t0 = performance.now()
          forest.updateLOD?.(cam)
          const t1 = performance.now()
          forest.updateWind(now * 0.001, 0.65, { direction: 35 })
          renderer.render(scene, cam)
          lods.push(t1 - t0)
          cpus.push(performance.now() - t0)
        }
        rows.push({
          count,
          fps: +(1000 / median(dts)).toFixed(1),
          cpuMs: +median(cpus).toFixed(2),
          lodMs: +median(lods).toFixed(3),
          drawnTris: renderer.info.render.triangles,
          calls: renderer.info.render.calls,
          nearTrees: forest.stats.nearTrees ?? 0,
        })
        scene.remove(forest)
        forest.dispose()
      }
      renderer.dispose()
      return rows
    }
  `

  const bundles = {
    '/pr1-before.js': await bundleInline(pr1SceneCode('Before (main)'), mainWorktree),
    '/pr1-after.js': await bundleInline(pr1SceneCode('After (PR 1)'), REPO),
    '/pr2-before.js': await bundleInline(pr2SceneCode(false), mainWorktree),
    '/pr2-after.js': await bundleInline(pr2SceneCode(true), REPO),
    '/pr3.js': await bundleInline(pr3Code, REPO),
    '/pr4-webgpu.js': await bundleInline(pr4WebGPUCode, REPO),
    '/webgl2-before.js': await bundleInline(webgl2BenchCode, mainWorktree),
    '/webgl2-after.js': await bundleInline(webgl2BenchCode, REPO),
  }

  const server = createServer((req, res) => {
    if (bundles[req.url]) {
      res.setHeader('Content-Type', 'application/javascript')
      res.end(bundles[req.url])
      return
    }
    const script = new URL(req.url, 'http://127.0.0.1').searchParams.get('s') || ''
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(`<!doctype html><body style="margin:0;background:#111;overflow:hidden"><script type="module" src="${script}"></script></body>`)
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const baseUrl = `http://127.0.0.1:${server.address().port}`

  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-webgpu', '--use-angle=metal'],
  })

  async function stitchSideBySide(page, leftPngUrl, rightPngUrl, leftTitle, rightTitle, footer, outName) {
    const dataUrl = await page.evaluate(
      async ({ leftPngUrl, rightPngUrl, leftTitle, rightTitle, footer }) => {
        const load = (src) =>
          new Promise((res, rej) => {
            const img = new Image()
            img.onload = () => res(img)
            img.onerror = rej
            img.src = src
          })
        const [a, b] = await Promise.all([load(leftPngUrl), load(rightPngUrl)])
        const pad = 12,
          headerH = 38,
          footerH = footer ? 30 : 0
        const W = a.width + b.width + pad * 3
        const H = Math.max(a.height, b.height) + headerH + footerH + pad * 2
        const c = document.createElement('canvas')
        c.width = W
        c.height = H
        const ctx = c.getContext('2d')
        ctx.fillStyle = '#14181f'
        ctx.fillRect(0, 0, W, H)

        ctx.fillStyle = '#202632'
        ctx.fillRect(pad, pad, a.width, headerH - 4)
        ctx.fillRect(pad * 2 + a.width, pad, b.width, headerH - 4)
        ctx.font = '600 15px -apple-system, BlinkMacSystemFont, sans-serif'
        ctx.fillStyle = '#f2b880'
        ctx.fillText(leftTitle, pad + 12, pad + 23)
        ctx.fillStyle = '#7ce0a1'
        ctx.fillText(rightTitle, pad * 2 + a.width + 12, pad + 23)

        ctx.drawImage(a, pad, pad + headerH)
        ctx.drawImage(b, pad * 2 + a.width, pad + headerH)

        if (footer) {
          ctx.font = '500 13px ui-monospace, SFMono-Regular, monospace'
          ctx.fillStyle = '#c5cedd'
          ctx.fillText(footer, pad + 4, H - 12)
        }
        return c.toDataURL('image/png')
      },
      { leftPngUrl, rightPngUrl, leftTitle, rightTitle, footer },
    )
    const buf = Buffer.from(dataUrl.split(',')[1], 'base64')
    const outPath = join(OUT_DIR, outName)
    writeFileSync(outPath, buf)
    if (ARTIFACT_SHOTS) copyFileSync(outPath, join(ARTIFACT_SHOTS, outName))
    return outPath
  }

  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    page.on('pageerror', (e) => console.error('PAGE ERROR:', e))

    // PR 1 shot
    console.log('Capturing PR 1 before/after...')
    await page.goto(`${baseUrl}/?s=/pr1-before.js`)
    const pr1Before = await page.evaluate(() => window.renderShot())
    await page.goto(`${baseUrl}/?s=/pr1-after.js`)
    const pr1After = await page.evaluate(() => window.renderShot())
    await stitchSideBySide(
      page,
      pr1Before.dataUrl,
      pr1After.dataUrl,
      'BEFORE (main): local-space wind + crimson trees hidden (tint.g == 0)',
      'AFTER (PR 1): coherent world-space wind + crimson grove visible',
      '5 rotated English Oaks under +X wind (0°, 72°, 144°, 216°, 288°) + 60 crimson [1,0,0] Japanese Maple impostors',
      'pr1-wind-and-tint-before-after.png',
    )

    // PR 2 shot
    console.log('Capturing PR 2 before/after...')
    await page.goto(`${baseUrl}/?s=/pr2-before.js`)
    const pr2Before = await page.evaluate(() => window.renderShot())
    await page.goto(`${baseUrl}/?s=/pr2-after.js`)
    const pr2After = await page.evaluate(() => window.renderShot())
    await stitchSideBySide(
      page,
      pr2Before.dataUrl,
      pr2After.dataUrl,
      'BEFORE (main): impostors ignore shadows + hard switch only',
      'AFTER (PR 2): impostors receive shadows + Bayer fade (0.60, 0.30)',
      'Left foreground = real mesh reference in cliff shadow; adjacent row = depth impostors; right foreground = fade ramp',
      'pr2-impostor-shadows-fade-before-after.png',
    )

    // PR 3 shot + benchmark
    console.log('Running PR 3 BC3 parity & VRAM benchmark...')
    await page.goto(`${baseUrl}/?s=/pr3.js`)
    const pr3 = await page.evaluate(() => window.runPR3())
    const b0 = pr3.bench[0]
    await stitchSideBySide(
      page,
      pr3.rawShot,
      pr3.bc3Shot,
      `Uncompressed RGBA8 (${b0.rawColourKB} KB colour atlas)`,
      `PR 3 BC3 / DXT5 (${b0.bc3ColourKB} KB colour — 4.0x smaller)`,
      `English Oak 5x5@128px depth impostor · Silhouette IoU=${b0.iou} · RGB MAE=${b0.rgbMae}/255 · Pure-JS zero-dep encode`,
      'pr3-bc3-before-after.png',
    )

    // WebGL2 benchmarks (main vs improved)
    console.log('Running WebGL2 adaptive forest benchmark (main)...')
    await page.goto(`${baseUrl}/?s=/webgl2-before.js`)
    const webgl2Before = await page.evaluate(() => window.runWebGL2Bench())

    console.log('Running WebGL2 adaptive forest benchmark (PR 1+2)...')
    await page.goto(`${baseUrl}/?s=/webgl2-after.js`)
    const webgl2After = await page.evaluate(() => window.runWebGL2Bench())

    // PR 4 WebGPU Standard vs MeshletDrawingPipeline benchmark + shots
    console.log('Running WebGPU Standard vs MeshletDrawingPipeline benchmark...')
    await page.goto(`${baseUrl}/?s=/pr4-webgpu.js`)
    const webgpuRows = await page.evaluate(() => window.runWebGPUBench())

    console.log('Capturing PR 4 5,000-tree WebGPU MeshletDrawingPipeline shots...')
    const heroShadedInfo = await page.evaluate(() => window.__renderHero(false))
    const shadedPng = await page.screenshot({ type: 'png' })
    const heroDebugInfo = await page.evaluate(() => window.__renderHero(true))
    const debugPng = await page.screenshot({ type: 'png' })
    await stitchSideBySide(
      page,
      'data:image/png;base64,' + shadedPng.toString('base64'),
      'data:image/png;base64,' + debugPng.toString('base64'),
      `PR 4 WebGPU MeshletDrawingPipeline (5,000 full-3D trees, ${(heroShadedInfo.sceneTris / 1e6).toFixed(1)}M source tris)`,
      `GPU Cluster LOD Debug View (${heroDebugInfo.clusters.toLocaleString()} clusters, ${(heroDebugInfo.drawnTris / 1e6).toFixed(2)}M drawn tris)`,
      'Stock three@0.187.0 · Zero impostors · Live TSL world-space wind + directional shadows · 0 standard-path fallback tris',
      'pr4-webgpu-meshlets.png',
    )

    return { pr3: pr3.bench, webgl2Before, webgl2After, webgpuRows, heroShadedInfo }
  } finally {
    await browser.close()
    server.close()
  }
}

try {
  console.log('Running PR 1 Node CPU scaling benchmark (main vs PR 1)...')
  const pr1Cpu = await runPR1CpuBench()
  const browserRes = await runBrowserSuite()
  const results = { pr1Cpu, ...browserRes }
  const jsonPath = join(OUT_DIR, 'benchmark-results.json')
  writeFileSync(jsonPath, JSON.stringify(results, null, 2))
  if (ARTIFACT_SHOTS) copyFileSync(jsonPath, join(ARTIFACT_SHOTS, 'benchmark-results.json'))
  console.log('DONE:', jsonPath)
  console.log(JSON.stringify(results, null, 2))
} finally {
  cleanup()
}
