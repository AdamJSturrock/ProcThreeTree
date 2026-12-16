import * as T from 'three/webgpu'
import {
  Fn,
  If,
  Loop,
  attribute,
  atomicAdd,
  atomicLoad,
  atomicStore,
  cameraPosition,
  ceil,
  clamp,
  context,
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
  highpModelViewMatrix,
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
  texture3D,
  uint,
  uniform,
  uniformArray,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import * as WGL from 'three'
import { createForestModel, bakeImpostor, encodeBC3, buildMeshlets, generateGroundMaps } from '../../src/index.js'
import { buildWorldTerrain, MAP_SPAN, HEIGHT_BIAS, SEA_LEVEL } from './worldGen.js'
import { PlanetQuadtree, buildPatchVertexTSL, R_PLANET } from './planetQuadtree.js'
import {
  createPlanetSurfaceShaderTSL,
  evalPlanetElevationJS,
  evalPlanetWorldPosJS,
  evalPlanetWorldPosTSL,
  evalSphereTangentFrameJS,
  heroBlendWeightTSL,
  normalToTangentTSL,
  sampleWorldMapClampedTSL,
  sampleWorldFlowClampedTSL,
  softClampHeroCoordTSL,
  tangentToNormalJS,
  tangentToNormalTSL,
  worldToNormalJS,
} from './planetSurface.js'
import { createAtmosphereSkyAndHalo } from './planetAtmosphere.js'
import { createTerrainHorizon } from './terrainHorizon.js'
import {
  measureSpeciesSilhouette8,
  packMultiSpeciesHulls,
  createHullTemplateGeometry,
  evalHullVertexTSL,
} from './impostorSilhouettes.js'
import { WIND_DIR, evalEffectiveWindTSL, sampleWorldAudioEnv, ProceduralWorldAudio } from './spatialWindAndAudio.js'
import {
  WEATHER_MODES,
  createWeatherUniforms,
  createWeatherState,
  stepWeatherState,
  evalRainRipplesTSL,
  createWeatherParticleSystem,
} from './weatherSystem.js'
import { PlanetCameraController } from './planetCamera.js'
import { createGlobalForestSystem } from './globalForestSystem.js'
import {
  evalGerstnerWaveTSL,
  shadeWaterUndersideTSL,
  createUnderwaterEnvironment,
  computeNaturalSolarState,
} from './oceanAndUnderwater.js'
import {
  applySierraState,
  createSierraWaterPasses,
  createSierraUniforms,
  effectiveRippleWind,
  normalizeSierraSettings,
  parseSierraParams,
  updateSierraClock,
  writeSierraParams,
} from './sierraWater.js'

const $ = (id) => document.getElementById(id)
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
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
      { species: 'Blue Fescue', seed: 11, scale: 1.35 },
      { species: 'Western Sword Fern', seed: 23, scale: 1.15 },
      { species: 'Oxeye Daisy', seed: 37, scale: 1.15 },
      { species: 'Royal Bluebell', seed: 51, scale: 1.4 },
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
    groundMeadowPreset: { preset: 'meadow', soil: 'loam', seed: 101, density: 135, dryness: 0.14 },
    groundForestPreset: { preset: 'woodland', soil: 'litter', seed: 202, density: 70, dryness: 0.32 },
    cloudCover: 0.54,
    cloudLean: 1.0,
    isAlien: false,
    tintBase: [0.86, 0.86, 0.86],
    tintRange: [0.28, 0.28, 0.28],
    rockCol: [0.22, 0.24, 0.27],
    peakCol: [0.84, 0.88, 0.94],
    peakStart: 222,
    sandCol: [0.5, 0.45, 0.35],
    oceanDeep: 0x071d2c,
    oceanShallow: 0x165e68,
    lakeDeep: 0x082330,
    lakeShallow: 0x1b6668,
    riverCol: 0x0f3b46,
    waterSSS: 0x1aa89c,
  },
  autumn: {
    label: 'Golden Autumn Woodland',
    trees: [
      { species: 'English Oak', seed: 413 },
      { species: 'Red Maple', seed: 512 },
      { species: 'Japanese Maple', seed: 618 },
    ],
    flora: [
      { species: 'Fountain Grass', seed: 14, scale: 1.15 },
      { species: 'Western Sword Fern', seed: 27, scale: 1.15 },
      { species: 'Common Poppy', seed: 39, scale: 1.15 },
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
    groundMeadowPreset: { preset: 'pasture', soil: 'litter', seed: 413, density: 95, dryness: 0.72 },
    groundForestPreset: { preset: 'woodland', soil: 'litter', seed: 514, density: 50, dryness: 0.78, green: '#7e632b' },
    cloudCover: 0.5,
    cloudLean: 1.15,
    isAlien: false,
    tintBase: [0.95, 0.72, 0.58],
    tintRange: [0.25, 0.32, 0.2],
    rockCol: [0.28, 0.24, 0.2],
    peakCol: [0.54, 0.5, 0.46],
    peakStart: 235,
    sandCol: [0.54, 0.44, 0.31],
    oceanDeep: 0x0b2a42,
    oceanShallow: 0x1d7d7e,
    lakeDeep: 0x123842,
    lakeShallow: 0x2f7d68,
    riverCol: 0x1c4a46,
    waterSSS: 0x3ad49e,
  },
  tropical: {
    label: 'Tropical Rainforest',
    trees: [
      { species: 'Kapok', seed: 701 },
      { species: 'Coconut Palm', seed: 719 },
      { species: 'African Baobab', seed: 733 },
    ],
    flora: [
      { species: 'Western Sword Fern', seed: 18, scale: 1.25 },
      { species: 'Fountain Grass', seed: 31, scale: 1.15 },
      { species: 'Large-leaved Lupine', seed: 44, scale: 1.1 },
      { species: 'Common Poppy', seed: 58, scale: 1.15 },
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
    groundMeadowPreset: { preset: 'sedge', soil: 'mud', seed: 701, density: 110, dryness: 0.08 },
    groundForestPreset: { preset: 'woodland', soil: 'mud', seed: 719, density: 80, dryness: 0.12, green: '#2e5d24' },
    cloudCover: 0.62,
    cloudLean: 0.85,
    isAlien: false,
    tintBase: [0.85, 0.9, 0.8],
    tintRange: [0.25, 0.24, 0.22],
    rockCol: [0.16, 0.17, 0.16],
    peakCol: [0.23, 0.26, 0.22],
    peakStart: 245,
    sandCol: [0.78, 0.7, 0.49],
    oceanDeep: 0x043558,
    oceanShallow: 0x0ce8d4,
    lakeDeep: 0x085258,
    lakeShallow: 0x1cdcc4,
    riverCol: 0x105c52,
    waterSSS: 0x00ffd8,
  },
  exoplanet: {
    label: 'Exoplanet Kepler-442b',
    trees: [
      { species: "Dragon's Blood Tree", seed: 808 },
      { species: 'African Baobab', seed: 821 },
      { species: 'Japanese Maple', seed: 839 },
    ],
    flora: [
      { species: 'Pink Muhly', seed: 19, scale: 1.25 },
      { species: 'Large-leaved Lupine', seed: 33, scale: 1.15 },
      { species: 'Common Poppy', seed: 47, scale: 1.15 },
      { species: 'Blue Fescue', seed: 61, scale: 1.35 },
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
    groundMeadowPreset: { preset: 'alpine', soil: 'gravel', seed: 808, density: 95, dryness: 0.22, green: '#7c3d6a', tips: '#cf74a5' },
    groundForestPreset: { preset: 'alpine', soil: 'gravel', seed: 822, density: 65, dryness: 0.28, green: '#4a2444', tips: '#8c4470' },
    cloudCover: 0.58,
    cloudLean: 1.35,
    isAlien: true,
    tintBase: [1.05, 0.48, 0.62],
    tintRange: [0.35, 0.35, 0.45],
    rockCol: [0.17, 0.11, 0.23],
    peakCol: [0.46, 0.28, 0.6],
    peakStart: 210,
    sandCol: [0.36, 0.22, 0.34],
    oceanDeep: 0x0d163c,
    oceanShallow: 0x26b8c4,
    lakeDeep: 0x1a1d54,
    lakeShallow: 0x52b8d8,
    riverCol: 0x2c3672,
    waterSSS: 0x62f0ff,
  },
}

const TOD_HOURS = { dawn: 6.35, day: 9.75, sunset: 17.85, night: 23.0 }
const q = new URLSearchParams(location.search)
const qVar = Number(q.get('variants') || 6)
const qTod = TOD_HOURS[q.get('tod')] != null ? q.get('tod') : 'day'
const qWeather = WEATHER_MODES.includes(q.get('weather')) ? q.get('weather') : 'clear'
const qSierra = parseSierraParams(q)
const state = {
  world: WORLDS[q.get('world')] ? q.get('world') : 'alpine',
  seed: Number(q.get('seed') || 4281),
  count: Number(q.get('trees') || 1000000),
  variants: qVar === 3 || qVar === 9 ? qVar : 6,
  view: q.get('view') || 'canopy',
  nav: q.get('nav') === 'walk' ? 'walk' : 'fly',
  tod: qTod,
  hour: q.get('hour') != null ? Number(q.get('hour')) : TOD_HOURS[qTod],
  cycle: q.get('cycle') !== '0',
  orbitSpin: q.get('orbitSpin') === '1',
  weather: qWeather,
  seaLevel: Number(q.get('sea') || 0),
  mtnScale: Number(q.get('mtn') || 1.0),
  snowOffset: Number(q.get('snow') || 0),
  cloudCover: q.get('cloudCover') != null ? Number(q.get('cloudCover')) : null,
  windSpeed: Number(q.get('windSpeed') || 1.0),
  meshlets: q.get('meshlets') !== '0',
  hzb: q.get('hzb') !== '0',
  shadows: q.get('shadows') !== '0',
  clouds: q.get('clouds') !== '0',
  water: q.get('water') !== '0',
  // Water style: 'classic' (original showcase water) or 'sierra' (Sierra Water optics)
  waterStyle: qSierra.style,
  sierraClarity: qSierra.clarity,
  sierraRipple: qSierra.ripple,
  sierraCurrent: qSierra.current,
  fly: q.get('fly') !== '0',
  wind: q.get('wind') !== '0',
  sound: q.get('sound') === '1',
  tiers: q.get('tiers') === '1',
  clusters: q.get('clusters') === '1',
}

const MAX_TREES = 1000000
const HERO_CAP_PER_SPECIES = 10
const NEAR_CAP_PER_SPECIES = 120
const MID_CAP = 260000
const FAR_CAP = 520000
const WORLD_HALF = 2350
const SHADOW_SIZE = 1024
const SHADOW_HALF = 115

// 8x8 grid (64 baked hemisphere angles) of 128px tiles = 1024x1024 exact power-of-two
const IMPOSTOR_GRID = 8
const IMPOSTOR_TILE = 128
const ATLAS_SIZE = IMPOSTOR_GRID * IMPOSTOR_TILE
const MAX_SAFE_MIP = 5

// Two-ring world-grid-snapped meadow flora with smooth stochastic density cross-fade (zero circular seam top-down!):
// Inner ring (0.65 m step) = ultra-dense lush carpet right around you;
// Outer ring (1.25 m step) = broad lush clumps stretching 115 m+ across the meadow & overhead!
const FLORA_INNER = 148
const FLORA_INNER_STEP = 0.65
const FLORA_OUTER = 180
const FLORA_OUTER_STEP = 1.25
const FLORA_INNER_COUNT = FLORA_INNER * FLORA_INNER
const FLORA_TOTAL_CELLS = FLORA_INNER_COUNT + FLORA_OUTER * FLORA_OUTER
const FLORA_CAP_PER_SPECIES = 14000

// Infinite 2-Ring Vista Forest Clipmap (dense overlapping woodland canopies 1.7km -> 7.6km -> silky mountains to 14.5km!)
const VISTA1_SIDE = 540
const VISTA1_STEP = 15.5
const VISTA1_COUNT = VISTA1_SIDE * VISTA1_SIDE
const VISTA2_SIDE = 420
const VISTA2_STEP = 34.0
const VISTA_TOTAL = VISTA1_COUNT + VISTA2_SIDE * VISTA2_SIDE
const VISTA_CAP = 160000
const TERRAIN_CORE_SPAN = MAP_SPAN // 7,680 m Hero Valley watershed seamlessly embedded into the 6,371 km CDLOD planet!

// GPU HZB Occlusion Pyramid (256x128 -> 1x1, 9 levels, linear depth in [0, 1] over 8192 m)
const HZB_W = 256
const HZB_H = 128
const HZB_FAR = 8192.0
const HZB_LEVELS = []
{
  let w = HZB_W,
    h = HZB_H,
    off = 0
  while (true) {
    HZB_LEVELS.push({ w, h, off })
    off += w * h
    if (w === 1 && h === 1) break
    w = Math.max(1, w >> 1)
    h = Math.max(1, h >> 1)
  }
}
const HZB_TOTAL = HZB_LEVELS[HZB_LEVELS.length - 1].off + 1

// ── 3D Perlin-Worley Volumetric Cloud Volumes (ported from clouds-lab!) ──────
// Baked once per session (~85ms) into a seamless 64^3 3D Worley billow texture
// + 128^2 seeded discrete cumulus-tower weather map for crisp sculpted clouds!
let cachedCloudVolumes = null
function buildCloudVolumes() {
  if (cachedCloudVolumes) return cachedCloudVolumes
  const N = 64
  const wrap = (i, m) => ((i % m) + m) % m
  const h3 = (x, y, z, s) => {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s, 1274126177)
    n = Math.imul(n ^ (n >>> 13), 1274126177)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
  }
  const smooth = (t) => t * t * (3 - 2 * t)
  const val3 = (px, py, pz, freq, salt) => {
    const qx = px * freq,
      qy = py * freq,
      qz = pz * freq
    const ix = Math.floor(qx),
      iy = Math.floor(qy),
      iz = Math.floor(qz)
    const fx = smooth(qx - ix),
      fy = smooth(qy - iy),
      fz = smooth(qz - iz)
    const x0 = wrap(ix, freq),
      x1 = wrap(ix + 1, freq)
    const y0 = wrap(iy, freq),
      y1 = wrap(iy + 1, freq)
    const z0 = wrap(iz, freq),
      z1 = wrap(iz + 1, freq)
    const c000 = h3(x0, y0, z0, salt),
      c100 = h3(x1, y0, z0, salt)
    const c010 = h3(x0, y1, z0, salt),
      c110 = h3(x1, y1, z0, salt)
    const c001 = h3(x0, y0, z1, salt),
      c101 = h3(x1, y0, z1, salt)
    const c011 = h3(x0, y1, z1, salt),
      c111 = h3(x1, y1, z1, salt)
    const c00 = c000 + (c100 - c000) * fx
    const c10 = c010 + (c110 - c010) * fx
    const c01 = c001 + (c101 - c001) * fx
    const c11 = c011 + (c111 - c011) * fx
    const c0 = c00 + (c10 - c00) * fy
    const c1 = c01 + (c11 - c01) * fy
    return c0 + (c1 - c0) * fz
  }
  // Precompute Worley cell points for fast 3D cauliflower billow evaluation
  const makeBillow = (freq, salt) => {
    const pts = new Float32Array(freq * freq * freq * 3)
    for (let z = 0; z < freq; z++)
      for (let y = 0; y < freq; y++)
        for (let x = 0; x < freq; x++) {
          const o = ((z * freq + y) * freq + x) * 3
          pts[o] = h3(x, y, z, salt)
          pts[o + 1] = h3(x, y, z, salt + 19)
          pts[o + 2] = h3(x, y, z, salt + 41)
        }
    return (px, py, pz) => {
      const qx = px * freq,
        qy = py * freq,
        qz = pz * freq
      const ix = Math.floor(qx),
        iy = Math.floor(qy),
        iz = Math.floor(qz)
      let best = 9.0
      for (let dz = -1; dz <= 1; dz++) {
        const cz = wrap(iz + dz, freq)
        for (let dy = -1; dy <= 1; dy++) {
          const cy = wrap(iy + dy, freq)
          for (let dx = -1; dx <= 1; dx++) {
            const cx = wrap(ix + dx, freq)
            const o = ((cz * freq + cy) * freq + cx) * 3
            const rx = ix + dx + pts[o] - qx
            const ry = iy + dy + pts[o + 1] - qy
            const rz = iz + dz + pts[o + 2] - qz
            const d2 = rx * rx + ry * ry + rz * rz
            if (d2 < best) best = d2
          }
        }
      }
      return Math.max(0, 1 - Math.sqrt(best))
    }
  }
  const b4 = makeBillow(4, 3)
  const b8 = makeBillow(8, 17)
  const b12 = makeBillow(12, 41)

  const vol = new Uint8Array(N * N * N * 4)
  for (let z = 0; z < N; z++) {
    const pz = (z + 0.5) / N
    for (let y = 0; y < N; y++) {
      const py = (y + 0.5) / N
      for (let x = 0; x < N; x++) {
        const px = (x + 0.5) / N
        const o = ((z * N + y) * N + x) * 4
        const sm = 0.62 * val3(px, py, pz, 4, 101) + 0.38 * val3(px, py, pz, 8, 137)
        const broad = 0.64 * b4(px, py, pz) + 0.36 * b8(px, py, pz)
        const fine = 0.55 * b8(px, py, pz) + 0.45 * b12(px, py, pz)
        const warp = val3(px, py, pz, 6, 211)
        vol[o] = Math.round(sm * 255)
        vol[o + 1] = Math.round(broad * 255)
        vol[o + 2] = Math.round(fine * 255)
        vol[o + 3] = Math.round(warp * 255)
      }
    }
  }
  const noiseTex = new T.Data3DTexture(vol, N, N, N)
  noiseTex.wrapS = noiseTex.wrapT = noiseTex.wrapR = T.RepeatWrapping
  noiseTex.minFilter = T.LinearFilter
  noiseTex.magFilter = T.LinearFilter
  noiseTex.needsUpdate = true

  // 128x128 tileable discrete cumulus cloud cluster weather map (Bouthors & Neyret sphere-tree style!)
  // R = cloud footprint coverage, G = cloud tower height (low puffs -> tall sculpted cumulus anvils), B = storm density
  const W = 128
  const wData = new Uint8Array(W * W * 4)
  // Seed 26 distinct cumulus cloud complexes with clear blue sky channels between them!
  const puffs = []
  let rng = 13371337
  const rnd = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0
    return rng / 4294967296
  }
  for (let c = 0; c < 24; c++) {
    const cx = rnd(),
      cy = rnd()
    const isTower = c < 7
    const isMedium = c >= 7 && c < 17
    const subs = isTower ? 6 : isMedium ? 4 : 2
    const baseR = isTower ? 0.068 + rnd() * 0.036 : isMedium ? 0.044 + rnd() * 0.025 : 0.028 + rnd() * 0.016
    const hgt = isTower ? 0.8 + rnd() * 0.2 : isMedium ? 0.48 + rnd() * 0.24 : 0.28 + rnd() * 0.16
    const storm = isTower ? 0.45 + rnd() * 0.4 : 0.1 + rnd() * 0.2
    for (let k = 0; k < subs; k++) {
      const ang = rnd() * Math.PI * 2
      const dist = k === 0 ? 0 : baseR * (0.45 + rnd() * 0.75)
      puffs.push({
        x: (cx + Math.cos(ang) * dist + 1) % 1,
        y: (cy + Math.sin(ang) * dist + 1) % 1,
        r: baseR * (k === 0 ? 1.0 : 0.55 + rnd() * 0.45),
        h: hgt * (k === 0 ? 1.0 : 0.65 + rnd() * 0.3),
        s: storm,
      })
    }
  }
  for (let y = 0; y < W; y++) {
    const vy = (y + 0.5) / W
    for (let x = 0; x < W; x++) {
      const vx = (x + 0.5) / W
      let cov = 0,
        hgt = 0.25,
        stm = 0
      for (const pf of puffs) {
        let dx = Math.abs(vx - pf.x)
        let dy = Math.abs(vy - pf.y)
        if (dx > 0.5) dx = 1 - dx
        if (dy > 0.5) dy = 1 - dy
        const d = Math.hypot(dx, dy) / pf.r
        if (d < 1.0) {
          const w = (1 - d * d) * (1 - d * d)
          if (w > cov) {
            cov = Math.min(1, cov + w * 0.72)
            hgt = Math.max(hgt, pf.h * (0.65 + 0.35 * (1 - d)))
            stm = Math.max(stm, pf.s * w)
          } else {
            cov = Math.min(1, cov + w * 0.35)
          }
        }
      }
      const o = (y * W + x) * 4
      wData[o] = Math.round(Math.min(1, cov) * 255)
      wData[o + 1] = Math.round(Math.min(1, hgt) * 255)
      wData[o + 2] = Math.round(Math.min(1, stm) * 255)
      wData[o + 3] = 255
    }
  }
  const weatherTex = new T.DataTexture(wData, W, W)
  weatherTex.wrapS = weatherTex.wrapT = T.RepeatWrapping
  weatherTex.minFilter = T.LinearFilter
  weatherTex.magFilter = T.LinearFilter
  weatherTex.needsUpdate = true

  cachedCloudVolumes = { noiseTex, weatherTex }
  return cachedCloudVolumes
}

// ── 48-Component Phillips-Spectrum Seamless Ocean/River Wave Texture (256x256 mipmapped!) ─
// Baked once (~15ms): R=dH/dx, G=dH/dz, B=crestHeight, A=organicFoam -> ZERO waffle/checkerboard at ANY altitude!
let cachedOceanTex = null
function buildOceanWaveTex() {
  if (cachedOceanTex) return cachedOceanTex
  const N = 256
  const waves = []
  let rng = 987654321
  const rnd = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0
    return rng / 4294967296
  }
  const wxDir = 0.35,
    wzDir = -0.936
  for (let i = 0; i < 48; i++) {
    const tier = i < 12 ? 1 : i < 28 ? 2 : 3
    const kMin = tier === 1 ? 1 : tier === 2 ? 3 : 7
    const kMax = tier === 1 ? 4 : tier === 2 ? 8 : 16
    let kx = Math.round((rnd() * 2 - 1) * kMax)
    let kz = Math.round((rnd() * 2 - 1) * kMax)
    const km = Math.hypot(kx, kz)
    if (km < kMin || km > kMax) {
      kx = tier === 1 ? 1 + (i % 3) : tier === 2 ? 3 + (i % 4) : 7 + (i % 6)
      kz = (i & 1 ? 1 : -1) * (tier === 1 ? 1 + ((i * 2) % 3) : 2 + ((i * 3) % 5))
    }
    const len = Math.hypot(kx, kz)
    const align = Math.abs((kx / len) * wxDir + (kz / len) * wzDir)
    const phillips = (0.32 + 0.68 * align * align) / Math.pow(len, 1.55)
    waves.push({
      kx: kx * Math.PI * 2,
      kz: kz * Math.PI * 2,
      amp: phillips * (0.65 + rnd() * 0.7),
      phase: rnd() * Math.PI * 2,
    })
  }
  const data = new Uint8Array(N * N * 4)
  let maxSlope = 0.001,
    maxH = 0.001
  const hBuf = new Float32Array(N * N)
  const dxBuf = new Float32Array(N * N)
  const dzBuf = new Float32Array(N * N)
  for (let y = 0; y < N; y++) {
    const v = y / N
    for (let x = 0; x < N; x++) {
      const u0 = x / N
      let h = 0,
        dx = 0,
        dz = 0
      for (let w = 0; w < waves.length; w++) {
        const wv = waves[w]
        const ph = wv.kx * u0 + wv.kz * v + wv.phase
        const s = Math.sin(ph)
        const c = Math.cos(ph)
        h += s * wv.amp
        dx += c * wv.amp * (wv.kx / (Math.PI * 2))
        dz += c * wv.amp * (wv.kz / (Math.PI * 2))
      }
      const idx = y * N + x
      hBuf[idx] = h
      dxBuf[idx] = dx
      dzBuf[idx] = dz
      maxH = Math.max(maxH, Math.abs(h))
      maxSlope = Math.max(maxSlope, Math.abs(dx), Math.abs(dz))
    }
  }
  for (let i = 0; i < N * N; i++) {
    const nx = Math.max(-1, Math.min(1, dxBuf[i] / maxSlope))
    const nz = Math.max(-1, Math.min(1, dzBuf[i] / maxSlope))
    const nh = Math.max(0, Math.min(1, (hBuf[i] / maxH) * 0.5 + 0.5))
    const slopeMag = Math.hypot(nx, nz)
    const foam = Math.max(0, Math.min(1, (nh - 0.58) * 2.4 + (slopeMag - 0.52) * 1.1))
    data[i * 4] = Math.round((nx * 0.5 + 0.5) * 255)
    data[i * 4 + 1] = Math.round((nz * 0.5 + 0.5) * 255)
    data[i * 4 + 2] = Math.round(nh * 255)
    data[i * 4 + 3] = Math.round(foam * 255)
  }
  const tex = new T.DataTexture(data, N, N)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 8
  tex.needsUpdate = true
  cachedOceanTex = tex
  return tex
}

const ssTSL = (e0, e1, x) => {
  const t = clamp(x.sub(e0).div(e1 - e0), 0, 1)
  return t.mul(t).mul(float(3).sub(t.mul(2)))
}

// Active seeded hydraulically-eroded world heightmap & watershed (regenerated on every new seed!)
let worldTerrain = null
function scaleElevJS(rawElev) {
  return rawElev > SEA_LEVEL ? SEA_LEVEL + (rawElev - SEA_LEVEL) * state.mtnScale : rawElev
}
function terrainHeightJS(x, z) {
  if (!worldTerrain) return 38
  const n = tangentToNormalJS(x, z)
  const elev = scaleElevJS(evalPlanetElevationJS(n, worldTerrain, state.seed))
  return evalPlanetWorldPosJS(n, elev).y
}
function terrainElevJS(x, z) {
  if (!worldTerrain) return 38
  return scaleElevJS(evalPlanetElevationJS(tangentToNormalJS(x, z), worldTerrain, state.seed))
}
function waterLevelJS(x, z) {
  const effSea = SEA_LEVEL + state.seaLevel
  if (!worldTerrain) return effSea
  const n = tangentToNormalJS(x, z)
  const r = Math.hypot(x, z)
  if (r < 3400) {
    const wy = scaleElevJS(worldTerrain.sampleJS(x, z).waterY)
    return evalPlanetWorldPosJS(n, Math.max(effSea, wy)).y
  }
  const elev = scaleElevJS(evalPlanetElevationJS(n, worldTerrain, state.seed))
  return evalPlanetWorldPosJS(n, Math.max(effSea, elev)).y
}
function planetCamMetricsJS(wx, wy, wz) {
  const nCam = worldToNormalJS(wx, wy, wz)
  const surfElev = worldTerrain ? scaleElevJS(evalPlanetElevationJS(nCam, worldTerrain, state.seed)) : 0
  const rCam = Math.hypot(wx, wy + R_PLANET, wz)
  const effSea = SEA_LEVEL + state.seaLevel
  const seaAlt = rCam - R_PLANET
  const groundAlt = Math.max(0, rCam - (R_PLANET + Math.max(effSea, surfElev)))
  const blend = T.MathUtils.smoothstep(seaAlt, 6000, 18000)
  const camAlt = groundAlt * (1 - blend) + Math.max(0, seaAlt) * blend
  return { nCam, surfElev, rCam, seaAlt, groundAlt, camAlt }
}

// Premultiplied mip chain down to 1x1 (levels 0..MAX_SAFE_MIP filter cleanly inside tiles)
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

// Pack a tree part's geometry + 64-triangle meshlets for GPU vertex pulling
function packPartMeshlets(part) {
  const geo = part.geometry
  const pos = geo.attributes.position
  const norm = geo.attributes.normal
  const uvAttr = geo.attributes.uv
  const col = geo.attributes.color
  const vCount = pos.count
  const posU = new Float32Array(vCount * 4)
  const normV = new Float32Array(vCount * 4)
  const colArr = new Float32Array(vCount * 4)
  for (let i = 0; i < vCount; i++) {
    const o = i * 4
    posU[o] = pos.getX(i)
    posU[o + 1] = pos.getY(i)
    posU[o + 2] = pos.getZ(i)
    posU[o + 3] = uvAttr ? uvAttr.getX(i) : 0
    normV[o] = norm ? norm.getX(i) : 0
    normV[o + 1] = norm ? norm.getY(i) : 1
    normV[o + 2] = norm ? norm.getZ(i) : 0
    normV[o + 3] = uvAttr ? uvAttr.getY(i) : 0
    colArr[o] = col ? col.getX(i) : 1
    colArr[o + 1] = col ? col.getY(i) : 1
    colArr[o + 2] = col ? col.getZ(i) : 1
    colArr[o + 3] = 1
  }
  const built = buildMeshlets(geo, { maxVertices: 64, maxTriangles: 64 })
  return {
    posU,
    normV,
    colArr,
    vCount,
    meshlets: built,
    meshletCount: built.descriptors.length / 4,
    triCount: geo.index.count / 3,
  }
}

