import * as T from 'three/webgpu'
import { MeshletDrawingPipeline } from 'three/addons/pipelines/MeshletDrawingPipeline.js'
import { createWebGPUForest } from '../../src/webgpu.js'

const q = new URLSearchParams(location.search)
const state = {
  mode: q.get('mode') || 'meshlet',
  count: Number(q.get('count') || 5000),
  shadows: q.get('shadows') !== '0',
  wind: q.get('wind') !== '0',
  debug: q.get('debug') === '1',
  fly: q.get('fly') !== '0',
}

const statusEl = document.getElementById('status')
const statsEl = document.getElementById('stats')
const benchEl = document.getElementById('benchOut')
const fmt = (v) =>
  v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'k' : String(Math.round(v))
const median = (a) => {
  if (!a.length) return NaN
  const s = [...a].sort((x, y) => x - y)
  return s[s.length >> 1]
}

const renderer = new T.WebGPURenderer({ antialias: true, trackTimestamp: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
renderer.shadowMap.enabled = true
document.body.appendChild(renderer.domElement)
await renderer.init()
const hasTimestamps = renderer.backend.hasFeature?.('timestamp-query') ?? false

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
sc.left = sc.bottom = -160
sc.right = sc.top = 160
sc.near = 1
sc.far = 420
scene.add(sun)

const ground = new T.Mesh(
  new T.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2),
  new T.MeshStandardNodeMaterial({ color: 0x455834, roughness: 0.96 }),
)
ground.receiveShadow = true
scene.add(ground)

const camera = new T.PerspectiveCamera(45, innerWidth / innerHeight, 0.5, 1600)
let forest = null
let builtCount = 0
let preparing = false
let flyT = 0
let last = performance.now()
let hudTimer = 0
const samples = { dt: [], cpu: [], gpu: [] }

function placeCamera(dt) {
  if (state.fly) flyT += dt
  const r = Math.min(260, Math.max(45, (forest?.plan.site.radius ?? 90) * 0.7))
  const a = flyT * 0.14
  camera.position.set(Math.sin(a) * r, 34 + Math.sin(a * 1.7) * 8, Math.cos(a) * r)
  camera.lookAt(0, 6, 0)
}

async function apply() {
  preparing = true
  renderer.setAnimationLoop(null)
  if (!forest || builtCount !== state.count) {
    statusEl.textContent = `Generating ${state.count.toLocaleString()} procedural trees…`
    await new Promise((r) => setTimeout(r, 16))
    if (forest) {
      scene.remove(forest)
      forest.dispose()
    }
    forest = createWebGPUForest('boreal', {
      count: state.count,
      seed: 734,
      speciesLimit: 3,
      variants: 1,
      resolution: 128,
      detail: 0.08,
      meshlet: true,
      wind: true,
    })
    scene.add(forest)
    builtCount = state.count
  }
  sun.castShadow = state.shadows
  pipelines.meshlet.debug = state.debug
  renderer.drawingPipeline = pipelines[state.mode]
  placeCamera(0)
  statusEl.textContent = state.mode === 'meshlet' ? 'Building GPU meshlets & compiling…' : 'Compiling…'
  await renderer.compileAsync(scene, camera)
  statusEl.textContent = ''
  document.querySelectorAll('#hud button[data-k]').forEach((b) => {
    const k = b.dataset.k,
      v = b.dataset.v
    b.classList.toggle('on', v === 'toggle' ? !!state[k] : String(state[k]) === v)
  })
  samples.dt.length = samples.cpu.length = samples.gpu.length = 0
  last = performance.now()
  preparing = false
  renderer.setAnimationLoop(frame)
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000)
  samples.dt.push(now - last)
  last = now
  placeCamera(dt)
  const t0 = performance.now()
  forest.updateWind(now * 0.001, state.wind ? 0.65 : 0, { direction: 35 })
  renderer.render(scene, camera)
  samples.cpu.push(performance.now() - t0)
  if (hasTimestamps) {
    Promise.all([renderer.resolveTimestampsAsync('render'), renderer.resolveTimestampsAsync('compute')])
      .then(([r, c]) => {
        if (r != null) samples.gpu.push(r + (c || 0))
      })
      .catch(() => {})
  }
  if ((hudTimer += dt) > 0.25) {
    hudTimer = 0
    const fps = 1000 / median(samples.dt.slice(-60))
    const lines = [
      `trees: ${forest.stats.trees.toLocaleString()}   scene tris: ${fmt(forest.stats.triangles)}`,
      `fps: ${fps.toFixed(0)}   cpu: ${median(samples.cpu.slice(-60)).toFixed(2)} ms   gpu: ${samples.gpu.length ? median(samples.gpu.slice(-60)).toFixed(2) + ' ms' : 'n/a'}`,
      `std draw calls: ${renderer.info.render.drawCalls}   std tris: ${fmt(renderer.info.render.triangles)}`,
    ]
    if (state.mode === 'meshlet')
      lines.push(`meshlet: ${fmt(pipelines.meshlet.info.triangles)} tris in ${fmt(pipelines.meshlet.info.clusters)} clusters`)
    statsEl.textContent = lines.join('\n')
  }
}

document.querySelectorAll('#hud button[data-k]').forEach((b) =>
  b.addEventListener('click', () => {
    if (preparing) return
    const k = b.dataset.k,
      v = b.dataset.v
    state[k] = v === 'toggle' ? !state[k] : k === 'count' ? Number(v) : v
    apply()
  }),
)
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
})

document.getElementById('runBench').addEventListener('click', async () => {
  if (preparing) return
  benchEl.style.display = 'block'
  benchEl.textContent = 'trees   pipeline  fps   cpu ms  gpu ms  scene tris  drawn tris\n'
  for (const count of [500, 2000, 5000, 15000]) {
    for (const mode of ['webgpu', 'meshlet']) {
      Object.assign(state, { count, mode, fly: true, debug: false })
      flyT = 0
      await apply()
      await new Promise((r) => setTimeout(r, 1200))
      samples.dt.length = samples.cpu.length = samples.gpu.length = 0
      await new Promise((r) => setTimeout(r, 2500))
      const fps = 1000 / median(samples.dt)
      const cpu = median(samples.cpu)
      const gpu = samples.gpu.length ? median(samples.gpu) : null
      const drawn = mode === 'meshlet' ? pipelines.meshlet.info.triangles : renderer.info.render.triangles
      benchEl.textContent += `${String(count).padEnd(7)} ${mode.padEnd(9)} ${fps.toFixed(0).padStart(4)} ${cpu.toFixed(2).padStart(7)} ${(gpu == null ? 'n/a' : gpu.toFixed(2)).padStart(7)} ${fmt(forest.stats.triangles).padStart(11)} ${fmt(drawn).padStart(11)}\n`
    }
  }
})

await apply()
