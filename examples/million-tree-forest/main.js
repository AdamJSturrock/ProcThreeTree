import * as T from 'three/webgpu'
import {
  Fn,
  If,
  attribute,
  atomicAdd,
  atomicLoad,
  atomicStore,
  cameraPosition,
  clamp,
  cos,
  cross,
  dFdx,
  dFdy,
  dot,
  float,
  floor,
  fract,
  fwidth,
  hash,
  instanceIndex,
  instancedArray,
  log2,
  max,
  min,
  mix,
  normalize,
  positionGeometry,
  normalGeometry,
  screenCoordinate,
  select,
  sin,
  sqrt,
  storage,
  texture,
  uint,
  uniform,
  uniformArray,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import * as WGL from 'three'
import { createForestModel, bakeImpostor, encodeBC3 } from '../../src/index.js'

const $ = (id) => document.getElementById(id)
const setLoad = (pct, msg, title) => {
  $('loading').style.display = 'flex'
  if (title) $('loadTitle').textContent = title
  $('bar').style.width = pct + '%'
  $('loadMsg').textContent = msg
}

const WORLDS = {
  alpine: {
    label: 'Alpine Forest & Wildflower Meadow',
    trees: [
      { species: 'Norway Spruce', seed: 101 },
      { species: 'Scots Pine', seed: 207 },
      { species: 'Silver Birch', seed: 309 },
    ],
    flora: [
      { species: 'Blue Fescue', seed: 11, scale: 1.45 },
      { species: 'Western Sword Fern', seed: 23, scale: 1.05 },
      { species: 'Oxeye Daisy', seed: 37, scale: 1.25 },
      { species: 'Royal Bluebell', seed: 51, scale: 1.7 },
    ],
    skyTop: 0x4f7db8,
    skyHorizon: 0xb6cde3,
    fog: 0xa9c3db,
    fogDensity: 0.00016,
    sunDir: [-0.55, 0.58, 0.6],
    sunColor: 0xfff0d4,
    sunPower: 3.1,
    hemiSky: 0xd5eaff,
    hemiGround: 0x475234,
    hemiPower: 1.35,
    groundLow: [0.16, 0.25, 0.1],
    groundMeadow: [0.22, 0.31, 0.12],
    groundHigh: [0.24, 0.26, 0.22],
    tintBase: [0.86, 0.86, 0.86],
    tintRange: [0.28, 0.28, 0.28],
  },
  autumn: {
    label: 'Golden Autumn Woodland',
    trees: [
      { species: 'English Oak', seed: 413 },
      { species: 'Red Maple', seed: 512 },
      { species: 'Japanese Maple', seed: 618 },
    ],
    flora: [
      { species: 'Fountain Grass', seed: 14, scale: 0.95 },
      { species: 'Western Sword Fern', seed: 27, scale: 1.0 },
      { species: 'Common Poppy', seed: 39, scale: 1.2 },
      { species: 'Oxeye Daisy', seed: 52, scale: 1.15 },
    ],
    skyTop: 0x5c7ca8,
    skyHorizon: 0xdcc4a8,
    fog: 0xd0bda8,
    fogDensity: 0.00017,
    sunDir: [-0.72, 0.42, 0.55],
    sunColor: 0xffd59c,
    sunPower: 3.3,
    hemiSky: 0xffe4c7,
    hemiGround: 0x5c4228,
    hemiPower: 1.3,
    groundLow: [0.24, 0.18, 0.09],
    groundMeadow: [0.3, 0.24, 0.11],
    groundHigh: [0.28, 0.22, 0.16],
    tintBase: [0.95, 0.72, 0.58],
    tintRange: [0.25, 0.32, 0.2],
  },
  tropical: {
    label: 'Tropical Rainforest',
    trees: [
      { species: 'Kapok', seed: 701 },
      { species: 'Coconut Palm', seed: 719 },
      { species: 'African Baobab', seed: 733 },
    ],
    flora: [
      { species: 'Western Sword Fern', seed: 18, scale: 1.3 },
      { species: 'Fountain Grass', seed: 31, scale: 1.15 },
      { species: 'Large-leaved Lupine', seed: 44, scale: 1.05 },
      { species: 'Common Poppy', seed: 58, scale: 1.25 },
    ],
    skyTop: 0x3b84bf,
    skyHorizon: 0xaed9d4,
    fog: 0x9ecbc7,
    fogDensity: 0.00018,
    sunDir: [-0.45, 0.76, 0.47],
    sunColor: 0xfff5db,
    sunPower: 3.2,
    hemiSky: 0xcff5ef,
    hemiGround: 0x334c26,
    hemiPower: 1.4,
    groundLow: [0.11, 0.21, 0.08],
    groundMeadow: [0.17, 0.29, 0.1],
    groundHigh: [0.2, 0.25, 0.15],
    tintBase: [0.85, 0.9, 0.8],
    tintRange: [0.25, 0.24, 0.22],
  },
  exoplanet: {
    label: 'Exoplanet Kepler-442b',
    trees: [
      { species: "Dragon's Blood Tree", seed: 808 },
      { species: 'African Baobab', seed: 821 },
      { species: 'Japanese Maple', seed: 839 },
    ],
    flora: [
      { species: 'Pink Muhly', seed: 19, scale: 1.2 },
      { species: 'Large-leaved Lupine', seed: 33, scale: 1.25 },
      { species: 'Common Poppy', seed: 47, scale: 1.35 },
      { species: 'Blue Fescue', seed: 61, scale: 1.5 },
    ],
    skyTop: 0x1b1a3c,
    skyHorizon: 0x8e4c64,
    fog: 0x734157,
    fogDensity: 0.00019,
    sunDir: [-0.74, 0.36, 0.56],
    sunColor: 0xffa676,
    sunPower: 3.5,
    hemiSky: 0x9cb4ff,
    hemiGround: 0x4b2434,
    hemiPower: 1.35,
    groundLow: [0.14, 0.09, 0.14],
    groundMeadow: [0.22, 0.12, 0.18],
    groundHigh: [0.18, 0.14, 0.22],
    tintBase: [1.05, 0.48, 0.62],
    tintRange: [0.35, 0.35, 0.45],
  },
}

const q = new URLSearchParams(location.search)
const state = {
  world: WORLDS[q.get('world')] ? q.get('world') : 'alpine',
  count: Number(q.get('trees') || 1000000),
  variants: Number(q.get('variants') || 3) === 6 ? 6 : 3,
  view: q.get('view') || 'meadow',
  fly: q.get('fly') !== '0',
  wind: q.get('wind') !== '0',
  tiers: q.get('tiers') === '1',
}

const MAX_TREES = 1000000
const NEAR_CAP_PER_SPECIES = 260
const MID_CAP = 320000
const FAR_CAP = 850000
const WORLD_HALF = 2350
// 8x8 grid (64 baked hemisphere angles!) of 128px tiles = 1024x1024 exact
// power-of-two so every mip down to 4x4 per tile stays aligned with zero bleed.
const IMPOSTOR_GRID = 8
const IMPOSTOR_TILE = 128
const ATLAS_SIZE = IMPOSTOR_GRID * IMPOSTOR_TILE // 1024
const MAX_SAFE_MIP = 5 // 1024 -> 512 -> 256 -> 128 -> 64 -> 32 (4x4 per tile)

// Ground-level undergrowth ring (snapped to world grid around camera: zero slide/flicker!)
const FLORA_GRID = 152 // 152 x 152 = 23,104 live ProcThreeTree grasses/flowers/ferns around camera
const FLORA_STEP = 0.78 // dense lush meadow carpet around the viewer
const FLORA_CAP_PER_SPECIES = 7500

// ── Organic rolling hills & sunlit wildflower clearings (no flat river!) ─────
function terrainHeightJS(x, z) {
  const hills =
    Math.sin(x * 0.0019 + 0.4) * Math.cos(z * 0.0018 - 0.3) * 52 +
    Math.sin(x * 0.0048 - z * 0.0041) * 20 +
    Math.cos(x * 0.0105 + z * 0.0092) * 6.5
  // Gentle alpine bowl in the centre so the meadow walk has sweeping mountain views
  const d = Math.hypot(x, z)
  const bowl = Math.pow(Math.min(1, d / 2400), 2.1) * 145
  return hills * 0.6 + 38 + bowl
}

function terrainHeightTSL(x, z) {
  const hills = sin(x.mul(0.0019).add(0.4))
    .mul(cos(z.mul(0.0018).sub(0.3)))
    .mul(52)
    .add(sin(x.mul(0.0048).sub(z.mul(0.0041))).mul(20))
    .add(cos(x.mul(0.0105).add(z.mul(0.0092))).mul(6.5))
  const d = sqrt(x.mul(x).add(z.mul(z)))
  const bowl = clamp(d.div(2400), 0, 1).pow(2.1).mul(145)
  return hills.mul(0.6).add(38).add(bowl)
}

// Smooth organic meadow clearings (1 = open flower meadow, 0 = dense forest)
function clearingMaskJS(x, z) {
  const mainMeadow = Math.exp(-((x * x + z * z) / (58 * 58)))
  const patches = Math.sin(x * 0.0085 + 1.1) * Math.cos(z * 0.0078 - 0.6)
  return Math.max(mainMeadow, patches > 0.78 ? (patches - 0.78) / 0.22 : 0)
}

function clearingMaskTSL(x, z) {
  const mainMeadow = x.mul(x).add(z.mul(z)).div(58 * 58).negate().exp()
  const patches = sin(x.mul(0.0085).add(1.1)).mul(cos(z.mul(0.0078).sub(0.6)))
  const patchMask = clamp(patches.sub(0.78).div(0.22), 0, 1)
  return max(mainMeadow, patchMask)
}

// Build premultiplied mip chain down to 1x1 (levels 0..MAX_SAFE_MIP filter inside tiles)
function buildMipChain(srcRGBA, size, isColour) {
  const levels = [{ data: srcRGBA, width: size, height: size }]
  let cur = srcRGBA
  let w = size
  while (w > 1) {
    const nw = w >> 1
    const next = new Uint8Array(nw * nw * 4)
    for (let y = 0; y < nw; y++) {
      const y0 = y * 2,
        y1 = y0 + 1
      for (let x = 0; x < nw; x++) {
        const x0 = x * 2,
          x1 = x0 + 1
        const i00 = (y0 * w + x0) * 4
        const i10 = (y0 * w + x1) * 4
        const i01 = (y1 * w + x0) * 4
        const i11 = (y1 * w + x1) * 4
        const o = (y * nw + x) * 4
        if (isColour) {
          const a0 = cur[i00 + 3] / 255
          const a1 = cur[i10 + 3] / 255
          const a2 = cur[i01 + 3] / 255
          const a3 = cur[i11 + 3] / 255
          const aAvg = (a0 + a1 + a2 + a3) * 0.25
          const aOut = Math.min(1, aAvg * 1.1)
          for (let c = 0; c < 3; c++) {
            const c0 = cur[i00 + c] / 255
            const c1 = cur[i10 + c] / 255
            const c2 = cur[i01 + c] / 255
            const c3 = cur[i11 + c] / 255
            const lin0 = a0 > 0.004 ? (c0 * c0) / a0 : 0
            const lin1 = a1 > 0.004 ? (c1 * c1) / a1 : 0
            const lin2 = a2 > 0.004 ? (c2 * c2) / a2 : 0
            const lin3 = a3 > 0.004 ? (c3 * c3) / a3 : 0
            const linAvg = (lin0 + lin1 + lin2 + lin3) * 0.25
            const premul = aAvg > 0.004 ? Math.sqrt(Math.max(0, linAvg / aAvg)) * aOut : 0
            next[o + c] = Math.min(255, Math.round(premul * 255))
          }
          next[o + 3] = Math.min(255, Math.round(aOut * 255))
        } else {
          for (let c = 0; c < 4; c++) {
            next[o + c] = (cur[i00 + c] + cur[i10 + c] + cur[i01 + c] + cur[i11 + c] + 2) >> 2
          }
        }
      }
    }
    levels.push({ data: next, width: nw, height: nw })
    cur = next
    w = nw
  }
  return levels
}

function buildWorldAssets(worldDef, variantCount = 3) {
  const offscreen = new WGL.WebGLRenderer({ antialias: false, preserveDrawingBuffer: false })
  offscreen.setSize(16, 16)

  // Expand 3 base species to 6 procedural seed variants when requested
  const treeSpecs =
    variantCount === 6
      ? [
          ...worldDef.trees,
          ...worldDef.trees.map((t, i) => ({ species: t.species, seed: t.seed + 137 + i * 29 })),
        ]
      : worldDef.trees

  const rgbaLayerBytes = ATLAS_SIZE * ATLAS_SIZE * 4
  const speciesData = []
  const perSpeciesColourMips = []
  const perSpeciesSurfaceMips = []

  for (let s = 0; s < treeSpecs.length; s++) {
    setLoad(
      12 + Math.round((s / treeSpecs.length) * 56),
      `Baking 64-angle BC3 impostor ${s + 1}/${treeSpecs.length}: ${treeSpecs[s].species}…`,
      worldDef.label,
    )
    const tree = createForestModel(treeSpecs[s], { detail: 0.045, resolution: 128, meshlets: false })
    const atlas = bakeImpostor(offscreen, tree, {
      system: 'depth',
      grid: IMPOSTOR_GRID,
      tile: IMPOSTOR_TILE,
      supersample: 1,
    })
    const colourRGBA = new Uint8Array(rgbaLayerBytes)
    const surfaceRGBA = new Uint8Array(rgbaLayerBytes)
    offscreen.readRenderTargetPixels(atlas.target, 0, 0, ATLAS_SIZE, ATLAS_SIZE, colourRGBA, 0, 0)
    offscreen.readRenderTargetPixels(atlas.target, 0, 0, ATLAS_SIZE, ATLAS_SIZE, surfaceRGBA, 0, 1)

    perSpeciesColourMips.push(buildMipChain(colourRGBA, ATLAS_SIZE, true))
    perSpeciesSurfaceMips.push(buildMipChain(surfaceRGBA, ATLAS_SIZE, false))

    let rSum = 0,
      gSum = 0,
      bSum = 0,
      wSum = 0
    for (let i = 0; i < colourRGBA.length; i += 4) {
      const a = colourRGBA[i + 3] / 255
      if (a > 0.25) {
        const rr = colourRGBA[i] / (255 * a)
        const gg = colourRGBA[i + 1] / (255 * a)
        const bb = colourRGBA[i + 2] / (255 * a)
        rSum += rr * rr * a
        gSum += gg * gg * a
        bSum += bb * bb * a
        wSum += a
      }
    }
    const avgRgb = wSum > 0 ? [rSum / wSum, gSum / wSum, bSum / wSum] : [0.12, 0.24, 0.09]
    speciesData.push({
      name: treeSpecs[s].species,
      tree,
      height: tree.bounds.max.y - tree.bounds.min.y,
      center: atlas.center.clone(),
      radius: atlas.radius,
      avgRgb,
    })
    atlas.dispose()
  }
  offscreen.dispose()

  setLoad(72, 'Generating meadow grasses, ferns & wildflowers…')
  const floraData = worldDef.flora.map((f) => {
    const plant = createForestModel({ species: f.species, seed: f.seed }, { detail: 1, resolution: 128, meshlets: false })
    return { name: f.species, plant, scale: f.scale, height: plant.bounds.max.y - plant.bounds.min.y }
  })

  const numMips = perSpeciesColourMips[0].length
  const S = treeSpecs.length
  const bc3Mipmaps = []
  const rgbaMipmaps = []
  const surfaceMipmaps = []
  let bc3TotalBytes = 0
  let rawTotalBytes = 0

  for (let m = 0; m < numMips; m++) {
    const mw = perSpeciesColourMips[0][m].width
    const mh = perSpeciesColourMips[0][m].height
    const rgbaPerLayer = mw * mh * 4
    const bc3PerLayer = Math.ceil(mw / 4) * Math.ceil(mh / 4) * 16
    const rgbaLevel = new Uint8Array(rgbaPerLayer * S)
    const bc3Level = new Uint8Array(bc3PerLayer * S)
    const surfLevel = new Uint8Array(rgbaPerLayer * S)
    for (let s = 0; s < S; s++) {
      const cSrc = perSpeciesColourMips[s][m].data
      const sSrc = perSpeciesSurfaceMips[s][m].data
      rgbaLevel.set(cSrc, s * rgbaPerLayer)
      surfLevel.set(sSrc, s * rgbaPerLayer)
      bc3Level.set(encodeBC3(cSrc, mw, mh, { premultiplied: true }), s * bc3PerLayer)
    }
    bc3Mipmaps.push({ data: bc3Level, width: mw, height: mh })
    rgbaMipmaps.push({ data: rgbaLevel, width: mw, height: mh })
    surfaceMipmaps.push({ data: surfLevel, width: mw, height: mh })
    bc3TotalBytes += bc3Level.byteLength
    rawTotalBytes += rgbaLevel.byteLength
  }

  return { speciesData, floraData, bc3Mipmaps, rgbaMipmaps, surfaceMipmaps, bc3TotalBytes, rawTotalBytes }
}

async function main() {
  if (!navigator.gpu) {
    setLoad(100, 'WebGPU is required for this 1,000,000-tree compute showcase (Chrome, Edge, or Safari 26+).')
    return
  }

  setLoad(6, 'Initialising Three.js r187 WebGPU…')
  const renderer = new T.WebGPURenderer({ antialias: true, trackTimestamp: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  renderer.setSize(innerWidth, innerHeight)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  document.body.appendChild(renderer.domElement)
  await renderer.init()
  const hasTimestamps = renderer.backend.hasFeature?.('timestamp-query') ?? false
  const hasBC = renderer.backend.hasFeature?.('texture-compression-bc') ?? false

  const camera = new T.PerspectiveCamera(50, innerWidth / innerHeight, 0.35, 7800)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.maxPolarAngle = Math.PI * 0.495
  controls.addEventListener('start', () => {
    state.fly = false
    syncButtons()
  })

  function applyView(v) {
    state.view = v
    if (v === 'meadow') {
      const y = terrainHeightJS(0, 26)
      camera.position.set(0, y + 2.2, 26)
      controls.target.set(8, y + 4.5, -55)
    } else if (v === 'valley') {
      const y = terrainHeightJS(0, 380)
      camera.position.set(0, y + 65, 380)
      controls.target.set(0, y + 18, -220)
    } else if (v === 'canopy') {
      const y = terrainHeightJS(120, 140)
      camera.position.set(120, y + 28, 140)
      controls.target.set(220, y + 22, -40)
    } else {
      camera.position.set(0, 360, 1450)
      controls.target.set(0, 45, -450)
    }
    controls.update()
  }

  let activeWorld = null
  let switching = false

  async function loadWorld(worldKey) {
    if (switching) return
    switching = true
    renderer.setAnimationLoop(null)
    if (activeWorld) activeWorld.dispose()

    state.world = worldKey
    const worldDef = WORLDS[worldKey]
    const assets = buildWorldAssets(worldDef, state.variants)
    const { speciesData, floraData, bc3Mipmaps, rgbaMipmaps, surfaceMipmaps } = assets
    const S = speciesData.length
    const F = floraData.length

    setLoad(82, 'Uploading GPU buffers & compiling WebGPU shaders…')

    const owned = []
    let colourArrayTex
    if (hasBC) {
      colourArrayTex = new T.CompressedArrayTexture(bc3Mipmaps, ATLAS_SIZE, ATLAS_SIZE, S)
      colourArrayTex.format = T.RGBA_S3TC_DXT5_Format
    } else {
      colourArrayTex = new T.DataArrayTexture(rgbaMipmaps[0].data, ATLAS_SIZE, ATLAS_SIZE, S)
      colourArrayTex.mipmaps = rgbaMipmaps
    }
    colourArrayTex.minFilter = T.LinearMipmapLinearFilter
    colourArrayTex.magFilter = T.LinearFilter
    colourArrayTex.generateMipmaps = false
    colourArrayTex.flipY = false
    colourArrayTex.needsUpdate = true
    owned.push(() => colourArrayTex.dispose())

    const surfaceArrayTex = new T.DataArrayTexture(surfaceMipmaps[0].data, ATLAS_SIZE, ATLAS_SIZE, S)
    surfaceArrayTex.mipmaps = surfaceMipmaps
    surfaceArrayTex.minFilter = T.LinearMipmapLinearFilter
    surfaceArrayTex.magFilter = T.LinearFilter
    surfaceArrayTex.generateMipmaps = false
    surfaceArrayTex.flipY = false
    surfaceArrayTex.needsUpdate = true
    owned.push(() => surfaceArrayTex.dispose())

    const scene = new T.Scene()
    const fogColor = new T.Color(worldDef.fog)
    scene.background = fogColor

    const sunDir = new T.Vector3(...worldDef.sunDir).normalize()
    const sunCol = new T.Color(worldDef.sunColor).multiplyScalar(worldDef.sunPower)
    const skyCol = new T.Color(worldDef.hemiSky).multiplyScalar(worldDef.hemiPower)
    const groundCol = new T.Color(worldDef.hemiGround).multiplyScalar(worldDef.hemiPower)

    // ── Shared Uniforms ─────────────────────────────────────────────────────
    const u = {
      count: uniform(state.count),
      gridSide: uniform(Math.ceil(Math.sqrt(state.count))),
      focal: uniform(800),
      time: uniform(0),
      windStrength: uniform(state.wind ? 0.65 : 0),
      showTiers: uniform(state.tiers ? 1 : 0),
      camPos: uniform(new T.Vector3()),
      floraOrigin: uniform(new T.Vector2()),
      sunDir: uniform(sunDir),
      sunCol: uniform(sunCol),
      skyCol: uniform(skyCol),
      groundCol: uniform(groundCol),
      fogCol: uniform(fogColor),
      fogDensity: uniform(worldDef.fogDensity),
      tintBase: uniform(new T.Vector3(...worldDef.tintBase)),
      tintRange: uniform(new T.Vector3(...worldDef.tintRange)),
      planes: Array.from({ length: 6 }, () => uniform(new T.Vector4())),
    }

    // ── Unified Lighting + Fog Function (IDENTICAL across ALL 3 Tree Tiers + Flora!) ──
    // Using the exact same lighting equation + 0.55 AO factor eliminates the
    // brightness/hue seam between Near 3D meshes, Mid BC3 impostors, and Far splats!
    const shadeCanopy = (linearAlb, nWorld, dist) => {
      const nl = max(float(0), dot(nWorld, u.sunDir))
      const back = max(float(0), dot(nWorld, u.sunDir).negate()).mul(0.24)
      const hemiL = mix(u.groundCol, u.skyCol, nWorld.y.mul(0.5).add(0.5))
      const directL = u.sunCol.mul(nl.mul(0.76).add(0.12).add(back))
      const lit = linearAlb.mul(hemiL.add(directL)).mul(0.31831)
      const f = u.fogDensity.mul(dist)
      const fogFactor = float(1).sub(f.mul(f).negate().exp())
      return mix(lit, u.fogCol, clamp(fogFactor, 0, 1))
    }

    // ── Sky Dome (follows camera so far plane never clips it) ───────────────
    let skyDome
    {
      const skyGeo = new T.SphereGeometry(6200, 32, 16)
      const skyMat = new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, fog: false })
      const topC = uniform(new T.Color(worldDef.skyTop))
      const horC = uniform(new T.Color(worldDef.skyHorizon))
      const sunGlowC = uniform(new T.Color(worldDef.sunColor))
      const dir = varying(normalize(positionGeometry))
      skyMat.colorNode = Fn(() => {
        const d = normalize(dir)
        const t = clamp(d.y, 0, 1).pow(0.55)
        const base = mix(horC, topC, t)
        const sDot = max(float(0), dot(d, u.sunDir))
        const halo = sDot.pow(18).mul(0.35).add(sDot.pow(360).mul(1.8))
        return vec4(base.add(sunGlowC.mul(halo)), 1)
      })()
      skyDome = new T.Mesh(skyGeo, skyMat)
      skyDome.frustumCulled = false
      scene.add(skyDome)
      owned.push(() => {
        skyGeo.dispose()
        skyMat.dispose()
      })
    }

    // ── Organic Rolling Terrain (NO river — grassy clearings, forest floor, mountain ridges) ──
    {
      const segs = 220
      const geo = new T.PlaneGeometry(WORLD_HALF * 2.35, WORLD_HALF * 2.35, segs, segs)
      geo.rotateX(-Math.PI / 2)
      const pos = geo.attributes.position
      for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeightJS(pos.getX(i), pos.getZ(i)))
      geo.computeVertexNormals()
      const mat = new T.MeshBasicNodeMaterial({ fog: false })
      const wp = varying(positionGeometry)
      const wn = varying(normalGeometry)
      const cLow = uniform(new T.Vector3(...worldDef.groundLow))
      const cMeadow = uniform(new T.Vector3(...worldDef.groundMeadow))
      const cHigh = uniform(new T.Vector3(...worldDef.groundHigh))
      mat.colorNode = Fn(() => {
        const n = normalize(wn)
        const clearing = clearingMaskTSL(wp.x, wp.z)
        const elev = clamp(wp.y.sub(30).div(170), 0, 1)
        const macro = sin(wp.x.mul(0.03)).mul(cos(wp.z.mul(0.027))).mul(0.08).add(1.0)
        // Subtle canopy ground-shadow darkening under forested areas vs sunlit meadows
        const canopyAO = mix(float(0.68), float(1.0), clearing)
        const soil = mix(mix(cLow, cHigh, elev), cMeadow, clearing).mul(macro).mul(canopyAO)
        const dist = cameraPosition.sub(wp).length()
        return vec4(shadeCanopy(soil, n, dist), 1)
      })()
      const terrain = new T.Mesh(geo, mat)
      scene.add(terrain)
      owned.push(() => {
        geo.dispose()
        mat.dispose()
      })
    }

    const spHeights = uniformArray(speciesData.map((d) => d.height))
    const spCenters = uniformArray(speciesData.map((d) => d.center))
    const spRadii = uniformArray(speciesData.map((d) => d.radius))
    const spAvgCols = uniformArray(speciesData.map((d) => new T.Vector3(...d.avgRgb)))

    const treePose = (id) => {
      const side = u.gridSide.toVar()
      const gx = float(id.mod(side))
      const gz = float(id.div(side))
      const step = float(WORLD_HALF * 2).div(side)
      const jx = hash(id.mul(uint(17)).add(uint(3))).sub(0.5).mul(step.mul(0.9))
      const jz = hash(id.mul(uint(31)).add(uint(11))).sub(0.5).mul(step.mul(0.9))
      const x = gx.add(0.5).mul(step).sub(WORLD_HALF).add(jx)
      const z = gz.add(0.5).mul(step).sub(WORLD_HALF).add(jz)
      const y = terrainHeightTSL(x, z)
      const yaw = hash(id.mul(uint(43)).add(uint(7))).mul(Math.PI * 2)
      const scale = hash(id.mul(uint(59)).add(uint(19))).mul(0.52).add(0.76)
      const spHash = hash(id.mul(uint(73)).add(uint(29)))
      const sp = floor(spHash.mul(S)).min(S - 1).toUint()
      const t0 = hash(id.mul(uint(89)).add(uint(5)))
      const t1 = hash(id.mul(uint(97)).add(uint(13)))
      const tint = vec3(
        u.tintBase.x.add(t0.mul(u.tintRange.x)),
        u.tintBase.y.add(t1.mul(u.tintRange.y)),
        u.tintBase.z.add(t0.mul(0.5).add(t1.mul(0.5)).mul(u.tintRange.z)),
      )
      return { x, y, z, yaw, scale, sp, tint }
    }

    // Interleaved gradient noise in [0, 1] for organic, checkerboard-free dissolve
    const dither = () => {
      const p = floor(screenCoordinate.xy)
      return fract(float(52.9829189).mul(fract(dot(p, vec2(0.06711056, 0.00583715)))))
    }

    // ── GPU Storage Buffers & Counters (Trees + Meadow Flora) ───────────────
    const MID_C = S
    const FAR_C = S + 1
    const FLORA_BASE = S + 2
    const COUNTER_COUNT = S + 2 + F
    const counterAttr = new T.StorageBufferAttribute(new Uint32Array(COUNTER_COUNT), 1)
    const counters = storage(counterAttr, 'uint', COUNTER_COUNT).toAtomic()
    const nearLists = Array.from({ length: S }, () => instancedArray(NEAR_CAP_PER_SPECIES, 'uint'))
    const midList = instancedArray(MID_CAP, 'uint')
    const farList = instancedArray(FAR_CAP, 'uint')
    const floraLists = Array.from({ length: F }, () => instancedArray(FLORA_CAP_PER_SPECIES, 'vec4'))
    const readUint = (node, cap) => storage(node.value, 'uint', cap).toReadOnly()
    const readVec4 = (node, cap) => storage(node.value, 'vec4', cap).toReadOnly()
    owned.push(() => {
      counterAttr.dispose()
      nearLists.forEach((n) => n.value.dispose())
      midList.value.dispose()
      farList.value.dispose()
      floraLists.forEach((n) => n.value.dispose())
    })

    const resetPass = Fn(() => {
      for (let i = 0; i < COUNTER_COUNT; i++) atomicStore(counters.element(uint(i)), uint(0))
    })().compute(1)

    const NEAR_LO = 112.0
    const NEAR_MID = 128.0
    const NEAR_HI = 144.0
    const FAR_LO = 9.0
    const FAR_HI = 13.5

    const sortPass = Fn(() => {
      const id = instanceIndex
      If(id.lessThan(u.count), () => {
        const p = treePose(id)
        const clear = clearingMaskTSL(p.x, p.z)
        // Leave sunlit wildflower clearings open (with sparse solitary edge trees)
        const allowTree = clear.lessThan(0.55)
        If(allowTree, () => {
          const spC = spCenters.element(p.sp)
          const rad = spRadii.element(p.sp).mul(p.scale)
          const center = vec3(p.x, p.y.add(spC.y.mul(p.scale)), p.z)

          const vis = float(1).toVar()
          for (let k = 0; k < 6; k++) {
            const pl = u.planes[k]
            If(dot(pl.xyz, center).add(pl.w).lessThan(rad.negate()), () => {
              vis.assign(0)
            })
          }

          If(vis.greaterThan(0.5), () => {
            const dist = max(float(1), center.sub(u.camPos).length())
            const px = spHeights.element(p.sp).mul(p.scale).mul(u.focal).div(dist)

            const nearAccepted = float(0).toVar()
            If(px.greaterThanEqual(NEAR_LO), () => {
              const slot = atomicAdd(counters.element(p.sp), uint(1)).toVar()
              If(slot.lessThan(uint(NEAR_CAP_PER_SPECIES)), () => {
                nearAccepted.assign(1)
                for (let s = 0; s < S; s++) {
                  If(p.sp.equal(uint(s)), () => {
                    nearLists[s].element(slot).assign(id)
                  })
                }
              })
            })

            const wantMid = px.greaterThanEqual(FAR_LO).and(px.lessThan(NEAR_HI).or(nearAccepted.lessThan(0.5)))
            If(wantMid, () => {
              const mSlot = atomicAdd(counters.element(uint(MID_C)), uint(1)).toVar()
              If(mSlot.lessThan(uint(MID_CAP)), () => {
                midList.element(mSlot).assign(id)
              })
            })

            If(px.lessThan(FAR_HI), () => {
              const fSlot = atomicAdd(counters.element(uint(FAR_C)), uint(1)).toVar()
              If(fSlot.lessThan(uint(FAR_CAP)), () => {
                farList.element(fSlot).assign(id)
              })
            })
          })
        })
      })
    })().compute(MAX_TREES)

    // ── Ground-level Undergrowth Compute Pass (grasses, ferns & wildflowers) ─
    // Snapped to a world-space grid around the camera so plants NEVER slide as you move!
    const floraPass = Fn(() => {
      const id = instanceIndex
      const gx = float(id.mod(uint(FLORA_GRID))).sub(FLORA_GRID * 0.5)
      const gz = float(id.div(uint(FLORA_GRID))).sub(FLORA_GRID * 0.5)
      const cellX = u.floraOrigin.x.add(gx)
      const cellZ = u.floraOrigin.y.add(gz)
      // Deterministic world-cell hash so every tuft stays anchored to its exact world spot
      const cellHash = fract(sin(dot(vec2(cellX, cellZ), vec2(127.1, 311.7))).mul(43758.5453))
      const jx = fract(sin(dot(vec2(cellX, cellZ), vec2(269.5, 183.3))).mul(43758.5453)).sub(0.5)
      const jz = fract(sin(dot(vec2(cellX, cellZ), vec2(419.2, 371.9))).mul(43758.5453)).sub(0.5)
      const wx = cellX.add(jx.mul(0.85)).mul(FLORA_STEP)
      const wz = cellZ.add(jz.mul(0.85)).mul(FLORA_STEP)
      const wy = terrainHeightTSL(wx, wz)
      const pos = vec3(wx, wy, wz)
      const dist = pos.sub(u.camPos).length()

      If(dist.lessThan(72), () => {
        const vis = float(1).toVar()
        for (let k = 0; k < 6; k++) {
          const pl = u.planes[k]
          If(dot(pl.xyz, pos).add(pl.w).lessThan(-2.5), () => {
            vis.assign(0)
          })
        }
        If(vis.greaterThan(0.5), () => {
          const clear = clearingMaskTSL(wx, wz)
          // Flowers thrive in sunlit clearings; ferns & grasses thrive everywhere
          const yaw = cellHash.mul(Math.PI * 2)
          const sc = float(0.85).add(fract(cellHash.mul(17.3)).mul(0.75))
          const packed = vec4(wx, wy, wz, yaw.add(floor(sc.mul(100)).mul(10)))
          // Pick flora species 0..F-1
          const pick = select(
            clear.greaterThan(0.32),
            select(cellHash.lessThan(0.42), uint(0), select(cellHash.lessThan(0.68), uint(2), uint(3))),
            select(cellHash.lessThan(0.55), uint(0), uint(1)),
          )
          for (let f = 0; f < F; f++) {
            If(pick.equal(uint(f)), () => {
              const slot = atomicAdd(counters.element(uint(FLORA_BASE + f)), uint(1)).toVar()
              If(slot.lessThan(uint(FLORA_CAP_PER_SPECIES)), () => {
                floraLists[f].element(slot).assign(packed)
              })
            })
          }
        })
      })
    })().compute(FLORA_GRID * FLORA_GRID)

    // ── Indirect Draw Registry ──────────────────────────────────────────────
    const draws = []
    const registerIndirect = (mesh, counterIdx, cap) => {
      const geo = mesh.geometry
      draws.push({ geometry: geo, counterIdx, cap, indexCount: geo.index.count })
      mesh.frustumCulled = false
      scene.add(mesh)
      owned.push(() => {
        geo.dispose()
        mesh.material.dispose()
      })
    }

    // ── TIER 0: Full-3D ProcThreeTree Models (Unified Lighting = ZERO SEAM!) ─
    for (let s = 0; s < S; s++) {
      const sp = speciesData[s]
      const listRead = readUint(nearLists[s], NEAR_CAP_PER_SPECIES)
      for (const part of sp.tree.children) {
        if (!part.isMesh || !part.geometry.index?.count) continue
        const isLeaf = part.name === 'leaf'
        const geo = part.geometry.clone()
        const srcMat = part.material
        const mat = new T.MeshBasicNodeMaterial({
          side: isLeaf ? T.DoubleSide : T.FrontSide,
          alphaToCoverage: isLeaf,
          fog: false,
        })

        const treeId = listRead.element(instanceIndex)
        const p = treePose(treeId)
        const cs = cos(p.yaw)
        const sn = sin(p.yaw)
        const spC = spCenters.element(uint(s))
        const center = vec3(p.x, p.y.add(spC.y.mul(p.scale)), p.z)
        const dist = max(float(1), center.sub(u.camPos).length())
        const pxH = float(sp.height).mul(p.scale).mul(u.focal).div(dist)
        // Near 3D dissolves in across [NEAR_LO..NEAR_MID] while Mid stays solid until NEAR_MID (zero sky holes!)
        const nearFade = clamp(pxH.sub(NEAR_LO).div(NEAR_MID - NEAR_LO), 0, 1)

        mat.positionNode = Fn(() => {
          const lp = positionGeometry.toVar()
          const rx = lp.x.mul(cs).add(lp.z.mul(sn)).mul(p.scale)
          const ry = lp.y.mul(p.scale)
          const rz = lp.z.mul(cs).sub(lp.x.mul(sn)).mul(p.scale)
          const wp = vec3(p.x.add(rx), p.y.add(ry), p.z.add(rz)).toVar()
          If(u.windStrength.greaterThan(0), () => {
            const w = clamp(lp.y.div(Math.max(0.1, sp.height)), 0, 1)
            const phase = dot(vec2(p.x, p.z), vec2(0.17, 0.23))
            const sway = u.windStrength
              .mul(w)
              .mul(w)
              .mul(sin(u.time.mul(1.8).add(phase)).mul(0.24).add(0.14))
            wp.x.addAssign(sway)
            wp.z.addAssign(sway.mul(0.45))
          })
          return wp
        })()

        // Exact world normal for unified lighting (matches Mid Impostors bit-for-bit!)
        const nLocal = normalGeometry
        const vWorldN = varying(
          normalize(vec3(nLocal.x.mul(cs).add(nLocal.z.mul(sn)), nLocal.y, nLocal.z.mul(cs).sub(nLocal.x.mul(sn)))),
        )
        const vUv = varying(uv())
        const vCol = varying(attribute('color', 'vec3'))
        const vTint = varying(p.tint).setInterpolation('flat', 'either')
        const vDist = varying(dist)
        const vFade = varying(nearFade).setInterpolation('flat', 'either')

        const albTex = srcMat.map
        const ormTex = srcMat.aoMap
        mat.colorNode = Fn(() => {
          const tex = texture(albTex, vUv)
          // Match bakeImpostor's exact 0.55 AO factor so Near 3D & Mid Impostor brightness match identically!
          const ao = ormTex ? mix(float(1), texture(ormTex, vUv).r, 0.55) : float(1)
          const linearAlb = tex.rgb.mul(vCol).mul(ao).mul(vTint)
          const lit = shadeCanopy(linearAlb, normalize(vWorldN), vDist)
          const tierCol = vec3(0.23, 0.89, 0.49)
          const cov = isLeaf
            ? clamp(tex.a.sub(0.42).div(max(fwidth(tex.a), 0.001)).add(0.5), 0, 1)
            : float(1)
          return vec4(mix(lit, tierCol, u.showTiers.mul(0.75)), cov)
        })()
        mat.maskNode = vFade.greaterThanEqual(0.999).or(dither().lessThan(vFade))

        const mesh = new T.Mesh(geo, mat)
        registerIndirect(mesh, s, NEAR_CAP_PER_SPECIES)
      }
    }

    // ── TIER 1: True 3D Octahedral Parallax BC3 Impostors (64 angles, 1 draw) ─
    {
      const midRead = readUint(midList, MID_CAP)
      const geo = new T.PlaneGeometry(2, 2)
      const mat = new T.MeshBasicNodeMaterial({
        side: T.FrontSide,
        alphaToCoverage: true,
        fog: false,
      })

      const treeId = midRead.element(instanceIndex)
      const p = treePose(treeId)
      const spC = spCenters.element(p.sp)
      const rad = spRadii.element(p.sp).mul(p.scale)
      const center = vec3(p.x, p.y.add(spC.y.mul(p.scale)), p.z)
      const dist = max(float(1), cameraPosition.sub(center).length())
      const pxH = spHeights.element(p.sp).mul(p.scale).mul(u.focal).div(dist)

      // World billboard basis
      const toCam = normalize(cameraPosition.sub(center)).toVar()
      const right = select(toCam.y.abs().greaterThan(0.9999), vec3(1, 0, 0), normalize(cross(vec3(0, 1, 0), toCam))).toVar()
      const up = cross(toCam, right)

      // Transform camera direction into tree's local capture space via R_y(-yaw)
      const cs = cos(p.yaw)
      const sn = sin(p.yaw)
      const localRay = normalize(
        vec3(
          toCam.x.mul(cs).sub(toCam.z.mul(sn)),
          max(float(0.001), toCam.y),
          toCam.x.mul(sn).add(toCam.z.mul(cs)),
        ),
      ).toVar()
      // Exact 3D billboard point in tree-local capture space (unit sphere coordinates)
      const locRight = select(
        localRay.y.abs().greaterThan(0.9999),
        vec3(1, 0, 0),
        normalize(cross(vec3(0, 1, 0), localRay)),
      )
      const locUp = cross(localRay, locRight)
      const localPoint = locRight.mul(positionGeometry.x).add(locUp.mul(positionGeometry.y))

      const l1 = localRay.x.abs().add(localRay.y.abs()).add(localRay.z.abs())
      const oct = localRay.div(l1)
      const gridPos = clamp(
        vec2(oct.x.add(oct.z), oct.x.sub(oct.z)).mul(0.5).add(0.5).mul(IMPOSTOR_GRID - 1),
        vec2(0),
        vec2(IMPOSTOR_GRID - 1.0001),
      )
      const baseTile = floor(gridPos)
      const fracTile = fract(gridPos)

      const windShift = select(
        u.windStrength.greaterThan(0),
        u.windStrength
          .mul(sin(u.time.mul(1.8).add(dot(vec2(p.x, p.z), vec2(0.17, 0.23)))).mul(0.1).add(0.06))
          .mul(positionGeometry.y.mul(0.5).add(0.5)),
        float(0),
      )
      mat.positionNode = center
        .add(right.mul(positionGeometry.x.mul(rad).add(windShift)))
        .add(up.mul(positionGeometry.y.mul(rad)))

      const fadeIn = clamp(pxH.sub(FAR_LO).div(FAR_HI - FAR_LO), 0, 1)
      const fadeOut = float(1).sub(clamp(pxH.sub(NEAR_MID).div(NEAR_HI - NEAR_MID), 0, 1))
      const midFade = fadeIn.mul(fadeOut)

      const vUv = varying(uv())
      const vPoint = varying(localPoint)
      const vLocalRay = varying(localRay).setInterpolation('flat', 'either')
      const vBase = varying(baseTile).setInterpolation('flat', 'either')
      const vFrac = varying(fracTile).setInterpolation('flat', 'either')
      const vSpecies = varying(p.sp).setInterpolation('flat', 'either')
      const vYaw = varying(p.yaw).setInterpolation('flat', 'either')
      const vTint = varying(p.tint).setInterpolation('flat', 'either')
      const vDist = varying(dist)
      const vFade = varying(midFade).setInterpolation('flat', 'either')

      // Reproject 3D localPoint into baked tile `tileId`'s exact capture camera frame
      // with 1-step depth parallax when close (keeps branches locked in 3D during camera orbits!).
      const sampleTile = (tileId, mip, pad, doParallax) => {
        const k = tileId.div(IMPOSTOR_GRID - 1)
        const hx = k.x.add(k.y).sub(1)
        const hz = k.x.sub(k.y)
        const hy = max(float(0), float(1).sub(hx.abs()).sub(hz.abs()))
        const d = normalize(vec3(hx, hy, hz))
        const rD = select(d.y.abs().greaterThan(0.9999), vec3(1, 0, 0), normalize(cross(vec3(0, 1, 0), d)))
        const uD = cross(d, rD)
        const q = vec3(dot(rD, vPoint), dot(uD, vPoint), dot(d, vPoint))
        const uvBase = clamp(q.xy.mul(0.5).add(0.5), vec2(pad), vec2(float(1).sub(pad)))
        const texUv = uvBase.add(tileId).div(IMPOSTOR_GRID)
        const c0 = texture(colourArrayTex, texUv).depth(vSpecies).level(mip).toVar()
        const s0 = texture(surfaceArrayTex, texUv).depth(vSpecies).level(mip).toVar()
        if (doParallax) {
          const v = vec3(dot(rD, vLocalRay), dot(uD, vLocalRay), dot(d, vLocalRay))
          const denom = max(float(0.35), v.z)
          const z = select(c0.a.greaterThan(0.06), float(1).sub(s0.b.mul(2).div(c0.a)), float(0))
          const pXY = q.xy.add(v.xy.mul(z.sub(q.z).div(denom)))
          const uvP = clamp(pXY.mul(0.5).add(0.5), vec2(pad), vec2(float(1).sub(pad))).add(tileId).div(IMPOSTOR_GRID)
          const cc = texture(colourArrayTex, uvP).depth(vSpecies).level(mip)
          const ss = texture(surfaceArrayTex, uvP).depth(vSpecies).level(mip)
          If(cc.a.greaterThan(0.05), () => {
            c0.assign(cc)
            s0.assign(ss)
          })
        }
        return { c: c0, s: s0 }
      }

      mat.colorNode = Fn(() => {
        const dx = dFdx(vUv).mul(IMPOSTOR_TILE)
        const dy = dFdy(vUv).mul(IMPOSTOR_TILE)
        const rho2 = max(dot(dx, dx), dot(dy, dy))
        const mip = clamp(log2(max(rho2, 1e-6)).mul(0.5), 0, MAX_SAFE_MIP)
        const pad = float(0.5).mul(float(2).pow(mip)).div(IMPOSTOR_TILE)

        const cMix = vec4(0).toVar()
        const sMix = vec4(0).toVar()
        If(mip.lessThan(2.0), () => {
          const fx = vFrac.x
          const fy = vFrac.y
          const w0 = float(1).sub(max(fx, fy))
          const w1 = fx.sub(fy).abs()
          const w2 = min(fx, fy)
          const off1 = select(fx.greaterThan(fy), vec2(1, 0), vec2(0, 1))
          const t0 = sampleTile(vBase, mip, pad, true)
          const t1 = sampleTile(vBase.add(off1), mip, pad, true)
          const t2 = sampleTile(vBase.add(vec2(1, 1)), mip, pad, true)
          cMix.assign(t0.c.mul(w0).add(t1.c.mul(w1)).add(t2.c.mul(w2)))
          sMix.assign(t0.s.mul(w0).add(t1.s.mul(w1)).add(t2.s.mul(w2)))
        }).Else(() => {
          const nearTile = clamp(floor(vBase.add(vFrac).add(0.5)), vec2(0), vec2(IMPOSTOR_GRID - 1))
          const tn = sampleTile(nearTile, mip, pad, false)
          cMix.assign(tn.c)
          sMix.assign(tn.s)
        })

        const alpha = cMix.a
        const safeA = max(alpha, 0.004)
        const alb = cMix.rgb.div(safeA)
        const linearAlb = alb.mul(alb).mul(vTint)

        const enc = sMix.rg.div(safeA).mul(2).sub(1)
        const nz = float(1).sub(enc.x.abs()).sub(enc.y.abs())
        const fold = max(float(0), nz.negate())
        const nx = enc.x.sub(select(enc.x.greaterThanEqual(0), fold, fold.negate()))
        const ny = enc.y.sub(select(enc.y.greaterThanEqual(0), fold, fold.negate()))
        const nLoc = normalize(vec3(nx, ny, nz))
        const cY = cos(vYaw)
        const sY = sin(vYaw)
        const nWorld = normalize(
          vec3(nLoc.x.mul(cY).add(nLoc.z.mul(sY)), nLoc.y, nLoc.z.mul(cY).sub(nLoc.x.mul(sY))),
        )

        const lit = shadeCanopy(linearAlb, nWorld, vDist)
        const tierCol = vec3(0.96, 0.76, 0.27)
        const raised = alpha.mul(mip.mul(0.22).add(1.0))
        const sharp = clamp(raised.sub(0.38).div(max(fwidth(raised), 0.001)).add(0.5), 0, 1)
        const cov = mix(sharp, clamp(raised.mul(1.35), 0, 1), clamp(mip.sub(1.5).mul(0.45), 0, 1))
        return vec4(mix(lit, tierCol, u.showTiers.mul(0.75)), cov)
      })()

      mat.maskNode = vFade.greaterThanEqual(0.999).or(dither().lessThan(vFade))

      const mesh = new T.Mesh(geo, mat)
      registerIndirect(mesh, MID_C, MID_CAP)
    }

    // ── TIER 2: Horizon Canopy Splats (Exact Matched Lighting!) ─────────────
    {
      const farRead = readUint(farList, FAR_CAP)
      const geo = new T.PlaneGeometry(2, 2)
      const mat = new T.MeshBasicNodeMaterial({
        side: T.FrontSide,
        alphaToCoverage: true,
        fog: false,
      })

      const treeId = farRead.element(instanceIndex)
      const p = treePose(treeId)
      const spC = spCenters.element(p.sp)
      const rad = spRadii.element(p.sp).mul(p.scale)
      const center = vec3(p.x, p.y.add(spC.y.mul(p.scale)), p.z)
      const dist = max(float(1), cameraPosition.sub(center).length())
      const pxH = spHeights.element(p.sp).mul(p.scale).mul(u.focal).div(dist)
      const farFade = float(1).sub(clamp(pxH.sub(FAR_LO).div(FAR_HI - FAR_LO), 0, 1))

      const minWorld = dist.mul(1.35).div(u.focal)
      const rFinal = max(rad.mul(0.84), minWorld)
      const toCam = normalize(cameraPosition.sub(center)).toVar()
      const right = normalize(cross(vec3(0, 1, 0), toCam)).toVar()
      const up = cross(toCam, right)
      mat.positionNode = center
        .add(right.mul(positionGeometry.x.mul(rFinal)))
        .add(up.mul(positionGeometry.y.mul(rFinal)))

      const vUv = varying(uv())
      const vBase = varying(spAvgCols.element(p.sp).mul(p.tint)).setInterpolation('flat', 'either')
      const vDist = varying(dist)
      const vFade = varying(farFade).setInterpolation('flat', 'either')

      mat.colorNode = Fn(() => {
        const d = vUv.sub(0.5).mul(2)
        const r2 = dot(d, d)
        const cov = clamp(float(1.15).sub(r2).div(max(fwidth(r2), 0.15)), 0, 1)
        const nz = sqrt(max(float(0.01), float(1).sub(min(float(1), r2))))
        const fakeN = normalize(vec3(d.x.mul(0.55), d.y.mul(0.55).add(0.45), nz))
        const lit = shadeCanopy(vBase, fakeN, vDist)
        const tierCol = vec3(0.36, 0.71, 1.0)
        return vec4(mix(lit, tierCol, u.showTiers.mul(0.75)), cov)
      })()
      mat.maskNode = vFade.greaterThanEqual(0.999).or(dither().lessThan(vFade))

      const mesh = new T.Mesh(geo, mat)
      registerIndirect(mesh, FAR_C, FAR_CAP)
    }

    // ── GROUND FLORA: Real 6-tri ProcThreeTree Grasses, Ferns & Wildflowers ─
    for (let f = 0; f < F; f++) {
      const fl = floraData[f]
      const part = fl.plant.children.find((c) => c.isMesh && c.geometry.index?.count)
      if (!part) continue
      const geo = part.geometry.clone()
      const srcMat = part.material
      const mat = new T.MeshBasicNodeMaterial({
        side: T.DoubleSide,
        alphaToCoverage: true,
        fog: false,
      })

      const packed = readVec4(floraLists[f], FLORA_CAP_PER_SPECIES).element(instanceIndex)
      const wx = packed.x
      const wy = packed.y
      const wz = packed.z
      const sc = floor(packed.w.div(10)).div(100).mul(fl.scale)
      const yaw = packed.w.mod(10)
      const cs = cos(yaw)
      const sn = sin(yaw)
      const dist = max(float(0.5), vec3(wx, wy, wz).sub(u.camPos).length())
      // Smoothly scale tufts down past 55 m so the flora ring edge is invisible
      const ringScale = float(1).sub(clamp(dist.sub(52).div(20), 0, 1))
      const finalSc = sc.mul(ringScale)

      mat.positionNode = Fn(() => {
        const lp = positionGeometry
        const rx = lp.x.mul(cs).add(lp.z.mul(sn)).mul(finalSc)
        const ry = lp.y.mul(finalSc)
        const rz = lp.z.mul(cs).sub(lp.x.mul(sn)).mul(finalSc)
        const wp = vec3(wx.add(rx), wy.add(ry), wz.add(rz)).toVar()
        If(u.windStrength.greaterThan(0), () => {
          const w = clamp(lp.y.div(Math.max(0.15, fl.height)), 0, 1)
          const sway = u.windStrength
            .mul(w)
            .mul(w)
            .mul(sin(u.time.mul(2.6).add(dot(vec2(wx, wz), vec2(0.35, 0.29)))).mul(0.12))
          wp.x.addAssign(sway)
          wp.z.addAssign(sway.mul(0.5))
        })
        return wp
      })()

      const vUv = varying(uv())
      const vCol = varying(attribute('color', 'vec3'))
      const vDist = varying(dist)
      const albTex = srcMat.map
      mat.colorNode = Fn(() => {
        const tex = texture(albTex, vUv)
        const lit = shadeCanopy(tex.rgb.mul(vCol), vec3(0, 1, 0), vDist)
        const cov = clamp(tex.a.sub(0.38).div(max(fwidth(tex.a), 0.001)).add(0.5), 0, 1)
        return vec4(lit, cov)
      })()

      const mesh = new T.Mesh(geo, mat)
      registerIndirect(mesh, FLORA_BASE + f, FLORA_CAP_PER_SPECIES)
    }

    // ── Indirect Args + Finish Pass ─────────────────────────────────────────
    const indirectArgs = new T.IndirectStorageBufferAttribute(new Uint32Array(draws.length * 5), 1)
    draws.forEach((d, i) => {
      indirectArgs.array[i * 5] = d.indexCount
      d.geometry.setIndirect(indirectArgs, i * 20)
    })
    const argNodes = storage(indirectArgs, 'uint', indirectArgs.count)
    const finishPass = Fn(() => {
      draws.forEach((d, i) => {
        argNodes.element(i * 5 + 1).assign(min(atomicLoad(counters.element(uint(d.counterIdx))), uint(d.cap)))
      })
    })().compute(1)
    owned.push(() => indirectArgs.dispose())

    applyView(state.view)
    setLoad(94, 'Compiling WebGPU shaders…')
    await renderer.compileAsync(scene, camera)
    $('loading').style.display = 'none'

    const frustum = new T.Frustum()
    const projView = new T.Matrix4()
    let last = performance.now()
    let flyT = 0
    let frameNo = 0
    let readingCounters = false
    let liveCounts = { near: 0, mid: 0, far: 0, flora: 0 }
    const dts = []
    const gpus = []
    const cpus = []
    let hudAccum = 0
    const median = (a) => {
      if (!a.length) return NaN
      const s = [...a].sort((x, y) => x - y)
      return s[s.length >> 1]
    }

    function frame(now) {
      const rawDt = now - last
      const dt = Math.min(0.05, rawDt / 1000)
      last = now
      if (frameNo > 5) {
        dts.push(rawDt)
        if (dts.length > 90) dts.shift()
      }

      if (state.fly) {
        flyT += dt
        if (state.view === 'meadow') {
          const a = flyT * 0.14
          const cx = Math.sin(a) * 28
          const cz = Math.cos(a) * 28
          const cy = terrainHeightJS(cx, cz) + 2.1
          camera.position.set(cx, cy, cz)
          const tx = Math.sin(a + 0.6) * 52
          const tz = Math.cos(a + 0.6) * 52
          controls.target.set(tx, terrainHeightJS(tx, tz) + 5.5, tz)
        } else if (state.view === 'valley') {
          const a = flyT * 0.1
          const cx = Math.sin(a) * 320
          const cz = Math.cos(a) * 320
          const cy = terrainHeightJS(cx, cz) + 58
          camera.position.set(cx, cy, cz)
          controls.target.set(Math.sin(a + 1.1) * 180, terrainHeightJS(0, 0) + 18, Math.cos(a + 1.1) * 180)
        } else if (state.view === 'canopy') {
          const a = flyT * 0.12
          const cx = 140 + Math.sin(a) * 180
          const cz = 120 + Math.cos(a) * 180
          const cy = terrainHeightJS(cx, cz) + 25
          camera.position.set(cx, cy, cz)
          controls.target.set(cx + Math.cos(a) * 120, cy - 3, cz - Math.sin(a) * 120)
        } else {
          const a = flyT * 0.08
          camera.position.set(Math.sin(a) * 1450, 350 + Math.sin(a * 2) * 35, Math.cos(a) * 1450)
          controls.target.set(0, 45, 0)
        }
      }
      controls.update()
      camera.updateMatrixWorld()
      skyDome.position.copy(camera.position)

      projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(projView, camera.coordinateSystem, camera.reversedDepth)
      for (let k = 0; k < 6; k++) {
        const pl = frustum.planes[k]
        u.planes[k].value.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant)
      }
      u.camPos.value.copy(camera.position)
      u.floraOrigin.value.set(Math.floor(camera.position.x / FLORA_STEP), Math.floor(camera.position.z / FLORA_STEP))
      u.focal.value = (innerHeight * 0.5) / Math.tan(T.MathUtils.degToRad(camera.fov * 0.5))
      u.time.value = now * 0.001

      const t0 = performance.now()
      renderer.compute([resetPass, sortPass, floraPass, finishPass])
      renderer.render(scene, camera)
      cpus.push(performance.now() - t0)
      if (cpus.length > 90) cpus.shift()

      if (hasTimestamps) {
        Promise.all([renderer.resolveTimestampsAsync('render'), renderer.resolveTimestampsAsync('compute')])
          .then(([rt, ct]) => {
            if (rt != null) {
              gpus.push(rt + (ct || 0))
              if (gpus.length > 90) gpus.shift()
            }
          })
          .catch(() => {})
      }

      if (++frameNo % 20 === 0 && !readingCounters) {
        readingCounters = true
        renderer
          .getArrayBufferAsync(counterAttr)
          .then((buf) => {
            const arr = new Uint32Array(buf)
            let near = 0,
              flora = 0
            for (let s = 0; s < S; s++) near += Math.min(arr[s], NEAR_CAP_PER_SPECIES)
            for (let f = 0; f < F; f++) flora += Math.min(arr[FLORA_BASE + f], FLORA_CAP_PER_SPECIES)
            liveCounts = {
              near,
              mid: Math.min(arr[MID_C], MID_CAP),
              far: Math.min(arr[FAR_C], FAR_CAP),
              flora,
            }
          })
          .catch(() => {})
          .finally(() => {
            readingCounters = false
          })
      }

      if ((hudAccum += dt) > 0.25) {
        hudAccum = 0
        const fps = dts.length ? 1000 / median(dts) : 0
        const gpuMs = gpus.length ? median(gpus) : null
        const cpuMs = cpus.length ? median(cpus) : 0
        const drawn = liveCounts.near + liveCounts.mid + liveCounts.far
        const culled = Math.max(0, state.count - drawn)
        $('mFps').textContent = fps ? fps.toFixed(0) : '--'
        $('mGpu').textContent = gpuMs != null ? gpuMs.toFixed(1) : '--'
        const atlasKB = Math.round((hasBC ? assets.bc3TotalBytes : assets.rawTotalBytes) / 1024)
        const rawKB = Math.round(assets.rawTotalBytes / 1024)
        $('details').textContent = [
          `near 3D trees   ${liveCounts.near.toLocaleString().padStart(9)}  (6 draws)`,
          `mid BC3 impost. ${liveCounts.mid.toLocaleString().padStart(9)}  (1 draw)`,
          `far splats      ${liveCounts.far.toLocaleString().padStart(9)}  (1 draw)`,
          `meadow flora    ${liveCounts.flora.toLocaleString().padStart(9)}  (4 draws)`,
          `frustum culled  ${culled.toLocaleString().padStart(9)}`,
          `cpu ${cpuMs.toFixed(2)} ms · 14 draws · ${hasBC ? `BC3 ${atlasKB}KB (4x < ${rawKB}KB)` : `RGBA ${rawKB}KB`}`,
        ].join('\n')
        window.__showcaseStats = {
          world: state.world,
          count: state.count,
          fps: +fps.toFixed(1),
          cpuMs: +cpuMs.toFixed(2),
          gpuMs: gpuMs != null ? +gpuMs.toFixed(2) : null,
          hasBC,
          atlasKB,
          rawKB,
          ...liveCounts,
          culled,
        }
      }
    }

    activeWorld = {
      u,
      dts,
      gpus,
      cpus,
      dispose() {
        owned.forEach((fn) => fn())
        speciesData.forEach((d) => d.tree.dispose())
        floraData.forEach((d) => d.plant.dispose())
      },
    }

    syncButtons()
    switching = false
    renderer.setAnimationLoop(frame)
  }

  function syncButtons() {
    document.querySelectorAll('#hud button[data-k]').forEach((b) => {
      const k = b.dataset.k,
        v = b.dataset.v
      b.classList.toggle('on', v === 'toggle' ? !!state[k] : String(state[k]) === v)
    })
    $('legend').classList.toggle('show', state.tiers)
    $('mTrees').textContent = state.count >= 1e6 ? '1.0M' : state.count / 1e3 + 'k'
  }

  document.querySelectorAll('#hud button[data-k]').forEach((b) =>
    b.addEventListener('click', () => {
      if (switching) return
      const k = b.dataset.k,
        v = b.dataset.v
      if (k === 'world') {
        loadWorld(v)
        return
      }
      if (k === 'variants') {
        state.variants = Number(v)
        loadWorld(state.world)
        return
      }
      if (v === 'toggle') state[k] = !state[k]
      else if (k === 'count') {
        state.count = Number(v)
        activeWorld.u.count.value = state.count
        activeWorld.u.gridSide.value = Math.ceil(Math.sqrt(state.count))
      } else if (k === 'view') applyView(v)
      activeWorld.u.windStrength.value = state.wind ? 0.65 : 0
      activeWorld.u.showTiers.value = state.tiers ? 1 : 0
      syncButtons()
    }),
  )

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(innerWidth, innerHeight)
  })

  window.__setShowcase = async (opts) => {
    if (opts.world && opts.world !== state.world) await loadWorld(opts.world)
    if (opts.count != null) {
      state.count = opts.count
      activeWorld.u.count.value = state.count
      activeWorld.u.gridSide.value = Math.ceil(Math.sqrt(state.count))
    }
    if (opts.view) applyView(opts.view)
    if (opts.fly != null) state.fly = opts.fly
    if (opts.wind != null) {
      state.wind = opts.wind
      activeWorld.u.windStrength.value = state.wind ? 0.65 : 0
    }
    if (opts.tiers != null) {
      state.tiers = opts.tiers
      activeWorld.u.showTiers.value = state.tiers ? 1 : 0
    }
    activeWorld.dts.length = activeWorld.gpus.length = activeWorld.cpus.length = 0
    syncButtons()
  }

  await loadWorld(state.world)
}

main().catch((e) => {
  console.error(e)
  setLoad(100, 'Error: ' + (e?.message || e))
})