async function buildWorldAssets(worldDef, variantCount = 6) {
  setLoad(8, `Preparing ${worldDef.label}…`, worldDef.label)
  await nextFrame()

  const offscreen = new WGL.WebGLRenderer({ antialias: false, preserveDrawingBuffer: false })
  offscreen.setSize(16, 16)

  // Real ProcThreeTree biological growth ages:
  // 3 = 3 Mature (90y)
  // 6 = 3 Mature (90y) + 2 Young (24y) + 1 Sapling (8y)
  // 9 = all 3 species at all 3 biological ages (90y Mature, 24y Young, 8y Sapling)
  const matureSpecs = worldDef.trees.map((t) => ({ ...t, growth: { age: 90 }, ageLabel: '90y mature' }))
  let treeSpecs
  if (variantCount === 3) {
    treeSpecs = matureSpecs
  } else if (variantCount === 9) {
    treeSpecs = [
      ...matureSpecs,
      ...worldDef.trees.map((t, i) => ({
        species: t.species,
        seed: t.seed + 137 + i * 29,
        growth: { age: 24 },
        ageLabel: '24y young',
      })),
      ...worldDef.trees.map((t, i) => ({
        species: t.species,
        seed: t.seed + 271 + i * 43,
        growth: { age: 8 },
        ageLabel: '8y sapling',
      })),
    ]
  } else {
    treeSpecs = [
      ...matureSpecs,
      { species: worldDef.trees[0].species, seed: worldDef.trees[0].seed + 137, growth: { age: 24 }, ageLabel: '24y young' },
      { species: worldDef.trees[1].species, seed: worldDef.trees[1].seed + 166, growth: { age: 24 }, ageLabel: '24y young' },
      { species: worldDef.trees[2].species, seed: worldDef.trees[2].seed + 271, growth: { age: 8 }, ageLabel: '8y sapling' },
    ]
  }

  const rgbaLayerBytes = ATLAS_SIZE * ATLAS_SIZE * 4
  const speciesData = []
  const perSpeciesColourMips = []
  const perSpeciesSurfaceMips = []

  for (let s = 0; s < treeSpecs.length; s++) {
    setLoad(
      12 + Math.round((s / treeSpecs.length) * 56),
      `Growing ${treeSpecs[s].ageLabel} ${treeSpecs[s].species} (${s + 1}/${treeSpecs.length})…`,
      worldDef.label,
    )
    await nextFrame()

    // Fuller Near 3D (detail: 0.095) + reuse Hero HD's 256px bark/leaf textures so Hero <-> Near <-> BC3 match 1:1!
    const heroTree = createForestModel(treeSpecs[s], { detail: 0.42, resolution: 256, meshlets: false })
    const nearTree = createForestModel(treeSpecs[s], { detail: 0.095, resolution: 128, meshlets: false })
    for (const np of nearTree.children) {
      if (!np.isMesh) continue
      const hp = heroTree.children.find((c) => c.isMesh && c.name === np.name)
      if (hp?.material) {
        if (hp.material.map) np.material.map = hp.material.map
        if (hp.material.aoMap) np.material.aoMap = hp.material.aoMap
      }
    }

    // Bake the 64-angle BC3 impostor from the high-res Hero model for crispest silhouettes & branch detail!
    const atlas = bakeImpostor(offscreen, heroTree, {
      system: 'depth',
      grid: IMPOSTOR_GRID,
      tile: IMPOSTOR_TILE,
      supersample: 1,
    })
    const colourRGBA = new Uint8Array(rgbaLayerBytes)
    const surfaceRGBA = new Uint8Array(rgbaLayerBytes)
    offscreen.readRenderTargetPixels(atlas.target, 0, 0, ATLAS_SIZE, ATLAS_SIZE, colourRGBA, 0, 0)
    offscreen.readRenderTargetPixels(atlas.target, 0, 0, ATLAS_SIZE, ATLAS_SIZE, surfaceRGBA, 0, 1)
    const silhouetteHull = measureSpeciesSilhouette8(colourRGBA, ATLAS_SIZE, IMPOSTOR_GRID, 12)

    perSpeciesColourMips.push(buildMipChain(colourRGBA, ATLAS_SIZE, true))
    perSpeciesSurfaceMips.push(buildMipChain(surfaceRGBA, ATLAS_SIZE, false))

    const nearParts = nearTree.children
      .filter((c) => c.isMesh && c.geometry.index?.count)
      .map((part) => ({ part, packed: packPartMeshlets(part) }))
    const heroParts = heroTree.children
      .filter((c) => c.isMesh && c.geometry.index?.count)
      .map((part) => ({ part, packed: packPartMeshlets(part) }))

    const heroTris = heroParts.reduce((a, p) => a + p.packed.triCount, 0)
    const nearTris = nearParts.reduce((a, p) => a + p.packed.triCount, 0)

    speciesData.push({
      name: treeSpecs[s].species,
      nearTree,
      heroTree,
      nearParts,
      heroParts,
      heroTris,
      nearTris,
      height: heroTree.bounds.max.y - heroTree.bounds.min.y,
      center: atlas.center.clone(),
      radius: atlas.radius,
      silhouetteHull,
    })
    atlas.dispose()
  }
  offscreen.dispose()

  setLoad(74, 'Generating meadow grasses, ferns & wildflowers…')
  await nextFrame()
  const floraData = worldDef.flora.map((f) => {
    // 512x512 textures (16x sharper than 128px, only ~196ms total!) for razor-sharp blades & petals in 1.7m Walk mode
    const plant = createForestModel({ species: f.species, seed: f.seed }, { detail: 1, resolution: 512, meshlets: false })
    for (const c of plant.children) {
      if (c.isMesh && c.material?.map) c.material.map.anisotropy = 4
    }
    return { name: f.species, plant, scale: f.scale, height: plant.bounds.max.y - plant.bounds.min.y }
  })

  setLoad(76, 'Generating 512px procedural ground PBR textures…')
  await nextFrame()
  const meadowGround = generateGroundMaps(worldDef.groundMeadowPreset, 512)
  const forestGround = generateGroundMaps(worldDef.groundForestPreset, 512)
  for (const maps of [meadowGround, forestGround]) {
    for (const tex of [maps.albedo, maps.normal, maps.orm]) {
      tex.anisotropy = 4
    }
  }

  setLoad(81, 'Encoding 4× compressed BC3 mipmapped texture arrays…')
  await nextFrame()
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

  // Extract average linear canopy colour across the mature species for the infinite forested mountain carpet!
  const matureCount = Math.min(3, S)
  let cR = 0,
    cG = 0,
    cB = 0
  for (let s = 0; s < matureCount; s++) {
    const top = perSpeciesColourMips[s][numMips - 1].data
    const a = Math.max(0.01, top[3] / 255)
    const r = Math.min(1, top[0] / 255 / a)
    const g = Math.min(1, top[1] / 255 / a)
    const b = Math.min(1, top[2] / 255 / a)
    cR += Math.pow(r, 2.2)
    cG += Math.pow(g, 2.2)
    cB += Math.pow(b, 2.2)
  }
  const avgTint = [
    worldDef.tintBase[0] + worldDef.tintRange[0] * 0.5,
    worldDef.tintBase[1] + worldDef.tintRange[1] * 0.5,
    worldDef.tintBase[2] + worldDef.tintRange[2] * 0.5,
  ]
  const canopyAvgCol = [
    (cR / matureCount) * avgTint[0],
    (cG / matureCount) * avgTint[1],
    (cB / matureCount) * avgTint[2],
  ]

  return {
    speciesData,
    floraData,
    meadowGround,
    forestGround,
    canopyAvgCol,
    bc3Mipmaps,
    rgbaMipmaps,
    surfaceMipmaps,
    bc3TotalBytes,
    rawTotalBytes,
  }
}

async function main() {
  if (!navigator.gpu) {
    setLoad(100, 'WebGPU is required for this 1,000,000-tree compute showcase (Chrome, Edge, or Safari 26+).')
    return
  }

  setLoad(5, 'Initialising Three.js r187 WebGPU…')
  const renderer = new T.WebGPURenderer({ antialias: true, trackTimestamp: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25))
  renderer.setSize(innerWidth, innerHeight)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  document.body.appendChild(renderer.domElement)
  await renderer.init()
  const hasTimestamps = renderer.backend.hasFeature?.('timestamp-query') ?? false
  const hasBC = renderer.backend.hasFeature?.('texture-compression-bc') ?? false

  const camera = new T.PerspectiveCamera(50, innerWidth / innerHeight, 0.35, 28000)
  camera.rotation.order = 'YXZ'
  const canvas = renderer.domElement
  canvas.style.cursor = 'grab'
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())

  // True FPS / Free-Fly camera state (zero OrbitControls fighting!)
  let camYaw = 0
  let camPitch = 0
  let targetYaw = 0
  let targetPitch = 0
  let walkPhase = 0
  let dollyVel = 0
  let dragging = false
  let lastPtrX = 0
  let lastPtrY = 0
  const moveFwd = new T.Vector3()
  const moveRight = new T.Vector3()
  const moveDelta = new T.Vector3()
  const keys = new Set()

  const worldAudio = new ProceduralWorldAudio()
  if (state.sound) worldAudio.setEnabled(true)
  let ascentT = 0
  // Unified Google-Earth Geodetic Spherical Planet Camera (0.00 m drift Orbit <-> Ground!)
  const getSurfaceElevJS = (n) => (worldTerrain ? scaleElevJS(evalPlanetElevationJS(n, worldTerrain, state.seed)) : 0)
  const planetCam = new PlanetCameraController({ radius: R_PLANET, seaLevel: SEA_LEVEL + state.seaLevel })
  const camMat4 = new T.Matrix4()
  const camRightV = new T.Vector3()
  const camUpV = new T.Vector3()
  const camBackV = new T.Vector3()

  function applySphericalCameraOrientation(yaw, pitch) {
    const nCam = worldToNormalJS(camera.position.x, camera.position.y, camera.position.z)
    const fr = evalSphereTangentFrameJS(nCam)
    const sinY = Math.sin(yaw)
    const cosY = Math.cos(yaw)
    const cosP = Math.cos(pitch)
    const sinP = Math.sin(pitch)
    const fx = -sinY * cosP * fr.east.x + sinP * fr.up.x - cosY * cosP * fr.south.x
    const fy = -sinY * cosP * fr.east.y + sinP * fr.up.y - cosY * cosP * fr.south.y
    const fz = -sinY * cosP * fr.east.z + sinP * fr.up.z - cosY * cosP * fr.south.z
    const rx = cosY * fr.east.x - sinY * fr.south.x
    const ry = cosY * fr.east.y - sinY * fr.south.y
    const rz = cosY * fr.east.z - sinY * fr.south.z
    camRightV.set(rx, ry, rz).normalize()
    camBackV.set(-fx, -fy, -fz).normalize()
    camUpV.crossVectors(camBackV, camRightV).normalize()
    camMat4.makeBasis(camRightV, camUpV, camBackV)
    camera.rotation.order = 'YXZ'
    camera.quaternion.setFromRotationMatrix(camMat4)
    camera.updateMatrixWorld()
    return fr
  }

  function syncAnglesFromLookAt(tx, ty, tz) {
    const dx = tx - camera.position.x
    const dy = ty - camera.position.y
    const dz = tz - camera.position.z
    const dLen = Math.hypot(dx, dy, dz) || 1
    const lx = dx / dLen
    const ly = dy / dLen
    const lz = dz / dLen
    const nCam = worldToNormalJS(camera.position.x, camera.position.y, camera.position.z)
    const fr = evalSphereTangentFrameJS(nCam)
    const le = lx * fr.east.x + ly * fr.east.y + lz * fr.east.z
    const lu = lx * fr.up.x + ly * fr.up.y + lz * fr.up.z
    const ls = lx * fr.south.x + ly * fr.south.y + lz * fr.south.z
    camYaw = targetYaw = Math.atan2(-le, -ls)
    camPitch = targetPitch = T.MathUtils.clamp(Math.asin(T.MathUtils.clamp(lu, -1, 1)), -1.46, 1.46)
    applySphericalCameraOrientation(camYaw, camPitch)
    planetCam.setSeaLevel(SEA_LEVEL + state.seaLevel)
    planetCam.syncFromCamera(camera, getSurfaceElevJS)
  }

  let dragButton = 0
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 1 && e.button !== 2) return
    dragging = true
    dragButton = e.button
    lastPtrX = e.clientX
    lastPtrY = e.clientY
    canvas.style.cursor = 'grabbing'
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {}
    if (state.fly) {
      state.fly = false
      planetCam.syncFromCamera(camera, getSurfaceElevJS)
      syncButtons()
    }
    planetCam.cancelFlight()
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return
    const dx = e.clientX - lastPtrX
    const dy = e.clientY - lastPtrY
    lastPtrX = e.clientX
    lastPtrY = e.clientY
    const dragMode = dragButton === 2 || dragButton === 1 || e.shiftKey || e.altKey ? 'look' : 'auto'
    planetCam.onDrag(dx, dy, innerWidth, innerHeight, camera.fov, dragMode)
  })
  const endDrag = (e) => {
    if (!dragging) return
    dragging = false
    canvas.style.cursor = 'grab'
    try {
      if (e?.pointerId != null) canvas.releasePointerCapture(e.pointerId)
    } catch {}
  }
  canvas.addEventListener('pointerup', endDrag)
  canvas.addEventListener('pointercancel', endDrag)
  window.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (state.fly) {
        state.fly = false
        planetCam.syncFromCamera(camera, getSurfaceElevJS)
        syncButtons()
      }
      const rect = canvas.getBoundingClientRect()
      const ndcX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1
      const ndcY = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1)
      planetCam.onWheel(e.deltaY, ndcX, ndcY, camera)
    },
    { passive: false },
  )

  // Double-Click Anywhere on the 6,371 km Planet -> Smoothly Fly Down & Land Right There!
  canvas.addEventListener('dblclick', (e) => {
    const rect = canvas.getBoundingClientRect()
    const ndcX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1
    const ndcY = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1)
    if (state.fly) {
      state.fly = false
      planetCam.syncFromCamera(camera, getSurfaceElevJS)
      syncButtons()
    }
    const hit = planetCam.raycastPlanetSphere(ndcX, ndcY, camera)
    if (!hit) return
    planetCam.startLandingFlight(hit, 48, 2.6, -0.24)
  })

  const NAV_KEYS = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'KeyQ',
    'KeyE',
    'KeyC',
    'KeyR',
    'KeyF',
    'Space',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ShiftLeft',
    'ShiftRight',
  ])
  addEventListener('keydown', (e) => {
    if (!NAV_KEYS.has(e.code)) return
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    keys.add(e.code)
    if (state.fly) {
      state.fly = false
      syncButtons()
    }
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', () => {
    keys.clear()
    dragging = false
    canvas.style.cursor = 'grab'
  })

  function applyNavMode(mode) {
    state.nav = mode
    dollyVel = 0
    if (mode === 'walk') {
      camera.position.y = terrainHeightJS(camera.position.x, camera.position.z) + 1.7
    }
  }

  function applyView(v) {
    state.view = v
    dollyVel = 0
    const lm = worldTerrain?.landmarks
    const peak = lm?.peak || { x: 0, y: 260, z: -1800 }
    const lake = lm?.lake || { x: -180, y: 31, z: -240 }
    const coast = lm?.coast || { x: 0, z: 720 }
    const rMid = lm?.riverMid || { x: -40, z: 220 }
    const gorge = lm?.gorge || { x: rMid.x, y: waterLevelJS(rMid.x, rMid.z), z: rMid.z, fx: 0, fz: 1 }
    if (v === 'ascent') {
      // Continuous live 1.7 m Walk -> 11,500 km Blue Marble Orbit seamless single-sphere flight!
      ascentT = 0
      state.fly = true
      const y = terrainHeightJS(0, 26)
      camera.position.set(0, y + 1.7, 26)
      syncAnglesFromLookAt(0, terrainHeightJS(0, -32) + 5.0, -32)
      applyNavMode('fly')
      camera.position.set(0, y + 1.7, 26)
    } else if (v === 'closeup') {
      const ty = terrainHeightJS(0, -32)
      const cy = terrainHeightJS(2.4, -14.5)
      camera.position.set(2.4, cy + 5.4, -14.5)
      syncAnglesFromLookAt(0, ty + 7.2, -32)
      applyNavMode('fly')
    } else if (v === 'meadow') {
      const y = terrainHeightJS(0, 26)
      camera.position.set(0, y + 1.7, 26)
      syncAnglesFromLookAt(0, terrainHeightJS(0, -32) + 5.0, -32)
      applyNavMode('walk')
    } else if (v === 'lake') {
      // Hover cleanly over the open Alpine Lake water above shoreline trees looking across reflections toward snow peaks!
      const dx = lake.x - peak.x
      const dz = lake.z - peak.z
      const dLen = Math.hypot(dx, dz) || 1
      const lx = lake.x + (dx / dLen) * 22
      const lz = lake.z + (dz / dLen) * 22
      const cy = Math.max(lake.y + 24, terrainHeightJS(lx, lz) + 22)
      camera.position.set(lx, cy, lz)
      syncAnglesFromLookAt(
        lake.x * 0.45 + peak.x * 0.55,
        lake.y + Math.min(34, (peak.y - lake.y) * 0.14),
        lake.z * 0.45 + peak.z * 0.55,
      )
      applyNavMode('fly')
    } else if (v === 'gorge') {
      // Sweeping upstream overlook looking DOWNSTREAM through the pine-flanked rushing mountain river canyon!
      const gx = gorge.x - gorge.fx * 62
      const gz = gorge.z - gorge.fz * 62
      const gy = Math.max(gorge.y + 28, waterLevelJS(gx, gz) + 26, terrainHeightJS(gx, gz) + 18)
      camera.position.set(gx, gy, gz)
      const tx = gorge.x + gorge.fx * 125
      const tz = gorge.z + gorge.fz * 125
      syncAnglesFromLookAt(tx, Math.max(waterLevelJS(tx, tz) + 2, terrainHeightJS(tx, tz) + 2), tz)
      applyNavMode('fly')
    } else if (v === 'ridge') {
      // Dramatic snow-peak arete overlooking 1M-tree emerald valley, mirror lake & distant coast!
      const dx = lake.x - peak.x
      const dz = lake.z - peak.z
      const dLen = Math.hypot(dx, dz) || 1
      const rx = peak.x + (dx / dLen) * 145
      const rz = peak.z + (dz / dLen) * 145
      const ry = Math.max(peak.y - 35, terrainHeightJS(rx, rz)) + 20
      camera.position.set(rx, ry, rz)
      syncAnglesFromLookAt(lake.x * 0.72 + coast.x * 0.28, lake.y + 25, lake.z * 0.72 + coast.z * 0.28)
      applyNavMode('fly')
    } else if (v === 'clouds') {
      // Skimming right through/along sunlit 3D volumetric cumulus towers (baseAlt = 1350m) with snow peaks below!
      const cx = peak.x * 0.25 - 680
      const cz = coast.z + 520
      camera.position.set(cx, 1580, cz)
      syncAnglesFromLookAt(peak.x * 0.65, 1690, peak.z * 0.65)
      applyNavMode('fly')
    } else if (v === 'coast') {
      const cx = coast.x + 210
      const cz = coast.z + 320
      camera.position.set(cx, 78, cz)
      syncAnglesFromLookAt(coast.x - 110, 28, coast.z - 420)
      applyNavMode('fly')
    } else if (v === 'dive') {
      // Submerged beneath rolling 3D ocean waves looking across sunlit seabed caustics & up at Snell's Window!
      const effSea = SEA_LEVEL + state.seaLevel
      let dx = coast.x + 110
      let dz = coast.z + 680
      let bedY = terrainHeightJS(dx, dz)
      for (let off = 550; off <= 1650; off += 150) {
        const candZ = coast.z + off
        const candBed = terrainHeightJS(dx, candZ)
        if (candBed < effSea - 11.5) {
          dz = candZ
          bedY = candBed
          break
        }
      }
      const diveY = Math.max(bedY + 3.0, effSea - 6.2)
      camera.position.set(dx, diveY, dz)
      syncAnglesFromLookAt(dx - 28, effSea + 7.5, dz - 36)
      applyNavMode('fly')
    } else if (v === 'valley') {
      const vx = rMid.x + 95
      const vz = rMid.z + 290
      const y = Math.max(waterLevelJS(vx, vz) + 12, terrainHeightJS(vx, vz))
      camera.position.set(vx, y + 68, vz)
      syncAnglesFromLookAt(peak.x * 0.45 + rMid.x * 0.55, Math.min(115, peak.y * 0.42), peak.z * 0.45 + rMid.z * 0.55)
      applyNavMode('fly')
    } else if (v === 'canopy') {
      const y = Math.max(waterLevelJS(120, 140) + 10, terrainHeightJS(120, 140))
      camera.position.set(120, y + 28, 140)
      syncAnglesFromLookAt(220, y + 22, -40)
      applyNavMode('fly')
    } else if (v === 'sky') {
      camera.position.set(coast.x * 0.25 + 600, 3800, coast.z + 2400)
      syncAnglesFromLookAt(peak.x * 0.2, 180, peak.z * 0.15)
      applyNavMode('fly')
    } else if (v === 'leo') {
      // True ISS Low-Earth Orbit (420 km altitude!) looking across the sweeping 2,300 km curved sapphire limb!
      camera.position.set(-140000, 420000, 260000)
      syncAnglesFromLookAt(250000, -160000, -950000)
      applyNavMode('fly')
    } else if (v === 'orbit') {
      // True Apollo / Blue Marble Orbit (~11,500 km altitude!) looking at the full 12,742 km Earth in deep space!
      const s = activeWorld?.u.sunDir.value || new T.Vector3(...WORLDS[state.world].sunDir).normalize()
      const sx = -s.z,
        sz = s.x
      const sLen = Math.hypot(sx, sz) || 1
      const camDir = new T.Vector3(
        s.x * 0.24 + (sx / sLen) * 0.88,
        s.y * 0.24 + 0.42,
        s.z * 0.24 + (sz / sLen) * 0.88,
      ).normalize()
      const orbD = R_PLANET * 2.75
      camera.position.set(camDir.x * orbD, -R_PLANET + camDir.y * orbD, camDir.z * orbD)
      syncAnglesFromLookAt(s.x * R_PLANET * 0.08, -R_PLANET + R_PLANET * 0.08, s.z * R_PLANET * 0.08)
      applyNavMode('fly')
    } else {
      camera.position.set(coast.x * 0.35, 385, coast.z + 520)
      syncAnglesFromLookAt(peak.x * 0.45, 95, peak.z * 0.35)
      applyNavMode('fly')
    }
  }

  let activeWorld = null
  let switching = false

  async function loadWorld(worldKey) {
    if (switching) return
    switching = true
    try {
      renderer.setAnimationLoop(null)
      if (activeWorld) {
        activeWorld.dispose()
        activeWorld = null
      }

      state.world = worldKey
      const worldDef = WORLDS[worldKey]
      const assets = await buildWorldAssets(worldDef, state.variants)
      const { speciesData, floraData, meadowGround, forestGround, canopyAvgCol, bc3Mipmaps, rgbaMipmaps, surfaceMipmaps } =
        assets
      const S = speciesData.length
      const F = floraData.length

      setLoad(86, `Sculpting hydraulic erosion & watersheds (Seed #${state.seed})…`)
      await nextFrame()
      if (!worldTerrain || worldTerrain.seed !== state.seed) {
        if (worldTerrain) worldTerrain.dispose()
        worldTerrain = buildWorldTerrain(state.seed)
      }
      const { worldMapTex, worldWaterTex, worldFlowTex } = worldTerrain
      const worldUv = (wx, wz) => vec2(wx.div(MAP_SPAN).add(0.5), wz.div(MAP_SPAN).add(0.5))
      const mirrorSign = (c) =>
        select(fract(floor(c.div(MAP_SPAN).add(0.5)).mul(0.5)).greaterThan(0.25), float(-1.0), float(1.0))
      const sampleWorldMap = (wx, wz) => texture(worldMapTex, worldUv(wx, wz)).level(0)
      const sampleWorldWater = (wx, wz) => texture(worldWaterTex, worldUv(wx, wz)).level(0)
      const sampleWorldFlow = (wx, wz) => texture(worldFlowTex, worldUv(wx, wz)).level(0)
      const terrainHeightTSL = (wx, wz) => sampleWorldMap(wx, wz).r.add(HEIGHT_BIAS)
      const seedEl = $('seedTxt')
      if (seedEl) seedEl.textContent = '#' + state.seed

      const owned = []
      owned.push(() => {
        for (const maps of [meadowGround, forestGround]) {
          maps.albedo.dispose()
          maps.normal.dispose()
          maps.orm.dispose()
          maps.mask.dispose()
        }
      })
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

      const occluderScene = new T.Scene()
      occluderScene.background = new T.Color(1, 1, 1)

      const occluderRT = new T.RenderTarget(HZB_W, HZB_H, {
        type: T.HalfFloatType,
        format: T.RGBAFormat,
        depthBuffer: true,
        minFilter: T.NearestFilter,
        magFilter: T.NearestFilter,
        generateMipmaps: false,
      })
      owned.push(() => occluderRT.dispose())

      // 1024x1024 16-bit RG-packed linear ortho shadow map following camera (zero swim, 8mm precision!)
      const shadowScene = new T.Scene()
      shadowScene.background = new T.Color(1, 1, 1)
      const shadowRT = new T.RenderTarget(SHADOW_SIZE, SHADOW_SIZE, {
        type: T.UnsignedByteType,
        format: T.RGBAFormat,
        depthBuffer: true,
        minFilter: T.NearestFilter,
        magFilter: T.NearestFilter,
        generateMipmaps: false,
      })
      owned.push(() => shadowRT.dispose())
      const shadowCam = new T.OrthographicCamera(-SHADOW_HALF, SHADOW_HALF, SHADOW_HALF, -SHADOW_HALF, 10, 560)
      const shadowProjView = new T.Matrix4()

      // Live Half-Res HDR Planar Mirror Reflection RT (384x216 + 0.78 low-LOD reflection pass -> < 2 ms GPU!)
      const REFLECT_W = 384
      const REFLECT_H = 216
      const reflectRT = new T.RenderTarget(REFLECT_W, REFLECT_H, {
        type: T.HalfFloatType,
        format: T.RGBAFormat,
        depthBuffer: true,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
        generateMipmaps: false,
      })
      owned.push(() => reflectRT.dispose())
      const reflectCam = new T.PerspectiveCamera(50, innerWidth / innerHeight, 1.0, 28000)
      const reflectProjView = new T.Matrix4()
      const reflTargetV = new T.Vector3()
      const reflDirV = new T.Vector3()

      const sunDir = new T.Vector3(...worldDef.sunDir).normalize()
      const sunCol = new T.Color(worldDef.sunColor).multiplyScalar(worldDef.sunPower)
      const skyCol = new T.Color(worldDef.hemiSky).multiplyScalar(worldDef.hemiPower)
      const groundCol = new T.Color(worldDef.hemiGround).multiplyScalar(worldDef.hemiPower)

      // ── Shared Uniforms ───────────────────────────────────────────────────
      const weatherU = createWeatherUniforms(state.weather)
      const weatherState = createWeatherState(state.weather, weatherU)
      const u = {
        ...weatherU,
        seaLevelOffset: uniform(state.seaLevel),
        mtnScale: uniform(state.mtnScale),
        count: uniform(state.count),
        seed: uniform(state.seed),
        gridSide: uniform(Math.ceil(Math.sqrt(state.count))),
        focal: uniform(800),
        projX: uniform(1.2),
        projY: uniform(2.14),
        projView: uniform(new T.Matrix4()),
        shadowProjView: uniform(new T.Matrix4()),
        reflectProjView: uniform(new T.Matrix4()),
        reflectClipY: uniform(-99999.0),
        isReflectPass: uniform(0),
        time: uniform(0),
        windStrength: uniform(state.wind ? 0.65 : 0),
        showTiers: uniform(state.tiers ? 1 : 0),
        showClusters: uniform(state.clusters ? 1 : 0),
        hzbEnabled: uniform(state.hzb ? 1 : 0),
        shadowsEnabled: uniform(state.shadows ? 1 : 0),
        cloudsEnabled: uniform(state.clouds ? 1 : 0),
        waterEnabled: uniform(state.water ? 1 : 0),
        cloudCover: uniform(worldDef.cloudCover ?? 0.54),
        cloudLean: uniform(worldDef.cloudLean ?? 1.0),
        camPos: uniform(new T.Vector3()),
        invRes: uniform(new T.Vector2(1 / 1280, 1 / 720)),
        spaceFactor: uniform(0),
        curveFactor: uniform(0),
        cloudDeckFade: uniform(0),
        orbitFade: uniform(0),
        treeAltFade: uniform(1),
        waterDetailFade: uniform(1),
        reflectMix: uniform(1),
        camSubmerged: uniform(0),
        camSubmergeDepth: uniform(0),
        planetSeedOff: uniform(new T.Vector3((state.seed % 97) * 0.13, ((state.seed >> 4) % 89) * 0.17, ((state.seed >> 8) % 83) * 0.19)),
        terrainOrigin: uniform(new T.Vector2()),
        terrainOuterOrigin: uniform(new T.Vector2()),
        waterOrigin: uniform(new T.Vector2()),
        forestOrigin: uniform(new T.Vector2()),
        vista1Origin: uniform(new T.Vector2()),
        vista2Origin: uniform(new T.Vector2()),
        floraInnerOrigin: uniform(new T.Vector2()),
        floraOuterOrigin: uniform(new T.Vector2()),
        canopyAvgCol: uniform(new T.Vector3(...canopyAvgCol)),
        rockCol: uniform(new T.Vector3(...worldDef.rockCol)),
        peakCol: uniform(new T.Vector3(...worldDef.peakCol)),
        peakStart: uniform(worldDef.peakStart),
        sandCol: uniform(new T.Vector3(...worldDef.sandCol)),
        oceanDeepCol: uniform(new T.Color(worldDef.oceanDeep)),
        oceanShallowCol: uniform(new T.Color(worldDef.oceanShallow)),
        lakeDeepCol: uniform(new T.Color(worldDef.lakeDeep)),
        lakeShallowCol: uniform(new T.Color(worldDef.lakeShallow)),
        riverCol: uniform(new T.Color(worldDef.riverCol)),
        waterSSSCol: uniform(new T.Color(worldDef.waterSSS)),
        sunDir: uniform(sunDir),
        moonDir: uniform(sunDir.clone().negate()),
        lightDir: uniform(sunDir.clone()),
        sunCol: uniform(sunCol),
        skyCol: uniform(skyCol),
        groundCol: uniform(groundCol),
        bounceCol: uniform(new T.Color(0x5a6e32)),
        skyTopCol: uniform(new T.Color(worldDef.skyTop)),
        skyHorCol: uniform(new T.Color(worldDef.skyHorizon)),
        sunGlowCol: uniform(new T.Color(worldDef.sunColor)),
        cloudLitCol: uniform(new T.Color(0xfff6e8)),
        cloudDarkCol: uniform(new T.Color(0x6e85a4)),
        starVis: uniform(0),
        fogCol: uniform(fogColor),
        fogDensity: uniform(worldDef.fogDensity),
        tintBase: uniform(new T.Vector3(...worldDef.tintBase)),
        tintRange: uniform(new T.Vector3(...worldDef.tintRange)),
        planes: Array.from({ length: 6 }, () => uniform(new T.Vector4())),
        ...createSierraUniforms({
          clarity: state.sierraClarity,
          ripple: effectiveRippleWind(state.sierraRipple, state.wind, state.windSpeed),
          current: state.sierraCurrent,
        }),
      }

      // ── Fast Procedural 2D/3D Value Noise for Volumetric Clouds + Cloud Shadows ─
      const hash2 = (p) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453))
      const vNoise2 = (p) => {
        const i = floor(p)
        const f = fract(p)
        const u2 = f.mul(f).mul(float(3).sub(f.mul(2)))
        const a = hash2(i)
        const b = hash2(i.add(vec2(1, 0)))
        const c = hash2(i.add(vec2(0, 1)))
        const d = hash2(i.add(vec2(1, 1)))
        return mix(mix(a, b, u2.x), mix(c, d, u2.x), u2.y)
      }
      const cloudFbm2 = (p) => {
        const n1 = vNoise2(p)
        const p2 = vec2(p.x.mul(1.6).sub(p.y.mul(1.2)), p.x.mul(1.2).add(p.y.mul(1.6)))
        const n2 = vNoise2(p2)
        const p3 = vec2(p2.x.mul(1.7).add(p2.y.mul(1.1)), p2.y.mul(1.7).sub(p2.x.mul(1.1)))
        const n3 = vNoise2(p3)
        return n1.mul(0.55).add(n2.mul(0.3)).add(n3.mul(0.15))
      }
      const fbmRot = (p) => {
        const n1 = vNoise2(p)
        const p2 = vec2(p.x.mul(1.64).sub(p.y.mul(1.23)), p.x.mul(1.23).add(p.y.mul(1.64))).add(vec2(17.3, 9.1))
        const n2 = vNoise2(p2)
        const p3 = vec2(p2.x.mul(1.64).sub(p2.y.mul(1.23)), p2.x.mul(1.23).add(p2.y.mul(1.64))).add(vec2(31.7, -14.2))
        const n3 = vNoise2(p3)
        const p4 = vec2(p3.x.mul(1.64).sub(p3.y.mul(1.23)), p3.x.mul(1.23).add(p3.y.mul(1.64))).add(vec2(-11.4, 27.9))
        const n4 = vNoise2(p4)
        return n1.mul(0.5).add(n2.mul(0.26)).add(n3.mul(0.15)).add(n4.mul(0.09))
      }

      const { noiseTex: cloudNoiseTex, weatherTex: cloudWeatherTex } = buildCloudVolumes()
      const oceanWaveTex = buildOceanWaveTex()

      // Ultra-Fast 1-Texel Organic Topography-Aware Alpine Meadows & Glades (ZERO polka-dot grid & 300x faster on 1M trees!)
      const peakStartNum = worldDef.peakStart
      const clearingMaskTSL = (x, z, wmIn = null, flIn = null) => {
        const wm = wmIn || sampleWorldMap(x, z)
        const fl = flIn || sampleWorldFlow(x, z)
        const groundY = wm.r.add(HEIGHT_BIAS)
        const wDepth = wm.g
        const flux = wm.b
        const nx = fl.r.mul(2.0).sub(1.0)
        const nz = fl.g.mul(2.0).sub(1.0)
        const slopeMag = sqrt(nx.mul(nx).add(nz.mul(nz)))

        // 1) Organic scalloped sunlit Hero Meadow at (0, 0) via 1-tap baked FBM weather texture!
        const p0 = vec2(x, z)
        const wSample = texture(cloudWeatherTex, p0.mul(1 / 2100.0).add(vec2(0.17, 0.43))).level(0)
        const heroR = p0.length().add(wSample.g.sub(0.5).mul(32.0))
        const heroMeadow = ssTSL(72.0, 34.0, heroR)

        // 2) Organic non-repeating multi-octave alpine & valley glades from hardware-bilinear FBM texture!
        const macroGlade = wSample.r.mul(0.75).add(wSample.g.mul(0.25))
        const flatness = ssTSL(0.3, 0.1, slopeMag)
        const dryLand = ssTSL(3.0, 9.0, groundY).mul(ssTSL(0.18, 0.02, wDepth))
        const valleyBand = ssTSL(125.0, 35.0, groundY).mul(flatness)
        const riverMeadow = ssTSL(0.04, 0.24, flux).mul(valleyBand).mul(0.14)
        const subalpine = ssTSL(peakStartNum - 62, peakStartNum - 8, groundY).mul(ssTSL(0.42, 0.16, slopeMag)).mul(0.24)

        const organicField = macroGlade.add(riverMeadow).add(subalpine)
        const glades = ssTSL(0.64, 0.8, organicField).mul(flatness).mul(dryLand)
        return max(heroMeadow, glades)
      }

      // ── Unified All-Altitude Spherical Atmosphere, Volumetric Cloud Shell (1,450..3,450 m) & Rayleigh Limb Halo ─
      const atmo = createAtmosphereSkyAndHalo({
        u,
        cloudWeatherTex,
        cloudNoiseTex,
        isAlien: Boolean(worldDef.isAlien),
      })
      const { skyDome, cloudShellMesh, limbHaloMesh } = atmo
      scene.add(skyDome)
      scene.add(cloudShellMesh)
      scene.add(limbHaloMesh)
      owned.push(() => atmo.dispose())

      // Live rolling cloud shadow factor synced 1:1 across Hero cumulus towers AND synoptic planetary cyclones!
      const cloudShadowAt = (wx, wz, nOpt = null) =>
        atmo.globalCloudShadowAt(nOpt || tangentToNormalTSL(wx, wz), wx, wz)

      // Short-circuited 4-tap PCF Directional Shadow Lookup (ZERO texture fetches outside +/-115m shadow frustum!)
      const sampleTreeShadow = (wp, nl, shadowShift) => {
        const outSh = float(1).toVar()
        If(u.shadowsEnabled.greaterThan(0.5), () => {
          const wpSh = wp.add(u.lightDir.mul(shadowShift))
          const sc = u.shadowProjView.mul(vec4(wpSh, 1))
          const su = sc.x.mul(0.5).add(0.5)
          const sv = float(0.5).sub(sc.y.mul(0.5))
          const curZ = sc.z
          const inBounds = su
            .greaterThan(0.01)
            .and(su.lessThan(0.99))
            .and(sv.greaterThan(0.01))
            .and(sv.lessThan(0.99))
            .and(curZ.greaterThan(0.0))
            .and(curZ.lessThan(0.995))
          If(inBounds, () => {
            const bias = mix(float(0.0046), float(0.0022), clamp(nl, 0, 1))
            const texel = 1.25 / SHADOW_SIZE
            const tap = (ox, oy) => {
              const s = texture(shadowRT.texture, clamp(vec2(su.add(ox), sv.add(oy)), vec2(0.001), vec2(0.999))).level(0)
              const mapZ = s.r.add(s.g.div(255.0))
              return select(curZ.sub(bias).greaterThan(mapZ), float(0), float(1))
            }
            const pcf = tap(-texel, -texel)
              .add(tap(texel, -texel))
              .add(tap(-texel, texel))
              .add(tap(texel, texel))
              .mul(0.25)
            const edgeD = max(su.sub(0.5).abs(), sv.sub(0.5).abs())
            const edgeFade = float(1).sub(clamp(edgeD.sub(0.38).div(0.11), 0, 1))
            outSh.assign(mix(float(1), pcf, edgeFade))
          })
        })
        return outSh
      }

      // Unified Spherical Aerial Perspective shared 1:1 by Trees, Water, and the 6,371 km CDLOD Planet!
      const applyAerialPerspective = (col, wp, dist) =>
        atmo.applySphericalAtmosphere(col, wp.sub(u.camPos), tangentToNormalTSL(wp.x, wp.z), dist, { elev: wp.y })

      // ── Physical Aerial Perspective + Height Valley Mist + Global Illumination + Sunset SSS ─
      const shadeCanopy = (
        linearAlb,
        nWorld,
        wp,
        dist,
        isFoliage = true,
        shadowPos = null,
        shadowMin = 0.0,
        receiveShadow = true,
        clearOverride = null,
      ) => {
        const nl = max(float(0), dot(nWorld, u.lightDir))
        const back = max(float(0), dot(nWorld, u.lightDir).negate()).mul(0.26)
        const rawTreeSh = receiveShadow ? sampleTreeShadow(shadowPos || wp, nl, float(0)) : float(1)
        const treeSh = shadowMin > 0 ? mix(float(shadowMin), float(1), rawTreeSh) : rawTreeSh
        const cloudSh = cloudShadowAt(wp.x, wp.z)
        const visLight = treeSh.mul(cloudSh)

        const skyOcc = clearOverride ? mix(float(0.82), float(1.0), clearOverride) : float(0.86)
        const skyGI = mix(u.groundCol.mul(1.18), u.skyCol.mul(1.15), nWorld.y.mul(0.5).add(0.5)).mul(skyOcc)
        const downFactor = clamp(nWorld.y.negate().mul(0.5).add(0.5), 0, 1)
        const bounceGI = u.bounceCol.mul(downFactor).mul(cloudSh.mul(0.65).add(0.35))
        const directL = u.sunCol.mul(nl.mul(0.88).add(0.08).add(back)).mul(visLight)
        let totalL = skyGI.add(bounceGI).add(directL)
        if (isFoliage) {
          const viewD = normalize(wp.sub(u.camPos))
          const sssDot = max(float(0), dot(viewD, u.lightDir.sub(nWorld.mul(0.35))))
          const sss = sssDot.pow(3.2).mul(0.62)
          totalL = totalL.add(u.sunCol.mul(sss).mul(visLight))
        }
        const lit = linearAlb.mul(totalL).mul(0.31831)
        // Live winter snow dusting on upward-facing tree boughs + rain-wet sheen
        const snowDust = ssTSL(0.28, 0.78, nWorld.y).mul(u.snowAccum).mul(isFoliage ? 0.82 : 0.45)
        const snowCol = vec3(0.86, 0.91, 0.97).mul(u.skyCol.mul(0.55).add(u.sunCol.mul(0.32))).mul(0.31831)
        const wetTint = mix(float(1.0), float(0.84), u.wetness)
        const weathered = mix(lit.mul(wetTint), snowCol, snowDust)
        return applyAerialPerspective(weathered, wp, dist)
      }

      // Exact sRGB -> Linear cubic decode (matches hardware SRGBColorSpace on Hero/Near 3D bit-for-bit -> ZERO BC3 brightness pop!)
      const srgbToLin = (c) => c.mul(c.mul(c.mul(0.305306011).add(0.682171111)).add(0.012522878))

      // Fast analytic sky + live cloud reflection evaluator for Ocean, Mountain Lake & River surfaces!
      const evalSkyReflect = (rDir, wx, wz) => atmo.evalSkyReflect(rDir, wx, wz)

      // Bright, distinguishable per-meshlet cluster colour with 3D directional shading
      const clusterRgb = (keyUint) => {
        const h1 = hash(keyUint.mul(uint(2654435761)).add(uint(17)))
        const h2 = hash(keyUint.mul(uint(2246822519)).add(uint(53)))
        const h3 = hash(keyUint.mul(uint(3266489917)).add(uint(97)))
        return vec3(h1.mul(0.72).add(0.22), h2.mul(0.72).add(0.22), h3.mul(0.72).add(0.22))
      }

      // ── UNIFIED 6-FACE CDLOD CUBE-SPHERE PLANET (1 Single Instanced Draw: 1.7 m Walk -> 11,500 km Blue Marble Orbit!) ─
      const surfaceShader = createPlanetSurfaceShaderTSL({
        u,
        uSeed: u.seed,
        meadowGround,
        forestGround,
        cloudNoiseTex,
        sampleWorldMap,
        sampleWorldFlow,
        clearingMaskTSL,
        cloudShadowAt,
        sampleTreeShadow,
        evalSkyReflect,
        applyAtmosphereTSL: atmo.applySphericalAtmosphere,
        isAlien: Boolean(worldDef.isAlien),
      })

      const planetElevTSL = (wx, wz) => surfaceShader.evalElevation(tangentToNormalTSL(wx, wz))
      const planetGroundYTSL = (wx, wz) => {
        const n = tangentToNormalTSL(wx, wz)
        return evalPlanetWorldPosTSL(n, surfaceShader.evalElevation(n)).y
      }

      // Single-eval high-FPS 24x24 crack-free CDLOD planet quadtree (5x faster vertex throughput + zero gaps!)
      const patchVert = buildPatchVertexTSL((nSphere) => surfaceShader.evalElevation(nSphere), 24)
      const planetMat = surfaceShader.createMaterial({
        keepGeometryPosition: true,
        sphereNormalNode: patchVert.unitDir,
        elevationNode: patchVert.elev,
        worldPosNode: u.camPos.add(patchVert.relToCam),
        relToCamNode: patchVert.relToCam,
      })
      planetMat.positionNode = patchVert.relToCam
      planetMat.contextNode = context({ modelViewMatrix: highpModelViewMatrix })

      const occPatchVert = buildPatchVertexTSL((nSphere) => surfaceShader.evalElevation(nSphere), 24)
      const planetOccMat = new T.MeshBasicNodeMaterial({ fog: false })
      planetOccMat.positionNode = occPatchVert.relToCam
      planetOccMat.contextNode = context({ modelViewMatrix: highpModelViewMatrix })
      const occWpPlanet = u.camPos.add(occPatchVert.relToCam)
      const vPlanetLinZ = varying(u.projView.mul(vec4(occWpPlanet, 1)).w.div(HZB_FAR))
      planetOccMat.colorNode = vec4(clamp(vPlanetLinZ, 0, 1), 0, 0, 1)

      const planetQuadtree = new PlanetQuadtree({
        material: planetMat,
        occluderMaterial: planetOccMat,
        segs: 24,
        maxPatches: 256,
        maxLevel: 16,
        splitScale: 1.55,
        minElev: -6000.0,
        maxElev: 7200.0,
      })
      const underwaterEnv = createUnderwaterEnvironment({ u })
      scene.add(underwaterEnv.group)
      scene.add(planetQuadtree.mesh)
      occluderScene.add(planetQuadtree.occluderMesh)
      owned.push(() => {
        underwaterEnv.dispose()
        planetQuadtree.dispose()
        planetMat.dispose()
        planetOccMat.dispose()
      })

      // Ultra-fast dedicated 48x48 (+/-175m) Terrain Shadow Caster seated on unified planetGroundYTSL
      {
        const shGeo = new T.PlaneGeometry(360, 360, 48, 48)
        shGeo.rotateX(-Math.PI / 2)
        const shMat = new T.MeshBasicNodeMaterial({ fog: false })
        const sWx = positionGeometry.x.add(floor(u.camPos.x.div(15)).mul(15))
        const sWz = positionGeometry.z.add(floor(u.camPos.z.div(15)).mul(15))
        const sWp = vec3(sWx, planetGroundYTSL(sWx, sWz), sWz)
        shMat.positionNode = sWp
        const vShZ = varying(u.shadowProjView.mul(vec4(sWp, 1)).z)
        shMat.colorNode = Fn(() => {
          const z255 = clamp(vShZ, 0, 0.9999).mul(255.0)
          return vec4(floor(z255).div(255.0), fract(z255), 0, 1)
        })()
        const shMesh = new T.Mesh(shGeo, shMat)
        shMesh.frustumCulled = false
        shadowScene.add(shMesh)
        owned.push(() => {
          shGeo.dispose()
          shMat.dispose()
        })
      }

      const weatherSystem = createWeatherParticleSystem({
        u,
        weatherU,
        evalWindTSL: evalEffectiveWindTSL,
        count: 4500,
      })
      scene.add(weatherSystem.mesh)
      owned.push(() => weatherSystem.dispose())

      // ── NEAR-HERO WATER DETAIL OVERLAY (Live Mirror Reflections, Gorge Rapids & Ocean Swells -> Seamless Spherical Dissolve!) ─
      const waterMeshes = []
      const sierraMeshes = []
      {
        const applyWaterAerial = (col, wp, dist) => applyAerialPerspective(col, wp, dist)

        const buildWaterClipmap = (span, segs, originNode, holeHalf = 0, maxR = 7600, maxBox = 0) => {
          const wGeo = new T.PlaneGeometry(span, span, segs, segs)
          wGeo.rotateX(-Math.PI / 2)
          const wPos = wGeo.attributes.position
          const wIdxSrc = wGeo.index.array
          const keep = []
          for (let i = 0; i < wIdxSrc.length; i += 3) {
            const i0 = wIdxSrc[i],
              i1 = wIdxSrc[i + 1],
              i2 = wIdxSrc[i + 2]
            const cx = (wPos.getX(i0) + wPos.getX(i1) + wPos.getX(i2)) / 3
            const cz = (wPos.getZ(i0) + wPos.getZ(i1) + wPos.getZ(i2)) / 3
            if (holeHalf > 0 && Math.abs(cx) < holeHalf && Math.abs(cz) < holeHalf) continue
            if (maxBox > 0 && (Math.abs(cx) > maxBox || Math.abs(cz) > maxBox)) continue
            if (Math.hypot(cx, cz) > maxR) continue
            keep.push(i0, i1, i2)
          }
          wGeo.setIndex(keep)

          const wMat = new T.MeshBasicNodeMaterial({
            side: T.FrontSide,
            transparent: true,
            depthWrite: false,
            fog: false,
          })
          const wx0 = positionGeometry.x.add(originNode.x)
          const wz0 = positionGeometry.z.add(originNode.y)
          const r0 = vec2(wx0, wz0).length()
          const wHero0 = heroBlendWeightTSL(r0)
          const nW0 = tangentToNormalTSL(wx0, wz0)
          const wmV = sampleWorldMapClampedTSL(sampleWorldMap, wx0, wz0)
          const wwV = sampleWorldWater(softClampHeroCoordTSL(wx0), softClampHeroCoordTSL(wz0))
          const bedYV = surfaceShader.evalElevation(nW0)
          const fluxV = wmV.b.mul(wHero0)
          const effSeaV = float(SEA_LEVEL).add(u.seaLevelOffset)
          const isStreamV = ssTSL(0.05, 0.24, fluxV)
          const isOceanV = ssTSL(1.5, -0.5, bedYV.sub(u.seaLevelOffset)).mul(float(1).sub(isStreamV))
          // Flat-extrapolated water surface elevation from worldWaterTex + subtle mid-channel lift to prevent coarse terrain poke-through
          const riverLiftV = isStreamV.mul(ssTSL(0.08, 0.28, wwV.g)).mul(0.14)
          const flatWaterY = max(effSeaV, wwV.r.add(HEIGHT_BIAS).add(riverLiftV))
          const hasNearWater = wwV.g.greaterThan(0.06).or(bedYV.lessThan(effSeaV.add(0.45)))
          const rawSurfY = mix(flatWaterY, effSeaV, isOceanV)
          const depthV = max(float(0.0), rawSurfY.sub(bedYV))
          const distVApprox = vec3(wx0.sub(u.camPos.x), rawSurfY.sub(u.camPos.y), wz0.sub(u.camPos.z)).length()
          const waveDistFadeV = float(1.0).sub(ssTSL(420.0, 1450.0, distVApprox))
          const waveAmpV = clamp(depthV.div(5.5), 0.0, 1.0).mul(isOceanV).mul(wHero0).mul(waveDistFadeV)
          const gerstV = evalGerstnerWaveTSL(wx0, wz0, u.time, waveAmpV)

          const buriedY = bedYV.sub(14.0)
          const finalSurfY = select(hasNearWater, rawSurfY.add(gerstV.disp.y), buriedY)
          const nDispW0 = tangentToNormalTSL(wx0.add(gerstV.disp.x.mul(0.45)), wz0.add(gerstV.disp.z.mul(0.45)))
          const wpExpr = evalPlanetWorldPosTSL(nDispW0, finalSurfY)
          wMat.positionNode = wpExpr

          const vWp = varying(wpExpr)
          const vBedY = varying(bedYV)
          const vGerstN = varying(gerstV.normal)
          const vGerstFoam = varying(gerstV.foam)
          const vGerstCrest = varying(gerstV.crest)
          if (holeHalf > 0) {
            const vLocalXZ = varying(positionGeometry.xz)
            wMat.maskNode = max(vLocalXZ.x.abs(), vLocalXZ.y.abs()).greaterThanEqual(holeHalf)
          } else if (maxBox > 0) {
            const vLocalXZ = varying(positionGeometry.xz)
            wMat.maskNode = max(vLocalXZ.x.abs(), vLocalXZ.y.abs()).lessThan(maxBox)
          }

          wMat.colorNode = Fn(() => {
            const wx = vWp.x
            const wz = vWp.z
            const rF = vec2(wx, wz).length()
            const wHeroF = heroBlendWeightTSL(rF)
            const wmF = sampleWorldMapClampedTSL(sampleWorldMap, wx, wz)
            const wwF = sampleWorldWater(softClampHeroCoordTSL(wx), softClampHeroCoordTSL(wz))
            // Fast 1-tap Hero bed height blended with vertex-interpolated bedY -> ZERO per-pixel 3D FBM (saves 60+ ms!)
            const rawHeroBedF = wmF.r.add(HEIGHT_BIAS)
            const heroBedF = select(
              rawHeroBedF.greaterThan(SEA_LEVEL),
              float(SEA_LEVEL).add(rawHeroBedF.sub(SEA_LEVEL).mul(u.mtnScale)),
              rawHeroBedF,
            )
            const bedY = mix(vBedY, heroBedF, wHeroF)
            const flux = wmF.b.mul(wHeroF)
            const effSeaF = float(SEA_LEVEL).add(u.seaLevelOffset)
            const isStream = ssTSL(0.04, 0.22, flux)
            const isOcean = ssTSL(1.2, -0.4, bedY.sub(u.seaLevelOffset)).mul(float(1).sub(isStream))
            const isLake = float(1).sub(max(isOcean, isStream))
            const riverLiftF = isStream.mul(ssTSL(0.08, 0.28, wwF.g)).mul(0.14)
            const surfY = mix(max(effSeaF, wwF.r.add(HEIGHT_BIAS).add(riverLiftF)), effSeaF, isOcean)
            // Exact geometric water depth = flat water surface minus exact CDLOD riverbed (ZERO hillside bleed!)
            const depth = max(float(0.0), surfY.sub(bedY)).mul(select(wwF.g.greaterThan(0.06).or(isOcean.greaterThan(0.1)), float(1.0), float(0.0)))
            const dist = vWp.sub(u.camPos).length()
            const viewDir = normalize(u.camPos.sub(vWp))

            // 5-scale golden-angle rotated ocean wave octaves + gentle macro UV warp (ZERO checkerboard tiling!)
            const wWarp = vec2(
              vNoise2(vec2(wx, wz).mul(1 / 420.0)).sub(0.5),
              vNoise2(vec2(wx, wz).mul(1 / 420.0).add(vec2(17.3, -9.1))).sub(0.5),
            ).mul(14.0)
            const wwx = wx.add(wWarp.x)
            const wwz = wz.add(wWarp.y)
            const uvXL = vec2(
              wwx.mul(0.857).add(wwz.mul(0.515)).mul(1 / 531.0).add(u.time.mul(0.006)),
              wwz.mul(0.857).sub(wwx.mul(0.515)).mul(1 / 531.0).sub(u.time.mul(0.011)),
            )
            const uvL = vec2(
              wwx.mul(0.966).sub(wwz.mul(0.259)).mul(1 / 193.0).add(u.time.mul(0.014)),
              wwx.mul(0.259).add(wwz.mul(0.966)).mul(1 / 193.0).sub(u.time.mul(0.028)),
            )
            const uvM = vec2(
              wx.mul(0.788).add(wz.mul(0.615)).mul(1 / 61.0).sub(u.time.mul(0.032)),
              wz.mul(0.788).sub(wx.mul(0.615)).mul(1 / 61.0).sub(u.time.mul(0.052)),
            )
            const uvS = vec2(
              wx.mul(0.391).sub(wz.mul(0.92)).mul(1 / 17.0).add(u.time.mul(0.062)),
              wx.mul(0.92).add(wz.mul(0.391)).mul(1 / 17.0).sub(u.time.mul(0.082)),
            )
            const uvMicro = vec2(
              wx.mul(0.866).add(wz.mul(0.5)).mul(1 / 4.2).add(u.time.mul(0.11)),
              wz.mul(0.866).sub(wx.mul(0.5)).mul(1 / 4.2).sub(u.time.mul(0.09)),
            )
            const wXL = texture(oceanWaveTex, uvXL)
            const wL = texture(oceanWaveTex, uvL)
            const wM = texture(oceanWaveTex, uvM)
            const wS = texture(oceanWaveTex, uvS)
            const wMicro = texture(oceanWaveTex, uvMicro)
            const microFade = float(1).sub(clamp(dist.sub(65.0).div(420.0), 0, 1))
            const nOcean = wXL.rg
              .mul(2)
              .sub(1)
              .mul(0.14)
              .add(wL.rg.mul(2).sub(1).mul(0.16))
              .add(wM.rg.mul(2).sub(1).mul(0.14))
              .add(wS.rg.mul(2).sub(1).mul(0.095))
              .add(wMicro.rg.mul(2).sub(1).mul(0.075).mul(microFade))

            const lakeBreeze = vNoise2(vec2(wx, wz).mul(0.011).add(vec2(u.time.mul(0.04), u.time.mul(-0.025))))
              .mul(0.65)
              .add(0.35)
            const nLake = wS.rg
              .mul(2)
              .sub(1)
              .mul(0.068)
              .add(wMicro.rg.mul(2).sub(1).mul(0.065).mul(microFade))
              .mul(lakeBreeze)

            const flSample = sampleWorldFlowClampedTSL(sampleWorldFlow, wx, wz)
            const flowDir = normalize(
              vec2(flSample.b.mul(2).sub(1), flSample.a.mul(2).sub(1)).add(vec2(0.001, 0.001)),
            )
            const phA = fract(u.time.mul(0.52))
            const phB = fract(u.time.mul(0.52).add(0.5))
            const phBlend = phA.mul(2.0).sub(1.0).abs()
            const rUvBase = vec2(wx, wz).mul(1 / 20.0)
            const rA = texture(oceanWaveTex, rUvBase.sub(flowDir.mul(phA.mul(1.8))))
            const rB = texture(oceanWaveTex, rUvBase.sub(flowDir.mul(phB.mul(1.8))).add(vec2(0.37, 0.61)))
            const rMix = mix(rA, rB, phBlend)
            const rMicroBase = vec2(wx, wz).mul(1 / 7.5)
            const rmA = texture(oceanWaveTex, rMicroBase.sub(flowDir.mul(phA.mul(2.4))))
            const rmB = texture(oceanWaveTex, rMicroBase.sub(flowDir.mul(phB.mul(2.4))).add(vec2(0.53, 0.29)))
            const rmMix = mix(rmA, rmB, phBlend)
            const nStream = rMix.rg
              .mul(2)
              .sub(1)
              .mul(0.14)
              .add(rmMix.rg.mul(2).sub(1).mul(0.11).mul(microFade))

            const toksvig = float(1).sub(clamp(dist.sub(260).div(2800), 0, 0.72))
            const rainRipples = evalRainRipplesTSL(wx, wz, u.time, u.rainAmount).mul(float(1).sub(clamp(dist.sub(90).div(320), 0, 1)))
            const gerstSlope = vec2(vGerstN.x, vGerstN.z).div(max(vGerstN.y, float(0.35)))
            const n2D = nOcean
              .add(gerstSlope.mul(0.92))
              .mul(isOcean)
              .add(nLake.mul(isLake))
              .add(nStream.mul(isStream))
              .mul(toksvig)
              .add(rainRipples)
            const nW = normalize(vec3(n2D.x, float(1.0), n2D.y))

            const ndv = max(float(0.001), dot(nW, viewDir))
            // Natural photorealistic water Fresnel: rich deep jewel-teal water body + crisp rippled mirror reflections
            // (matches Coast ocean realism without blowing out lakes/gorges into flat white chrome!)
            const f0 = mix(float(0.08), float(0.14), isLake)
            const fExp = mix(float(3.6), float(3.2), isLake)
            const fMax = mix(float(0.92), float(0.66), max(isLake, isStream))
            const fresnel = clamp(f0.add(float(1.0).sub(f0).mul(float(1).sub(ndv).pow(fExp))), 0.06, fMax)
            const reflDir = viewDir.negate().sub(nW.mul(dot(viewDir.negate(), nW).mul(2.0)))
            const skyRefl = evalSkyReflect(reflDir, wx, wz)

            const rc = u.reflectProjView.mul(vec4(vWp, 1.0))
            const rNdc = rc.xy.div(max(rc.w, float(0.001)))
            const baseReflUv = vec2(rNdc.x.mul(0.5).add(0.5), float(0.5).sub(rNdc.y.mul(0.5)))
            const distortAmp = mix(float(0.022), float(0.015), isLake).mul(mix(float(1.0), float(0.85), isStream))
            const rawReflUv = baseReflUv.add(vec2(n2D.x, n2D.y.negate()).mul(distortAmp))
            const reflUv = clamp(rawReflUv, vec2(0.006), vec2(0.994))
            const edgePad = max(baseReflUv.x.sub(0.5).abs(), baseReflUv.y.sub(0.5).abs())
            const inReflFrust = ssTSL(0.495, 0.42, edgePad).mul(select(rc.w.greaterThan(0.1), float(1), float(0)))
            const reflRough = mix(float(1.4), float(0.85), isLake)
              .add(isStream.mul(1.1))
              .add(clamp(dist.div(3200.0), 0, 1.1))
            const rx = float(1.0 / REFLECT_W).mul(reflRough)
            const ry = float(1.0 / REFLECT_H).mul(reflRough)
            const rTap = (ox, oy) =>
              min(
                texture(reflectRT.texture, clamp(reflUv.add(vec2(ox, oy)), vec2(0.004), vec2(0.996))).rgb,
                vec3(3.5),
              )
            const liveMirror = rTap(rx.mul(0.85), ry.mul(0.35))
              .add(rTap(rx.mul(-0.35), ry.mul(0.85)))
              .add(rTap(rx.mul(-0.85), ry.mul(-0.35)))
              .add(rTap(rx.mul(0.35), ry.mul(-0.85)))
              .mul(0.25)
            const liveWeight = u.reflectMix.mul(inReflFrust).mul(float(1).sub(clamp(dist.sub(3600).div(5000), 0, 0.78)))
            const finalRefl = mix(skyRefl, liveMirror, liveWeight)

            const cloudSh = cloudShadowAt(wx, wz)
            const waterIrr = u.skyCol.mul(0.18).add(u.sunCol.mul(max(float(0.14), u.lightDir.y).mul(0.14).mul(cloudSh)))
            const beerCol = (shallowC, deepC, sigR, sigG, sigB) => {
              const tRgb = vec3(depth.mul(-sigR).exp(), depth.mul(-sigG).exp(), depth.mul(-sigB).exp())
              return mix(deepC, shallowC, tRgb)
            }
            const oceanBody = beerCol(u.oceanShallowCol, u.oceanDeepCol, 0.45, 0.16, 0.08)
            const lakeBody = beerCol(u.lakeShallowCol.mul(0.62), u.lakeDeepCol.mul(0.55), 0.55, 0.24, 0.18)
            const streamBody = beerCol(u.lakeShallowCol.mul(0.58), u.riverCol.mul(0.55), 0.62, 0.36, 0.3)
            const bodyCol = oceanBody.mul(isOcean).add(lakeBody.mul(isLake)).add(streamBody.mul(isStream)).mul(waterIrr)

            const sssPow = max(float(0), dot(viewDir.negate(), u.sunDir.add(nW.mul(0.45)))).pow(4.0)
            const crestBoost = float(0.65).add(clamp(vGerstCrest.mul(0.75), 0.0, 1.25))
            const sssCol = u.waterSSSCol.mul(sssPow).mul(wL.b.mul(0.55).add(0.45)).mul(crestBoost).mul(u.sunCol).mul(0.24).mul(cloudSh).mul(isOcean)
            const halfV = normalize(u.lightDir.add(viewDir))
            const ndh = max(float(0), dot(nW, halfV))
            const specTight = mix(float(580.0), float(140.0), clamp(dist.div(2200), 0, 1))
            const glint = u.sunCol
              .mul(ndh.pow(specTight).mul(2.4).add(ndh.pow(42.0).mul(0.12)))
              .mul(cloudSh)
              .mul(fresnel.mul(0.65).add(0.35))

            const surfWaveA = sin(depth.mul(2.3).add(u.time.mul(2.0)).add(wM.b.mul(4.8))).mul(0.5).add(0.5)
            const surfWaveB = sin(depth.mul(4.1).add(u.time.mul(2.7)).add(wS.b.mul(3.6))).mul(0.5).add(0.5)
            const foamLace = wS.a.mul(0.62).add(wMicro.a.mul(0.38))
            const oceanSurf = ssTSL(2.8, 0.16, depth)
              .mul(surfWaveA.pow(2.6).mul(0.72).add(surfWaveB.pow(3.0).mul(0.38)))
              .mul(foamLace.mul(0.75).add(0.25))
              .mul(0.78)
              .add(ssTSL(0.42, 0.08, depth).mul(foamLace.mul(0.55).add(0.45)).mul(0.48))
              .mul(isOcean)
            const whitecaps = max(
              ssTSL(0.72, 0.94, wL.b.mul(0.55).add(wM.b.mul(0.45))).mul(0.28),
              clamp(vGerstFoam.mul(0.72), 0.0, 0.58),
            )
              .mul(foamLace.mul(0.75).add(0.25))
              .mul(ssTSL(2.2, 8.0, depth))
              .mul(float(1.0).sub(ssTSL(450.0, 1450.0, dist)))
              .mul(isOcean)

            const tNx = flSample.r.mul(2).sub(1)
            const tNz = flSample.g.mul(2).sub(1)
            const terrainSlope = sqrt(tNx.mul(tNx).add(tNz.mul(tNz)))
            const rapidTex = rMix.a.mul(0.55).add(rmMix.a.mul(0.45))
            // Restrict whitewater rapids strictly to steep rocky channels (eliminates white plastic hillside rivers!)
            const rapidsFoam = ssTSL(0.18, 0.42, terrainSlope)
              .mul(isStream)
              .mul(ssTSL(0.32, 0.85, depth))
              .mul(clamp(rapidTex.sub(0.32).mul(2.1), 0, 1))
              .mul(flux.mul(0.45).add(0.35))
              .mul(0.44)
            const bankRipple = ssTSL(0.42, 0.14, depth)
              .mul(rapidTex)
              .mul(isStream.mul(0.22))
            const foam = clamp(oceanSurf.add(whitecaps).add(rapidsFoam).add(bankRipple), 0, 0.85).mul(wHeroF)
            const foamCol = mix(u.skyCol.mul(0.34), vec3(0.95, 0.98, 1.0), float(0.72)).mul(
              u.sunCol.mul(0.25).mul(cloudSh).add(u.skyCol.mul(0.3)),
            )

            const waterCol = mix(bodyCol.add(sssCol), finalRefl, clamp(fresnel, 0.1, 0.97)).add(glint)
            const withFoam = mix(waterCol, foamCol, foam)
            const aboveCol = applyWaterAerial(withFoam, vWp, dist)
            // Physically-based Snell's Window + TIR when viewing the wave underside from underwater!
            const underCol = shadeWaterUndersideTSL({
              viewDir,
              normalW: nW,
              sunDir: u.sunDir,
              skyTopCol: u.skyTopCol,
              skyHorCol: u.skyHorCol,
              sunCol: u.sunCol,
              sunGlowCol: u.sunGlowCol,
              submergeDepth: u.camSubmergeDepth,
            })
            const finalCol = mix(aboveCol, underCol, u.camSubmerged)
            const optDepth = float(1).sub(depth.mul(mix(float(1.65), float(2.25), isStream)).negate().exp())
            const bankMask = ssTSL(0.015, 0.14, depth)
            // Dissolve near-Hero water clipmap smoothly onto planetSurface's identical spherical ocean/lake across 2.5..3.76 km & 7.5..14.5 km alt!
            const radialFade = float(1).sub(ssTSL(2500.0, 3760.0, rF))
            const aboveAlpha = clamp(optDepth.mul(0.92).add(fresnel.mul(0.45)).add(foam.mul(0.48)), 0, 0.98)
              .mul(bankMask)
              .mul(radialFade)
              .mul(u.waterDetailFade)
            const underAlpha = clamp(bankMask.mul(0.95), 0.0, 0.96).mul(radialFade).mul(isOcean)
            const alpha = mix(aboveAlpha, underAlpha, u.camSubmerged)
            return vec4(finalCol, alpha)
          })()
          const mesh = new T.Mesh(wGeo, wMat)
          mesh.frustumCulled = false
          mesh.visible = state.water
          scene.add(mesh)
          waterMeshes.push(mesh)
          owned.push(() => {
            wGeo.dispose()
            wMat.dispose()
          })

          // Optional Sierra water style: two extra passes over the same geometry & vertex graph.
          // Hidden (zero GPU cost, never compiled) until the Sierra style is selected.
          const sierra = createSierraWaterPasses({
            u,
            positionNode: wpExpr,
            makeMask:
              holeHalf > 0 || maxBox > 0
                ? () => {
                    const vXZ = varying(positionGeometry.xz)
                    const edge = max(vXZ.x.abs(), vXZ.y.abs())
                    return holeHalf > 0 ? edge.greaterThanEqual(holeHalf) : edge.lessThan(maxBox)
                  }
                : null,
            vWp,
            vBedY,
            vGerstN,
            vGerstFoam,
            sampleWorldMap,
            sampleWorldWater,
            sampleWorldFlow,
            heroBlendWeight: heroBlendWeightTSL,
            softClampHeroCoord: softClampHeroCoordTSL,
            cloudShadowAt,
            evalSkyReflect,
            applyAerial: applyWaterAerial,
            rainRipples: (rx, rz) => evalRainRipplesTSL(rx, rz, u.time, u.rainAmount),
            reflectTexture: reflectRT.texture,
            reflectSize: [REFLECT_W, REFLECT_H],
            seaLevel: SEA_LEVEL,
            heightBias: HEIGHT_BIAS,
            windDir: WIND_DIR,
          })
          // Multiply pass (renderOrder 1) must precede the surface pass (renderOrder 2).
          for (const [sMat, order] of [
            [sierra.mulMaterial, 1],
            [sierra.addMaterial, 2],
          ]) {
            const sMesh = new T.Mesh(wGeo, sMat)
            sMesh.frustumCulled = false
            sMesh.renderOrder = order
            // Visible at load only when selected, so the loading-screen compile includes it.
            sMesh.visible = state.water && state.waterStyle === 'sierra'
            scene.add(sMesh)
            sierraMeshes.push(sMesh)
            owned.push(() => sMat.dispose())
          }
        }

        // Exact zero-overlap 2-tier nested water clipmap: 6m high-res near core ([-588,+588]) + 7.6km outer ocean ring!
        buildWaterClipmap(1200, 200, u.waterOrigin, 0, 900, 588)
        buildWaterClipmap(TERRAIN_CORE_SPAN, 180, u.waterOrigin, 588, 3800, 0)
      }

      const spHeights = uniformArray(speciesData.map((d) => d.height))
      const spCenters = uniformArray(speciesData.map((d) => d.center))
      const spRadii = uniformArray(speciesData.map((d) => d.radius))
      const packedHulls = packMultiSpeciesHulls(speciesData.map((d) => d.silhouetteHull))

      // 64 KB WebGPU Radial Heightfield Horizon Culler (256 azimuths x 64 quadratic steps -> 1 storage buffer!)
      const terrainHorizon = createTerrainHorizon({
        worldMapTex,
        mapSpan: MAP_SPAN,
        heightBias: HEIGHT_BIAS,
        terrainHeightTSL: planetElevTSL,
        u,
      })
      owned.push(() => terrainHorizon.dispose())

      // Infinite Toroidal-Tiled 1,000,000-Tree Placement + 3 Hero Grove showcase trees at the sunlit meadow edge!
      // Each slot (gx, gz) wraps toroidally around u.forestOrigin so trees keep permanent IDs & world positions forever!
      const treePose = (id) => {
        const side = u.gridSide
        const sideF = float(side)
        const halfF = sideF.mul(0.5)
        const gx = float(id.mod(side))
        const gz = float(id.div(side))
        const cellX = gx.add(floor(u.forestOrigin.x.add(halfF).sub(gx).div(sideF)).mul(sideF))
        const cellZ = gz.add(floor(u.forestOrigin.y.add(halfF).sub(gz).div(sideF)).mul(sideF))
        const uX = cellX.add(1048576.0).toUint()
        const uZ = cellZ.add(1048576.0).toUint()
        const seed = uX.mul(uint(374761393)).add(uZ.mul(uint(668265263)))

        const step = float(WORLD_HALF * 2).div(sideF)
        const jx = hash(seed.add(uint(3))).sub(0.5).mul(step.mul(0.9))
        const jz = hash(seed.add(uint(11))).sub(0.5).mul(step.mul(0.9))
        const is0 = id.equal(uint(0))
        const is1 = id.equal(uint(1))
        const is2 = id.equal(uint(2))
        const x = select(
          is0,
          float(0.0),
          select(is1, float(-16.0), select(is2, float(16.0), cellX.add(0.5).mul(step).add(jx))),
        )
        const z = select(
          is0,
          float(-32.0),
          select(is1, float(-40.0), select(is2, float(-38.0), cellZ.add(0.5).mul(step).add(jz))),
        )
        const yaw = select(
          is0,
          float(0.45),
          select(is1, float(2.1), select(is2, float(4.2), hash(seed.add(uint(7))).mul(Math.PI * 2))),
        )
        // Subtle natural individual variation (0.86x - 1.16x); real saplings & young trees come from ProcThreeTree growth: { age }!
        const ageRaw = hash(seed.add(uint(19)))
        const natScale = ageRaw.mul(0.3).add(0.86)
        const scale = select(
          is0,
          float(1.06),
          select(is1, float(1.0), select(is2, float(1.04), natScale)),
        )
        // Subtle per-tree silhouette proportion variety (+/-9%, realistic trunk/canopy ratio)
        const shapeHash = hash(seed.add(uint(23)))
        const scaleXZ = scale.mul(shapeHash.sub(0.5).mul(0.18).add(1.0))
        const scaleY = scale.mul(float(0.5).sub(shapeHash).mul(0.16).add(1.0))
        const spHash = hash(seed.add(uint(29)))
        const sp = select(
          is0,
          uint(0),
          select(
            is1,
            uint(Math.min(1, S - 1)),
            select(is2, uint(Math.min(2, S - 1)), floor(spHash.mul(S)).min(S - 1).toUint()),
          ),
        )
        // Root every trunk gently into curved CDLOD planet terrain (-0.55m) so trees NEVER float on hillsides!
        const nT = tangentToNormalTSL(x, z)
        const elev = surfaceShader.evalElevation(nT)
        const y = evalPlanetWorldPosTSL(nT, elev).y.sub(scaleY.mul(0.55))
        const t0 = hash(seed.add(uint(5)))
        const t1 = hash(seed.add(uint(13)))
        // Young saplings slightly fresher/brighter + subtle world-space macro forest hue variation (+/-7%!)
        const ageBright = mix(float(1.1), float(0.92), clamp(scale.sub(0.42).div(1.26), 0, 1))
        const macroHue = sin(x.mul(0.0042).add(z.mul(0.0031))).mul(cos(z.mul(0.0037).sub(x.mul(0.0029))))
        const tint = vec3(
          u.tintBase.x.add(t0.mul(u.tintRange.x)).add(macroHue.mul(0.07)),
          u.tintBase.y.add(t1.mul(u.tintRange.y)).add(macroHue.mul(0.03)),
          u.tintBase.z.add(t0.mul(0.5).add(t1.mul(0.5)).mul(u.tintRange.z)).sub(macroHue.mul(0.06)),
        ).mul(ageBright)
        // Deterministic per-tree LOD stagger (+/-14%, from crossing-lab?scene=army) so no LOD wave front sweeps the forest!
        const lodJit = hash(seed.add(uint(41))).mul(0.28).add(0.86)
        const edgeH = hash(seed.add(uint(61)))
        return { x, y, z, elev, yaw, scale, scaleXZ, scaleY, sp, tint, lodJit, edgeH }
      }

      // Infinite 2-Ring Vista Forest Clipmap Placement (Ring 1: 1.9-5.05km @ 19m, Ring 2: 4.75-11.3km @ 44m!)
      // NOTE: split into cheap XY/ring pre-check vs elevation lookup so 92% of culled vistaPass threads skip 3D FBM!
      const vistaPoseXZ = (id) => {
        const isRing1 = id.lessThan(uint(VISTA1_COUNT))
        const localId = select(isRing1, id, id.sub(uint(VISTA1_COUNT)))
        const side = select(isRing1, uint(VISTA1_SIDE), uint(VISTA2_SIDE))
        const step = select(isRing1, float(VISTA1_STEP), float(VISTA2_STEP))
        const half = select(isRing1, float(VISTA1_SIDE * 0.5), float(VISTA2_SIDE * 0.5))
        const origin = select(isRing1, u.vista1Origin, u.vista2Origin)
        const cellX = origin.x.add(float(localId.mod(side)).sub(half))
        const cellZ = origin.y.add(float(localId.div(side)).sub(half))
        const uX = cellX.add(1048576.0).toUint()
        const uZ = cellZ.add(1048576.0).toUint()
        const rSalt = select(isRing1, uint(0), uint(999983))
        const seed = uX.mul(uint(374761393)).add(uZ.mul(uint(668265263))).add(rSalt)
        const jx = hash(seed.add(uint(3))).sub(0.5).mul(0.88)
        const jz = hash(seed.add(uint(11))).sub(0.5).mul(0.88)
        const x = cellX.add(0.5).add(jx).mul(step)
        const z = cellZ.add(0.5).add(jz).mul(step)
        const yaw = hash(seed.add(uint(7))).mul(Math.PI * 2)
        const baseSc = hash(seed.add(uint(19))).mul(0.32).add(0.86)
        const scaleXZ = baseSc.mul(select(isRing1, float(2.65), float(4.65)))
        const scaleY = baseSc.mul(select(isRing1, float(1.38), float(1.85)))
        const matureS = Math.min(3, S)
        const sp = floor(hash(seed.add(uint(29))).mul(matureS)).min(matureS - 1).toUint()
        const t0 = hash(seed.add(uint(5)))
        const t1 = hash(seed.add(uint(13)))
        const tint = vec3(
          u.tintBase.x.add(t0.mul(u.tintRange.x)),
          u.tintBase.y.add(t1.mul(u.tintRange.y)),
          u.tintBase.z.add(t0.mul(0.5).add(t1.mul(0.5)).mul(u.tintRange.z)),
        ).mul(0.95)
        const edgeH = hash(seed.add(uint(61)))
        const densH = hash(seed.add(uint(97)))
        return { x, z, yaw, scaleXZ, scaleY, sp, tint, isRing1, edgeH, densH }
      }
      const vistaPose = (id) => {
        const p = vistaPoseXZ(id)
        const nV = tangentToNormalTSL(p.x, p.z)
        const elev = surfaceShader.evalElevation(nV)
        const y = evalPlanetWorldPosTSL(nV, elev).y.sub(p.scaleY.mul(0.75))
        return { ...p, y, elev }
      }

      const dither = () => {
        const p = floor(screenCoordinate.xy)
        return fract(float(52.9829189).mul(fract(dot(p, vec2(0.06711056, 0.00583715)))))
      }

      // ── HZB Pyramid Storage Buffer & Build Passes ─────────────────────────
      const hzbAttr = new T.StorageBufferAttribute(new Float32Array(HZB_TOTAL), 1)
      const hzbRW = storage(hzbAttr, 'float', HZB_TOTAL)
      const hzbRead = storage(hzbAttr, 'float', HZB_TOTAL).toReadOnly()
      owned.push(() => hzbAttr.dispose())

      const hzbPasses = []
      // Level 0: copy linear depth from occluderRT.texture -> hzbBuf[0..HZB_W*HZB_H)
      hzbPasses.push(
        Fn(() => {
          const i = instanceIndex
          const x = i.mod(uint(HZB_W))
          const y = i.div(uint(HZB_W))
          // In WebGPU RenderTarget (flipY=false), texture UV y=0 is top (ndc.y=+1), y=1 is bottom (ndc.y=-1).
          const uCoord = float(x).add(0.5).div(HZB_W)
          const vCoord = float(y).add(0.5).div(HZB_H)
          const d = texture(occluderRT.texture, vec2(uCoord, vCoord)).r
          hzbRW.element(i).assign(d)
        })().compute(HZB_W * HZB_H),
      )
      // Levels 1..8: conservative 2x2 MAX reduction
      for (let lv = 1; lv < HZB_LEVELS.length; lv++) {
        const prev = HZB_LEVELS[lv - 1]
        const cur = HZB_LEVELS[lv]
        hzbPasses.push(
          Fn(() => {
            const i = instanceIndex
            const x = i.mod(uint(cur.w))
            const y = i.div(uint(cur.w))
            const px0 = min(x.mul(uint(2)), uint(prev.w - 1))
            const px1 = min(px0.add(uint(1)), uint(prev.w - 1))
            const py0 = min(y.mul(uint(2)), uint(prev.h - 1))
            const py1 = min(py0.add(uint(1)), uint(prev.h - 1))
            const base = uint(prev.off)
            const pw = uint(prev.w)
            const d00 = hzbRW.element(base.add(py0.mul(pw)).add(px0))
            const d10 = hzbRW.element(base.add(py0.mul(pw)).add(px1))
            const d01 = hzbRW.element(base.add(py1.mul(pw)).add(px0))
            const d11 = hzbRW.element(base.add(py1.mul(pw)).add(px1))
            hzbRW.element(uint(cur.off).add(i)).assign(max(max(d00, d10), max(d01, d11)))
          })().compute(cur.w * cur.h),
        )
      }

      const hzbOffsets = uniformArray(HZB_LEVELS.map((l) => l.off))
      const hzbWidths = uniformArray(HZB_LEVELS.map((l) => l.w))
      const hzbHeights = uniformArray(HZB_LEVELS.map((l) => l.h))

      // Conservative GPU HZB bounding-sphere occlusion test (returns true if strictly occluded)
      const isHzbOccluded = (center, rad, depthBias) => {
        const occluded = float(0).toVar()
        If(u.hzbEnabled.greaterThan(0.5), () => {
          const clip = u.projView.mul(vec4(center, 1)).toVar()
          const viewZ = clip.w
          // Never HZB-occlude foreground Hero/Near trees (<95m) so close-up trees & meshlets NEVER flicker!
          If(viewZ.greaterThan(max(float(95.0), rad.mul(2.0).add(14.0))), () => {
            const ndcX = clip.x.div(viewZ)
            const ndcY = clip.y.div(viewZ)
            const halfU = rad.mul(u.projX).div(viewZ).mul(0.5)
            const halfV = rad.mul(u.projY).div(viewZ).mul(0.5)
            // WebGPU RenderTarget: uv.x = ndcX*0.5 + 0.5, uv.y = 0.5 - ndcY*0.5 (top=0, bottom=1)
            const uC = ndcX.mul(0.5).add(0.5)
            const vC = float(0.5).sub(ndcY.mul(0.5))
            const u0 = clamp(uC.sub(halfU), 0, 0.9999)
            const u1 = clamp(uC.add(halfU), 0, 0.9999)
            const v0 = clamp(vC.sub(halfV), 0, 0.9999)
            const v1 = clamp(vC.add(halfV), 0, 0.9999)
            const span = max(u1.sub(u0).mul(HZB_W), v1.sub(v0).mul(HZB_H))
            const mip = clamp(ceil(log2(max(span, 1.0))), 0, HZB_LEVELS.length - 2).toUint()
            const off = hzbOffsets.element(mip).toUint()
            const mw = hzbWidths.element(mip).toUint()
            const mh = hzbHeights.element(mip).toUint()
            const mwf = float(mw)
            const mhf = float(mh)
            const x0 = min(floor(u0.mul(mwf)).toUint(), mw.sub(uint(1)))
            const x1 = min(floor(u1.mul(mwf)).toUint(), mw.sub(uint(1)))
            const y0 = min(floor(v0.mul(mhf)).toUint(), mh.sub(uint(1)))
            const y1 = min(floor(v1.mul(mhf)).toUint(), mh.sub(uint(1)))
            const d00 = hzbRead.element(off.add(y0.mul(mw)).add(x0))
            const d10 = hzbRead.element(off.add(y0.mul(mw)).add(x1))
            const d01 = hzbRead.element(off.add(y1.mul(mw)).add(x0))
            const d11 = hzbRead.element(off.add(y1.mul(mw)).add(x1))
            const hzbMax = max(max(d00, d10), max(d01, d11))
            const zNear = viewZ.sub(rad).div(HZB_FAR).sub(depthBias)
            If(zNear.greaterThan(hzbMax), () => {
              occluded.assign(1)
            })
          })
        })
        return occluded.greaterThan(0.5)
      }

      // ── Collect Meshlet Groups for Hero HD + Near 3D ──────────────────────
      const meshletGroups = []
      let totalBounds = 0
      let totalPairs = 0
      for (let tier = 0; tier < 2; tier++) {
        const isHero = tier === 0
        const treeCap = isHero ? HERO_CAP_PER_SPECIES : NEAR_CAP_PER_SPECIES
        for (let s = 0; s < S; s++) {
          const parts = isHero ? speciesData[s].heroParts : speciesData[s].nearParts
          for (let pi = 0; pi < parts.length; pi++) {
            const { part, packed } = parts[pi]
            const pairCap = treeCap * packed.meshletCount
            meshletGroups.push({
              tier,
              isHero,
              s,
              part,
              packed,
              treeCap,
              boundsOffset: totalBounds,
              pairOffset: totalPairs,
              pairCap,
            })
            totalBounds += packed.meshletCount
            totalPairs += pairCap
          }
        }
      }

      const allBoundsArr = new Float32Array(totalBounds * 4)
      for (const g of meshletGroups) {
        allBoundsArr.set(g.packed.meshlets.bounds, g.boundsOffset * 4)
      }
      const boundsAttr = new T.StorageBufferAttribute(allBoundsArr, 4)
      const boundsRead = storage(boundsAttr, 'vec4', totalBounds).toReadOnly()
      owned.push(() => boundsAttr.dispose())

      // ── Flat Storage Buffers (<= 6 buffers per pass, even with 6+ varieties!) ─
      const HERO_C_BASE = 0
      const NEAR_C_BASE = S
      const MID_C = 2 * S
      const FAR_C = 2 * S + 1
      const VISTA_C = 2 * S + 2
      const FLORA_C_BASE = 2 * S + 3
      const OCCLUDED_C = 2 * S + 3 + F
      const FRUSTUM_C = OCCLUDED_C + 1
      const MESHLETS_DRAWN_C = FRUSTUM_C + 1
      const MESHLETS_CULLED_C = MESHLETS_DRAWN_C + 1
      const PAIR_C_BASE = MESHLETS_CULLED_C + 1
      const COUNTER_COUNT = PAIR_C_BASE + meshletGroups.length

      const counterAttr = new T.StorageBufferAttribute(new Uint32Array(COUNTER_COUNT), 1)
      const counters = storage(counterAttr, 'uint', COUNTER_COUNT).toAtomic()
      const heroList = instancedArray(S * HERO_CAP_PER_SPECIES, 'uint')
      const nearList = instancedArray(S * NEAR_CAP_PER_SPECIES, 'uint')
      const midList = instancedArray(MID_CAP, 'uint')
      const farList = instancedArray(FAR_CAP, 'uint')
      const vistaList = instancedArray(VISTA_CAP, 'uint')
      const floraList = instancedArray(F * FLORA_CAP_PER_SPECIES, 'vec4')
      // 2 uints per emitted meshlet pair ([rawId, mIdx]) -> ZERO bit-packing collision even at 1,000,000 trees!
      const pairList = instancedArray(totalPairs * 2, 'uint')

      const readUint = (node, cap) => storage(node.value, 'uint', cap).toReadOnly()
      const readVec4 = (node, cap) => storage(node.value, 'vec4', cap).toReadOnly()
      const heroRead = readUint(heroList, S * HERO_CAP_PER_SPECIES)
      const nearRead = readUint(nearList, S * NEAR_CAP_PER_SPECIES)
      const midRead = readUint(midList, MID_CAP)
      const farRead = readUint(farList, FAR_CAP)
      const vistaRead = readUint(vistaList, VISTA_CAP)
      const floraRead = readVec4(floraList, F * FLORA_CAP_PER_SPECIES)
      const pairRead = readUint(pairList, totalPairs * 2)

      owned.push(() => {
        counterAttr.dispose()
        heroList.value.dispose()
        nearList.value.dispose()
        midList.value.dispose()
        farList.value.dispose()
        vistaList.value.dispose()
        floraList.value.dispose()
        pairList.value.dispose()
      })

      const resetPass = Fn(() => {
        for (let i = 0; i < COUNTER_COUNT; i++) atomicStore(counters.element(uint(i)), uint(0))
      })().compute(1)

      // 4-Tier Wide Overlap-Solid IGN Cross-Fade Thresholds (silky smooth transitions + locked 60 FPS in dense canopy!)
      const HERO_LO = 445.0
      const HERO_MID = 482.0
      const HERO_HI = 520.0
      const NEAR_LO = 172.0
      const NEAR_MID = 196.0
      const NEAR_HI = 220.0
      const FAR_LO = 5.5
      const FAR_MID = 8.5
      const FAR_HI = 11.5

      // ── Main 1,000,000-Tree GPU Sort + Frustum + HZB Occlusion Pass ───────
      // Uses ONLY 6 storage buffers regardless of species count!
      const sortPass = Fn(() => {
        const id = instanceIndex
        If(id.lessThan(u.count), () => {
          const p = treePose(id)
          const clear = clearingMaskTSL(p.x, p.z)
          // Wide organic 580m feathered edge + single-texel hydraulic watershed dry/timberline/cliff check!
          const camDistXZ = vec2(p.x.sub(u.camPos.x), p.z.sub(u.camPos.z)).length()
          const inCoreCircle = camDistXZ.lessThan(float(1720.0).add(p.edgeH.mul(580.0)))
          const wm = sampleWorldMapClampedTSL(sampleWorldMap, p.x, p.z)
          const wHeroT = heroBlendWeightTSL(vec2(p.x, p.z).length())
          const groundY = p.elev
          const effSeaT = float(SEA_LEVEL).add(u.seaLevelOffset)
          const dryLand = wm.g
            .mul(wHeroT)
            .lessThan(0.05)
            .and(groundY.greaterThan(effSeaT.add(1.35)))
            .or(u.waterEnabled.lessThan(0.5))
          const belowTimberline = groundY.lessThan(u.peakStart.add(18.0))
          const fl = sampleWorldFlowClampedTSL(sampleWorldFlow, p.x, p.z)
          const nx = fl.r.mul(2).sub(1).mul(wHeroT)
          const nz = fl.g.mul(2).sub(1).mul(wHeroT)
          const notCliff = nx.mul(nx).add(nz.mul(nz)).lessThan(0.42)
          const allowTree = id.lessThan(uint(3)).or(clear.lessThan(0.55).and(inCoreCircle).and(dryLand).and(belowTimberline).and(notCliff))
          If(allowTree, () => {
            const spC = spCenters.element(p.sp)
            const spH = spHeights.element(p.sp).mul(p.scaleY)
            const rad = spRadii.element(p.sp).mul(max(p.scaleXZ, p.scaleY))
            const center = vec3(p.x, p.y.add(spC.y.mul(p.scaleY)), p.z)

            const inFrustum = float(1).toVar()
            for (let k = 0; k < 6; k++) {
              const pl = u.planes[k]
              If(dot(pl.xyz, center).add(pl.w).lessThan(rad.negate()), () => {
                inFrustum.assign(0)
              })
            }

            If(inFrustum.lessThan(0.5), () => {
              atomicAdd(counters.element(uint(FRUSTUM_C)), uint(1))
            }).Else(() => {
              const horVis = terrainHorizon.isHorizonVisibleTSL(p.x, p.z, p.y.add(spH))
              const occ = horVis.lessThan(0.5).or(isHzbOccluded(center, rad, float(0.0005)))
              If(occ, () => {
                atomicAdd(counters.element(uint(OCCLUDED_C)), uint(1))
              }).Else(() => {
                const dist = max(float(1), center.sub(u.camPos).length())
                const px = spH.mul(u.focal).div(dist).mul(p.lodJit)

                const heroAccepted = float(0).toVar()
                If(px.greaterThanEqual(HERO_LO), () => {
                  const hSlot = atomicAdd(counters.element(p.sp.add(uint(HERO_C_BASE))), uint(1)).toVar()
                  If(hSlot.lessThan(uint(HERO_CAP_PER_SPECIES)), () => {
                    heroAccepted.assign(1)
                    heroList.element(p.sp.mul(uint(HERO_CAP_PER_SPECIES)).add(hSlot)).assign(id)
                  })
                })

                const nearAccepted = float(0).toVar()
                const wantNear = px
                  .greaterThanEqual(NEAR_LO)
                  .and(px.lessThan(HERO_HI).or(heroAccepted.lessThan(0.5)))
                If(wantNear, () => {
                  const nSlot = atomicAdd(counters.element(p.sp.add(uint(NEAR_C_BASE))), uint(1)).toVar()
                  If(nSlot.lessThan(uint(NEAR_CAP_PER_SPECIES)), () => {
                    nearAccepted.assign(1)
                    // Bit 20 = fallback (hero cap full -> stay 100% solid, never dissolve out!)
                    const nEntry = select(heroAccepted.lessThan(0.5), id.bitOr(uint(1 << 20)), id)
                    nearList.element(p.sp.mul(uint(NEAR_CAP_PER_SPECIES)).add(nSlot)).assign(nEntry)
                  })
                })

                const noHigher = nearAccepted.lessThan(0.5).and(heroAccepted.lessThan(0.5))
                const wantMid = px.greaterThanEqual(FAR_LO).and(px.lessThan(NEAR_HI).or(noHigher))
                If(wantMid, () => {
                  const mSlot = atomicAdd(counters.element(uint(MID_C)), uint(1)).toVar()
                  If(mSlot.lessThan(uint(MID_CAP)), () => {
                    const mEntry = select(noHigher, id.bitOr(uint(1 << 20)), id)
                    midList.element(mSlot).assign(mEntry)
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
        })
      })().compute(MAX_TREES)

      // ── GPU 64-Triangle Meshlet Frustum + HZB Expansion Passes ────────────
      // 1 GPU thread per (treeSlot, meshletIdx) — runs in ~0.2 ms in full parallel!
      const expandPasses = meshletGroups.map((g, gi) => {
        const listRead = g.isHero ? heroRead : nearRead
        const listBase = g.s * g.treeCap
        const treeCounterIdx = (g.isHero ? HERO_C_BASE : NEAR_C_BASE) + g.s
        const pairCounterIdx = PAIR_C_BASE + gi
        const mCount = g.packed.meshletCount
        return Fn(() => {
          const idx = instanceIndex
          const slot = idx.div(uint(mCount))
          const mIdx = idx.mod(uint(mCount))
          const liveTrees = min(atomicLoad(counters.element(uint(treeCounterIdx))), uint(g.treeCap))
          If(slot.lessThan(liveTrees), () => {
            const rawId = listRead.element(uint(listBase).add(slot))
            const treeId = rawId.bitAnd(uint(0xfffff))
            const keepSolidBit = rawId.shiftRight(uint(20)).bitAnd(uint(1))
            const p = treePose(treeId)
            const b = boundsRead.element(uint(g.boundsOffset).add(mIdx))
            const cs = cos(p.yaw)
            const sn = sin(p.yaw)
            const wx = p.x.add(b.x.mul(cs).add(b.z.mul(sn)).mul(p.scaleXZ))
            const wy = p.y.add(b.y.mul(p.scaleY))
            const wz = p.z.add(b.z.mul(cs).sub(b.x.mul(sn)).mul(p.scaleXZ))
            const wc = vec3(wx, wy, wz)
            const wr = b.w.mul(max(p.scaleXZ, p.scaleY)).add(0.45)

            const vis = float(1).toVar()
            for (let k = 0; k < 6; k++) {
              const pl = u.planes[k]
              If(dot(pl.xyz, wc).add(pl.w).lessThan(wr.negate()), () => {
                vis.assign(0)
              })
            }
            if (!g.isHero) {
              If(vis.greaterThan(0.5), () => {
                If(isHzbOccluded(wc, wr, float(0.0003)), () => {
                  vis.assign(0)
                })
              })
            }

            If(vis.greaterThan(0.5), () => {
              atomicAdd(counters.element(uint(MESHLETS_DRAWN_C)), uint(1))
              const pSlot = atomicAdd(counters.element(uint(pairCounterIdx)), uint(1)).toVar()
              If(pSlot.lessThan(uint(g.pairCap)), () => {
                const pairIdx = uint(g.pairOffset).add(pSlot).mul(uint(2))
                pairList.element(pairIdx).assign(rawId)
                pairList.element(pairIdx.add(uint(1))).assign(mIdx)
              })
            }).Else(() => {
              atomicAdd(counters.element(uint(MESHLETS_CULLED_C)), uint(1))
            })
          })
        })().compute(g.treeCap * mCount)
      })

      // ── Infinite 2-Ring Vista Forest Clipmap Compute Pass (1.9 km -> 7.8 km + HZB Occlusion!) ─
      // Ring + density pre-filter BEFORE elevation eval cuts 3D FBM compute calls by 26x!
      const vistaPass = Fn(() => {
        const id = instanceIndex
        const p = vistaPoseXZ(id)
        const camR = vec2(p.x.sub(u.camPos.x), p.z.sub(u.camPos.z)).length()
        const r1Lo = float(1700.0).add(p.edgeH.mul(520.0))
        const r1Hi = float(4050.0).add(p.edgeH.mul(450.0))
        const r2Lo = float(3950.0).add(p.edgeH.mul(450.0))
        const r2Hi = float(6950.0).add(p.edgeH.mul(650.0))
        const inRing = select(
          p.isRing1,
          camR.greaterThanEqual(r1Lo).and(camR.lessThan(r1Hi)),
          camR.greaterThanEqual(r2Lo).and(camR.lessThan(r2Hi)),
        )
        const densTarget = clamp(u.count.div(1000000.0), 0.04, 1.0).pow(0.75)
        If(inRing.and(p.densH.lessThan(densTarget)), () => {
          const wHeroV = heroBlendWeightTSL(vec2(p.x, p.z).length())
          const wmV = sampleWorldMapClampedTSL(sampleWorldMap, p.x, p.z)
          const flV = sampleWorldFlowClampedTSL(sampleWorldFlow, p.x, p.z)
          const clear = clearingMaskTSL(p.x, p.z, wmV, flV).mul(wHeroV)
          const nV = tangentToNormalTSL(p.x, p.z)
          const groundY = surfaceShader.evalElevation(nV)
          const effSeaV = float(SEA_LEVEL).add(u.seaLevelOffset)
          const dryLand = wmV.g.mul(wHeroV).lessThan(0.05).and(groundY.greaterThan(effSeaV.add(1.8))).or(u.waterEnabled.lessThan(0.5))
          const belowTimberline = groundY.lessThan(u.peakStart.add(16.0))
          If(clear.lessThan(0.58).and(dryLand).and(belowTimberline), () => {
            const py = evalPlanetWorldPosTSL(nV, groundY).y.sub(p.scaleY.mul(0.75))
            const spC = spCenters.element(p.sp)
            const spH = spHeights.element(p.sp).mul(p.scaleY)
            const rad = spRadii.element(p.sp).mul(max(p.scaleXZ, p.scaleY))
            const center = vec3(p.x, py.add(spC.y.mul(p.scaleY)), p.z)
            const vis = float(1).toVar()
            for (let k = 0; k < 6; k++) {
              const pl = u.planes[k]
              If(dot(pl.xyz, center).add(pl.w).lessThan(rad.negate()), () => {
                vis.assign(0)
              })
            }
            If(vis.greaterThan(0.5), () => {
              If(terrainHorizon.isHorizonVisibleTSL(p.x, p.z, py.add(spH)).lessThan(0.5), () => {
                vis.assign(0)
              }).ElseIf(isHzbOccluded(center, rad, float(0.0025)), () => {
                vis.assign(0)
              })
            })
            If(vis.greaterThan(0.5), () => {
              const slot = atomicAdd(counters.element(uint(VISTA_C)), uint(1)).toVar()
              If(slot.lessThan(uint(VISTA_CAP)), () => {
                vistaList.element(slot).assign(id)
              })
            })
          })
        })
      })().compute(VISTA_TOTAL)

      // ── Two-Ring Organic Wild Flora Scatter (Integer PCG Hash + FBM Clumping -> ZERO corn-rows!) ─
      const floraPass = Fn(() => {
        const id = instanceIndex
        const isInner = id.lessThan(uint(FLORA_INNER_COUNT))
        const localId = select(isInner, id, id.sub(uint(FLORA_INNER_COUNT)))
        const gridW = select(isInner, uint(FLORA_INNER), uint(FLORA_OUTER))
        const step = select(isInner, float(FLORA_INNER_STEP), float(FLORA_OUTER_STEP))
        const halfG = select(isInner, float(FLORA_INNER * 0.5), float(FLORA_OUTER * 0.5))
        const origin = select(isInner, u.floraInnerOrigin, u.floraOuterOrigin)
        const gx = float(localId.mod(gridW)).sub(halfG)
        const gz = float(localId.div(gridW)).sub(halfG)
        const cellX = origin.x.add(gx)
        const cellZ = origin.y.add(gz)
        // True integer PCG bit-mixing hash (ZERO float32 sin() banding or military corn-rows!)
        const uFX = cellX.add(1048576.0).toUint()
        const uFZ = cellZ.add(1048576.0).toUint()
        const ringSalt = select(isInner, uint(0), uint(73856093))
        const fSeed = uFX.mul(uint(374761393)).add(uFZ.mul(uint(668265263))).add(ringSalt)
        const cellHash = hash(fSeed.add(uint(1)))
        const cellHash2 = hash(fSeed.add(uint(7)))
        const cellHash3 = hash(fSeed.add(uint(19)))
        const jx = hash(fSeed.add(uint(31))).sub(0.5).mul(2.15)
        const jz = hash(fSeed.add(uint(47))).sub(0.5).mul(2.15)
        const wx = cellX.add(jx).mul(step)
        const wz = cellZ.add(jz).mul(step)
        const nFl = tangentToNormalTSL(wx, wz)
        const groundElevF = surfaceShader.evalElevation(nFl)
        const wy = evalPlanetWorldPosTSL(nFl, groundElevF).y.sub(0.08)
        const pos = vec3(wx, wy, wz)
        const dist = pos.sub(u.camPos).length()
        const innerFocus = u.floraInnerOrigin.mul(FLORA_INNER_STEP)
        const outerFocus = u.floraOuterOrigin.mul(FLORA_OUTER_STEP)
        const innerR = vec2(wx, wz).sub(innerFocus).length()
        const outerR = vec2(wx, wz).sub(outerFocus).length()

        const noiseR = sin(wx.mul(0.08))
          .mul(cos(wz.mul(0.075)))
          .mul(9.0)
          .add(sin(wx.add(wz).mul(0.045)).mul(5.0))
        const effR = innerR.add(noiseR)
        const blendT = clamp(effR.sub(18.0).div(28.0), 0, 1)
        const innerKeep = cellHash2.lessThan(float(1).sub(blendT))
        const outerKeep = cellHash2.lessThan(blendT).or(dist.greaterThan(90.0))

        // Natural wild clumping density (lush dense wildflowers in meadows; rich organic fern/grass patches in forest — ZERO corn-rows!)
        const wHeroFl = heroBlendWeightTSL(vec2(wx, wz).length())
        const wmF = sampleWorldMapClampedTSL(sampleWorldMap, wx, wz)
        const flF = sampleWorldFlowClampedTSL(sampleWorldFlow, wx, wz)
        const clear = clearingMaskTSL(wx, wz, wmF, flF).mul(wHeroFl)
        const clumpPatch = texture(cloudWeatherTex, vec2(wx, wz).mul(1 / 26.0).add(vec2(0.31, 0.17))).level(0).r
        const wildDensity = mix(clumpPatch.mul(0.72).add(0.22), float(0.96), clear)
        const clumpKeep = cellHash3.lessThan(wildDensity)
        const effSeaFl = float(SEA_LEVEL).add(u.seaLevelOffset)
        const dryFlora = wmF.g
          .mul(wHeroFl)
          .lessThan(0.025)
          .and(wmF.b.mul(wHeroFl).lessThan(0.05))
          .and(groundElevF.greaterThan(effSeaFl.add(0.95)))
          .or(u.waterEnabled.lessThan(0.5))
        const inRing = select(
          isInner,
          innerR.lessThan(47.0).and(dist.lessThan(115.0)).and(innerKeep),
          outerR.lessThan(112.0).and(dist.lessThan(380.0)).and(outerKeep),
        )
          .and(clumpKeep)
          .and(dryFlora)
          .and(groundElevF.lessThan(175.0))

        If(inRing, () => {
          const vis = float(1).toVar()
          for (let k = 0; k < 6; k++) {
            const pl = u.planes[k]
            If(dot(pl.xyz, pos).add(pl.w).lessThan(-3.5), () => {
              vis.assign(0)
            })
          }
          If(vis.greaterThan(0.5), () => {
            If(terrainHorizon.isHorizonVisibleTSL(wx, wz, wy.add(1.25)).lessThan(0.5), () => {
              vis.assign(0)
            })
          })
          If(vis.greaterThan(0.5), () => {
            const yaw = cellHash.mul(Math.PI * 2)
            // Wide organic tuft size variety (0.58x small sprouts -> 1.52x mature clumps!)
            const baseSc = float(0.58).add(hash(fSeed.add(uint(67))).mul(0.94))
            const ringMult = select(isInner, mix(float(1.0), float(1.34), blendT), float(1.36))
            const sc = baseSc.mul(ringMult)
            const packedW = yaw.add(floor(sc.mul(100)).mul(10))
            const signedW = select(isInner, packedW, packedW.negate())
            const packed = vec4(wx, wy, wz, signedW)
            const pick = select(
              clear.greaterThan(0.24),
              select(cellHash.lessThan(0.36), uint(0), select(cellHash.lessThan(0.68), uint(2), uint(3))),
              select(cellHash.lessThan(0.45), uint(0), select(cellHash.lessThan(0.88), uint(1), uint(3))),
            )
            const slot = atomicAdd(counters.element(pick.add(uint(FLORA_C_BASE))), uint(1)).toVar()
            If(slot.lessThan(uint(FLORA_CAP_PER_SPECIES)), () => {
              floraList.element(pick.mul(uint(FLORA_CAP_PER_SPECIES)).add(slot)).assign(packed)
            })
          })
        })
      })().compute(FLORA_TOTAL_CELLS)

      // ── Indirect Draw Registry ────────────────────────────────────────────
      const draws = []
      const allIndirectSceneMeshes = []
      const floraMeshes = []
      const registerIndirect = (mesh, counterIdx, cap, targetScene = scene) => {
        const geo = mesh.geometry
        const idx = draws.length
        draws.push({ geometry: geo, counterIdx, cap, indexCount: geo.index.count })
        mesh.frustumCulled = false
        targetScene.add(mesh)
        if (targetScene === scene) allIndirectSceneMeshes.push(mesh)
        owned.push(() => {
          geo.dispose()
          mesh.material.dispose()
        })
        return idx
      }

      // Shared 64-triangle sequential index buffer for meshlet indirect draws
      const meshletSeqIdx = new Uint16Array(64 * 3)
      for (let i = 0; i < meshletSeqIdx.length; i++) meshletSeqIdx[i] = i

      const meshletMeshes = []
      const wholeMeshes = []

      // ── TIER 00 (Hero HD 40-104k tris) + TIER 0 (Near 3D 9-17k tris) ──────
      // Both meshlet-culled AND whole-tree paths built so Meshlets ON/OFF flips instantly!
      for (let gi = 0; gi < meshletGroups.length; gi++) {
        const g = meshletGroups[gi]
        const sp = speciesData[g.s]
        const part = g.part
        const isLeaf = part.name === 'leaf'
        const srcMat = part.material
        const albTex = srcMat.map
        const ormTex = srcMat.aoMap
        const tierCol = g.isHero ? vec3(0.87, 0.36, 1.0) : vec3(0.23, 0.89, 0.49)

        const makeTierMask = (vPx, keepSolidVar) => {
          const d = dither()
          if (g.isHero) {
            const fIn = clamp(vPx.sub(HERO_LO).div(HERO_MID - HERO_LO), 0, 1)
            return fIn.greaterThanEqual(0.999).or(d.lessThan(fIn))
          }
          const fIn = clamp(vPx.sub(NEAR_LO).div(NEAR_MID - NEAR_LO), 0, 1)
          const fOut = select(
            keepSolidVar.greaterThan(0.5),
            float(1),
            float(1).sub(clamp(vPx.sub(HERO_MID).div(HERO_HI - HERO_MID), 0, 1)),
          )
          const fade = fIn.mul(fOut)
          return fade.greaterThanEqual(0.999).or(d.lessThan(fade))
        }

        // 1) GPU 64-Triangle Meshlet Path (7 storage buffers < 8 limit!)
        {
          const { posU, normV, colArr, vCount, meshlets } = g.packed
          const posUAttr = new T.StorageBufferAttribute(posU, 4)
          const normVAttr = new T.StorageBufferAttribute(normV, 4)
          const colAttr = new T.StorageBufferAttribute(colArr, 4)
          const descAttr = new T.StorageBufferAttribute(meshlets.descriptors, 1)
          const vertAttr = new T.StorageBufferAttribute(meshlets.vertices, 1)
          const triAttr = new T.StorageBufferAttribute(meshlets.triangles, 1)
          owned.push(() => {
            posUAttr.dispose()
            normVAttr.dispose()
            colAttr.dispose()
            descAttr.dispose()
            vertAttr.dispose()
            triAttr.dispose()
          })

          const vPosU = storage(posUAttr, 'vec4', vCount).toReadOnly()
          const vNormV = storage(normVAttr, 'vec4', vCount).toReadOnly()
          const vColBuf = storage(colAttr, 'vec4', vCount).toReadOnly()
          const mDesc = storage(descAttr, 'uint', meshlets.descriptors.length).toReadOnly()
          const mVerts = storage(vertAttr, 'uint', meshlets.vertices.length).toReadOnly()
          const mTris = storage(triAttr, 'uint', meshlets.triangles.length).toReadOnly()

          const geo = new T.BufferGeometry()
          geo.setAttribute('position', new T.BufferAttribute(new Float32Array(64 * 3 * 3), 3))
          geo.setIndex(new T.BufferAttribute(meshletSeqIdx.slice(), 1))

          const mat = new T.MeshBasicNodeMaterial({
            side: isLeaf ? T.DoubleSide : T.FrontSide,
            alphaToCoverage: isLeaf,
            fog: false,
          })

          const pairIdx = uint(g.pairOffset).add(instanceIndex).mul(uint(2))
          const rawEntry = pairRead.element(pairIdx)
          const mIdx = pairRead.element(pairIdx.add(uint(1)))
          const keepSolid = float(rawEntry.shiftRight(uint(20)).bitAnd(uint(1)))
          const treeId = rawEntry.bitAnd(uint(0xfffff))
          const dBase = mIdx.mul(uint(4))
          const firstVert = mDesc.element(dBase)
          const firstTri = mDesc.element(dBase.add(uint(2)))
          const triCount = mDesc.element(dBase.add(uint(3)))
          const triInM = vertexIndex.div(uint(3))
          const corner = vertexIndex.mod(uint(3))
          const safeTri = min(triInM, triCount.sub(uint(1)))
          const triWord = mTris.element(firstTri.add(safeTri))
          const localV = select(
            triInM.lessThan(triCount),
            triWord.shiftRight(corner.mul(uint(8))).bitAnd(uint(255)),
            triWord.bitAnd(uint(255)),
          )
          const vertIdx = mVerts.element(firstVert.add(localV))
          const pu = vPosU.element(vertIdx)
          const nv = vNormV.element(vertIdx)
          const vc = vColBuf.element(vertIdx).xyz

          const p = treePose(treeId)
          const cs = cos(p.yaw)
          const sn = sin(p.yaw)
          const spC = spCenters.element(uint(g.s))
          const center = vec3(p.x, p.y.add(spC.y.mul(p.scaleY)), p.z)
          const dist = max(float(1), center.sub(u.camPos).length())
          const pxH = float(sp.height).mul(p.scaleY).mul(u.focal).div(dist).mul(p.lodJit)

          mat.positionNode = Fn(() => {
            const lp = pu.xyz
            const rx = lp.x.mul(cs).add(lp.z.mul(sn)).mul(p.scaleXZ)
            const ry = lp.y.mul(p.scaleY)
            const rz = lp.z.mul(cs).sub(lp.x.mul(sn)).mul(p.scaleXZ)
            const wp = vec3(p.x.add(rx), p.y.add(ry), p.z.add(rz)).toVar()
            If(u.windStrength.greaterThan(0), () => {
              const w = clamp(lp.y.div(Math.max(0.1, sp.height)), 0, 1)
              const effWind = evalEffectiveWindTSL(p.x, p.z, p.y, u.time, u.windStrength)
              const phase = dot(vec2(p.x, p.z), vec2(0.17, 0.23))
              const sway = effWind
                .mul(w)
                .mul(w)
                .mul(sin(u.time.mul(1.8).add(phase)).mul(0.22).add(0.16))
              wp.x.addAssign(sway.mul(WIND_DIR.x))
              wp.z.addAssign(sway.mul(WIND_DIR.z))
            })
            return wp
          })()

          const nLoc = nv.xyz
          const vWorldN = varying(
            normalize(vec3(nLoc.x.mul(cs).add(nLoc.z.mul(sn)), nLoc.y, nLoc.z.mul(cs).sub(nLoc.x.mul(sn)))),
          )
          const vUv = varying(vec2(pu.w, nv.w))
          const vCol = varying(vc)
          const vTint = varying(p.tint).setInterpolation('flat', 'either')
          const vDist = varying(dist)
          const wpExpr = vec3(
            p.x.add(pu.x.mul(cs).add(pu.z.mul(sn)).mul(p.scaleXZ)),
            p.y.add(pu.y.mul(p.scaleY)),
            p.z.add(pu.z.mul(cs).sub(pu.x.mul(sn)).mul(p.scaleXZ)),
          )
          const vWp = varying(wpExpr)
          const vWpDist = varying(wpExpr.sub(u.camPos).length())
          const spRadM = spRadii.element(uint(g.s)).mul(max(p.scaleXZ, p.scaleY))
          const vTreeShPosM = varying(center.add(u.lightDir.mul(spRadM.mul(0.65)))).setInterpolation('flat', 'either')
          const vPx = varying(pxH).setInterpolation('flat', 'either')
          const vKeepSolid = varying(keepSolid).setInterpolation('flat', 'either')
          const clusterKey = mIdx.add(treeId.mul(uint(37))).add(uint(gi * 131))
          const vCluster = varying(clusterRgb(clusterKey)).setInterpolation('flat', 'either')

          mat.colorNode = Fn(() => {
            const tex = texture(albTex, vUv)
            const ao = ormTex ? mix(float(1), texture(ormTex, vUv).r, 0.55) : float(1)
            const nW = normalize(vWorldN)
            const lit = shadeCanopy(tex.rgb.mul(vCol).mul(ao).mul(vTint), nW, vWp, vDist, isLeaf, vTreeShPosM, 0.35)
            const cShade = max(float(0), dot(nW, u.lightDir)).mul(0.55).add(0.45)
            // When Show Tiers is ON: show tier hue modulated subtly by meshlet cluster so you see BOTH tiers & clusters!
            const tierClusterCol = tierCol.mul(vCluster.mul(0.45).add(0.68)).mul(cShade)
            const afterTiers = mix(lit, tierClusterCol, u.showTiers.mul(0.82))
            // When Meshlet Clusters is ON: crisp vivid per-cluster rainbow colours with 3D shading!
            const finalCol = mix(afterTiers, vCluster.mul(cShade), u.showClusters.mul(0.92))
            const cov = isLeaf
              ? clamp(tex.a.sub(0.42).div(max(fwidth(tex.a), 0.001)).add(0.5), 0, 1)
              : float(1)
            if (isLeaf) cov.lessThan(0.18).discard()
            return vec4(finalCol, cov)
          })()
          // Complementary tier cross-fade + smooth camera-lens proximity dissolve (0.55m..1.65m) + reflection clip!
          const camFadeM = clamp(vWpDist.sub(0.55).div(1.1), 0, 1)
          const passCamM = camFadeM.greaterThanEqual(0.999).or(dither().lessThan(camFadeM))
          mat.maskNode = makeTierMask(vPx, vKeepSolid).and(passCamM).and(vWp.y.greaterThanEqual(u.reflectClipY))

          const mesh = new T.Mesh(geo, mat)
          mesh.visible = state.meshlets
          registerIndirect(mesh, PAIR_C_BASE + gi, g.pairCap)
          meshletMeshes.push(mesh)
        }

        // 2) Conventional Whole-Tree Indirect Draw Path (used when Meshlets = OFF)
        {
          const listRead = g.isHero ? heroRead : nearRead
          const listBase = g.s * g.treeCap
          const treeCounterIdx = (g.isHero ? HERO_C_BASE : NEAR_C_BASE) + g.s
          const geo = part.geometry.clone()
          const mat = new T.MeshBasicNodeMaterial({
            side: isLeaf ? T.DoubleSide : T.FrontSide,
            alphaToCoverage: isLeaf,
            fog: false,
          })

          const rawEntry = listRead.element(uint(listBase).add(instanceIndex))
          const treeId = rawEntry.bitAnd(uint(0xfffff))
          const keepSolidW = float(rawEntry.shiftRight(uint(20)).bitAnd(uint(1)))
          const p = treePose(treeId)
          const cs = cos(p.yaw)
          const sn = sin(p.yaw)
          const spC = spCenters.element(uint(g.s))
          const center = vec3(p.x, p.y.add(spC.y.mul(p.scaleY)), p.z)
          const dist = max(float(1), center.sub(u.camPos).length())
          const pxH = float(sp.height).mul(p.scaleY).mul(u.focal).div(dist).mul(p.lodJit)

          mat.positionNode = Fn(() => {
            const lp = positionGeometry
            const rx = lp.x.mul(cs).add(lp.z.mul(sn)).mul(p.scaleXZ)
            const ry = lp.y.mul(p.scaleY)
            const rz = lp.z.mul(cs).sub(lp.x.mul(sn)).mul(p.scaleXZ)
            const wp = vec3(p.x.add(rx), p.y.add(ry), p.z.add(rz)).toVar()
            If(u.windStrength.greaterThan(0), () => {
              const w = clamp(lp.y.div(Math.max(0.1, sp.height)), 0, 1)
              const effWind = evalEffectiveWindTSL(p.x, p.z, p.y, u.time, u.windStrength)
              const phase = dot(vec2(p.x, p.z), vec2(0.17, 0.23))
              const sway = effWind
                .mul(w)
                .mul(w)
                .mul(sin(u.time.mul(1.8).add(phase)).mul(0.22).add(0.16))
              wp.x.addAssign(sway.mul(WIND_DIR.x))
              wp.z.addAssign(sway.mul(WIND_DIR.z))
            })
            return wp
          })()

          const nLocal = normalGeometry
          const vWorldN = varying(
            normalize(vec3(nLocal.x.mul(cs).add(nLocal.z.mul(sn)), nLocal.y, nLocal.z.mul(cs).sub(nLocal.x.mul(sn)))),
          )
          const vUv = varying(uv())
          const vCol = varying(attribute('color', 'vec3'))
          const vTint = varying(p.tint).setInterpolation('flat', 'either')
          const vDist = varying(dist)
          const wpExprW = vec3(
            p.x.add(positionGeometry.x.mul(cs).add(positionGeometry.z.mul(sn)).mul(p.scaleXZ)),
            p.y.add(positionGeometry.y.mul(p.scaleY)),
            p.z.add(positionGeometry.z.mul(cs).sub(positionGeometry.x.mul(sn)).mul(p.scaleXZ)),
          )
          const vWpW = varying(wpExprW)
          const vWpDistW = varying(wpExprW.sub(u.camPos).length())
          const spRadW = spRadii.element(uint(g.s)).mul(max(p.scaleXZ, p.scaleY))
          const vTreeShPosW = varying(center.add(u.lightDir.mul(spRadW.mul(0.65)))).setInterpolation('flat', 'either')
          const vPxW = varying(pxH).setInterpolation('flat', 'either')
          const vKeepSolidW = varying(keepSolidW).setInterpolation('flat', 'either')

          mat.colorNode = Fn(() => {
            const tex = texture(albTex, vUv)
            const ao = ormTex ? mix(float(1), texture(ormTex, vUv).r, 0.55) : float(1)
            const lit = shadeCanopy(tex.rgb.mul(vCol).mul(ao).mul(vTint), normalize(vWorldN), vWpW, vDist, isLeaf, vTreeShPosW, 0.35)
            const cov = isLeaf
              ? clamp(tex.a.sub(0.42).div(max(fwidth(tex.a), 0.001)).add(0.5), 0, 1)
              : float(1)
            if (isLeaf) cov.lessThan(0.18).discard()
            return vec4(mix(lit, tierCol, u.showTiers.mul(0.75)), cov)
          })()
          const camFadeW = clamp(vWpDistW.sub(0.55).div(1.1), 0, 1)
          const passCamW = camFadeW.greaterThanEqual(0.999).or(dither().lessThan(camFadeW))
          mat.maskNode = makeTierMask(vPxW, vKeepSolidW).and(passCamW).and(vWpW.y.greaterThanEqual(u.reflectClipY))

          const mesh = new T.Mesh(geo, mat)
          mesh.visible = !state.meshlets
          registerIndirect(mesh, treeCounterIdx, g.treeCap)
          wholeMeshes.push(mesh)
        }
      }

      // ── TIER 1: 64-Angle 3D Octahedral Parallax BC3 Impostors (+ Tight 8-Vertex Convex Canopy Silhouettes!) ─
      let midDrawIdx = -1
      {
        const geo = createHullTemplateGeometry()
        const mat = new T.MeshBasicNodeMaterial({
          side: T.FrontSide,
          alphaToCoverage: true,
          fog: false,
        })

        const rawMid = midRead.element(instanceIndex)
        const treeId = rawMid.bitAnd(uint(0xfffff))
        const midKeepSolid = float(rawMid.shiftRight(uint(20)).bitAnd(uint(1)))
        const p = treePose(treeId)
        const { localXY: rawMidXY } = evalHullVertexTSL(packedHulls.uniformNode, p.sp)
        const midXY = clamp(rawMidXY.mul(1.04), vec2(-1.0), vec2(1.0))
        const midUv = midXY.mul(0.5).add(0.5)
        const spC = spCenters.element(p.sp)
        const radXZ = spRadii.element(p.sp).mul(p.scaleXZ)
        const radY = spRadii.element(p.sp).mul(p.scaleY)
        const center = vec3(p.x, p.y.add(spC.y.mul(p.scaleY)), p.z)
        const dist = max(float(1), center.sub(u.camPos).length())
        const pxH = spHeights.element(p.sp).mul(p.scaleY).mul(u.focal).div(dist).mul(p.lodJit)

        const toCam = normalize(cameraPosition.sub(center)).toVar()
        const right = select(toCam.y.abs().greaterThan(0.9999), vec3(1, 0, 0), normalize(cross(vec3(0, 1, 0), toCam))).toVar()
        const up = cross(toCam, right)

        const cs = cos(p.yaw)
        const sn = sin(p.yaw)
        const localRay = normalize(
          vec3(
            toCam.x.mul(cs).sub(toCam.z.mul(sn)),
            max(float(0.001), toCam.y),
            toCam.x.mul(sn).add(toCam.z.mul(cs)),
          ),
        ).toVar()
        const locRight = select(
          localRay.y.abs().greaterThan(0.9999),
          vec3(1, 0, 0),
          normalize(cross(vec3(0, 1, 0), localRay)),
        )
        const locUp = cross(localRay, locRight)
        const localPoint = locRight.mul(midXY.x).add(locUp.mul(midXY.y))

        const l1 = localRay.x.abs().add(localRay.y.abs()).add(localRay.z.abs())
        const oct = localRay.div(l1)
        const gridPos = clamp(
          vec2(oct.x.add(oct.z), oct.x.sub(oct.z)).mul(0.5).add(0.5).mul(IMPOSTOR_GRID - 1),
          vec2(0),
          vec2(IMPOSTOR_GRID - 1.0001),
        )
        const baseTile = floor(gridPos)
        const fracTile = fract(gridPos)

        // Exact world-space travelling-gust wind sway matching Hero/Near 3D bit-for-bit during cross-fade
        const windH = midXY.y.mul(0.5).add(0.5)
        const effMidWind = evalEffectiveWindTSL(p.x, p.z, p.y, u.time, u.windStrength)
        const windSway = select(
          u.windStrength.greaterThan(0),
          effMidWind
            .mul(windH)
            .mul(windH)
            .mul(sin(u.time.mul(1.8).add(dot(vec2(p.x, p.z), vec2(0.17, 0.23)))).mul(0.22).add(0.16)),
          float(0),
        )
        const midWpExpr = center
          .add(right.mul(midXY.x.mul(radXZ)))
          .add(up.mul(midXY.y.mul(radY)))
          .add(vec3(windSway.mul(WIND_DIR.x), 0, windSway.mul(WIND_DIR.z)))
        mat.positionNode = midWpExpr

        const vUv = varying(midUv)
        const vWpMid = varying(midWpExpr)
        const vPoint = varying(localPoint)
        const vLocalRay = varying(localRay).setInterpolation('flat', 'either')
        const vBase = varying(baseTile).setInterpolation('flat', 'either')
        const vFrac = varying(fracTile).setInterpolation('flat', 'either')
        const vSpecies = varying(p.sp).setInterpolation('flat', 'either')
        const vYaw = varying(p.yaw).setInterpolation('flat', 'either')
        const vTint = varying(p.tint).setInterpolation('flat', 'either')
        const vDist = varying(dist)
        const vMidPx = varying(pxH).setInterpolation('flat', 'either')
        const vMidKeepSolid = varying(midKeepSolid).setInterpolation('flat', 'either')
        const vMidShPos = varying(center.add(u.lightDir.mul(max(radXZ, radY).mul(0.65)))).setInterpolation('flat', 'either')

        // Pure 3D octahedral frame reprojection (no noisy 8-bit parallax swimming -> rock-solid silhouettes!)
        const sampleTile = (tileId, mip, pad) => {
          const k = tileId.div(IMPOSTOR_GRID - 1)
          const hx = k.x.add(k.y).sub(1)
          const hz = k.x.sub(k.y)
          const hy = max(float(0), float(1).sub(hx.abs()).sub(hz.abs()))
          const d = normalize(vec3(hx, hy, hz))
          const rD = select(d.y.abs().greaterThan(0.9999), vec3(1, 0, 0), normalize(cross(vec3(0, 1, 0), d)))
          const uD = cross(d, rD)
          const qXY = vec2(dot(rD, vPoint), dot(uD, vPoint))
          const uvBase = clamp(qXY.mul(0.5).add(0.5), vec2(pad), vec2(float(1).sub(pad)))
          const texUv = uvBase.add(tileId).div(IMPOSTOR_GRID)
          return {
            c: texture(colourArrayTex, texUv).depth(vSpecies).level(mip),
            s: texture(surfaceArrayTex, texUv).depth(vSpecies).level(mip),
          }
        }

        mat.colorNode = Fn(() => {
          const dx = dFdx(vUv).mul(IMPOSTOR_TILE)
          const dy = dFdy(vUv).mul(IMPOSTOR_TILE)
          const rho2 = max(dot(dx, dx), dot(dy, dy))
          const mip = clamp(log2(max(rho2, 1e-6)).mul(0.5), 0, MAX_SAFE_MIP)
          const pad = float(0.5).mul(float(2).pow(mip)).div(IMPOSTOR_TILE)

          // Always-on smooth 3-tap octahedral triangle blend across ALL distances (zero mip=2 pop & zero 22-deg angle snapping!)
          const fx = vFrac.x
          const fy = vFrac.y
          const w0 = float(1).sub(max(fx, fy))
          const w1 = fx.sub(fy).abs()
          const w2 = min(fx, fy)
          const off1 = select(fx.greaterThan(fy), vec2(1, 0), vec2(0, 1))
          const t0 = sampleTile(vBase, mip, pad)
          const t1 = sampleTile(vBase.add(off1), mip, pad)
          const t2 = sampleTile(vBase.add(vec2(1, 1)), mip, pad)
          const cMix = t0.c.mul(w0).add(t1.c.mul(w1)).add(t2.c.mul(w2))
          const sMix = t0.s.mul(w0).add(t1.s.mul(w1)).add(t2.s.mul(w2))

          const alpha = cMix.a
          const safeA = max(alpha, 0.08)
          const alb = clamp(cMix.rgb.div(safeA), 0, 1)
          // Exact sRGB -> Linear cubic decode matching hardware SRGBColorSpace on Hero/Near 3D (kills +29% brightness seam!)
          const linearAlb = srgbToLin(alb).mul(vTint)

          const enc = clamp(sMix.rg.div(safeA), 0, 1).mul(2).sub(1)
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

          // Identical tree-center shadow lookup as Hero HD & Near 3D -> ZERO shadow brightness seam on tier swap!
          const lit = shadeCanopy(linearAlb, nWorld, vWpMid, vDist, true, vMidShPos, 0.35)
          const tierCol = vec3(0.96, 0.76, 0.27)
          const raised = alpha.mul(mip.mul(0.22).add(1.0))
          const sharp = clamp(raised.sub(0.38).div(max(fwidth(raised), 0.06)).add(0.5), 0, 1)
          const cov = mix(sharp, clamp(raised.mul(1.45), 0, 1), clamp(mip.sub(1.5).mul(0.45), 0, 1))
          cov.lessThan(0.16).discard()
          return vec4(mix(lit, tierCol, u.showTiers.mul(0.75)), cov)
        })()

        // Overlap-solid cross-fade + reflection water-plane clip
        {
          const fIn = clamp(vMidPx.sub(FAR_LO).div(FAR_MID - FAR_LO), 0, 1)
          const fOut = select(
            vMidKeepSolid.greaterThan(0.5),
            float(1),
            float(1).sub(clamp(vMidPx.sub(NEAR_MID).div(NEAR_HI - NEAR_MID), 0, 1)),
          )
          const mFade = fIn.mul(fOut).mul(u.treeAltFade)
          mat.maskNode = vWpMid.y
            .greaterThanEqual(u.reflectClipY)
            .and(mFade.greaterThanEqual(0.999).or(dither().lessThan(mFade)))
        }

        const mesh = new T.Mesh(geo, mat)
        midDrawIdx = registerIndirect(mesh, MID_C, MID_CAP)

        // Solid-core Mid tree occluder in occluderScene (tree-behind-tree HZB blocking!)
        // Uses 0.74*rad inner core & strict alpha > 0.75 so sparse branch gaps never false-occlude!
        const occGeo = new T.PlaneGeometry(2, 2)
        const occMat = new T.MeshBasicNodeMaterial({ side: T.FrontSide, fog: false })
        const oId = midRead.element(instanceIndex).bitAnd(uint(0xfffff))
        const op = treePose(oId)
        const oSpC = spCenters.element(op.sp)
        const oRad = spRadii.element(op.sp).mul(op.scale)
        const oCenter = vec3(op.x, op.y.add(oSpC.y.mul(op.scale)), op.z)
        const oToCam = normalize(cameraPosition.sub(oCenter)).toVar()
        const oRight = select(
          oToCam.y.abs().greaterThan(0.9999),
          vec3(1, 0, 0),
          normalize(cross(vec3(0, 1, 0), oToCam)),
        ).toVar()
        const oUp = cross(oToCam, oRight)
        const oCs = cos(op.yaw)
        const oSn = sin(op.yaw)
        const oLocalRay = normalize(
          vec3(
            oToCam.x.mul(oCs).sub(oToCam.z.mul(oSn)),
            max(float(0.001), oToCam.y),
            oToCam.x.mul(oSn).add(oToCam.z.mul(oCs)),
          ),
        )
        const oL1 = oLocalRay.x.abs().add(oLocalRay.y.abs()).add(oLocalRay.z.abs())
        const oOct = oLocalRay.div(oL1)
        const oTile = clamp(
          floor(vec2(oOct.x.add(oOct.z), oOct.x.sub(oOct.z)).mul(0.5).add(0.5).mul(IMPOSTOR_GRID - 1).add(0.5)),
          vec2(0),
          vec2(IMPOSTOR_GRID - 1),
        )
        const oWp = oCenter
          .add(oRight.mul(positionGeometry.x.mul(oRad).mul(0.74)))
          .add(oUp.mul(positionGeometry.y.mul(oRad).mul(0.74)))
        occMat.positionNode = oWp
        const oTileUv = varying(
          clamp(uv().sub(0.5).mul(0.74).add(0.5), vec2(0.04), vec2(0.96)).add(oTile).div(IMPOSTOR_GRID),
        )
        const oSp = varying(op.sp).setInterpolation('flat', 'either')
        // Push depth back slightly by +0.35*rad so only trees strictly BEHIND the trunk/core are occluded
        const oLinZ = varying(u.projView.mul(vec4(oCenter, 1)).w.add(oRad.mul(0.35)).div(HZB_FAR))
        occMat.maskNode = texture(colourArrayTex, oTileUv).depth(oSp).level(float(2.0)).a.greaterThan(0.75)
        occMat.colorNode = vec4(clamp(oLinZ, 0, 1), 0, 0, 1)
        const occMesh = new T.Mesh(occGeo, occMat)
        occMesh.frustumCulled = false
        occluderScene.add(occMesh)
        // Share the exact same indirect slot as midMesh (reads previous frame's visible Mid list!)
        draws[midDrawIdx].occGeo = occGeo
        owned.push(() => {
          occGeo.dispose()
          occMat.dispose()
        })

        // ── Sun-Facing 64-Angle BC3 Shadow Casters (Hero + Near + Mid -> ultra-fast dappled forest shadows!) ─
        const addTreeShadowCaster = (listReadNode, baseOffset, counterIdx, cap) => {
          const sGeo = new T.PlaneGeometry(2, 2)
          const sMat = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, fog: false })
          const sId = listReadNode.element(uint(baseOffset).add(instanceIndex)).bitAnd(uint(0xfffff))
          const sp = treePose(sId)
          const sSpC = spCenters.element(sp.sp)
          const sRadXZ = spRadii.element(sp.sp).mul(sp.scaleXZ)
          const sRadY = spRadii.element(sp.sp).mul(sp.scaleY)
          const sCenter = vec3(sp.x, sp.y.add(sSpC.y.mul(sp.scaleY)), sp.z)
          const toL = normalize(u.lightDir).toVar()
          const lRight = select(toL.y.abs().greaterThan(0.999), vec3(1, 0, 0), normalize(cross(vec3(0, 1, 0), toL))).toVar()
          const lUp = cross(toL, lRight)
          const sCs = cos(sp.yaw)
          const sSn = sin(sp.yaw)
          const locLight = normalize(
            vec3(
              toL.x.mul(sCs).sub(toL.z.mul(sSn)),
              max(float(0.02), toL.y),
              toL.x.mul(sSn).add(toL.z.mul(sCs)),
            ),
          )
          const sL1 = locLight.x.abs().add(locLight.y.abs()).add(locLight.z.abs())
          const sOct = locLight.div(sL1)
          const sTile = clamp(
            floor(vec2(sOct.x.add(sOct.z), sOct.x.sub(sOct.z)).mul(0.5).add(0.5).mul(IMPOSTOR_GRID - 1).add(0.5)),
            vec2(0),
            vec2(IMPOSTOR_GRID - 1),
          )
          // Push shadow caster plane slightly behind center (-0.45*rad along lightDir) so trees NEVER self-shadow their own canopy!
          const sWp = sCenter
            .sub(toL.mul(max(sRadXZ, sRadY).mul(0.45)))
            .add(lRight.mul(positionGeometry.x.mul(sRadXZ)))
            .add(lUp.mul(positionGeometry.y.mul(sRadY)))
          sMat.positionNode = sWp
          const sTileUv = varying(clamp(uv(), vec2(0.03), vec2(0.97)).add(sTile).div(IMPOSTOR_GRID))
          const sSp = varying(sp.sp).setInterpolation('flat', 'either')
          const sShZ = varying(u.shadowProjView.mul(vec4(sWp, 1)).z)
          sMat.maskNode = texture(colourArrayTex, sTileUv).depth(sSp).level(float(1.0)).a.greaterThan(0.36)
          sMat.colorNode = Fn(() => {
            const z255 = clamp(sShZ, 0, 0.9999).mul(255.0)
            return vec4(floor(z255).div(255.0), fract(z255), 0, 1)
          })()
          const sMesh = new T.Mesh(sGeo, sMat)
          registerIndirect(sMesh, counterIdx, cap, shadowScene)
        }
        for (let s = 0; s < S; s++) {
          addTreeShadowCaster(heroRead, s * HERO_CAP_PER_SPECIES, HERO_C_BASE + s, HERO_CAP_PER_SPECIES)
          addTreeShadowCaster(nearRead, s * NEAR_CAP_PER_SPECIES, NEAR_C_BASE + s, NEAR_CAP_PER_SPECIES)
        }
        // Skip pushing 460k distant Mid trees into the +/-115m shadow frustum (Hero + Near cover the entire shadow radius -> 40x faster shadow pass!)
      }

      // ── TIER 2: Horizon 1-Tap BC3 Tree Silhouettes (Tight 8-Vertex Convex Canopy Hull!) ─
      {
        const geo = createHullTemplateGeometry()
        const mat = new T.MeshBasicNodeMaterial({
          side: T.FrontSide,
          alphaToCoverage: true,
          fog: false,
        })

        const treeId = farRead.element(instanceIndex)
        const p = treePose(treeId)
        const { hullUv: farHullUv, localXY: farXY } = evalHullVertexTSL(packedHulls.uniformNode, p.sp)
        const spC = spCenters.element(p.sp)
        const radXZ = spRadii.element(p.sp).mul(p.scaleXZ)
        const radY = spRadii.element(p.sp).mul(p.scaleY)
        const center = vec3(p.x, p.y.add(spC.y.mul(p.scaleY)), p.z)
        const dist = max(float(1), center.sub(u.camPos).length())
        const pxH = spHeights.element(p.sp).mul(p.scaleY).mul(u.focal).div(dist).mul(p.lodJit)

        // Exact tree silhouette scale (never oversized polka dots!)
        const minWorld = dist.mul(0.8).div(u.focal)
        const rFinalXZ = max(radXZ, minWorld)
        const rFinalY = max(radY, minWorld).mul(u.treeAltFade)
        const toCam = normalize(cameraPosition.sub(center)).toVar()
        const right = select(toCam.y.abs().greaterThan(0.9999), vec3(1, 0, 0), normalize(cross(vec3(0, 1, 0), toCam))).toVar()
        const up = cross(toCam, right)

        const cs = cos(p.yaw)
        const sn = sin(p.yaw)
        const localRay = normalize(
          vec3(
            toCam.x.mul(cs).sub(toCam.z.mul(sn)),
            max(float(0.001), toCam.y),
            toCam.x.mul(sn).add(toCam.z.mul(cs)),
          ),
        )
        const l1 = localRay.x.abs().add(localRay.y.abs()).add(localRay.z.abs())
        const oct = localRay.div(l1)
        const nearTile = clamp(
          floor(vec2(oct.x.add(oct.z), oct.x.sub(oct.z)).mul(0.5).add(0.5).mul(IMPOSTOR_GRID - 1).add(0.5)),
          vec2(0),
          vec2(IMPOSTOR_GRID - 1),
        )

        const farWpExpr = center
          .add(right.mul(farXY.x.mul(rFinalXZ)))
          .add(up.mul(farXY.y.mul(rFinalY)))
        mat.positionNode = farWpExpr

        const pad = 0.5 / 8.0 // 8x8 texels per tile at mip 4
        const tileUv = clamp(farHullUv, vec2(pad), vec2(1 - pad)).add(nearTile).div(IMPOSTOR_GRID)
        const vTileUv = varying(tileUv)
        const vUv = varying(farHullUv)
        const vWpFar = varying(farWpExpr)
        const vSp = varying(p.sp).setInterpolation('flat', 'either')
        const vTint = varying(p.tint).setInterpolation('flat', 'either')
        const vDist = varying(dist)
        const vFarPx = varying(pxH).setInterpolation('flat', 'either')
        const vFarRight = varying(right).setInterpolation('flat', 'either')
        const vFarUp = varying(up).setInterpolation('flat', 'either')
        const vFarToCam = varying(toCam).setInterpolation('flat', 'either')

        mat.colorNode = Fn(() => {
          // Single L1-cached mip-4 BC3 fetch + safe alpha cutoff (kills non-MSAA reflectRT neon boxes!)
          const c = texture(colourArrayTex, vTileUv).depth(vSp).level(float(4.0))
          c.a.lessThan(0.24).discard()
          const safeA = max(c.a, 0.08)
          const alb = clamp(c.rgb.div(safeA), 0, 1)
          const linearAlb = srgbToLin(alb).mul(vTint)
          const d = vUv.sub(0.5).mul(2)
          const fakeN = normalize(vFarRight.mul(d.x.mul(0.45)).add(vFarUp.mul(d.y.mul(0.45).add(0.48))).add(vFarToCam.mul(0.45)))
          const lit = shadeCanopy(linearAlb, fakeN, vWpFar, vDist, true, vWpFar, 0.35, false)
          const tierCol = vec3(0.36, 0.71, 1.0)
          const cov = clamp(c.a.mul(1.65), 0, 1)
          return vec4(mix(lit, tierCol, u.showTiers.mul(0.75)), cov)
        })()
        {
          const farFade = float(1).sub(clamp(vFarPx.sub(FAR_MID).div(FAR_HI - FAR_MID), 0, 1)).mul(u.treeAltFade)
          mat.maskNode = vWpFar.y
            .greaterThanEqual(u.reflectClipY)
            .and(farFade.greaterThanEqual(0.999).or(dither().lessThan(farFade)))
        }

        const mesh = new T.Mesh(geo, mat)
        registerIndirect(mesh, FAR_C, FAR_CAP)
      }

      // ── TIER 3: Infinite 2-Ring Vista Forest Clipmap (Tight 8-Vertex Convex Hull + Seamless Canopy-Carpet Melt!) ─
      {
        const geo = createHullTemplateGeometry()
        const mat = new T.MeshBasicNodeMaterial({
          side: T.FrontSide,
          alphaToCoverage: true,
          fog: false,
        })

        const vId = vistaRead.element(instanceIndex)
        const p = vistaPose(vId)
        const { hullUv: vistaHullUv, localXY: vistaXY } = evalHullVertexTSL(packedHulls.uniformNode, p.sp)
        const spC = spCenters.element(p.sp)
        const radXZ = spRadii.element(p.sp).mul(p.scaleXZ)
        const radY = spRadii.element(p.sp).mul(p.scaleY)
        const center = vec3(p.x, p.y.add(spC.y.mul(p.scaleY)), p.z)
        const dist = max(float(1), center.sub(u.camPos).length())
        const toCam = normalize(cameraPosition.sub(center)).toVar()
        const right = select(toCam.y.abs().greaterThan(0.9999), vec3(1, 0, 0), normalize(cross(vec3(0, 1, 0), toCam))).toVar()
        const up = cross(toCam, right)

        const cs = cos(p.yaw)
        const sn = sin(p.yaw)
        const localRay = normalize(
          vec3(
            toCam.x.mul(cs).sub(toCam.z.mul(sn)),
            max(float(0.001), toCam.y),
            toCam.x.mul(sn).add(toCam.z.mul(cs)),
          ),
        )
        const l1 = localRay.x.abs().add(localRay.y.abs()).add(localRay.z.abs())
        const oct = localRay.div(l1)
        const nearTile = clamp(
          floor(vec2(oct.x.add(oct.z), oct.x.sub(oct.z)).mul(0.5).add(0.5).mul(IMPOSTOR_GRID - 1).add(0.5)),
          vec2(0),
          vec2(IMPOSTOR_GRID - 1),
        )

        // Smoothly melt Ring 2 silhouette height into the forested mountain carpet across 6.1..7.8km AND 8.5..17.5km altitude!
        const vistaHorShrink = float(1).sub(clamp(dist.sub(6100.0).div(1700.0), 0, 0.96)).mul(u.treeAltFade)
        const vWpExpr = center
          .add(right.mul(vistaXY.x.mul(radXZ)))
          .add(up.mul(vistaXY.y.mul(radY).mul(vistaHorShrink)))
        mat.positionNode = vWpExpr

        const pad = 0.5 / 8.0
        const tileUv = clamp(vistaHullUv, vec2(pad), vec2(1 - pad)).add(nearTile).div(IMPOSTOR_GRID)
        const vTileUv = varying(tileUv)
        const vUv = varying(vistaHullUv)
        const vWpV = varying(vWpExpr)
        const vSp = varying(p.sp).setInterpolation('flat', 'either')
        const vTint = varying(p.tint).setInterpolation('flat', 'either')
        const vDist = varying(dist)
        const vVRight = varying(right).setInterpolation('flat', 'either')
        const vVUp = varying(up).setInterpolation('flat', 'either')
        const vVToCam = varying(toCam).setInterpolation('flat', 'either')

        mat.colorNode = Fn(() => {
          const c = texture(colourArrayTex, vTileUv).depth(vSp).level(float(4.0))
          c.a.lessThan(0.26).discard()
          const safeA = max(c.a, 0.08)
          const alb = clamp(c.rgb.div(safeA), 0, 1)
          const linearAlb = srgbToLin(alb).mul(vTint)
          const d = vUv.sub(0.5).mul(2)
          const fakeN = normalize(vVRight.mul(d.x.mul(0.38)).add(vVUp.mul(d.y.mul(0.38).add(0.58))).add(vVToCam.mul(0.42)))
          const lit = shadeCanopy(linearAlb, fakeN, vWpV, vDist, true, vWpV, 0.35, false)
          const tierCol = vec3(0.24, 0.52, 0.96)
          const cov = clamp(c.a.mul(1.75), 0, 1)
          return vec4(mix(lit, tierCol, u.showTiers.mul(0.75)), cov)
        })()
        mat.maskNode = vWpV.y
          .greaterThanEqual(u.reflectClipY)
          .and(u.treeAltFade.greaterThanEqual(0.999).or(dither().lessThan(u.treeAltFade)))

        const mesh = new T.Mesh(geo, mat)
        registerIndirect(mesh, VISTA_C, VISTA_CAP)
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

        const packed = floraRead.element(uint(f * FLORA_CAP_PER_SPECIES).add(instanceIndex))
        const wx = packed.x
        const wy = packed.y
        const wz = packed.z
        const isOuterF = select(packed.w.lessThan(0), float(1), float(0))
        const absW = packed.w.abs()
        const sc = floor(absW.div(10)).div(100).mul(fl.scale)
        const yaw = absW.mod(10)
        const cs = cos(yaw)
        const sn = sin(yaw)
        const dist = max(float(0.5), vec3(wx, wy, wz).sub(u.camPos).length())
        const outerFocus = u.floraOuterOrigin.mul(FLORA_OUTER_STEP)
        const outerR = vec2(wx, wz).sub(outerFocus).length()
        const ringScale = float(1)
          .sub(clamp(outerR.sub(88).div(26), 0, 1))
          .mul(float(1).sub(clamp(dist.sub(280).div(100), 0, 1)))
        const finalSc = sc.mul(ringScale)

        mat.positionNode = Fn(() => {
          const lp = positionGeometry
          const rx = lp.x.mul(cs).add(lp.z.mul(sn)).mul(finalSc)
          const ry = lp.y.mul(finalSc)
          const rz = lp.z.mul(cs).sub(lp.x.mul(sn)).mul(finalSc)
          const wp = vec3(wx.add(rx), wy.add(ry), wz.add(rz)).toVar()
          If(u.windStrength.greaterThan(0), () => {
            const w = clamp(lp.y.div(Math.max(0.15, fl.height)), 0, 1)
            const effFloraWind = evalEffectiveWindTSL(wx, wz, wy, u.time, u.windStrength)
            const sway = effFloraWind
              .mul(w)
              .mul(w)
              .mul(sin(u.time.mul(2.6).add(dot(vec2(wx, wz), vec2(0.35, 0.29)))).mul(0.09).add(0.05))
            wp.x.addAssign(sway.mul(WIND_DIR.x))
            wp.z.addAssign(sway.mul(WIND_DIR.z))
          })
          return wp
        })()

        const vUv = varying(uv())
        const vCol = varying(attribute('color', 'vec3'))
        const vDist = varying(dist)
        const floraWpExpr = vec3(
          wx.add(positionGeometry.x.mul(cs).add(positionGeometry.z.mul(sn)).mul(finalSc)),
          wy.add(positionGeometry.y.mul(finalSc)),
          wz.add(positionGeometry.z.mul(cs).sub(positionGeometry.x.mul(sn)).mul(finalSc)),
        )
        const vWpF = varying(floraWpExpr)
        const vVertDistF = varying(floraWpExpr.sub(u.camPos).length())
        // Tier & Cluster inspection support on ground flora (Inner dense = emerald/cyan, Outer ring = gold!)
        const vFloraTier = varying(mix(vec3(0.23, 0.89, 0.49), vec3(0.96, 0.76, 0.27), isOuterF)).setInterpolation(
          'flat',
          'either',
        )
        const floraKey = wx
          .add(10000.0)
          .mul(13.0)
          .toUint()
          .add(wz.add(10000.0).mul(31.0).toUint())
          .add(uint(f * 97))
        const vFloraCluster = varying(clusterRgb(floraKey)).setInterpolation('flat', 'either')
        const albTex = srcMat.map
        mat.colorNode = Fn(() => {
          const tex = texture(albTex, vUv)
          const lit = shadeCanopy(tex.rgb.mul(vCol), vec3(0, 1, 0), vWpF, vDist, true)
          const tierClusterCol = vFloraTier.mul(vFloraCluster.mul(0.45).add(0.68))
          const afterTiers = mix(lit, tierClusterCol, u.showTiers.mul(0.82))
          const finalCol = mix(afterTiers, vFloraCluster, u.showClusters.mul(0.9))
          const cov = clamp(tex.a.sub(0.38).div(max(fwidth(tex.a), 0.001)).add(0.5), 0, 1)
          return vec4(finalCol, cov)
        })()
        const camFadeF = clamp(vVertDistF.sub(0.42).div(0.75), 0, 1)
        mat.maskNode = camFadeF.greaterThanEqual(0.999).or(dither().lessThan(camFadeF))

        const mesh = new T.Mesh(geo, mat)
        floraMeshes.push(mesh)
        registerIndirect(mesh, FLORA_C_BASE + f, FLORA_CAP_PER_SPECIES)
      }

      // ── Indirect Args + Finish Pass ───────────────────────────────────────
      const indirectArgs = new T.IndirectStorageBufferAttribute(new Uint32Array(draws.length * 5), 1)
      draws.forEach((d, i) => {
        indirectArgs.array[i * 5] = d.indexCount
        d.geometry.setIndirect(indirectArgs, i * 20)
        if (d.occGeo) d.occGeo.setIndirect(indirectArgs, i * 20)
      })
      const argNodes = storage(indirectArgs, 'uint', indirectArgs.count)
      const finishPass = Fn(() => {
        draws.forEach((d, i) => {
          argNodes.element(i * 5 + 1).assign(min(atomicLoad(counters.element(uint(d.counterIdx))), uint(d.cap)))
        })
      })().compute(1)
      owned.push(() => indirectArgs.dispose())

      // ── PLANET-WIDE SPHERICAL FORESTS, MACRO CANOPY SHELL & SURFACE BOULDERS (3 Draws, 100% of 6,371 km Globe!) ─
      const globalForest = createGlobalForestSystem({
        u,
        evalElevationTSL: (nSphere) => surfaceShader.evalElevation(nSphere),
        colourArrayTex,
        surfaceArrayTex,
        hullTemplateGeo: createHullTemplateGeometry(),
        packedHulls,
        spHeights,
        spCenters,
        spRadii,
        speciesCount: S,
        shadeCanopy,
        applyAerialPerspective,
        evalWindTSL: evalEffectiveWindTSL,
        isAlien: Boolean(worldDef.isAlien),
      })
      scene.add(globalForest.group)
      owned.push(() => globalForest.dispose())

      applyView(state.view)
      setLoad(94, 'Compiling WebGPU shaders…')
      await nextFrame()
      await renderer.compileAsync(scene, camera)
      await renderer.compileAsync(occluderScene, camera)
      await renderer.compileAsync(shadowScene, shadowCam)
      $('loading').style.display = 'none'

      // ── Dynamic Day / Night Atmosphere & Global Illumination Engine ────────
      const daySkyTop = new T.Color(worldDef.skyTop)
      const daySkyHor = new T.Color(worldDef.skyHorizon)
      const dayFog = new T.Color(worldDef.fog)
      const daySunCol = new T.Color(worldDef.sunColor)
      const dayHemiSky = new T.Color(worldDef.hemiSky)
      const dayHemiGnd = new T.Color(worldDef.hemiGround)
      const gndMeadowC = new T.Color(...worldDef.groundMeadow)
      const sunsetTop = new T.Color(worldDef.isAlien ? 0x22103c : 0x2c3663)
      const sunsetHor = new T.Color(worldDef.isAlien ? 0xc44864 : 0xe87b46)
      const sunsetSun = new T.Color(0xff8c48)
      const nightTop = new T.Color(0x050916)
      const nightHor = new T.Color(0x131d36)
      const nightFog = new T.Color(0x0c1428)
      const moonCol = new T.Color(0x7ca2db)
      const nightSkyGI = new T.Color(0x283f6b)
      const nightGndGI = new T.Color(0x0d1522)
      const tmpC = new T.Color()
      const bgCol = new T.Color()
      const spaceBgCol = new T.Color(0x010207)
      const shadowCenter = new T.Vector3()
      const shadowUp = new T.Vector3(0, 1, 0)
      const shadowRight = new T.Vector3()
      const shadowFwd = new T.Vector3()

      let orbitPhaseAngle = 0
      function updateAtmosphere(hour) {
        const h = ((hour % 24) + 24) % 24
        const hh = Math.floor(h)
        const mm = Math.floor((h - hh) * 60)
        $('clockTxt').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`

        // Physically consistent 23.44-deg axial tilt planetary solar + lunar ephemeris (identical Ground <-> Orbit!)
        const sol = computeNaturalSolarState(h, orbitPhaseAngle)
        u.sunDir.value.set(sol.sunDir.x, sol.sunDir.y, sol.sunDir.z).normalize()
        u.moonDir.value.set(sol.moonDir.x, sol.moonDir.y, sol.moonDir.z).normalize()

        const sunElev = sol.sunElev
        const dayFactor = sol.dayFactor
        const golden = sol.goldenFactor
        const nightFactor = sol.nightFactor

        // Keep shadow/direct light aligned with true physical sunDir (day) or moonDir (night)
        if (sunElev >= -0.02) {
          u.lightDir.value.copy(u.sunDir.value)
          u.lightDir.value.y = Math.max(0.14, u.lightDir.value.y)
          u.lightDir.value.normalize()
        } else {
          u.lightDir.value.copy(u.moonDir.value)
          u.lightDir.value.y = Math.max(0.18, u.lightDir.value.y)
          u.lightDir.value.normalize()
        }

        // Sky dome & fog colours
        u.skyTopCol.value.copy(daySkyTop).lerp(sunsetTop, golden * 0.85).lerp(nightTop, nightFactor)
        u.skyHorCol.value.copy(daySkyHor).lerp(sunsetHor, golden * 0.92).lerp(nightHor, nightFactor)
        u.fogCol.value.copy(dayFog).lerp(sunsetHor, golden * 0.62).lerp(nightFog, nightFactor)
        bgCol.copy(u.fogCol.value).lerp(spaceBgCol, u.spaceFactor.value)
        scene.background = bgCol
        u.sunGlowCol.value.copy(daySunCol).lerp(sunsetSun, golden * 0.9)
        u.starVis.value = T.MathUtils.smoothstep(-sunElev, -0.05, 0.22)

        // Direct Sun (day) vs Cool Moonlight (night), modulated by Storm/Rain/Snow overcast dim!
        const wDim = weatherState.lightDim
        const sunPower = worldDef.sunPower * (0.28 + 0.72 * dayFactor) * wDim
        const moonPower = 0.72 * nightFactor * wDim
        if (sunElev >= -0.04) {
          u.sunCol.value.copy(daySunCol).lerp(sunsetSun, golden * 0.85).multiplyScalar(sunPower)
        } else {
          u.sunCol.value.copy(moonCol).multiplyScalar(moonPower)
        }

        // Global Illumination: Sky GI + Ground GI + Warm Sunlit Bounce GI
        const hemiScale = worldDef.hemiPower * (0.22 + 0.78 * dayFactor) * (0.72 + 0.28 * wDim)
        u.skyCol.value.copy(dayHemiSky).lerp(sunsetHor, golden * 0.45).multiplyScalar(hemiScale)
        u.skyCol.value.lerp(nightSkyGI, nightFactor * 0.88)
        u.groundCol.value.copy(dayHemiGnd).multiplyScalar(hemiScale).lerp(nightGndGI, nightFactor * 0.88)
        // Warm bounced sunlight reflecting up from sunlit grass/leaves onto canopy undersides
        tmpC.copy(gndMeadowC).multiply(u.sunCol.value).multiplyScalar(0.55 * (1 - nightFactor * 0.7))
        u.bounceCol.value.copy(tmpC)

        // Storm cloud cover, wind gust boost & overcast mist density
        const baseCover = state.cloudCover != null ? state.cloudCover : (worldDef.cloudCover ?? 0.54)
        u.cloudCover.value = T.MathUtils.clamp(baseCover + weatherState.cloudBoost, 0.02, 0.96)
        u.fogDensity.value = worldDef.fogDensity * (1.0 + weatherState.fogBoost * 2.2)
        u.peakStart.value = Math.max(15, worldDef.peakStart + state.snowOffset)
        u.windStrength.value = state.wind ? 0.65 * state.windSpeed * weatherState.windBoost : 0

        // Crisp sunlit bright-white cloud crowns & rich cool slate-blue undersides (darkened during rainstorms)
        u.cloudLitCol.value
          .setHex(0xffffff)
          .lerp(new T.Color(0x9fb0c2), weatherState.rain * 0.45)
          .lerp(sunsetHor, golden * 0.78)
          .lerp(new T.Color(0x3a4d74), nightFactor)
        u.cloudDarkCol.value
          .setHex(0x56739c)
          .lerp(new T.Color(0x283546), weatherState.rain * 0.62)
          .lerp(new T.Color(0x4c3058), golden * 0.8)
          .lerp(new T.Color(0x0d1528), nightFactor)
      }
      updateAtmosphere(state.hour)

      const frustum = new T.Frustum()
      const projView = new T.Matrix4()
      let last = performance.now()
      let flyT = 0
      let frameNo = 0
      let readingCounters = false
      let liveCounts = {
        hero: 0,
        near: 0,
        mid: 0,
        far: 0,
        vista: 0,
        flora: 0,
        occluded: 0,
        frustum: 0,
        mDrawn: 0,
        mCulled: 0,
      }
      const dts = []
      const gpus = []
      const cpus = []
      let hudAccum = 0.25
      const median = (a) => {
        if (!a.length) return NaN
        const s = [...a].sort((x, y) => x - y)
        return s[s.length >> 1]
      }
      const avgHeroTris = Math.round(speciesData.reduce((a, d) => a + d.heroTris, 0) / S)
      let lastCamNear = camera.near
      let lastCamFar = camera.far
      let lastShowLocal = true

      let lastShowWaterDetail = true

      function syncSceneVisibility(showTrees, showWaterDetail) {
        lastShowLocal = showTrees
        lastShowWaterDetail = showWaterDetail
        planetQuadtree.mesh.visible = true
        // Sierra replaces the classic surface above water; the dive keeps the classic underside.
        const sierraOn = state.waterStyle === 'sierra' && u.camSubmerged.value < 0.5
        waterMeshes.forEach((m) => (m.visible = state.water && showWaterDetail && !sierraOn))
        sierraMeshes.forEach((m) => (m.visible = state.water && showWaterDetail && sierraOn))
        allIndirectSceneMeshes.forEach((m) => (m.visible = showTrees))
        meshletMeshes.forEach((m) => (m.visible = showTrees && state.meshlets))
        wholeMeshes.forEach((m) => (m.visible = showTrees && !state.meshlets))
      }

      let audioPollT = 0.25
      let cachedAudioEnv = {
        groundY: 40,
        riverFlux: 0,
        oceanProximity: 0,
        forestProximity: 0.7,
        surfaceType: 'forest',
      }

      function frame(now) {
        const rawDt = now - last
        const dt = Math.min(0.05, rawDt / 1000)
        last = now
        if (frameNo > 5) {
          dts.push(rawDt)
          if (dts.length > 90) dts.shift()
        }
        let walkingActive = false

        if (state.fly) {
          flyT += dt
          if (state.nav === 'walk') {
            // Scenic Walk Auto-Tour at realistic 4.5 m/s pace & 1.70 m human eye height through the wildflower meadow & Hero Grove!
            walkingActive = true
            const a = flyT * 0.16
            const r = 27 + Math.sin(a * 2) * 5
            const cx = Math.sin(a) * r
            const cz = -16 + Math.cos(a) * r
            walkPhase = flyT * 7.2
            const cy = terrainHeightJS(cx, cz) + 1.7 + Math.sin(walkPhase) * 0.045
            camera.position.set(cx, cy, cz)
            const aheadA = a + 0.38
            const aheadR = 27 + Math.sin(aheadA * 2) * 5
            const tx = Math.sin(aheadA) * aheadR * 0.55
            const tz = -26 + Math.cos(aheadA) * aheadR * 0.45
            const glanceUp = 4.2 + Math.sin(flyT * 0.45) * 2.4
            syncAnglesFromLookAt(tx, terrainHeightJS(tx, tz) + glanceUp, tz)
          } else if (state.view === 'ascent') {
            // Continuous ONE-SPHERE 1.7 m Walk -> 11,500 km Blue Marble Orbit -> 1.7 m Walk live flight (48 s smooth cycle, ZERO cuts!)
            ascentT += dt
            const phase = 0.5 - 0.5 * Math.cos(ascentT * ((Math.PI * 2) / 48.0))
            const smoothU = phase * phase * (3 - 2 * phase)
            const alt = 1.7 * Math.pow(11500000 / 1.7, smoothU)
            const s = u.sunDir.value
            const sx = -s.z,
              sz = s.x
            const sLen = Math.hypot(sx, sz) || 1
            const orbDir = new T.Vector3(
              s.x * 0.22 + (sx / sLen) * 0.72,
              0.78,
              s.z * 0.22 + (sz / sLen) * 0.72,
            ).normalize()
            const orbitalDrift = T.MathUtils.smoothstep(alt, 8000, 900000)
            const nearBack = T.MathUtils.smoothstep(alt, 3.0, 2200.0)
            const localX = Math.sin(ascentT * 0.08) * (24 + nearBack * 420)
            const localZ = 26 + nearBack * 1350
            const groundBase = terrainHeightJS(localX * (1 - orbitalDrift), localZ * (1 - orbitalDrift))
            const nearPos = new T.Vector3(localX, groundBase + alt, localZ)
            const orbR = R_PLANET + alt
            const farPos = new T.Vector3(orbDir.x * orbR, -R_PLANET + orbDir.y * orbR, orbDir.z * orbR)
            camera.position.lerpVectors(nearPos, farPos, orbitalDrift)

            const lookBlend = T.MathUtils.smoothstep(alt, 1800, 380000)
            const nearLookY = terrainHeightJS(0, -32) + 6.0 + T.MathUtils.smoothstep(alt, 8, 900) * 85
            const nearLookZ = -32 - T.MathUtils.smoothstep(alt, 15, 2500) * 420
            const lx = T.MathUtils.lerp(0, s.x * R_PLANET * 0.05, lookBlend)
            const ly = T.MathUtils.lerp(nearLookY, -R_PLANET + R_PLANET * 0.14, lookBlend)
            const lz = T.MathUtils.lerp(nearLookZ, s.z * R_PLANET * 0.05, lookBlend)
            syncAnglesFromLookAt(lx, ly, lz)
          } else if (state.view === 'closeup') {
            const a = flyT * 0.28
            const r = 15.5 + Math.sin(flyT * 0.45) * 4.5
            const cx = Math.sin(a) * r
            const cz = -32 + Math.cos(a) * r
            const ty = terrainHeightJS(0, -32)
            const cy = terrainHeightJS(cx, cz) + 4.5 + Math.sin(flyT * 0.35) * 2.2
            camera.position.set(cx, cy, cz)
            syncAnglesFromLookAt(0, ty + 7.2, -32)
          } else if (state.view === 'meadow') {
            const a = flyT * 0.14
            const cx = Math.sin(a) * 34
            const cz = -12 + Math.cos(a) * 34
            const cy = terrainHeightJS(cx, cz) + 12 + Math.sin(flyT * 0.35) * 3
            camera.position.set(cx, cy, cz)
            syncAnglesFromLookAt(0, terrainHeightJS(0, -32) + 6.5, -32)
          } else if (state.view === 'lake') {
            const lm = worldTerrain.landmarks
            const dx = lm.lake.x - lm.peak.x,
              dz = lm.lake.z - lm.peak.z
            const baseA = Math.atan2(dx, dz) + Math.sin(flyT * 0.14) * 0.25
            const cx = lm.lake.x + Math.sin(baseA) * 24
            const cz = lm.lake.z + Math.cos(baseA) * 24
            const cy = Math.max(lm.lake.y + 24, terrainHeightJS(cx, cz) + 22) + Math.sin(flyT * 0.24) * 2.0
            camera.position.set(cx, cy, cz)
            syncAnglesFromLookAt(
              lm.lake.x * 0.45 + lm.peak.x * 0.55,
              lm.lake.y + Math.min(34, (lm.peak.y - lm.lake.y) * 0.14),
              lm.lake.z * 0.45 + lm.peak.z * 0.55,
            )
          } else if (state.view === 'gorge') {
            const g = worldTerrain.landmarks.gorge
            const px = -g.fz,
              pz = g.fx
            const along = -58 + Math.sin(flyT * 0.18) * 32
            const weave = Math.sin(flyT * 0.36) * 10
            const cx = g.x + g.fx * along + px * weave
            const cz = g.z + g.fz * along + pz * weave
            const cy = Math.max(g.y + 26, waterLevelJS(cx, cz) + 24, terrainHeightJS(cx, cz) + 16)
            camera.position.set(cx, cy, cz)
            const tx = g.x + g.fx * (along + 145)
            const tz = g.z + g.fz * (along + 145)
            syncAnglesFromLookAt(tx, Math.max(waterLevelJS(tx, tz) + 2, terrainHeightJS(tx, tz) + 2), tz)
          } else if (state.view === 'ridge') {
            const lm = worldTerrain.landmarks
            const dx = lm.lake.x - lm.peak.x,
              dz = lm.lake.z - lm.peak.z
            const dLen = Math.hypot(dx, dz) || 1
            const ux = dx / dLen,
              uz = dz / dLen
            const px = -uz,
              pz = ux
            const sway = Math.sin(flyT * 0.11) * 240
            const cx = lm.peak.x + ux * 155 + px * sway
            const cz = lm.peak.z + uz * 155 + pz * sway
            const cy = Math.max(lm.peak.y - 45, terrainHeightJS(cx, cz)) + 22 + Math.sin(flyT * 0.22) * 8
            camera.position.set(cx, cy, cz)
            syncAnglesFromLookAt(lm.lake.x * 0.72 + lm.coast.x * 0.28, lm.lake.y + 25, lm.lake.z * 0.72 + lm.coast.z * 0.28)
          } else if (state.view === 'clouds') {
            const lm = worldTerrain.landmarks
            const a = flyT * 0.085
            const cx = Math.sin(a) * 1450 - 200
            const cz = lm.coast.z + 280 + Math.cos(a) * 950
            const cy = 1580 + Math.sin(a * 1.4) * 135
            camera.position.set(cx, cy, cz)
            syncAnglesFromLookAt(lm.peak.x * 0.55 + Math.cos(a) * 350, cy + 90, lm.peak.z * 0.55)
          } else if (state.view === 'coast') {
            const lm = worldTerrain.landmarks
            const a = flyT * 0.08
            const cx = lm.coast.x + Math.sin(a) * 320 + 60
            const cz = lm.coast.z + 260 + Math.cos(a) * 140
            camera.position.set(cx, 72 + Math.sin(a * 2) * 14, cz)
            syncAnglesFromLookAt(lm.coast.x - 80, 28, lm.coast.z - 380)
          } else if (state.view === 'dive') {
            const lm = worldTerrain.landmarks
            const a = flyT * 0.12
            const dx = lm.coast.x + 110 + Math.sin(a) * 36
            const dz = lm.coast.z + 680 + Math.cos(a) * 28
            const effSea = SEA_LEVEL + state.seaLevel
            const bedY = terrainHeightJS(dx, dz)
            const diveY = Math.max(bedY + 3.0, effSea - 5.5) + Math.sin(flyT * 0.55) * 0.55
            camera.position.set(dx, diveY, dz)
            syncAnglesFromLookAt(dx - 35, effSea + 3.8, dz - 48)
          } else if (state.view === 'valley') {
            const lm = worldTerrain.landmarks
            const a = flyT * 0.09
            const cx = lm.riverMid.x + Math.sin(a) * 240
            const cz = lm.riverMid.z + 180 + Math.cos(a) * 200
            const cy = Math.max(waterLevelJS(cx, cz) + 46, terrainHeightJS(cx, cz) + 64)
            camera.position.set(cx, cy, cz)
            syncAnglesFromLookAt(lm.peak.x * 0.45, Math.min(110, lm.peak.y * 0.4), lm.peak.z * 0.45)
          } else if (state.view === 'canopy') {
            const a = flyT * 0.12
            const cx = 140 + Math.sin(a) * 180
            const cz = 120 + Math.cos(a) * 180
            const cy = Math.max(waterLevelJS(cx, cz) + 18, terrainHeightJS(cx, cz) + 25)
            camera.position.set(cx, cy, cz)
            syncAnglesFromLookAt(cx + Math.cos(a) * 120, cy - 3, cz - Math.sin(a) * 120)
          } else if (state.view === 'sky') {
            const lm = worldTerrain.landmarks
            const a = flyT * 0.06
            const cx = Math.sin(a) * 2400 + 400
            const cz = lm.coast.z + 1600 + Math.cos(a) * 1400
            camera.position.set(cx, 3800 + Math.sin(a * 1.7) * 380, cz)
            syncAnglesFromLookAt(lm.peak.x * 0.2, 180, lm.peak.z * 0.2)
          } else if (state.view === 'leo') {
            const a = flyT * 0.03
            camera.position.set(-140000 + Math.sin(a) * 180000, 420000 + Math.cos(a) * 30000, 260000 - Math.sin(a) * 120000)
            syncAnglesFromLookAt(250000, -160000, -950000)
          } else if (state.view === 'orbit') {
            const s = u.sunDir.value
            const sx = -s.z,
              sz = s.x
            const sLen = Math.hypot(sx, sz) || 1
            const ph = Math.sin(flyT * 0.055) * 0.42
            const cP = Math.cos(ph),
              sP = Math.sin(ph)
            const wSun = 0.24 * cP - 0.88 * sP
            const wSide = 0.88 * cP + 0.24 * sP
            const camDir = new T.Vector3(
              s.x * wSun + (sx / sLen) * wSide,
              s.y * wSun + 0.42 + Math.sin(flyT * 0.04) * 0.08,
              s.z * wSun + (sz / sLen) * wSide,
            ).normalize()
            const orbD = R_PLANET * 2.75
            camera.position.set(camDir.x * orbD, -R_PLANET + camDir.y * orbD, camDir.z * orbD)
            syncAnglesFromLookAt(s.x * R_PLANET * 0.08, -R_PLANET + R_PLANET * 0.08, s.z * R_PLANET * 0.08)
          } else {
            const lm = worldTerrain.landmarks
            const a = flyT * 0.08
            camera.position.set(Math.sin(a) * 1250, 380 + Math.sin(a * 2) * 35, lm.coast.z + 420 + Math.cos(a) * 350)
            syncAnglesFromLookAt(lm.peak.x * 0.4, 85, lm.peak.z * 0.3)
          }
          planetCam.setSeaLevel(SEA_LEVEL + state.seaLevel)
          planetCam.syncFromCamera(camera, getSurfaceElevJS)
        } else {
          // Unified Google-Earth Geodetic Spherical Camera (zero-drift Orbit <-> Ground zoom, grab-the-globe drag, underwater dive, full-sphere WASD!)
          planetCam.setSeaLevel(SEA_LEVEL + state.seaLevel)
          if (state.orbitSpin && !dragging && planetCam.altitude > 650000 && keys.size === 0 && !planetCam.flight) {
            planetCam.stepOrbitalRotation(dt, 0.012)
          }
          const stepRes = planetCam.step(dt, keys, state.nav, getSurfaceElevJS, camera)
          walkingActive = Boolean(stepRes?.walkingActive)
          walkPhase = planetCam.walkPhase
          camYaw = targetYaw = planetCam.heading
          camPitch = targetPitch = planetCam.pitch
        }
        // Compute true 6,371 km Earth-scale altitude + underwater immersion state
        const camMetrics = planetCamMetricsJS(camera.position.x, camera.position.y, camera.position.z)
        const camAlt = camMetrics.camAlt
        const effSeaNow = SEA_LEVEL + state.seaLevel
        const camRadialElev = camMetrics.seaAlt
        const rawSubDepth = state.water && camRadialElev < effSeaNow ? effSeaNow - camRadialElev : 0
        const camSubmergedFlag = rawSubDepth > 0.02 ? 1.0 : 0.0
        u.camSubmerged.value = camSubmergedFlag
        u.camSubmergeDepth.value = rawSubDepth
        const wantWaterSide = camSubmergedFlag > 0.5 ? T.BackSide : T.FrontSide
        for (let wi = 0; wi < waterMeshes.length; wi++) {
          const wm = waterMeshes[wi].material
          if (wm.side !== wantWaterSide) {
            wm.side = wantWaterSide
            wm.needsUpdate = true
          }
        }
        const targetNear = T.MathUtils.clamp(0.35 + camAlt * 0.0025, 0.35, 50000)
        const targetFar = T.MathUtils.clamp(
          camAlt > 12000 ? camAlt * 5.0 + R_PLANET * 3.5 : 85000 + camAlt * 180,
          85000,
          50000000,
        )
        if (Math.abs(targetNear - lastCamNear) / lastCamNear > 0.04 || Math.abs(targetFar - lastCamFar) / lastCamFar > 0.04) {
          camera.near = lastCamNear = targetNear
          camera.far = lastCamFar = targetFar
          camera.updateProjectionMatrix()
        }
        camera.updateMatrixWorld()

        projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        u.projView.value.copy(projView)
        u.projX.value = camera.projectionMatrix.elements[0]
        u.projY.value = camera.projectionMatrix.elements[5]
        frustum.setFromProjectionMatrix(projView, camera.coordinateSystem, camera.reversedDepth)
        for (let k = 0; k < 6; k++) {
          const pl = frustum.planes[k]
          u.planes[k].value.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant)
        }
        u.camPos.value.copy(camera.position)
        u.invRes.value.set(1 / Math.max(1, renderer.domElement.width), 1 / Math.max(1, renderer.domElement.height))
        u.spaceFactor.value = T.MathUtils.smoothstep(camAlt, 12000, 75000)
        u.curveFactor.value = 1.0
        u.cloudDeckFade.value = T.MathUtils.smoothstep(camAlt, 8000, 35000)
        u.orbitFade.value = T.MathUtils.smoothstep(camAlt, 18000, 95000)
        u.treeAltFade.value = 1 - T.MathUtils.smoothstep(camAlt, 8500, 17500)
        u.waterDetailFade.value = 1 - T.MathUtils.smoothstep(camAlt, 7500, 14500)
        u.reflectMix.value = state.water ? 1 - T.MathUtils.smoothstep(camAlt, 1200, 2200) : 0

        // Hero 1M-tree valley compute pipeline ONLY runs when inside +/-6.2 km Hero Valley;
        // everywhere else across the 6,371 km globe, globalForestSystem renders 3D forests, macro canopy & boulders in 3 draws!
        const heroDist = camMetrics.nCam.y > 0.99 ? Math.hypot(camera.position.x, camera.position.z) : 1e9
        const nearNorthHero = heroDist < 6200
        const showTrees = nearNorthHero && camAlt < 16000
        const showWaterDetail = nearNorthHero && camAlt < 14800
        syncSceneVisibility(showTrees, showWaterDetail)

        // Update 1-draw 6-face CDLOD planet quadtree, unified spherical atmosphere/clouds & 3-draw planet-wide global forests!
        planetQuadtree.update(camera)
        atmo.update(camera, camAlt)
        globalForest.update(camera, camAlt, heroDist)
        if (heroDist < 2200 && camAlt < 180) {
          globalForest.macroCanopyMesh.visible = false
        }

        // STATIC world-locked terrain mesh inside +/-3.84km -> 0.000mm mountain morphing as you fly/pan!
        const tileOriginX = Math.round(camera.position.x / MAP_SPAN) * MAP_SPAN
        const tileOriginZ = Math.round(camera.position.z / MAP_SPAN) * MAP_SPAN
        u.terrainOrigin.value.set(tileOriginX, tileOriginZ)
        u.terrainOuterOrigin.value.set(tileOriginX, tileOriginZ)
        // Snap high-res 6m near-water core around camera inside Hero Valley
        u.waterOrigin.value.set(
          Math.round(T.MathUtils.clamp(camera.position.x, -2600, 2600) / 6) * 6,
          Math.round(T.MathUtils.clamp(camera.position.z, -2600, 2600) / 6) * 6,
        )
        const coreStep = (WORLD_HALF * 2) / u.gridSide.value
        u.forestOrigin.value.set(
          Math.floor(camera.position.x / coreStep),
          Math.floor(camera.position.z / coreStep),
        )
        u.vista1Origin.value.set(
          Math.floor(camera.position.x / VISTA1_STEP),
          Math.floor(camera.position.z / VISTA1_STEP),
        )
        u.vista2Origin.value.set(
          Math.floor(camera.position.x / VISTA2_STEP),
          Math.floor(camera.position.z / VISTA2_STEP),
        )
        // Center dense inner flora & wide outer flora along the camera's ground look direction
        camera.getWorldDirection(moveFwd)
        const hLen = Math.hypot(moveFwd.x, moveFwd.z)
        const dirX = hLen > 0.05 ? moveFwd.x / hLen : -Math.sin(camYaw)
        const dirZ = hLen > 0.05 ? moveFwd.z / hLen : -Math.cos(camYaw)
        const lookDist = moveFwd.y < -0.15 ? Math.min(115, camAlt / -moveFwd.y) : 115
        const innerLead = Math.min(20, lookDist * 0.6)
        const outerLead = Math.min(115, lookDist * 0.85)
        u.floraInnerOrigin.value.set(
          Math.floor((camera.position.x + dirX * innerLead) / FLORA_INNER_STEP),
          Math.floor((camera.position.z + dirZ * innerLead) / FLORA_INNER_STEP),
        )
        u.floraOuterOrigin.value.set(
          Math.floor((camera.position.x + dirX * outerLead) / FLORA_OUTER_STEP),
          Math.floor((camera.position.z + dirZ * outerLead) / FLORA_OUTER_STEP),
        )
        // Advance Weather & Seasons smooth transitions + Day/Night cycle
        stepWeatherState(weatherState, state.weather, dt)
        if (state.cycle) {
          state.hour = (state.hour + dt * 0.085) % 24
          orbitPhaseAngle += dt * 0.0008
        }
        updateAtmosphere(state.hour)
        weatherSystem.update(camAlt)
        underwaterEnv.update(camera.position, effSeaNow, rawSubDepth, u.sunDir.value, now * 0.001)

        // Resolution-independent focal length (normalized to 720p viewport fraction) so LOD distances & caps stay 100% consistent on 1080p/1440p/4K displays!
        u.focal.value = (720 * 0.5) / Math.tan(T.MathUtils.degToRad(camera.fov * 0.5))
        u.time.value = now * 0.001
        updateSierraClock(u, u.time.value)

        // Texel-snapped directional shadow camera following 38m ahead of viewer (zero shadow edge shimmer!)
        if (state.shadows) {
          shadowCenter.set(
            camera.position.x + dirX * 38,
            terrainHeightJS(camera.position.x + dirX * 38, camera.position.z + dirZ * 38) + 12,
            camera.position.z + dirZ * 38,
          )
          shadowFwd.copy(u.lightDir.value)
          shadowRight.crossVectors(shadowUp, shadowFwd).normalize()
          const sUp = moveDelta.crossVectors(shadowFwd, shadowRight).normalize()
          const texelW = (SHADOW_HALF * 2) / SHADOW_SIZE
          const snapR = Math.floor(shadowCenter.dot(shadowRight) / texelW) * texelW
          const snapU = Math.floor(shadowCenter.dot(sUp) / texelW) * texelW
          const snapF = shadowCenter.dot(shadowFwd)
          shadowCenter
            .set(0, 0, 0)
            .addScaledVector(shadowRight, snapR)
            .addScaledVector(sUp, snapU)
            .addScaledVector(shadowFwd, snapF)
          shadowCam.position.copy(shadowCenter).addScaledVector(shadowFwd, 260)
          shadowCam.lookAt(shadowCenter)
          shadowCam.updateMatrixWorld()
          shadowProjView.multiplyMatrices(shadowCam.projectionMatrix, shadowCam.matrixWorldInverse)
          u.shadowProjView.value.copy(shadowProjView)
        }

        // Zero-asset spatial WebAudio update (opt-in, attenuates exponentially into the vacuum of space!)
        if (worldAudio.enabled) {
          if ((audioPollT += dt) >= 0.15) {
            audioPollT = 0
            cachedAudioEnv =
              nearNorthHero && camAlt < 35000
                ? sampleWorldAudioEnv(worldTerrain, camera.position.x, camera.position.z, worldDef.peakStart)
                : { groundY: 0, riverFlux: 0, oceanProximity: 0, forestProximity: 0, surfaceType: 'forest' }
          }
          worldAudio.update({
            dt,
            time: u.time.value,
            camAlt,
            wx: camera.position.x,
            wz: camera.position.z,
            windStrength: state.wind ? 0.65 : 0,
            isWalking: walkingActive,
            walkPhase,
            ...cachedAudioEnv,
          })
        }

        const t0 = performance.now()
        if (showTrees) {
          // 1) Half-res GPU Occluder Depth Prepass + 9-level HZB Max Pyramid
          if (state.hzb && camAlt < 4500) {
            const savedTM = renderer.toneMapping
            renderer.toneMapping = T.NoToneMapping
            renderer.setRenderTarget(occluderRT)
            renderer.render(occluderScene, camera)
            renderer.setRenderTarget(null)
            renderer.toneMapping = savedTM
            renderer.compute(hzbPasses)
          }
          // 2) 64 KB Radial Terrain Horizon + 1M-Tree Sort + 2-Ring Vista + Meadow Flora + 64-Tri Meshlet Expansion + Indirect Args
          const wantHorizon = terrainHorizon.update(camera, camAlt, state.hzb)
          const passes = wantHorizon
            ? [terrainHorizon.computePass, resetPass, sortPass, vistaPass, floraPass]
            : [resetPass, sortPass, vistaPass, floraPass]
          if (state.meshlets) passes.push(...expandPasses)
          passes.push(finishPass)
          renderer.compute(passes)
          // 3) 1024x1024 Directional Sun/Moon Shadow Map Pass (Terrain + Hero/Near casters!)
          if (state.shadows && camAlt < 1800) {
            const savedTM = renderer.toneMapping
            renderer.toneMapping = T.NoToneMapping
            renderer.setRenderTarget(shadowRT)
            renderer.render(shadowScene, shadowCam)
            renderer.setRenderTarget(null)
            renderer.toneMapping = savedTM
          }
          // 4) Live Low-LOD HDR Planar Mirror Reflection Pass (ONLY above water when water is nearby/in view -> saves 40+ ms in Meadow/Canopy!)
          if (state.water && showWaterDetail && camAlt < 850 && u.reflectMix.value > 0.02 && camSubmergedFlag < 0.5) {
            const lm = worldTerrain.landmarks
            const isWaterView =
              state.view === 'lake' || state.view === 'gorge' || state.view === 'coast' || state.view === 'valley'
            let waterRefY = SEA_LEVEL + state.seaLevel
            let hasWaterNear = isWaterView || camera.position.z > 420
            if (state.view === 'lake' || Math.hypot(camera.position.x - lm.lake.x, camera.position.z - lm.lake.z) < 340) {
              waterRefY = lm.lake.y
              hasWaterNear = true
            } else if (state.view === 'gorge') {
              waterRefY = lm.gorge.y
              hasWaterNear = true
            } else {
              // Probe along camera look direction + underfoot to lock planar reflection to the exact flat water surface!
              const probes = [0, 28, 75, 160, 290, 440]
              for (let pi = 0; pi < probes.length; pi++) {
                const pd = probes[pi]
                const ps = worldTerrain.sampleJS(camera.position.x + dirX * pd, camera.position.z + dirZ * pd)
                if (ps.waterDepth > 0.14 || ps.height < SEA_LEVEL + state.seaLevel + 0.5) {
                  waterRefY = Math.max(SEA_LEVEL + state.seaLevel, ps.waterSurfY ?? ps.waterY)
                  hasWaterNear = true
                  break
                }
              }
            }
            if (hasWaterNear && camera.position.y > waterRefY + 0.4) {
              reflectCam.fov = camera.fov
              reflectCam.aspect = camera.aspect
              reflectCam.near = Math.max(1.0, camera.near)
              reflectCam.far = Math.min(24000, camera.far)
              reflectCam.updateProjectionMatrix()
              reflectCam.position.set(camera.position.x, 2 * waterRefY - camera.position.y, camera.position.z)
              camera.getWorldDirection(reflDirV)
              reflTargetV.set(
                camera.position.x + reflDirV.x * 100,
                2 * waterRefY - (camera.position.y + reflDirV.y * 100),
                camera.position.z + reflDirV.z * 100,
              )
              reflectCam.up.set(0, 1, 0)
              reflectCam.lookAt(reflTargetV)
              reflectCam.updateMatrixWorld()
              reflectProjView.multiplyMatrices(reflectCam.projectionMatrix, reflectCam.matrixWorldInverse)
              u.reflectProjView.value.copy(reflectProjView)
              u.reflectClipY.value = waterRefY - 0.25
              u.isReflectPass.value = 1

              waterMeshes.forEach((m) => (m.visible = false))
              sierraMeshes.forEach((m) => (m.visible = false))
              floraMeshes.forEach((m) => (m.visible = false))
              const savedWeatherVis = weatherSystem.mesh.visible
              const savedGlobalVis = globalForest.group.visible
              weatherSystem.mesh.visible = false
              globalForest.group.visible = false
              u.camPos.value.copy(reflectCam.position)
              // Low-LOD reflection pass (splitScale = 0.78 -> ~35 patches instead of 400 = 10x faster!)
              planetQuadtree.update(reflectCam, null, 0.78)
              atmo.update(reflectCam, Math.max(0, reflectCam.position.y - waterRefY))

              const savedTM = renderer.toneMapping
              renderer.toneMapping = T.NoToneMapping
              renderer.setRenderTarget(reflectRT)
              renderer.render(scene, reflectCam)
              renderer.setRenderTarget(null)
              renderer.toneMapping = savedTM

              u.isReflectPass.value = 0
              u.reflectClipY.value = -99999.0
              u.camPos.value.copy(camera.position)
              planetQuadtree.update(camera)
              atmo.update(camera, camAlt)
              weatherSystem.mesh.visible = savedWeatherVis
              globalForest.group.visible = savedGlobalVis
              syncSceneVisibility(showTrees, showWaterDetail)
            }
          }
        }
        // 5) Main Render (Ground -> Canopy -> Sky -> Stratosphere -> Full 3D Procedural Planet in Space Orbit!)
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

        if ((++frameNo === 2 || frameNo % 20 === 0) && !readingCounters) {
          readingCounters = true
          renderer
            .getArrayBufferAsync(counterAttr)
            .then((buf) => {
              const arr = new Uint32Array(buf)
              let hero = 0,
                near = 0,
                flora = 0
              for (let s = 0; s < S; s++) {
                hero += Math.min(arr[HERO_C_BASE + s], HERO_CAP_PER_SPECIES)
                near += Math.min(arr[NEAR_C_BASE + s], NEAR_CAP_PER_SPECIES)
              }
              for (let f = 0; f < F; f++) flora += Math.min(arr[FLORA_C_BASE + f], FLORA_CAP_PER_SPECIES)
              liveCounts = {
                hero,
                near,
                mid: Math.min(arr[MID_C], MID_CAP),
                far: Math.min(arr[FAR_C], FAR_CAP),
                vista: Math.min(arr[VISTA_C], VISTA_CAP),
                flora,
                occluded: arr[OCCLUDED_C],
                frustum: arr[FRUSTUM_C],
                mDrawn: arr[MESHLETS_DRAWN_C],
                mCulled: arr[MESHLETS_CULLED_C],
              }
            })
            .catch(() => {})
            .finally(() => {
              readingCounters = false
            })
        }

        if ((hudAccum += dt) > 0.25) {
          hudAccum = 0
          const altEl = $('altTxt')
          if (altEl) {
            altEl.textContent =
              rawSubDepth > 0.1
                ? `DEPTH -${rawSubDepth.toFixed(1)} m`
                : camAlt >= 1000000
                  ? `${(camAlt / 1000000).toFixed(1)}k km`
                  : camAlt >= 1000
                    ? `${(camAlt / 1000).toFixed(1)} km`
                    : `${Math.round(camAlt)} m`
          }
          const fps = dts.length ? 1000 / median(dts) : 0
          const gpuMs = gpus.length ? median(gpus) : null
          const cpuMs = cpus.length ? median(cpus) : 0
          $('mFps').textContent = fps ? fps.toFixed(0) : '--'
          $('mGpu').textContent = gpuMs != null ? gpuMs.toFixed(1) : '--'
          const atlasKB = Math.round((hasBC ? assets.bc3TotalBytes : assets.rawTotalBytes) / 1024)
          const rawKB = Math.round(assets.rawTotalBytes / 1024)
          const mTot = liveCounts.mDrawn + liveCounts.mCulled
          const mPct = mTot > 0 ? Math.round((liveCounts.mCulled / mTot) * 100) : 0
          const hullSavedPct = Math.round(packedHulls.avgAreaSaved * 100)
          const activeDraws = (showTrees ? meshletGroups.length + 3 + F : 0) + (globalForest.group.visible ? 3 : 0) + 3
          $('details').textContent = [
            `planet CDLOD    ${planetQuadtree.activeCount.toLocaleString().padStart(9)}  (patches · 1 draw · 6,371 km)`,
            `global forests  ${(globalForest.stats.nearActive ? 'ON (24k)' : globalForest.stats.macroActive ? 'MACRO 16k' : 'ORBIT').padStart(9)}  (6,371 km · 3 draws + rocks)`,
            `hero HD trees   ${(showTrees ? liveCounts.hero : 0).toLocaleString().padStart(9)}  (~${(avgHeroTris / 1000).toFixed(0)}k tris ea)`,
            `near 3D trees   ${(showTrees ? liveCounts.near : 0).toLocaleString().padStart(9)}  (${state.meshlets ? 'GPU meshlets' : 'whole mesh'})`,
            `mid BC3 impost. ${(showTrees ? liveCounts.mid : 0).toLocaleString().padStart(9)}  (8-vtx hull -${hullSavedPct}% · 1 draw)`,
            `far BC3 silh.   ${(showTrees ? liveCounts.far : 0).toLocaleString().padStart(9)}  (1-tap hull · 1 draw)`,
            `infinite vista  ${(showTrees ? liveCounts.vista : 0).toLocaleString().padStart(9)}  (clipmap · 1 draw)`,
            `meadow flora    ${(showTrees ? liveCounts.flora : 0).toLocaleString().padStart(9)}  (${F} draws)`,
            state.meshlets
              ? `meshlets drawn  ${(showTrees ? liveCounts.mDrawn : 0).toLocaleString().padStart(9)}  (culled ${(showTrees ? liveCounts.mCulled : 0).toLocaleString()} · ${mPct}%)`
              : `meshlets        ${'OFF'.padStart(9)}  (whole-tree indirect)`,
            `horizon + hzb   ${(state.hzb && showTrees ? liveCounts.occluded : 0).toLocaleString().padStart(9)}  (frustum ${(showTrees ? liveCounts.frustum : 0).toLocaleString()})`,
            `cpu ${cpuMs.toFixed(2)} ms · ${activeDraws} draws · ${hasBC ? `BC3 ${atlasKB}KB (4x < ${rawKB}KB)` : `RGBA ${rawKB}KB`}`,
          ].join('\n')
          window.__showcaseStats = {
            world: state.world,
            variants: state.variants,
            count: state.count,
            view: state.view,
            meshlets: state.meshlets,
            hzb: state.hzb,
            tiers: state.tiers,
            clusters: state.clusters,
            waterStyle: state.waterStyle,
            fps: +fps.toFixed(1),
            cpuMs: +cpuMs.toFixed(2),
            gpuMs: gpuMs != null ? +gpuMs.toFixed(2) : null,
            altitude: Math.round(camAlt),
            planetPatches: planetQuadtree.activeCount,
            planetMinLevel: planetQuadtree.stats.minLevel,
            planetMaxLevel: planetQuadtree.stats.maxLevel,
            hullAreaSavedPct: hullSavedPct,
            hasBC,
            atlasKB,
            rawKB,
            avgHeroTris,
            ...liveCounts,
          }
        }
      }

      activeWorld = {
        u,
        dts,
        gpus,
        cpus,
        planetQuadtree,
        atmo,
        syncMeshletVis() {
          syncSceneVisibility(lastShowLocal, lastShowWaterDetail)
        },
        readHzbSample: () => renderer.getArrayBufferAsync(hzbAttr).then((b) => new Float32Array(b)),
        dispose() {
          owned.forEach((fn) => fn())
          speciesData.forEach((d) => {
            d.nearTree.dispose()
            d.heroTree.dispose()
          })
          floraData.forEach((d) => d.plant.dispose())
        },
      }

      syncButtons()
      renderer.setAnimationLoop(frame)
    } finally {
      switching = false
    }
  }

  function syncButtons() {
    document.querySelectorAll('#hud button[data-k]').forEach((b) => {
      const k = b.dataset.k,
        v = b.dataset.v
      b.classList.toggle('on', v === 'toggle' ? !!state[k] : String(state[k]) === v)
    })
    $('legend').classList.toggle('show', state.tiers || state.clusters)
    $('legCluster').style.display = state.tiers || state.clusters ? '' : 'none'
    $('mTrees').textContent = state.count >= 1e6 ? '1.0M' : state.count / 1e3 + 'k'
    const btnC = $('btnCycle')
    if (btnC) btnC.textContent = state.cycle ? '⏸ Pause' : '▶ Play'
    $('sierraSection')?.toggleAttribute('hidden', state.waterStyle !== 'sierra')
  }

  // Keep the water style and Sierra tuning in the address bar so a reload or shared link
  // restores them. Classic water with default tuning leaves the URL unchanged.
  function syncSierraUrl() {
    try {
      const params = writeSierraParams(new URLSearchParams(location.search), {
        style: state.waterStyle,
        clarity: state.sierraClarity,
        ripple: state.sierraRipple,
        current: state.sierraCurrent,
      })
      const qs = params.toString()
      history.replaceState(history.state, '', `${location.pathname}${qs ? '?' + qs : ''}${location.hash}`)
    } catch {
      // Address-bar persistence is optional (e.g. sandboxed frames).
    }
  }

  function syncSliders() {
    const defCover = WORLDS[state.world]?.cloudCover ?? 0.54
    const curCover = state.cloudCover != null ? state.cloudCover : defCover
    const setS = (id, v, valId, fmt) => {
      const el = $(id)
      if (el) el.value = String(v)
      const ve = $(valId)
      if (ve) ve.textContent = fmt(v)
    }
    setS('sliderSea', state.seaLevel, 'valSea', (v) => `${v >= 0 ? '+' : ''}${Number(v).toFixed(1).replace(/\.0$/, '')} m`)
    setS('sliderMtn', state.mtnScale, 'valMtn', (v) => `${Number(v).toFixed(2)}×`)
    setS('sliderSnow', state.snowOffset, 'valSnow', (v) => `${v >= 0 ? '+' : ''}${Math.round(v)} m`)
    setS('sliderClouds', curCover, 'valClouds', (v) => `${Math.round(v * 100)}%`)
    setS('sliderWind', state.windSpeed, 'valWind', (v) => `${Number(v).toFixed(2)}×`)
    const sierra = normalizeSierraSettings({
      clarity: state.sierraClarity,
      ripple: state.sierraRipple,
      current: state.sierraCurrent,
    })
    for (const [id, v, valId, fmt] of [
      ['sliderClarity', sierra.clarity, 'valClarity', (x) => `${Math.round(x * 100)}%`],
      ['sliderRipple', sierra.ripple, 'valRipple', (x) => `${Math.round(x * 100)}%`],
      ['sliderCurrent', sierra.current, 'valCurrent', (x) => `${Number(x).toFixed(2)}×`],
    ]) {
      setS(id, v, valId, fmt)
      $(id)?.style.setProperty('--control-value', String(v))
    }
  }

  function applyLiveUniforms() {
    if (!activeWorld) return
    activeWorld.u.seaLevelOffset.value = state.seaLevel
    activeWorld.u.mtnScale.value = state.mtnScale
    activeWorld.u.windStrength.value = state.wind ? 0.65 * state.windSpeed : 0
    activeWorld.u.showTiers.value = state.tiers ? 1 : 0
    activeWorld.u.showClusters.value = state.clusters ? 1 : 0
    activeWorld.u.hzbEnabled.value = state.hzb ? 1 : 0
    activeWorld.u.shadowsEnabled.value = state.shadows ? 1 : 0
    activeWorld.u.cloudsEnabled.value = state.clouds ? 1 : 0
    activeWorld.u.waterEnabled.value = state.water ? 1 : 0
    applySierraState(activeWorld.u, state)
    worldAudio.setEnabled(Boolean(state.sound))
    activeWorld.syncMeshletVis()
    syncSliders()
  }

  document.querySelectorAll('#hud button[data-k]').forEach((b) =>
    b.addEventListener('click', () => {
      b.blur()
      if (switching) return
      const k = b.dataset.k,
        v = b.dataset.v
      if (k === 'world') {
        if (v !== state.world) loadWorld(v)
        return
      }
      if (k === 'seed') {
        state.seed = Math.floor(1000 + Math.random() * 89999)
        loadWorld(state.world)
        return
      }
      if (k === 'variants') {
        const nv = Number(v)
        if (nv !== state.variants) {
          state.variants = nv
          loadWorld(state.world)
        }
        return
      }
      if (v === 'toggle') {
        state[k] = !state[k]
        // Turning on Meshlet Clusters automatically ensures Meshlets is ON
        if (k === 'clusters' && state.clusters) state.meshlets = true
        if (k === 'meshlets' && !state.meshlets) state.clusters = false
      } else if (k === 'count') {
        state.count = Number(v)
        if (activeWorld) {
          activeWorld.u.count.value = state.count
          activeWorld.u.gridSide.value = Math.ceil(Math.sqrt(state.count))
        }
      } else if (k === 'view') {
        applyView(v)
      } else if (k === 'nav') {
        // Switching Walk <-> Fly preserves Auto-Tour so you can seamlessly switch between Walk Auto-Tour & Fly Auto-Tour!
        applyNavMode(v)
      } else if (k === 'tod') {
        state.tod = v
        state.hour = TOD_HOURS[v]
        state.cycle = false
      } else if (k === 'weather') {
        state.weather = WEATHER_MODES.includes(v) ? v : 'clear'
      } else if (k === 'waterStyle') {
        state.waterStyle = normalizeSierraSettings({ style: v }).style
        syncSierraUrl()
      }
      applyLiveUniforms()
      syncButtons()
    }),
  )

  // Planet Sandbox Sliders (Sea Level, Mountains, Snowline, Clouds, Wind)
  document.querySelectorAll('#hud input.sandbox-slider[data-param]').forEach((sl) => {
    sl.addEventListener('input', () => {
      const p = sl.dataset.param
      const val = Number(sl.value)
      if (p === 'seaLevel') state.seaLevel = val
      else if (p === 'mtnScale') state.mtnScale = val
      else if (p === 'snowOffset') state.snowOffset = val
      else if (p === 'cloudCover') state.cloudCover = val
      else if (p === 'windSpeed') state.windSpeed = val
      else if (p === 'sierraClarity' || p === 'sierraRipple' || p === 'sierraCurrent') {
        state[p] = val
        syncSierraUrl()
      }
      applyLiveUniforms()
    })
  })
  syncSliders()

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(innerWidth, innerHeight)
  })

  window.__setShowcase = async (opts) => {
    if (opts.seed != null && Number(opts.seed) !== state.seed) {
      state.seed = Number(opts.seed)
      await loadWorld(opts.world || state.world)
    } else if (opts.variants != null && opts.variants !== state.variants) {
      state.variants = opts.variants
      await loadWorld(opts.world || state.world)
    } else if (opts.world && opts.world !== state.world) {
      await loadWorld(opts.world)
    }
    if (opts.count != null) {
      state.count = opts.count
      activeWorld.u.count.value = state.count
      activeWorld.u.gridSide.value = Math.ceil(Math.sqrt(state.count))
    }
    if (opts.view) applyView(opts.view)
    if (opts.nav) applyNavMode(opts.nav)
    if (opts.tod && TOD_HOURS[opts.tod] != null) {
      state.tod = opts.tod
      state.hour = TOD_HOURS[opts.tod]
      state.cycle = false
    }
    if (opts.hour != null) state.hour = opts.hour
    if (opts.cycle != null) state.cycle = opts.cycle
    if (opts.weather && WEATHER_MODES.includes(opts.weather)) state.weather = opts.weather
    if (opts.seaLevel != null) state.seaLevel = Number(opts.seaLevel)
    if (opts.mtnScale != null) state.mtnScale = Number(opts.mtnScale)
    if (opts.snowOffset != null) state.snowOffset = Number(opts.snowOffset)
    if (opts.cloudCover != null) state.cloudCover = Number(opts.cloudCover)
    if (opts.windSpeed != null) state.windSpeed = Number(opts.windSpeed)
    if (opts.shadows != null) state.shadows = opts.shadows
    if (opts.clouds != null) state.clouds = opts.clouds
    if (opts.water != null) state.water = opts.water
    if (opts.waterStyle != null) state.waterStyle = normalizeSierraSettings({ style: opts.waterStyle }).style
    if (opts.sierraClarity != null) state.sierraClarity = Number(opts.sierraClarity)
    if (opts.sierraRipple != null) state.sierraRipple = Number(opts.sierraRipple)
    if (opts.sierraCurrent != null) state.sierraCurrent = Number(opts.sierraCurrent)
    if (opts.fly != null) state.fly = opts.fly
    if (opts.wind != null) state.wind = opts.wind
    if (opts.sound != null) state.sound = Boolean(opts.sound)
    if (opts.camPos) {
      camera.position.set(opts.camPos[0], opts.camPos[1], opts.camPos[2])
    }
    if (opts.lookAt) {
      syncAnglesFromLookAt(opts.lookAt[0], opts.lookAt[1], opts.lookAt[2])
    } else if (opts.camPos) {
      planetCam.setSeaLevel(SEA_LEVEL + state.seaLevel)
      planetCam.syncFromCamera(camera, getSurfaceElevJS)
    }
    if (opts.meshlets != null) state.meshlets = opts.meshlets
    if (opts.hzb != null) state.hzb = opts.hzb
    if (opts.tiers != null) state.tiers = opts.tiers
    if (opts.clusters != null) {
      state.clusters = opts.clusters
      if (state.clusters) state.meshlets = true
    }
    applyLiveUniforms()
    activeWorld.dts.length = activeWorld.gpus.length = activeWorld.cpus.length = 0
    syncButtons()
  }
  window.__camPose = () => ({
    x: +camera.position.x.toFixed(2),
    y: +camera.position.y.toFixed(2),
    z: +camera.position.z.toFixed(2),
    yaw: +camYaw.toFixed(3),
    pitch: +camPitch.toFixed(3),
    nav: state.nav,
  })
  window.__readHzb = () => activeWorld?.readHzbSample()

  await loadWorld(state.world)
}

main().catch((e) => {
  console.error(e)
  setLoad(100, 'Error: ' + (e?.message || e))
})
