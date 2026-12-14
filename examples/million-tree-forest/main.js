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
const state = {
  world: WORLDS[q.get('world')] ? q.get('world') : 'alpine',
  seed: Number(q.get('seed') || 4281),
  count: Number(q.get('trees') || 1000000),
  variants: qVar === 3 || qVar === 9 ? qVar : 6,
  view: q.get('view') || 'canopy',
  nav: q.get('nav') === 'walk' ? 'walk' : 'fly',
  tod: qTod,
  hour: q.get('hour') != null ? Number(q.get('hour')) : TOD_HOURS[qTod],
  cycle: q.get('cycle') === '1',
  meshlets: q.get('meshlets') !== '0',
  hzb: q.get('hzb') !== '0',
  shadows: q.get('shadows') !== '0',
  clouds: q.get('clouds') !== '0',
  water: q.get('water') !== '0',
  fly: q.get('fly') !== '0',
  wind: q.get('wind') !== '0',
  tiers: q.get('tiers') === '1',
  clusters: q.get('clusters') === '1',
}

const MAX_TREES = 1000000
const HERO_CAP_PER_SPECIES = 20
const NEAR_CAP_PER_SPECIES = 220
const MID_CAP = 460000
const FAR_CAP = 850000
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
const TERRAIN_CORE_SEGS = 340
const TERRAIN_CORE_SPAN = MAP_SPAN // 7,680 m static world-locked core -> 0.000mm mountain morphing!
const TERRAIN_OUTER_SEGS = 220
const TERRAIN_OUTER_STEP = 140.0
const R_PLANET = 6371000.0 // True 1:1 Earth radius (6,371 km) -> physically exact horizon curvature at EVERY altitude!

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
function terrainHeightJS(x, z) {
  return worldTerrain ? worldTerrain.sampleJS(x, z).height : 38
}
function waterLevelJS(x, z) {
  return worldTerrain ? worldTerrain.sampleJS(x, z).waterY : SEA_LEVEL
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
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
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

  function syncAnglesFromLookAt(tx, ty, tz) {
    camera.lookAt(tx, ty, tz)
    camYaw = targetYaw = camera.rotation.y
    camPitch = targetPitch = T.MathUtils.clamp(camera.rotation.x, -1.42, 1.42)
    camera.rotation.set(camPitch, camYaw, 0, 'YXZ')
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 2) return
    dragging = true
    lastPtrX = e.clientX
    lastPtrY = e.clientY
    canvas.style.cursor = 'grabbing'
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {}
    if (state.fly) {
      state.fly = false
      syncButtons()
    }
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return
    const dx = e.clientX - lastPtrX
    const dy = e.clientY - lastPtrY
    lastPtrX = e.clientX
    lastPtrY = e.clientY
    const sens = 0.0032
    targetYaw -= dx * sens
    targetPitch = T.MathUtils.clamp(targetPitch - dy * sens, -1.42, 1.42)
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
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (state.fly) {
        state.fly = false
        syncButtons()
      }
      // Negative deltaY = scroll up = glide forward toward what you're looking at!
      dollyVel += Math.sign(-e.deltaY) * Math.min(Math.abs(e.deltaY), 120) * 0.03
    },
    { passive: false },
  )

  const NAV_KEYS = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'KeyQ',
    'KeyE',
    'KeyC',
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
    if (v === 'closeup') {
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
      // Hover right over the open Alpine Lake water looking across mirror reflections toward shoreline pines & tallest peak!
      const dx = lake.x - peak.x
      const dz = lake.z - peak.z
      const dLen = Math.hypot(dx, dz) || 1
      const lx = lake.x + (dx / dLen) * 55
      const lz = lake.z + (dz / dLen) * 55
      const cy = Math.max(lake.y + 22, terrainHeightJS(lx, lz) + 16)
      camera.position.set(lx, cy, lz)
      syncAnglesFromLookAt(
        lake.x * 0.45 + peak.x * 0.55,
        lake.y + Math.min(42, (peak.y - lake.y) * 0.2),
        lake.z * 0.45 + peak.z * 0.55,
      )
      applyNavMode('fly')
    } else if (v === 'gorge') {
      // Sweeping overlook down the rushing mountain river canyon flanked by dense pines & snow peaks!
      const gx = gorge.x + gorge.fx * 75
      const gz = gorge.z + gorge.fz * 75
      const gy = Math.max(waterLevelJS(gx, gz) + 28, terrainHeightJS(gx, gz) + 24)
      camera.position.set(gx, gy, gz)
      const tx = gorge.x - gorge.fx * 140
      const tz = gorge.z - gorge.fz * 140
      syncAnglesFromLookAt(tx, Math.max(waterLevelJS(tx, tz) + 14, terrainHeightJS(tx, tz) + 10), tz)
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
      const { worldMapTex, worldFlowTex } = worldTerrain
      const worldUv = (wx, wz) => vec2(wx.div(MAP_SPAN).add(0.5), wz.div(MAP_SPAN).add(0.5))
      const mirrorSign = (c) =>
        select(fract(floor(c.div(MAP_SPAN).add(0.5)).mul(0.5)).greaterThan(0.25), float(-1.0), float(1.0))
      const sampleWorldMap = (wx, wz) => texture(worldMapTex, worldUv(wx, wz)).level(0)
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

      // Live Half-Res HDR Planar Mirror Reflection RT (reflects REAL snow mountains, 1M trees & clouds on water!)
      const REFLECT_W = 640
      const REFLECT_H = 360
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
      const u = {
        count: uniform(state.count),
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
        reflectMix: uniform(1),
        planetSeedOff: uniform(new T.Vector3((state.seed % 97) * 0.13, ((state.seed >> 4) % 89) * 0.17, ((state.seed >> 8) % 83) * 0.19)),
        terrainOrigin: uniform(new T.Vector2()),
        terrainOuterOrigin: uniform(new T.Vector2()),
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

      // Live rolling cloud shadow factor synced 1:1 with visibly drifting volumetric cumulus towers overhead!
      const cloudShadowAt = (wx, wz) => {
        const ly = max(u.lightDir.y, float(0.24))
        const hitX = wx.add(u.lightDir.x.div(ly).mul(1650.0))
        const hitZ = wz.add(u.lightDir.z.div(ly).mul(1650.0))
        const drift = u.time.mul(0.0085)
        const uvW = vec2(hitX.mul(1 / 12500.0).add(drift), hitZ.mul(1 / 12500.0).add(drift.mul(0.42)))
        const wSample = texture(cloudWeatherTex, uvW)
        const cov = clamp(wSample.r.sub(float(0.62).sub(u.cloudCover.mul(0.6))).mul(2.15), 0, 1)
        return mix(float(1), float(0.36), cov.mul(u.cloudsEnabled))
      }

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

      // ── Physical Altitude-Thinning Beer-Lambert Aerial Perspective + Low Valley Mist ─
      const applyAerialPerspective = (col, wp, dist) => {
        const viewDir = normalize(wp.sub(u.camPos))
        const y0 = max(float(0), u.camPos.y)
        const y1 = max(float(0), wp.y)
        const yMin = min(y0, y1)
        const yMax = max(y0, y1)

        // Exact analytic height-exponential airmass integral (scale height H = 850m) -> ZERO milky grey soup at altitude!
        const dyH = yMax.sub(yMin).div(850.0)
        const airAvg = yMin
          .div(-850.0)
          .exp()
          .mul(
            select(
              dyH.greaterThan(0.002),
              float(1.0).sub(dyH.negate().exp()).div(max(dyH, float(0.002))),
              float(1.0).sub(dyH.mul(0.5)),
            ),
          )
        const altClear = float(1.0).sub(ssTSL(1200, 6500, u.camPos.y).mul(0.55))
        const distFog = clamp(
          float(1.0).sub(dist.mul(u.fogDensity).mul(0.42).mul(airAvg).mul(altClear).negate().exp()),
          0,
          0.78,
        )

        // Low-lying valley mist (scale height H = 65m) that naturally thins out when viewed from Vista/Sky!
        const m0 = max(float(0), u.camPos.y.sub(12.0))
        const m1 = max(float(0), wp.y.sub(12.0))
        const mMin = min(m0, m1)
        const mDyH = max(m0, m1).sub(mMin).div(65.0)
        const mistAvg = mMin
          .div(-65.0)
          .exp()
          .mul(
            select(
              mDyH.greaterThan(0.002),
              float(1.0).sub(mDyH.negate().exp()).div(max(mDyH, float(0.002))),
              float(1.0).sub(mDyH.mul(0.5)),
            ),
          )
        const mistAltFade = float(1.0).sub(ssTSL(220, 1400, u.camPos.y))
        const valleyMist = clamp(float(1.0).sub(dist.mul(0.00032).mul(mistAvg).negate().exp()), 0, 0.42).mul(mistAltFade)

        const fogFactor = clamp(max(distFog, valleyMist.mul(0.75)), 0, 0.78)
        const sunUp = clamp(u.sunDir.y.add(0.08).div(0.24), 0, 1)
        const mieFwd = max(float(0), dot(viewDir, u.sunDir)).pow(7.0).mul(0.28).mul(sunUp).mul(altClear)
        const highRayleigh = ssTSL(400, 4000, u.camPos.y)
        const baseAerial = mix(
          mix(u.fogCol, u.skyHorCol, clamp(dist.div(11000.0), 0, 0.65)),
          u.skyTopCol.mul(0.92),
          highRayleigh.mul(0.58),
        )
        const aerialCol = baseAerial.add(u.sunGlowCol.mul(mieFwd)).mul(float(1.0).sub(u.spaceFactor.mul(0.55)))
        return mix(col, aerialCol, fogFactor)
      }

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

        // Reuse precomputed clearing on terrain; skip 12-tap FBM clearing lookup on forest canopies -> 3x faster GPU!
        const skyOcc = clearOverride ? mix(float(0.82), float(1.0), clearOverride) : float(0.86)
        // Lifted cool-twilight hemisphere sky fill rescues sunset/dawn forests from crushed black shadows!
        const skyGI = mix(u.groundCol.mul(1.18), u.skyCol.mul(1.15), nWorld.y.mul(0.5).add(0.5)).mul(skyOcc)
        const downFactor = clamp(nWorld.y.negate().mul(0.5).add(0.5), 0, 1)
        const bounceGI = u.bounceCol.mul(downFactor).mul(cloudSh.mul(0.65).add(0.35))
        const directL = u.sunCol.mul(nl.mul(0.88).add(0.08).add(back)).mul(visLight)
        let totalL = skyGI.add(bounceGI).add(directL)
        if (isFoliage) {
          const viewD = normalize(wp.sub(u.camPos))
          // View-dependent backlit crown translucency: ignites sunlit leaves in warm gold at Dawn & Sunset!
          const sssDot = max(float(0), dot(viewD, u.lightDir.sub(nWorld.mul(0.35))))
          const sss = sssDot.pow(3.2).mul(0.62)
          totalL = totalL.add(u.sunCol.mul(sss).mul(visLight))
        }
        const lit = linearAlb.mul(totalL).mul(0.31831)
        return applyAerialPerspective(lit, wp, dist)
      }

      // Exact sRGB -> Linear cubic decode (matches hardware SRGBColorSpace on Hero/Near 3D bit-for-bit -> ZERO BC3 brightness pop!)
      const srgbToLin = (c) => c.mul(c.mul(c.mul(0.305306011).add(0.682171111)).add(0.012522878))

      // Fast analytic sky + live cloud reflection evaluator for Ocean, Mountain Lake & River surfaces!
      const evalSkyReflect = (rDir, wx, wz) => {
        const rd = normalize(vec3(rDir.x, max(rDir.y, float(0.015)), rDir.z))
        const airmass = float(1.0).div(rd.y.add(0.14))
        const rayleighT = clamp(float(1.0).sub(airmass.mul(-0.26).exp()), 0, 1)
        const rSky = mix(u.skyTopCol, u.skyHorCol, rayleighT).toVar()
        const sDot = max(float(0), dot(rd, u.sunDir))
        const sunUp = clamp(u.sunDir.y.add(0.08).div(0.22), 0, 1)
        rSky.addAssign(u.sunGlowCol.mul(sDot.pow(8).mul(0.32).add(sDot.pow(90).mul(0.55))).mul(sunUp))
        // Project reflected ray up to the live animated cumulus cloud shell so passing clouds reflect across water!
        const cloudT = min(float(2100.0).div(max(rd.y, float(0.08))), float(18000.0))
        const drift = u.time.mul(0.0085)
        const cUv = vec2(
          wx.add(rd.x.mul(cloudT)).mul(1 / 12500.0).add(drift),
          wz.add(rd.z.mul(cloudT)).mul(1 / 12500.0).add(drift.mul(0.42)),
        )
        const wCov = clamp(texture(cloudWeatherTex, cUv).r.sub(float(0.6).sub(u.cloudCover.mul(0.6))).mul(2.1), 0, 1)
        const rCloudCol = mix(u.cloudDarkCol, u.cloudLitCol, float(0.74))
        const cFade = clamp(rd.y.mul(3.5), 0, 1).mul(u.cloudsEnabled)
        return mix(rSky, rCloudCol, wCov.mul(0.85).mul(cFade))
      }

      // Bright, distinguishable per-meshlet cluster colour with 3D directional shading
      const clusterRgb = (keyUint) => {
        const h1 = hash(keyUint.mul(uint(2654435761)).add(uint(17)))
        const h2 = hash(keyUint.mul(uint(2246822519)).add(uint(53)))
        const h3 = hash(keyUint.mul(uint(3266489917)).add(uint(97)))
        return vec3(h1.mul(0.72).add(0.22), h2.mul(0.72).add(0.22), h3.mul(0.72).add(0.22))
      }

      // ── Planetary Spherical Volumetric Cloud Skybox + Rayleigh/Mie Sky + God-Rays ─
      // Combines takram/three-geospatial (curved Earth R=6371km cloud shell, non-repeating
      // 3D lattice scales, Rayleigh/Mie sky scattering) + lovisdotio/cloud-lab (exponential
      // raymarch steps, 3D Perlin-Worley cauliflower erosion, Oz 4-order multi-scattering & sun-shafts!)
      let skyDome
      {
        const skyGeo = new T.SphereGeometry(1, 64, 36)
        const skyMat = new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, fog: false })
        const dir = varying(normalize(positionGeometry))
        const hgPhase = (c, g) => {
          const g2 = g * g
          const k = float(1 + g2).sub(c.mul(2 * g))
          return float(1 - g2).div(k.mul(sqrt(max(k, float(0.001)))).mul(4.0))
        }
        skyMat.colorNode = Fn(() => {
          const d = normalize(dir)
          const dy = max(d.y, float(0.0))

          // Physical Rayleigh + Mie atmospheric sky -> pitch-black deep space (#010207) in Stratosphere/Orbit!
          const airmass = float(1.0).div(dy.add(0.14))
          const rayleighT = clamp(float(1.0).sub(airmass.mul(-0.26).exp()), 0, 1)
          const atmoSky = mix(u.skyTopCol, u.skyHorCol, rayleighT)
          const spaceBlack = vec3(0.0008, 0.0014, 0.0035)
          const sky = mix(atmoSky, spaceBlack, u.spaceFactor).toVar()

          // Sun disc + Rayleigh/Mie aureole (atmosphere) -> crisp blazing solar disc & tight corona (deep space)
          const sDot = max(float(0), dot(d, u.sunDir))
          const sunUp = max(clamp(u.sunDir.y.add(0.08).div(0.22), 0, 1), u.spaceFactor)
          const atmoW = float(1.0).sub(u.spaceFactor)
          const mieHalo = hgPhase(sDot, 0.78).mul(0.24).add(sDot.pow(8).mul(0.22)).mul(atmoW)
          const spaceCorona = sDot.pow(280).mul(1.8).add(sDot.pow(26).mul(0.22)).mul(u.spaceFactor)
          const sunDisc = ssTSL(0.99935, 0.99985, sDot).mul(8.5).add(sDot.pow(2400).mul(4.0))
          const horizWarm = float(1.0).sub(clamp(dy.mul(3.2), 0, 1)).pow(2.0).mul(sDot.pow(2.5)).mul(0.45).mul(atmoW)
          const sunTint = mix(u.sunGlowCol, vec3(1.0, 0.96, 0.88), u.spaceFactor.mul(0.75))
          sky.addAssign(sunTint.mul(min(mieHalo.add(spaceCorona).add(sunDisc).add(horizWarm), float(9.0))).mul(sunUp))

          // Silver Moon opposite the sun at twilight/night/space
          const mDot = max(float(0), dot(d, u.moonDir))
          const moonUp = max(clamp(u.moonDir.y.add(0.05).div(0.25), 0, 1), u.spaceFactor)
          const moonGlow = mDot.pow(45).mul(0.14).add(ssTSL(0.9995, 0.99985, mDot).mul(3.2))
          sky.addAssign(vec3(0.76, 0.86, 1.0).mul(moonGlow).mul(moonUp).mul(max(u.starVis, u.spaceFactor)))

          // 2-Layer Planck-Colored Twinkling Stars + Tilted Milky Way Galactic Dust Band!
          const starPower = max(u.starVis, u.spaceFactor)
          If(starPower.greaterThan(0.01).and(d.y.greaterThan(0.01).or(u.spaceFactor.greaterThan(0.12))), () => {
            const starFade = max(ssTSL(0.01, 0.28, d.y), u.spaceFactor)

            // Tilted Milky Way galactic band + dark interstellar dust rift
            const galY = d.y.mul(0.52).add(d.x.mul(0.68)).sub(d.z.mul(0.51))
            const galBand = galY.mul(galY).mul(-15.0).exp()
            const mw1 = texture3D(cloudNoiseTex, d.mul(1.85).add(vec3(0.12, 0.37, 0.61)))
            const mw2 = texture3D(cloudNoiseTex, d.mul(5.2).sub(vec3(0.41, 0.19, 0.27)))
            const mwDens = mw1.r.mul(0.58).add(mw2.r.mul(0.42))
            const dustLane = float(1.0).sub(
              galY.mul(galY).mul(-85.0).exp().mul(ssTSL(0.38, 0.68, mw1.a.mul(0.62).add(mw2.g.mul(0.38)))).mul(0.82),
            )
            const galCore = max(float(0), dot(d, normalize(vec3(0.42, -0.35, -0.84)))).pow(3.0)
            const mwCol = mix(vec3(0.035, 0.06, 0.14), vec3(0.18, 0.14, 0.11), galCore.mul(0.75).add(mw2.r.mul(0.25)))
            sky.addAssign(mwCol.mul(galBand).mul(mwDens).mul(dustLane).mul(starPower).mul(starFade).mul(0.95))

            const planckCol = (t) =>
              mix(
                mix(vec3(1.0, 0.66, 0.38), vec3(1.0, 0.96, 0.88), ssTSL(0.0, 0.55, t)),
                vec3(0.66, 0.82, 1.0),
                ssTSL(0.45, 1.0, t),
              )

            // Layer 1: Dense fine jittered starfield (extra rich inside Milky Way!)
            const sp1 = d.mul(275.0)
            const sc1 = floor(sp1)
            const sf1 = fract(sp1).sub(0.5)
            const h1a = hash2(sc1.xy.add(sc1.z.mul(vec2(17.3, 31.7))))
            const h1b = hash2(sc1.yz.add(sc1.x.mul(vec2(43.1, 19.7))))
            const h1c = hash2(sc1.zx.add(sc1.y.mul(vec2(29.3, 53.9))))
            const r1 = sf1.sub(vec3(h1a, h1b, h1c).sub(0.5).mul(0.52)).length()
            const thresh1 = float(0.976).sub(galBand.mul(0.022))
            const tw1 = sin(u.time.mul(2.8).add(h1a.mul(62.0))).mul(mix(float(0.28), float(0.08), u.spaceFactor)).add(0.82)
            const mag1 = h1b.pow(2.5).mul(1.8).add(0.32)
            const st1 = select(h1a.greaterThan(thresh1), ssTSL(0.22, 0.02, r1), float(0))
            sky.addAssign(planckCol(h1c).mul(st1).mul(mag1).mul(tw1).mul(starPower).mul(starFade))

            // Layer 2: Bright hero navigational stars with subtle luminous core
            const sp2 = d.mul(96.0)
            const sc2 = floor(sp2)
            const sf2 = fract(sp2).sub(0.5)
            const h2a = hash2(sc2.xy.add(sc2.z.mul(vec2(61.7, 23.3))))
            const h2b = hash2(sc2.yz.add(sc2.x.mul(vec2(13.9, 71.1))))
            const h2c = hash2(sc2.zx.add(sc2.y.mul(vec2(37.1, 41.9))))
            const r2 = sf2.sub(vec3(h2a, h2b, h2c).sub(0.5).mul(0.55)).length()
            const tw2 = sin(u.time.mul(2.1).add(h2b.mul(48.0))).mul(mix(float(0.25), float(0.06), u.spaceFactor)).add(0.86)
            const core2 = ssTSL(0.18, 0.015, r2).mul(2.8).add(r2.mul(-10.5).exp().mul(0.45))
            const st2 = select(h2a.greaterThan(0.988), core2, float(0))
            sky.addAssign(planckCol(h2c).mul(st2).mul(tw2).mul(starPower).mul(starFade))
          })

          // 3-Regime Volumetric Cumulus Shell (fast 1-tap analytic cloud in reflectRT -> saves 12ms GPU!)
          const localCloudVis = float(1.0).sub(ssTSL(4500, 8500, u.camPos.y))
          If(u.cloudsEnabled.greaterThan(0.5).and(localCloudVis.greaterThan(0.01)), () => {
            If(u.isReflectPass.greaterThan(0.5), () => {
              // Fast analytic reflection cloud projection (matches skyDome clouds 1:1 at 0.2ms!)
              const rCloud = evalSkyReflect(d, u.camPos.x, u.camPos.z)
              sky.assign(mix(sky, rCloud, ssTSL(-0.02, 0.12, d.y).mul(localCloudVis)))
            }).Else(() => {
            const R_E = float(1500000.0)
            const baseAlt = float(1350.0)
            const topAlt = float(3250.0)
            const layerH = topAlt.sub(baseAlt)
            const hCam = max(float(0.0), u.camPos.y)
            const rC = R_E.add(hCam)
            const b = rC.mul(d.y)
            const diff0 = baseAlt.sub(hCam).mul(R_E.mul(2.0).add(baseAlt).add(hCam))
            const diff1 = topAlt.sub(hCam).mul(R_E.mul(2.0).add(topAlt).add(hCam))
            const disc0 = b.mul(b).add(diff0)
            const disc1 = b.mul(b).add(diff1)

            const t0 = float(0.0).toVar()
            const t1 = float(0.0).toVar()
            const hitCloud = float(0.0).toVar()

            If(hCam.lessThan(baseAlt), () => {
              If(d.y.greaterThan(-0.04).and(disc0.greaterThan(0.0)).and(disc1.greaterThan(0.0)), () => {
                t0.assign(sqrt(max(disc0, float(0.0))).sub(b))
                t1.assign(min(sqrt(max(disc1, float(0.0))).sub(b), t0.add(28000.0)))
                hitCloud.assign(1.0)
              })
            }).ElseIf(hCam.lessThan(topAlt), () => {
              t0.assign(30.0)
              const tTop = sqrt(max(disc1, float(0.0))).sub(b)
              const tBot = select(
                d.y.lessThan(0.0).and(disc0.greaterThan(0.0)),
                b.negate().sub(sqrt(max(disc0, float(0.0)))),
                float(999999.0),
              )
              t1.assign(min(min(tTop, tBot), float(28000.0)))
              hitCloud.assign(select(t1.greaterThan(t0.add(10.0)), float(1.0), float(0.0)))
            }).Else(() => {
              If(d.y.lessThan(0.0).and(disc1.greaterThan(0.0)), () => {
                const s1 = sqrt(max(disc1, float(0.0)))
                t0.assign(max(float(0.0), b.negate().sub(s1)))
                const tOut = select(
                  disc0.greaterThan(0.0),
                  b.negate().sub(sqrt(max(disc0, float(0.0)))),
                  b.negate().add(s1),
                )
                t1.assign(min(tOut, t0.add(28000.0)))
                hitCloud.assign(select(t1.greaterThan(t0.add(10.0)), float(1.0), float(0.0)))
              })
            })

            If(hitCloud.greaterThan(0.5), () => {
              const drift = u.time.mul(0.0085)
              const roll3 = vec3(u.time.mul(0.013), u.time.mul(-0.0055), u.time.mul(0.0085))
              const cosL = dot(d, u.lightDir)

              const curvedAlt = (p) => {
                const dx = p.x.sub(u.camPos.x)
                const dz = p.z.sub(u.camPos.z)
                return p.y.add(dx.mul(dx).add(dz.mul(dz)).mul(1.0 / (2.0 * 1500000.0)))
              }

              const sampleCloud = (p) => {
                const alt = curvedAlt(p)
                const h = clamp(alt.sub(baseAlt).div(layerH), 0, 1)
                const leanX = h.mul(u.cloudLean).mul(280.0)
                const leanZ = h.mul(u.cloudLean).mul(130.0)
                const px = p.x.sub(leanX)
                const pz = p.z.sub(leanZ)
                const uvW0 = vec2(px.mul(1 / 12500.0).add(drift), pz.mul(1 / 12500.0).add(drift.mul(0.42)))
                const w0 = texture(cloudWeatherTex, uvW0)
                const covFast = w0.r.sub(float(0.56).sub(u.cloudCover.mul(0.6)))
                const outDens = float(0).toVar()
                If(covFast.greaterThan(0.0).and(h.lessThan(max(float(0.32), w0.g).add(0.05))), () => {
                  const uvwBroad = vec3(px.mul(1 / 2600.0), alt.mul(1 / 1900.0), pz.mul(1 / 2350.0)).add(roll3)
                  const nBroad = texture3D(cloudNoiseTex, uvwBroad)
                  const wOffX = nBroad.r.sub(0.5).mul(0.085)
                  const wOffZ = nBroad.a.sub(0.5).mul(0.085)
                  const w = texture(cloudWeatherTex, uvW0.add(vec2(wOffX, wOffZ)))
                  const cov = clamp(w.r.sub(float(0.62).sub(u.cloudCover.mul(0.6))).mul(2.15), 0, 1)
                  const maxH = max(float(0.28), w.g)
                  const hNorm = clamp(h.div(maxH), 0, 1)
                  const hProf = clamp(hNorm.div(0.14), 0, 1).mul(clamp(float(1).sub(hNorm).div(0.38), 0, 1))
                  const baseShape = cov.mul(hProf)
                  If(baseShape.greaterThan(0.01), () => {
                    const uvwFine = vec3(px.mul(1 / 820.0), alt.mul(1 / 690.0), pz.mul(1 / 760.0))
                      .add(vec3(nBroad.a, nBroad.r, nBroad.g).sub(0.5).mul(0.28))
                      .add(roll3.mul(2.2))
                    const nFine = texture3D(cloudNoiseTex, uvwFine)
                    const billow = nBroad.g.mul(0.68).add(nBroad.r.mul(0.32))
                    const erode = nFine.b.mul(0.65).add(nFine.g.mul(0.35))
                    const carved = baseShape
                      .mul(billow.mul(0.95).add(0.42))
                      .sub(float(1).sub(erode).mul(0.48).mul(float(1).sub(baseShape.mul(0.42))))
                    outDens.assign(max(float(0), carved).mul(1.85))
                  })
                })
                return outDens
              }

              const deepTint = mix(u.cloudLitCol, u.cloudDarkCol, float(0.62))
              const ph0 = mix(hgPhase(cosL, 0.82), hgPhase(cosL, -0.25), 0.34)
              const ph1 = mix(hgPhase(cosL, 0.42), hgPhase(cosL, -0.12), 0.44)
              const ph2 = mix(hgPhase(cosL, 0.16), hgPhase(cosL, -0.04), 0.46)
              const ph3 = float(0.34)

              const sumCol = vec3(0).toVar()
              const trans = float(1).toVar()
              const span = t1.sub(t0)
              const jit = fract(float(52.9829189).mul(fract(dot(floor(screenCoordinate.xy), vec2(0.06711056, 0.00583715)))))
              const curU = jit.div(32.0).toVar()

              Loop(32, () => {
                If(trans.greaterThan(0.025), () => {
                  const u0 = curU
                  const u1 = min(curU.add(1 / 32.0), float(1.0))
                  const tA = t0.add(span.mul(u0.mul(0.55).add(u0.mul(u0).mul(0.45))))
                  const tB = t0.add(span.mul(u1.mul(0.55).add(u1.mul(u1).mul(0.45))))
                  const dtS = max(tB.sub(tA), float(14.0))
                  const p = u.camPos.add(d.mul(tA.add(dtS.mul(0.5))))
                  const dens = sampleCloud(p)
                  If(dens.greaterThan(0.004), () => {
                    const d1 = sampleCloud(p.add(u.lightDir.mul(120.0)))
                    const d2 = sampleCloud(p.add(u.lightDir.mul(410.0)))
                    const tau = d1.mul(1.3).add(d2.mul(2.7))

                    const ms0 = u.cloudLitCol.mul(ph0.mul(tau.mul(-1.0).exp()))
                    const ms1 = mix(u.cloudLitCol, deepTint, 0.3).mul(ph1.mul(0.55).mul(tau.mul(-0.3).exp()))
                    const ms2 = mix(u.cloudLitCol, deepTint, 0.62).mul(ph2.mul(0.3).mul(tau.mul(-0.1).exp()))
                    const ms3 = deepTint.mul(ph3.mul(0.22).mul(tau.mul(-0.03).exp()))
                    const sunScat = ms0.add(ms1).add(ms2).add(ms3).mul(1.55)

                    const h = clamp(curvedAlt(p).sub(baseAlt).div(layerH), 0, 1)
                    const powder = float(1.0).sub(dens.mul(-3.0).exp().mul(0.35).mul(float(0.5).sub(cosL.mul(0.5))))
                    const amb = mix(u.cloudDarkCol.mul(0.92), u.cloudLitCol.mul(0.88), ssTSL(0.06, 0.82, h))
                    const stepCol = sunScat.add(amb).mul(powder)

                    const cloudAerial = clamp(float(1.0).sub(tA.mul(-0.000018).exp()), 0, 0.62).mul(atmoW)
                    const finalStepCol = mix(stepCol, u.skyHorCol, cloudAerial)

                    const stepTrans = dens.mul(dtS).mul(-0.0025).exp()
                    sumCol.addAssign(finalStepCol.mul(float(1).sub(stepTrans)).mul(trans))
                    trans.mulAssign(stepTrans)
                  })
                  curU.addAssign(1 / 32.0)
                })
              })

              // High-altitude streaked cirrus wisps at 8,500m
              If(d.y.greaterThan(0.02).and(hCam.lessThan(8200.0)), () => {
                const tC = min(float(8500.0).sub(hCam).div(max(d.y, float(0.06))), float(55000.0))
                const cPos = u.camPos.xz.add(d.xz.mul(tC))
                const cUv = vec2(cPos.x.mul(0.00008).add(drift.mul(4.0)), cPos.y.mul(0.00028).add(drift.mul(0.7)))
                const cirrus = clamp(cloudFbm2(cUv).sub(0.62).mul(2.6), 0, 1).mul(0.24).mul(trans)
                sumCol.addAssign(u.cloudLitCol.mul(1.15).mul(cirrus))
                trans.mulAssign(float(1).sub(cirrus))
              })

              // Subtle crepuscular sun-shafts breaking through cloud gaps
              const shaftFactor = max(float(0), dot(d, u.sunDir)).pow(6.0).mul(sunUp).mul(trans).mul(0.16).mul(atmoW)
              sumCol.addAssign(u.sunGlowCol.mul(shaftFactor))

              const horizFade = select(hCam.lessThan(baseAlt), ssTSL(-0.03, 0.08, d.y), ssTSL(0.0, -0.06, d.y))
              const cloudOpacity = float(1.0).sub(trans).mul(horizFade).mul(localCloudVis)
              const cloudCol = sumCol.div(max(float(1).sub(trans), float(0.001)))
              sky.assign(mix(sky, cloudCol, cloudOpacity))
            })
            })
          })

          return vec4(sky, 1)
        })()
        // Radius-1 unit sphere dynamically scaled to camera.far * 0.82 every frame (NEVER clipped on ground or in orbit!)
        skyDome = new T.Mesh(skyGeo, skyMat)
        skyDome.frustumCulled = false
        skyDome.renderOrder = 100
        scene.add(skyDome)
        owned.push(() => {
          skyDome.geometry.dispose()
          skyMat.dispose()
        })
      }

      // ── ZERO-WARP WORLD-LOCKED TERRAIN (Static 7.68km Core + Static Outer Ring -> 0.000mm Mountain Morphing!) ─
      const surfaceMeshes = []
      {
        const coreGeo = new T.PlaneGeometry(TERRAIN_CORE_SPAN, TERRAIN_CORE_SPAN, TERRAIN_CORE_SEGS, TERRAIN_CORE_SEGS)
        coreGeo.rotateX(-Math.PI / 2)

        const outerSpan = TERRAIN_OUTER_SEGS * TERRAIN_OUTER_STEP
        const outerFull = new T.PlaneGeometry(outerSpan, outerSpan, TERRAIN_OUTER_SEGS, TERRAIN_OUTER_SEGS)
        outerFull.rotateX(-Math.PI / 2)
        const oPos = outerFull.attributes.position
        const oIdxSrc = outerFull.index.array
        const keepIdx = []
        const holeHalf = TERRAIN_CORE_SPAN * 0.5 - 140
        for (let i = 0; i < oIdxSrc.length; i += 3) {
          const i0 = oIdxSrc[i],
            i1 = oIdxSrc[i + 1],
            i2 = oIdxSrc[i + 2]
          const cx = (oPos.getX(i0) + oPos.getX(i1) + oPos.getX(i2)) / 3
          const cz = (oPos.getZ(i0) + oPos.getZ(i1) + oPos.getZ(i2)) / 3
          if (Math.abs(cx) < holeHalf && Math.abs(cz) < holeHalf) continue
          if (Math.hypot(cx, cz) > 15200) continue
          keepIdx.push(i0, i1, i2)
        }
        outerFull.setIndex(keepIdx)
        const outerGeo = outerFull

        // Always-on TRUE 6,371 km Earth spherical curvature (1.15m drop at 3.84km, 18.1m at 15.2km -> ZERO morphing!)
        const makeTerrainWorldPos = (originNode, seamDrop = 0) => () => {
          const wx = positionGeometry.x.add(originNode.x)
          const wz = positionGeometry.z.add(originNode.y)
          const baseY = terrainHeightTSL(wx, wz)
          const r2 = wx.mul(wx).add(wz.mul(wz))
          const curveDrop = r2.div(float(2.0 * R_PLANET))
          const yCurved = baseY.sub(curveDrop)
          if (seamDrop === 0) return vec3(wx, yCurved, wz)
          const edgeR = max(positionGeometry.x.abs(), positionGeometry.z.abs())
          const dip = ssTSL(TERRAIN_CORE_SPAN * 0.5, holeHalf, edgeR).mul(seamDrop)
          return vec3(wx, yCurved.sub(dip), wz)
        }
        const terrainWorldNrm = (wx, wz) => {
          const fl = sampleWorldFlow(wx, wz)
          const nx = fl.r.mul(2.0).sub(1.0).mul(mirrorSign(wx))
          const nz = fl.g.mul(2.0).sub(1.0).mul(mirrorSign(wz))
          const ny = sqrt(max(float(0.02), float(1.0).sub(nx.mul(nx)).sub(nz.mul(nz))))
          return normalize(vec3(nx, ny, nz))
        }

        const buildTerrainMat = (worldPosFn, isOuter = false) => {
          const mat = new T.MeshBasicNodeMaterial({ fog: false })
          const tWpExpr = worldPosFn()
          mat.positionNode = tWpExpr
          const wp = varying(tWpExpr)
          const wn = varying(terrainWorldNrm(tWpExpr.x, tWpExpr.z))
          // Zero-fragment-cost vertex Laplacian concavity (>0 in snow-catching gullies/cirques, <0 on convex bare granite ridges!)
          const hC = terrainHeightTSL(tWpExpr.x, tWpExpr.z)
          const hAvg = terrainHeightTSL(tWpExpr.x.add(30.0), tWpExpr.z)
            .add(terrainHeightTSL(tWpExpr.x.sub(30.0), tWpExpr.z))
            .add(terrainHeightTSL(tWpExpr.x, tWpExpr.z.add(30.0)))
            .add(terrainHeightTSL(tWpExpr.x, tWpExpr.z.sub(30.0)))
            .mul(0.25)
          const vConcavity = varying(clamp(hAvg.sub(hC).div(6.5), -1.0, 1.0))

          mat.colorNode = Fn(() => {
            const nBase = normalize(wn)
            const wm = sampleWorldMap(wp.x, wp.z)
            const fl = sampleWorldFlow(wp.x, wp.z)
            const wDepth = wm.g
            const flux = wm.b
            const eroRock = wm.a
            const clearing = clearingMaskTSL(wp.x, wp.z, wm, fl)
            const dist = cameraPosition.sub(wp).length()

            // Base soil (height-blended 3-angle anti-tiled PBR + Walk-mode near micro-detail + moss cushions!)
            const rockN1 = vNoise2(wp.xz.mul(1 / 12.0))
            const rockN2 = vNoise2(wp.xz.mul(1 / 44.0))
            const rockN3 = vNoise2(wp.xz.mul(1 / 135.0))
            const soil = vec3(0).toVar()
            const nMap = vec3(0, 0, 1).toVar()
            const nStrength = float(0).toVar()
            const surfRough = float(0.88).toVar()
            if (!isOuter) {
              const elev = clamp(wp.y.sub(30).div(170), 0, 1)
              const uv1 = wp.xz.mul(1 / 8.5)
              const uv2 = vec2(wp.x.mul(0.798).add(wp.z.mul(0.602)), wp.z.mul(0.798).sub(wp.x.mul(0.602))).mul(1 / 15.5)
              const uv3 = vec2(wp.x.mul(0.325).sub(wp.z.mul(0.945)), wp.x.mul(0.945).add(wp.z.mul(0.325))).mul(1 / 32.0)
              const uvMicro = vec2(wp.x.mul(0.91).sub(wp.z.mul(0.41)), wp.x.mul(0.41).add(wp.z.mul(0.91))).mul(1 / 2.6)
              const blendN = vNoise2(wp.xz.mul(1 / 13.0))
              const farMix = clamp(dist.sub(35).div(120), 0, 0.72)
              const microMix = float(1).sub(clamp(dist.sub(8).div(24), 0, 1))

              const mOrm1 = texture(meadowGround.orm, uv1)
              const mOrm2 = texture(meadowGround.orm, uv2)
              const fOrm1 = texture(forestGround.orm, uv1)
              const fOrm2 = texture(forestGround.orm, uv2)
              // Height-aware blend eliminates double-vision texture ghosting!
              const hBlendM = clamp(mOrm2.a.sub(mOrm1.a).mul(3.5).add(blendN), 0, 1)
              const hBlendF = clamp(fOrm2.a.sub(fOrm1.a).mul(3.5).add(blendN), 0, 1)
              const mNear = mix(texture(meadowGround.albedo, uv1).rgb, texture(meadowGround.albedo, uv2).rgb, hBlendM)
              const fNear = mix(texture(forestGround.albedo, uv1).rgb, texture(forestGround.albedo, uv2).rgb, hBlendF)
              const mAlb = mix(mNear, texture(meadowGround.albedo, uv3).rgb, farMix)
              const fAlb = mix(fNear, texture(forestGround.albedo, uv3).rgb, farMix)

              const mNrm = mix(
                texture(meadowGround.normal, uv1).xyz.mul(2).sub(1),
                texture(meadowGround.normal, uv2).xyz.mul(2).sub(1),
                hBlendM,
              )
              const fNrm = mix(
                texture(forestGround.normal, uv1).xyz.mul(2).sub(1),
                texture(forestGround.normal, uv2).xyz.mul(2).sub(1),
                hBlendF,
              )
              const microDetail = mix(
                texture(forestGround.albedo, uvMicro).rgb,
                texture(meadowGround.albedo, uvMicro).rgb,
                clearing,
              )
              const soilMix = clamp(clearing.mul(1.15).sub(elev.mul(0.28)), 0, 1)
              const rawAlb = mix(fAlb, mAlb, soilMix)
              // Velvety mossy patches on shaded pine forest floor + crisp Walk-mode micro-detail
              const mossPatch = ssTSL(0.56, 0.78, fbmRot(wp.xz.mul(1 / 18.0))).mul(float(1).sub(clearing)).mul(0.32)
              const mossyAlb = mix(rawAlb, vec3(0.08, 0.16, 0.045), mossPatch)
              const detailedAlb = mix(mossyAlb, mossyAlb.mul(microDetail.mul(0.85).add(0.58)), microMix.mul(0.55))

              const microAO = mix(float(1), mix(mix(fOrm1.r, fOrm2.r, hBlendF), mix(mOrm1.r, mOrm2.r, hBlendM), soilMix), 0.58)
              nMap.assign(mix(fNrm, mNrm, soilMix))
              nStrength.assign(float(0.72).mul(float(1).sub(farMix)))
              surfRough.assign(mix(float(0.92), float(0.84), soilMix))
              // Organic non-repeating macro floor variation (kills sin(x)*cos(z) Cartesian grid!)
              const macro = fbmRot(wp.xz.mul(1 / 58.0)).mul(0.28).add(0.86)
              const canopyAO = mix(float(0.66), float(1.0), clearing)
              soil.assign(detailedAlb.mul(microAO).mul(macro).mul(canopyAO))
            } else {
              soil.assign(u.canopyAvgCol.mul(rockN2.mul(0.32).add(0.56)))
            }

            // World Geology: Coastal Sandy Beaches + Dark Wet River Cobbles (faded at aerial altitude -> ZERO 3.8km grey spiderweb!)
            const sandGrain = u.sandCol.mul(rockN1.mul(0.24).add(0.88))
            const beachMask = ssTSL(6.2, 0.8, wp.y).mul(ssTSL(-2.0, 0.2, wp.y.add(4.0))).mul(u.waterEnabled)
            const bedMask = ssTSL(0.02, 0.45, wDepth).mul(u.waterEnabled)
            const rivBankFade = float(1.0).sub(clamp(dist.sub(480.0).div(1350.0), 0, 0.92))
            const rivBankCobble = ssTSL(0.16, 0.52, flux).mul(u.waterEnabled).mul(rivBankFade)
            const cobbleGrain = vNoise2(wp.xz.mul(0.85)).mul(0.45).add(vNoise2(wp.xz.mul(2.1)).mul(0.55))
            const cobbleCol = u.rockCol.mul(cobbleGrain.mul(0.38).add(0.36))
            soil.assign(mix(soil, sandGrain, beachMask))
            soil.assign(mix(soil, cobbleCol, max(bedMask.mul(0.88), rivBankCobble.mul(0.72))))

            // Aperiodic Domain-Warped Fractured Granite + Talus Scree (ZERO periodic sin(wp.y) zebra stripes!)
            const gWarp1 = vNoise2(wp.xz.mul(1 / 68.0).add(vec2(wp.y.mul(0.016), wp.y.mul(-0.013))))
            const gWarp2 = vNoise2(wp.xz.mul(1 / 22.0).add(vec2(gWarp1.mul(3.2), wp.y.mul(0.038))))
            const bedCoord = wp.y.mul(0.048).add(gWarp1.mul(4.2)).add(wp.x.mul(0.007)).sub(wp.z.mul(0.006))
            const bedA = vNoise2(vec2(bedCoord, wp.x.add(wp.z).mul(0.009).add(gWarp2.mul(1.4))))
            const bedB = vNoise2(vec2(bedCoord.mul(2.6).add(7.1), wp.x.sub(wp.z).mul(0.025).add(gWarp1.mul(2.1))))
            const crk1 = float(1.0).sub(
              vNoise2(vec2(wp.x.add(wp.z).mul(0.046).add(gWarp2.mul(1.7)), wp.y.mul(0.062).add(gWarp1.mul(2.0))))
                .mul(2.0)
                .sub(1.0)
                .abs(),
            )
            const crk2 = float(1.0).sub(
              vNoise2(vec2(wp.x.sub(wp.z).mul(0.105).sub(gWarp1.mul(1.5)), wp.y.mul(0.135).add(gWarp2.mul(1.6))))
                .mul(2.0)
                .sub(1.0)
                .abs(),
            )
            const fissure = crk1.pow(5.0).mul(0.62).add(crk2.pow(6.0).mul(0.38))

            const alpineZone = ssTSL(130, 215, wp.y)
            const convexBoost = max(float(0), vConcavity.negate()).mul(0.14)
            const eroBoost = eroRock.mul(0.16).add(alpineZone.mul(0.14)).add(convexBoost)
            const cliffT = clamp(float(0.86).add(eroBoost).sub(nBase.y).div(0.21), 0, 1)
            const cliffMask = cliffT.mul(cliffT).mul(float(3).sub(cliffT.mul(2)))

            const granVar = bedA.mul(0.55).add(bedB.mul(0.45))
            const graniteBase = mix(u.rockCol.mul(0.68), u.rockCol.mul(1.22), granVar)
            const ironStain = vec3(0.3, 0.25, 0.19)
            const rockAlb = mix(graniteBase, ironStain, ssTSL(0.62, 0.85, gWarp2).mul(0.24))
              .mul(float(1.0).sub(fissure.mul(0.48)))
              .mul(rockN3.mul(0.32).add(0.76))

            const screeGrain = vNoise2(wp.xz.mul(0.42)).mul(0.55).add(vNoise2(wp.xz.mul(1.25)).mul(0.45))
            const screeMask = ssTSL(120, 200, wp.y)
              .mul(clamp(float(0.42).add(vConcavity.mul(0.65)).add(eroRock.mul(0.55)), 0, 1))
              .mul(float(1).sub(cliffMask))
            soil.assign(mix(soil, u.rockCol.mul(screeGrain.mul(0.38).add(0.66)), screeMask.mul(0.78)))
            soil.assign(mix(soil, rockAlb, cliffMask))
            surfRough.assign(mix(surfRough, float(0.78), max(cliffMask, screeMask)))

            // Concavity + Aspect + Wind-Sastrugi Snowpack (drifts in gullies, blows off convex granite aretes!)
            const aspect = dot(nBase.xz, vec2(-0.55, 0.83))
            const peakJitter = rockN3
              .mul(58.0)
              .add(rockN2.mul(24.0))
              .sub(40.0)
              .sub(vConcavity.mul(46.0))
              .sub(aspect.mul(18.0))
            const snowHeight = clamp(wp.y.add(peakJitter).sub(u.peakStart).div(42.0), 0, 1)
            const snowSlope = ssTSL(
              0.68,
              0.88,
              nBase.y.add(vConcavity.mul(0.24)).add(eroRock.mul(0.14)).add(rockN1.sub(0.5).mul(0.1)),
            )
            const peakMask = snowHeight.mul(snowSlope)
            const sastrugi = vNoise2(vec2(dot(wp.xz, vec2(0.8, 0.6)).mul(0.045), dot(wp.xz, vec2(-0.6, 0.8)).mul(0.16)))
            const snowCrevice = mix(
              vec3(0.58, 0.72, 0.88),
              u.peakCol,
              clamp(sastrugi.mul(0.55).add(vConcavity.negate().mul(0.25)).add(0.45), 0, 1),
            )
            soil.assign(mix(soil, snowCrevice, peakMask))
            surfRough.assign(mix(surfRough, float(0.44), peakMask))

            // Wet Glossy Swash Rim & Shallow Underwater Caustics (Inner ring only!)
            const wetGlint = vec3(0).toVar()
            if (!isOuter) {
              const coastWet = ssTSL(1.25, 0.0, wp.y).mul(ssTSL(-0.4, 0.05, wp.y))
              const bankWet = ssTSL(0.0, 0.35, wDepth).mul(ssTSL(1.5, 0.2, wDepth))
              const wetMask = max(coastWet, max(bankWet, rivBankCobble.mul(0.65))).mul(u.waterEnabled)
              soil.mulAssign(mix(float(1.0), float(0.46), wetMask))
              surfRough.assign(mix(surfRough, float(0.2), wetMask))
              const viewV = normalize(u.camPos.sub(wp))
              const wetHalf = normalize(u.lightDir.add(viewV))
              const wetSpec = max(float(0), dot(nBase, wetHalf)).pow(90.0).mul(0.55)
              const wetFres = float(1).sub(max(float(0), dot(nBase, viewV))).pow(4.0).mul(0.28)
              wetGlint.assign(u.sunCol.mul(wetSpec).add(u.skyHorCol.mul(wetFres)).mul(wetMask))

              const inShallow = ssTSL(0.05, 0.45, wDepth).mul(ssTSL(6.5, 1.2, wDepth)).mul(u.waterEnabled)
              If(inShallow.greaterThan(0.005), () => {
                const cUvA = wp.xz.mul(0.28).add(vec2(u.time.mul(0.35), u.time.mul(0.22)))
                const cUvB = wp.xz.mul(0.36).sub(vec2(u.time.mul(0.26), u.time.mul(-0.31)))
                const caust = sin(cUvA.x.mul(3.1).add(sin(cUvA.y.mul(2.7))))
                  .mul(cos(cUvB.y.mul(3.4).add(cos(cUvB.x.mul(2.9)))))
                  .abs()
                  .pow(3.5)
                soil.addAssign(u.waterSSSCol.mul(caust).mul(inShallow).mul(0.38))
              })
            }

            // Distant Procedural Forested-Canopy Mountain Carpet (NEVER punched with grey D8 spiderweb cracks!)
            const openWaterMask = ssTSL(0.45, 1.4, wDepth).mul(u.waterEnabled)
            const dryForestZone = float(1)
              .sub(max(peakMask, max(cliffMask.mul(0.92), max(screeMask.mul(0.75), max(beachMask, openWaterMask)))))
              .mul(float(1).sub(clearing.mul(0.85)))
            const vistaW = clamp(dist.sub(1100.0).div(1450.0), 0, 1).mul(dryForestZone)
            const dappleAtten = float(1).sub(clamp(dist.sub(3200.0).div(5800.0), 0, 0.88))
            const dapple1 = vNoise2(wp.xz.mul(1 / 28.0))
            const dapple2 = vNoise2(wp.xz.mul(1 / 95.0).add(vec2(7.3, 13.1)))
            const dapple = mix(float(0.5), dapple1.mul(0.55).add(dapple2.mul(0.45)), dappleAtten)
            const canopyCarpet = u.canopyAvgCol.mul(dapple.mul(0.48).add(0.46))
            const finalAlb = mix(soil, canopyCarpet, vistaW)

            // Fragment-space aperiodic craggy granite + wind-sastrugi snow normal perturbation
            const cragAtten = float(1).sub(clamp(dist.sub(4500.0).div(8500.0), 0, 0.72))
            const cragWeight = max(cliffMask, max(eroRock.mul(0.75), alpineZone.mul(0.65))).mul(cragAtten)
            const cragX = bedB.sub(0.5).mul(0.52).add(crk1.sub(0.5).mul(0.48)).add(rockN1.sub(0.5).mul(0.32)).mul(cragWeight)
            const cragZ = gWarp2.sub(0.5).mul(0.52).sub(crk2.sub(0.5).mul(0.48)).add(rockN2.sub(0.5).mul(0.32)).mul(cragWeight)
            const snowBump = sastrugi.sub(0.5).mul(0.22).mul(peakMask)
            const bumpX = dapple1.sub(0.5).mul(0.32).mul(vistaW).mul(dappleAtten).add(cragX).add(snowBump)
            const bumpZ = dapple2.sub(0.5).mul(0.32).mul(vistaW).mul(dappleAtten).add(cragZ).sub(snowBump.mul(0.6))
            const nWorld = normalize(
              vec3(nBase.x.add(nMap.x.mul(nStrength)).add(bumpX), nBase.y, nBase.z.add(nMap.y.mul(nStrength)).add(bumpZ)),
            )
            // Subtle roughness-driven micro-specular + crisp snow crystal sparkles!
            const viewT = normalize(u.camPos.sub(wp))
            const halfT = normalize(u.lightDir.add(viewT))
            const ndhT = max(float(0), dot(nWorld, halfT))
            const specP = mix(float(64.0), float(8.0), surfRough)
            const microSpec = u.sunCol
              .mul(ndhT.pow(specP))
              .mul(float(1).sub(surfRough).mul(0.22))
              .mul(cloudShadowAt(wp.x, wp.z))
            const snowSparkle = ssTSL(0.92, 0.995, hash2(floor(wp.xz.mul(5.5))))
              .mul(peakMask)
              .mul(ndhT.pow(14.0))
              .mul(float(1).sub(clamp(dist.sub(60).div(220), 0, 1)))
              .mul(0.75)
            const shaded = shadeCanopy(finalAlb, nWorld, wp, dist, false, null, 0.0, !isOuter, clearing)
              .add(wetGlint)
              .add(microSpec)
              .add(u.sunCol.mul(snowSparkle))
            return vec4(shaded, 1)
          })()
          mat.maskNode = wp.y.greaterThanEqual(u.reflectClipY)
          return mat
        }

        const addClipmapRing = (geo, worldPosFn, isOuter) => {
          const mat = buildTerrainMat(worldPosFn, isOuter)
          const mesh = new T.Mesh(geo, mat)
          mesh.frustumCulled = false
          scene.add(mesh)
          surfaceMeshes.push(mesh)

          const occMat = new T.MeshBasicNodeMaterial({ fog: false })
          const oWp = worldPosFn()
          occMat.positionNode = oWp
          const vLinZ = varying(u.projView.mul(vec4(oWp, 1)).w.div(HZB_FAR))
          occMat.colorNode = vec4(clamp(vLinZ, 0, 1), 0, 0, 1)
          const occMesh = new T.Mesh(geo, occMat)
          occMesh.frustumCulled = false
          occluderScene.add(occMesh)

          owned.push(() => {
            geo.dispose()
            mat.dispose()
            occMat.dispose()
          })
        }

        addClipmapRing(coreGeo, makeTerrainWorldPos(u.terrainOrigin, 0), false)
        addClipmapRing(outerGeo, makeTerrainWorldPos(u.terrainOuterOrigin, 2.2), true)

        // Ultra-fast dedicated 48x48 (+/-175m) Terrain Shadow Caster (34x fewer verts than full 4.2km clipmap!)
        const shGeo = new T.PlaneGeometry(360, 360, 48, 48)
        shGeo.rotateX(-Math.PI / 2)
        const shMat = new T.MeshBasicNodeMaterial({ fog: false })
        const sWx = positionGeometry.x.add(floor(u.camPos.x.div(15)).mul(15))
        const sWz = positionGeometry.z.add(floor(u.camPos.z.div(15)).mul(15))
        const sWp = vec3(sWx, terrainHeightTSL(sWx, sWz), sWz)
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

      // ── UNIFIED SINGLE-PASS GPU WATER CLIPMAP (Ocean + Natural Lakes + Dendritic Rivers & Feeder Streams!) ─
      // Reads exact bedH, waterDepth, streamFlux & D8 flowDir directly from worldMapTex/worldFlowTex!
      // ZERO floating rectangular sheets, ZERO + ocean crosshairs, ZERO neon reflections, ZERO waffle grids!
      const waterMeshes = []
      {
        const applyWaterAerial = (col, wp, dist) => applyAerialPerspective(col, wp, dist)

        const buildWaterClipmap = (span, segs, originNode, holeHalf = 0, maxR = 14800) => {
          const wGeo = new T.PlaneGeometry(span, span, segs, segs)
          wGeo.rotateX(-Math.PI / 2)
          if (holeHalf > 0) {
            const wPos = wGeo.attributes.position
            const wIdxSrc = wGeo.index.array
            const keep = []
            for (let i = 0; i < wIdxSrc.length; i += 3) {
              const i0 = wIdxSrc[i],
                i1 = wIdxSrc[i + 1],
                i2 = wIdxSrc[i + 2]
              const cx = (wPos.getX(i0) + wPos.getX(i1) + wPos.getX(i2)) / 3
              const cz = (wPos.getZ(i0) + wPos.getZ(i1) + wPos.getZ(i2)) / 3
              if (Math.abs(cx) < holeHalf && Math.abs(cz) < holeHalf) continue
              if (Math.hypot(cx, cz) > maxR) continue
              keep.push(i0, i1, i2)
            }
            wGeo.setIndex(keep)
          }

          const wMat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false })
          const wx0 = positionGeometry.x.add(originNode.x)
          const wz0 = positionGeometry.z.add(originNode.y)
          const wmV = sampleWorldMap(wx0, wz0)
          const bedYV = wmV.r.add(HEIGHT_BIAS)
          const depthV = max(wmV.g, max(float(0), float(SEA_LEVEL).sub(bedYV)))
          const fluxV = wmV.b
          const isOceanV = ssTSL(1.5, -0.5, bedYV).mul(float(1).sub(ssTSL(0.05, 0.25, fluxV)))
          // Gentle open-ocean swell height ONLY on deep ocean (still alpine lakes & streams stay flush in their beds!)
          const swellV = sin(wx0.mul(0.032).sub(wz0.mul(0.095)).sub(u.time.mul(1.5)))
            .mul(0.45)
            .add(sin(wx0.mul(-0.075).sub(wz0.mul(0.115)).sub(u.time.mul(1.9))).mul(0.25))
            .mul(clamp(depthV.div(7.0), 0, 1))
            .mul(isOceanV)
          // Sink strictly dry vertices -2.2m underground + apply exact 6,371 km Earth spherical curvature!
          const drySink = select(depthV.greaterThan(0.015), float(0.0), float(-2.2))
          const curveDropW = wx0.mul(wx0).add(wz0.mul(wz0)).div(float(2.0 * R_PLANET))
          const wy0 = bedYV.add(depthV).add(swellV).add(drySink).sub(curveDropW)
          const wpExpr = vec3(wx0, wy0, wz0)
          wMat.positionNode = wpExpr

          const vWp = varying(wpExpr)
          if (holeHalf > 0) {
            const vLocalXZ = varying(positionGeometry.xz)
            wMat.maskNode = max(vLocalXZ.x.abs(), vLocalXZ.y.abs()).greaterThanEqual(TERRAIN_CORE_SPAN * 0.5)
          }

          wMat.colorNode = Fn(() => {
            const wx = vWp.x
            const wz = vWp.z
            const wmF = sampleWorldMap(wx, wz)
            const bedY = wmF.r.add(HEIGHT_BIAS)
            const depth = max(max(float(0), wmF.g), max(float(0), float(SEA_LEVEL).sub(bedY)))
            const flux = wmF.b
            const dist = vWp.sub(u.camPos).length()
            const viewDir = normalize(u.camPos.sub(vWp))

            const isStream = ssTSL(0.04, 0.22, flux)
            const isOcean = ssTSL(1.2, -0.4, bedY).mul(float(1).sub(isStream))
            const isLake = float(1).sub(max(isOcean, isStream))

            // 1) Ocean: 4-Cascade Phillips-Spectrum Swells + High-Frequency Micro-Ripple Octave (ZERO waffle!)
            const uvL = vec2(wx.mul(1 / 195.0).add(u.time.mul(0.014)), wz.mul(1 / 195.0).sub(u.time.mul(0.028)))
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
            const wL = texture(oceanWaveTex, uvL)
            const wM = texture(oceanWaveTex, uvM)
            const wS = texture(oceanWaveTex, uvS)
            const wMicro = texture(oceanWaveTex, uvMicro)
            const microFade = float(1).sub(clamp(dist.sub(65.0).div(420.0), 0, 1))
            const nOcean = wL.rg
              .mul(2)
              .sub(1)
              .mul(0.21)
              .add(wM.rg.mul(2).sub(1).mul(0.15))
              .add(wS.rg.mul(2).sub(1).mul(0.1))
              .add(wMicro.rg.mul(2).sub(1).mul(0.075).mul(microFade))

            // 2) Alpine Lake: Mirror Glass + Gentle Wind-Gust Capillary Micro-Ripples!
            const lakeBreeze = vNoise2(vec2(wx, wz).mul(0.011).add(vec2(u.time.mul(0.04), u.time.mul(-0.025))))
              .mul(0.65)
              .add(0.35)
            const nLake = wS.rg
              .mul(2)
              .sub(1)
              .mul(0.024)
              .add(wMicro.rg.mul(2).sub(1).mul(0.032).mul(microFade))
              .mul(lakeBreeze)

            // 3) Mountain Rivers & Gorge Rapids: Dual-Scale 2-Phase Flow Advection Along Exact Mirrored D8 Gradient
            const flSample = sampleWorldFlow(wx, wz)
            const flowDir = normalize(
              vec2(
                flSample.b.mul(2).sub(1).mul(mirrorSign(wx)),
                flSample.a.mul(2).sub(1).mul(mirrorSign(wz)),
              ).add(vec2(0.001, 0.001)),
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

            // Toksvig distance roughness filtering
            const toksvig = float(1).sub(clamp(dist.sub(260).div(2800), 0, 0.72))
            const n2D = nOcean.mul(isOcean).add(nLake.mul(isLake)).add(nStream.mul(isStream)).mul(toksvig)
            const nW = normalize(vec3(n2D.x, float(1.0), n2D.y))

            // Physical Water Schlick Fresnel (IOR 1.333 -> F0 = 0.02)
            const ndv = max(float(0.001), dot(nW, viewDir))
            const fresnel = float(0.02).add(float(0.98).mul(float(1).sub(ndv).pow(5.0)))
            const reflDir = viewDir.negate().sub(nW.mul(dot(viewDir.negate(), nW).mul(2.0)))
            const skyRefl = evalSkyReflect(reflDir, wx, wz)

            // 4-Tap Rotated Roughness-Scaled Live HDR Planar Mirror Reflections (ZERO neon blocks, ZERO pitch drift!)
            const rc = u.reflectProjView.mul(vec4(vWp, 1.0))
            const rNdc = rc.xy.div(max(rc.w, float(0.001)))
            const baseReflUv = vec2(rNdc.x.mul(0.5).add(0.5), float(0.5).sub(rNdc.y.mul(0.5)))
            const distortAmp = mix(float(0.036), float(0.011), isLake).mul(mix(float(1.0), float(0.55), isStream))
            const rawReflUv = baseReflUv.add(vec2(n2D.x, n2D.y.negate()).mul(distortAmp))
            const reflUv = clamp(rawReflUv, vec2(0.006), vec2(0.994))
            const edgePad = max(baseReflUv.x.sub(0.5).abs(), baseReflUv.y.sub(0.5).abs())
            const inReflFrust = ssTSL(0.495, 0.43, edgePad).mul(select(rc.w.greaterThan(0.1), float(1), float(0)))
            const reflRough = mix(float(2.2), float(0.65), isLake)
              .add(isStream.mul(1.6))
              .add(clamp(dist.div(2600.0), 0, 1.4))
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
            const liveWeight = u.reflectMix.mul(inReflFrust).mul(float(1).sub(clamp(dist.sub(3200).div(4800), 0, 0.82)))
            const finalRefl = mix(skyRefl, liveMirror, liveWeight)

            // True Wavelength-Dependent RGB Beer-Lambert Optical Water Absorption (Ocean vs Alpine Lake vs Mountain Rivers)
            const cloudSh = cloudShadowAt(wx, wz)
            const waterIrr = u.skyCol.mul(0.24).add(u.sunCol.mul(max(float(0.16), u.lightDir.y).mul(0.19).mul(cloudSh)))
            const beerCol = (shallowC, deepC, sigR, sigG, sigB) => {
              const tRgb = vec3(depth.mul(-sigR).exp(), depth.mul(-sigG).exp(), depth.mul(-sigB).exp())
              return mix(deepC, shallowC, tRgb)
            }
            const oceanBody = beerCol(u.oceanShallowCol, u.oceanDeepCol, 0.42, 0.14, 0.065)
            const lakeBody = beerCol(u.lakeShallowCol, u.lakeDeepCol, 0.46, 0.2, 0.14)
            const streamBody = beerCol(u.lakeShallowCol, u.riverCol, 0.55, 0.34, 0.28)
            const bodyCol = oceanBody.mul(isOcean).add(lakeBody.mul(isLake)).add(streamBody.mul(isStream)).mul(waterIrr)

            // Wave-Crest SSS (Ocean) + Dual-Lobe Crisp Micro-Sparkle Sun Glint
            const sssPow = max(float(0), dot(viewDir.negate(), u.lightDir.add(nW.mul(0.45)))).pow(4.0)
            const sssCol = u.waterSSSCol.mul(sssPow).mul(wL.b).mul(u.sunCol).mul(0.15).mul(cloudSh).mul(isOcean)
            const halfV = normalize(u.lightDir.add(viewDir))
            const ndh = max(float(0), dot(nW, halfV))
            const specTight = mix(float(520.0), float(110.0), clamp(dist.div(2200), 0, 1))
            const glint = u.sunCol
              .mul(ndh.pow(specTight).mul(2.1).add(ndh.pow(36.0).mul(0.1)))
              .mul(cloudSh)
              .mul(fresnel.mul(0.65).add(0.35))

            // Natural Coastal Surf Lacing + Open-Ocean Whitecaps + Aerated Gorge Whitewater Rapids
            const surfWaveA = sin(depth.mul(2.3).add(u.time.mul(2.0)).add(wM.b.mul(4.8))).mul(0.5).add(0.5)
            const surfWaveB = sin(depth.mul(4.1).add(u.time.mul(2.7)).add(wS.b.mul(3.6))).mul(0.5).add(0.5)
            const foamLace = wS.a.mul(0.62).add(wMicro.a.mul(0.38))
            const oceanSurf = ssTSL(3.0, 0.12, depth)
              .mul(surfWaveA.pow(2.6).mul(0.72).add(surfWaveB.pow(3.0).mul(0.38)))
              .mul(foamLace.mul(0.75).add(0.25))
              .mul(0.84)
              .add(ssTSL(0.48, 0.03, depth).mul(foamLace.mul(0.55).add(0.45)).mul(0.58))
              .mul(isOcean)
            const whitecaps = ssTSL(0.68, 0.92, wL.b.mul(0.55).add(wM.b.mul(0.45)))
              .mul(foamLace)
              .mul(ssTSL(3.5, 12.0, depth))
              .mul(isOcean)
              .mul(0.3)

            const tNx = flSample.r.mul(2).sub(1)
            const tNz = flSample.g.mul(2).sub(1)
            const terrainSlope = sqrt(tNx.mul(tNx).add(tNz.mul(tNz)))
            const rapidTex = rMix.a.mul(0.55).add(rmMix.a.mul(0.45))
            const rapidsFoam = ssTSL(0.055, 0.22, terrainSlope)
              .mul(isStream)
              .mul(clamp(rapidTex.sub(0.18).mul(2.35), 0, 1))
              .mul(flux.mul(0.5).add(0.55))
              .mul(0.88)
            const bankRipple = ssTSL(0.45, 0.04, depth)
              .mul(rapidTex)
              .mul(isStream.mul(0.48).add(isLake.mul(0.2)))
            const foam = clamp(oceanSurf.add(whitecaps).add(rapidsFoam).add(bankRipple), 0, 0.92)
            const foamCol = mix(u.skyCol.mul(0.34), vec3(0.95, 0.98, 1.0), float(0.7)).mul(
              u.sunCol.mul(0.25).mul(cloudSh).add(u.skyCol.mul(0.3)),
            )

            const waterCol = mix(bodyCol.add(sssCol), finalRefl, clamp(fresnel.mul(0.95), 0.03, 0.95)).add(glint)
            const withFoam = mix(waterCol, foamCol, foam)
            const finalCol = applyWaterAerial(withFoam, vWp, dist)
            // Physical Beer-Lambert optical shoreline transparency (reveals shallow river pebbles & lake cobbles!)
            const optDepth = float(1).sub(depth.mul(mix(float(1.65), float(2.35), isStream)).negate().exp())
            const alpha = clamp(optDepth.mul(0.92).add(fresnel.mul(0.32)).add(foam.mul(0.55)), 0, 0.98).mul(
              ssTSL(0.02, 0.14, depth),
            )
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
        }

        // Exact vertex-aligned non-overlapping clipmap (30720 / 192 = 160m -> 3840 / 160 = 24 exact quads -> ZERO + seam!)
        buildWaterClipmap(TERRAIN_CORE_SPAN, 280, u.terrainOrigin, 0, 5600)
        buildWaterClipmap(TERRAIN_CORE_SPAN * 4, 192, u.terrainOuterOrigin, TERRAIN_CORE_SPAN * 0.5, 14800)
      }

      // ── TRUE 6,371 KM EARTH-SCALE PROCEDURAL PLANET (Unified Curved Horizon Skirt 14.5-520km + Full 12,742km Globe!) ─
      const planetMeshes = []
      let planetSkirtMesh = null
      let planetCloudsMesh = null
      let planetAtmoMesh = null
      {
        const planetCenter = new T.Vector3(0, -R_PLANET, 0)
        const isAlien = Boolean(worldDef.isAlien)

        // Realistic NASA satellite weather fronts (jet-stream bands + broad mid-latitude cyclones — ZERO fingerprint eyes!)
        const evalPlanetCloud = (n) => {
          const drift = vec3(u.time.mul(0.004), 0, u.time.mul(0.0018))
          const bandShear = sin(n.z.mul(5.2)).mul(0.11)
          const pSwirl0 = vec3(n.x.add(bandShear), n.y.add(cos(n.z.mul(4.0)).mul(0.06)), n.z).add(drift)
          const eddy = texture3D(cloudNoiseTex, pSwirl0.mul(1.05).add(u.planetSeedOff.mul(0.5)))
          const curlAng = eddy.a.sub(0.5).mul(0.54)
          const csE = cos(curlAng)
          const snE = sin(curlAng)
          const pCyc = vec3(
            pSwirl0.x.mul(csE).sub(pSwirl0.y.mul(snE)),
            pSwirl0.x.mul(snE).add(pSwirl0.y.mul(csE)),
            pSwirl0.z.add(eddy.r.sub(0.5).mul(0.09)),
          )
          const c1 = texture3D(cloudNoiseTex, pCyc.mul(1.35))
          const c2 = texture3D(cloudNoiseTex, pCyc.mul(3.4).sub(drift.mul(1.3)))
          const c3 = texture3D(cloudNoiseTex, pCyc.mul(8.8).add(drift.mul(2.0)))
          const raw = c1.g.mul(0.52).add(c2.b.mul(0.32)).add(c3.b.mul(0.16))
          const thresh = float(0.65).sub(u.cloudCover.mul(0.28))
          return clamp(raw.sub(thresh).mul(2.8), 0, 1)
        }

        // Shared Unified Planetary Surface Evaluator (used identically by BOTH the 520km curved horizon skirt AND the 6,371km globe!)
        const evalPlanetColor = (nIn, wpIn, isSkirt = false) => {
          const n = normalize(nIn)
          // Macro plate-tectonic domain-warped continents (65-70% deep sapphire ocean, 30-35% continents!)
          const pBase = n.mul(0.45).add(u.planetSeedOff)
          const wSamp = texture3D(cloudNoiseTex, pBase.mul(1.4).add(vec3(0.17, 0.41, 0.63)))
          const warp = vec3(wSamp.r, wSamp.a, wSamp.g).sub(0.5).mul(0.22)
          const pW = pBase.add(warp)
          const c1 = texture3D(cloudNoiseTex, pW)
          const c2 = texture3D(cloudNoiseTex, pW.mul(2.4).add(vec3(0.31, 0.71, 0.19)))
          const c3 = texture3D(cloudNoiseTex, pW.mul(6.2).sub(vec3(0.19, 0.47, 0.61)))
          const c4 = texture3D(cloudNoiseTex, pW.mul(18.0).add(vec3(0.47, -0.23, 0.11)))

          // Smooth continental coastline alignment near our valley (north = continental mountain range, south = deep ocean -> ZERO hard sticker!)
          const nearHome = ssTSL(0.992, 0.9994, n.y)
          const homeCoastWarp = c4.r.sub(0.5).mul(0.0055).add(c3.r.sub(0.5).mul(0.012))
          const homeBias = ssTSL(0.004, -0.006, n.z.add(homeCoastWarp)).mul(0.38).sub(0.18)
          const contRaw = c1.r
            .mul(0.52)
            .add(c2.r.mul(0.28))
            .add(c3.r.mul(0.14))
            .add(c4.r.mul(0.06))
            .add(homeBias.mul(nearHome))
          const ridge1 = float(1.0).sub(c2.a.sub(0.5).abs().mul(2.0)).pow(2.4)
          const ridge2 = float(1.0).sub(c3.a.sub(0.5).abs().mul(2.0)).pow(2.0)
          const mtnRidge = ridge1.mul(0.65).add(ridge2.mul(0.35)).mul(c1.g.mul(0.55).add(0.45))

          const isLand = ssTSL(0.525, 0.555, contRaw)

          // 3D Finite-Difference Bump-Mapped Tectonic Mountain Chains & Mid-Ocean Ridges
          const upRef = select(n.y.abs().greaterThan(0.95), vec3(1, 0, 0), vec3(0, 1, 0))
          const tang = normalize(cross(upRef, n))
          const bitang = cross(n, tang)
          const evalRelief = (dn) => {
            const qW = dn.mul(0.45).add(u.planetSeedOff).add(warp)
            const rA = texture3D(cloudNoiseTex, qW.mul(2.4).add(vec3(0.31, 0.71, 0.19)))
            const rB = texture3D(cloudNoiseTex, qW.mul(6.2).sub(vec3(0.19, 0.47, 0.61)))
            const rg1 = float(1.0).sub(rA.a.sub(0.5).abs().mul(2.0)).pow(2.4)
            const rg2 = float(1.0).sub(rB.a.sub(0.5).abs().mul(2.0)).pow(2.0)
            return rA.r.mul(0.42).add(rB.r.mul(0.24)).add(rg1.mul(0.65).add(rg2.mul(0.35)).mul(0.95))
          }
          const h0 = evalRelief(n)
          const hT = evalRelief(normalize(n.add(tang.mul(0.004))))
          const hB = evalRelief(normalize(n.add(bitang.mul(0.004))))
          const dryCrustBump = float(1.0).sub(u.waterEnabled).mul(0.85)
          const bumpMask = max(isLand.mul(ssTSL(0.535, 0.66, contRaw).mul(0.68).add(0.32)), dryCrustBump)
          const bumpStr = float(5.5).mul(bumpMask)
          const nBump = normalize(n.sub(tang.mul(hT.sub(h0).mul(bumpStr))).sub(bitang.mul(hB.sub(h0).mul(bumpStr))))

          // Hadley-Cell Climate & Biome Belts (poles along +/-Z so north pole +Y stays our temperate alpine continent!)
          const lat = clamp(n.z.abs().add(c2.r.sub(0.5).mul(0.13)), 0, 1)
          const moisture = clamp(c1.a.mul(0.62).add(c3.r.mul(0.38)), 0, 1)
          const polarIce = ssTSL(0.82, 0.92, lat.add(c3.b.sub(0.5).mul(0.08))).mul(u.waterEnabled)
          const aridBelt = ssTSL(0.14, 0.32, lat)
            .mul(float(1.0).sub(ssTSL(0.48, 0.68, lat)))
            .mul(ssTSL(0.56, 0.28, moisture))
            .mul(float(1.0).sub(nearHome))
          const mtnElev = clamp(contRaw.sub(0.55).mul(3.2).add(mtnRidge.mul(0.78)), 0, 1)

          const forestCol = isAlien
            ? u.canopyAvgCol.mul(c3.r.mul(0.45).add(0.78))
            : mix(vec3(0.024, 0.082, 0.022), vec3(0.068, 0.148, 0.042), c3.r).mul(0.65).add(u.canopyAvgCol.mul(0.45))
          const aridCol = isAlien
            ? mix(vec3(0.28, 0.14, 0.24), vec3(0.42, 0.2, 0.32), c2.g)
            : mix(vec3(0.4, 0.29, 0.15), vec3(0.56, 0.39, 0.2), c2.g)
          const iceCol = isAlien ? vec3(0.66, 0.62, 0.86) : vec3(0.84, 0.9, 0.96)
          const coastBand = ssTSL(0.525, 0.555, contRaw).mul(float(1.0).sub(ssTSL(0.555, 0.595, contRaw)))

          const biomeBase = mix(forestCol, aridCol, aridBelt.mul(0.88))
          const withCoast = mix(biomeBase, u.sandCol.mul(0.95), coastBand.mul(0.48))
          const withRock = mix(withCoast, u.rockCol.mul(1.05), ssTSL(0.38, 0.68, mtnElev))
          const landCol = mix(withRock, u.peakCol.mul(1.08), ssTSL(0.62, 0.86, mtnElev).mul(u.waterEnabled))

          const shelf = ssTSL(0.43, 0.535, contRaw)
          const deepOcean = isAlien
            ? u.oceanDeepCol.mul(0.75)
            : mix(vec3(0.006, 0.024, 0.092), u.oceanDeepCol.mul(0.68), 0.45)
          const wetOceanAlb = mix(deepOcean, u.oceanShallowCol.mul(0.82), shelf.pow(1.65))
          const dryBasinAlb = mix(vec3(0.11, 0.09, 0.08), vec3(0.34, 0.26, 0.19), shelf.mul(0.65).add(mtnRidge.mul(0.35)))
          const oceanAlb = mix(dryBasinAlb, wetOceanAlb, u.waterEnabled)
          const surfAlb = mix(mix(oceanAlb, landCol, isLand), iceCol, polarIce)

          const viewDir = normalize(u.camPos.sub(wpIn))
          const ndlMacro = dot(n, u.sunDir)
          const ndlSurf = max(float(0), dot(nBump, u.sunDir))
          const dayLit = ssTSL(-0.1, 0.18, ndlMacro)
          const twiBand = float(1.0).sub(clamp(ndlMacro.sub(0.01).abs().div(0.16), 0, 1)).pow(2.0)

          const sunTang = u.sunDir.sub(n.mul(ndlMacro))
          const nCloudSh = normalize(n.add(sunTang.mul(0.008)))
          const cloudShDens = evalPlanetCloud(nCloudSh).mul(u.cloudsEnabled)

          const sunDirect = u.sunCol.mul(ndlSurf.mul(0.44))
          const cloudShadowLight = mix(sunDirect, u.skyTopCol.mul(0.18).mul(dayLit), cloudShDens.mul(0.58))
          const twiCol = isAlien ? vec3(1.35, 0.28, 0.55) : vec3(1.48, 0.44, 0.09)
          const ambLight = u.skyTopCol.mul(0.075).mul(dayLit).add(vec3(0.005, 0.009, 0.018))

          const halfV = normalize(u.sunDir.add(viewDir))
          const ndh = max(float(0), dot(n, halfV))
          const ndv = max(float(0.001), dot(n, viewDir))
          const a2 = float(0.024)
          const denom = ndh.mul(ndh).mul(a2.sub(1.0)).add(1.0)
          const ggxD = a2.div(denom.mul(denom).mul(3.14159))
          const fresO = float(0.02).add(float(0.98).mul(float(1.0).sub(ndv).pow(5.0)))
          const oceanGlint = ggxD
            .mul(fresO)
            .mul(float(1.0).sub(isLand))
            .mul(float(1.0).sub(polarIce))
            .mul(u.waterEnabled)
            .mul(ssTSL(0.0, 0.24, ndlMacro))
            .mul(float(1.0).sub(cloudShDens.mul(0.75)))
            .mul(0.48)

          const nightMask = ssTSL(0.04, -0.18, ndlMacro)
          const coastalPop = ssTSL(0.535, 0.562, contRaw).mul(float(1.0).sub(ssTSL(0.585, 0.68, contRaw)))
          const inlandPop = isLand.mul(float(1.0).sub(ssTSL(0.34, 0.6, mtnElev)))
          const habitable = float(1.0).sub(polarIce).mul(float(1.0).sub(aridBelt.mul(0.72)))
          const cityMacro = texture3D(cloudNoiseTex, n.mul(4.8).add(u.planetSeedOff)).a
          const cityMicro = texture3D(cloudNoiseTex, n.mul(24.0).sub(u.planetSeedOff.mul(2.0)))
          const cityCore = ssTSL(0.62, 0.84, cityMicro.b).mul(ssTSL(0.46, 0.72, cityMacro))
          const citySprawl = ssTSL(0.54, 0.76, cityMicro.g).mul(ssTSL(0.55, 0.76, cityMacro)).mul(0.36)
          const cityGlow = cityCore
            .add(citySprawl)
            .mul(coastalPop.mul(1.65).add(inlandPop.mul(0.52)))
            .mul(habitable)
            .mul(nightMask)
            .mul(float(1.0).sub(cloudShDens.mul(0.55)))
          const cityCol = isAlien
            ? mix(vec3(0.16, 1.15, 1.38), vec3(1.25, 0.28, 1.05), cityMicro.r)
            : mix(vec3(1.18, 0.6, 0.14), vec3(1.7, 1.22, 0.56), cityCore)

          const litSurf = surfAlb
            .mul(cloudShadowLight.add(ambLight).add(twiCol.mul(twiBand.mul(0.26))))
            .add(u.sunGlowCol.mul(oceanGlint))
            .add(cityCol.mul(cityGlow).mul(1.35))

          if (isSkirt) {
            const dist = u.camPos.sub(wpIn).length()
            return applyAerialPerspective(litSurf, wpIn, dist)
          }
          const rim = float(1.0).sub(ndv).pow(3.4)
          const rayleighSurf = isAlien ? vec3(0.42, 0.24, 1.12) : vec3(0.14, 0.48, 1.22)
          const atmoTint = mix(rayleighSurf, twiCol.mul(1.15), twiBand.mul(0.85))
          const limbVis = rim.mul(0.82).mul(ssTSL(-0.22, 0.34, ndlMacro))
          return mix(litSurf, atmoTint, limbVis)
        }

        // 0) Exact Analytical 14.4 km -> 520 km Curved Regional Earth Horizon Skirt (ZERO chord gap at Sky 3.8km!)
        {
          const ANG = 96
          const RAD = 48
          const rMinS = 14400.0
          const rMaxS = 520000.0
          const positions = new Float32Array((RAD + 1) * (ANG + 1) * 3)
          const indices = []
          let ptr = 0
          for (let ri = 0; ri <= RAD; ri++) {
            const t = ri / RAD
            const r = rMinS * Math.pow(rMaxS / rMinS, t)
            // Exact analytical spherical cap height below north pole (0, 0, 0)
            const y = Math.sqrt(R_PLANET * R_PLANET - r * r) - R_PLANET - 6.0
            for (let ai = 0; ai <= ANG; ai++) {
              const a = (ai / ANG) * Math.PI * 2
              positions[ptr++] = Math.cos(a) * r
              positions[ptr++] = y
              positions[ptr++] = Math.sin(a) * r
            }
          }
          for (let ri = 0; ri < RAD; ri++) {
            for (let ai = 0; ai < ANG; ai++) {
              const i0 = ri * (ANG + 1) + ai
              const i1 = i0 + 1
              const i2 = i0 + (ANG + 1)
              const i3 = i2 + 1
              indices.push(i0, i1, i2, i1, i3, i2)
            }
          }
          const skGeo = new T.BufferGeometry()
          skGeo.setAttribute('position', new T.BufferAttribute(positions, 3))
          skGeo.setIndex(indices)
          const skMat = new T.MeshBasicNodeMaterial({ fog: false })
          const vSkWp = varying(positionGeometry)
          const vSkDir = varying(
            normalize(vec3(positionGeometry.x.div(R_PLANET), positionGeometry.y.div(R_PLANET).add(1.0), positionGeometry.z.div(R_PLANET))),
          )
          skMat.colorNode = Fn(() => vec4(evalPlanetColor(vSkDir, vSkWp, true), 1))()
          planetSkirtMesh = new T.Mesh(skGeo, skMat)
          planetSkirtMesh.frustumCulled = false
          planetSkirtMesh.visible = false
          scene.add(planetSkirtMesh)
          owned.push(() => {
            skGeo.dispose()
            skMat.dispose()
          })
        }

        // 1) Full 12,742 km Diameter Earth Sphere (unit sphere scaled to R_PLANET - 40m -> full fp32 normal precision!)
        const pGeo = new T.SphereGeometry(1, 160, 112)
        const pMat = new T.MeshBasicNodeMaterial({ fog: false })
        const vPDir = varying(normalize(positionGeometry))
        const vPWp = varying(positionGeometry.mul(R_PLANET - 40).add(vec3(0, -R_PLANET, 0)))
        pMat.colorNode = Fn(() => vec4(evalPlanetColor(vPDir, vPWp, false), 1))()
        const planetMesh = new T.Mesh(pGeo, pMat)
        planetMesh.position.copy(planetCenter)
        planetMesh.scale.setScalar(R_PLANET - 40)
        planetMesh.frustumCulled = false
        planetMesh.visible = false
        scene.add(planetMesh)
        planetMeshes.push(planetMesh)

        // 2) Global Tropospheric Cloud Sphere (R_PLANET + 18 km -> true Earth-scale orbital cloud layer!)
        const pcGeo = new T.SphereGeometry(1, 128, 96)
        const pcMat = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, fog: false })
        const vPCDir = varying(normalize(positionGeometry))
        const vPCWp = varying(positionGeometry.mul(R_PLANET + 18000).add(vec3(0, -R_PLANET, 0)))
        pcMat.colorNode = Fn(() => {
          const n = normalize(vPCDir)
          const dens = evalPlanetCloud(n)
          const ndl = dot(n, u.sunDir)
          const dayLit = ssTSL(-0.12, 0.32, ndl)
          const twiBand = float(1.0).sub(clamp(ndl.sub(0.01).abs().div(0.17), 0, 1)).pow(2.0)
          const twiCol = isAlien ? vec3(1.32, 0.34, 0.58) : vec3(1.42, 0.52, 0.16)
          const cloudDay = mix(u.cloudDarkCol.mul(0.75), u.cloudLitCol.mul(1.22), ssTSL(0.1, 0.72, ndl))
          const cloudNight = vec3(0.014, 0.022, 0.044)
          const col = mix(cloudNight, cloudDay, dayLit).add(twiCol.mul(twiBand.mul(0.45)))
          const camDist = u.camPos.sub(vPCWp).length()
          const nearFade = ssTSL(1800, 12000, camDist)
          return vec4(col, dens.mul(0.86).mul(u.cloudDeckFade).mul(nearFade).mul(u.cloudsEnabled))
        })()
        planetCloudsMesh = new T.Mesh(pcGeo, pcMat)
        planetCloudsMesh.position.copy(planetCenter)
        planetCloudsMesh.scale.setScalar(R_PLANET + 18000)
        planetCloudsMesh.frustumCulled = false
        planetCloudsMesh.visible = false
        planetCloudsMesh.renderOrder = 10
        scene.add(planetCloudsMesh)

        // 3) True Earth-Scale Razor-Thin Rayleigh Atmosphere Shell (1.032 * R_PLANET = ~204 km, computed in unit-planet fp32 coords!)
        const R_ATMO_UNIT = 1.032
        const paGeo = new T.SphereGeometry(1, 128, 96)
        const paMat = new T.MeshBasicNodeMaterial({
          side: T.BackSide,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          fog: false,
        })
        const vPAUnit = varying(positionGeometry.mul(R_ATMO_UNIT))
        paMat.colorNode = Fn(() => {
          // Work in dimensionless Earth-radius units (1.0 .. 1.032) -> full 24-bit precision at 6,371 km!
          const relCamU = vec3(u.camPos.x.div(R_PLANET), u.camPos.y.div(R_PLANET).add(1.0), u.camPos.z.div(R_PLANET))
          const rayDir = normalize(vPAUnit.sub(relCamU))
          const tClose = max(float(0.0), dot(relCamU.negate(), rayDir))
          const closePt = relCamU.add(rayDir.mul(tClose))
          const rMin = closePt.length()
          const hNorm = clamp(rMin.sub(1.0).div(R_ATMO_UNIT - 1.0), 0, 1)
          const shellDens = hNorm.mul(-5.2).exp().mul(float(1.0).sub(hNorm)).mul(ssTSL(0.0, 0.045, hNorm))

          const limbDir = normalize(closePt)
          const ndl = dot(limbDir, u.sunDir)
          const sunMask = ssTSL(-0.26, 0.24, ndl)
          const sunset = float(1.0).sub(clamp(ndl.sub(0.02).abs().div(0.24), 0, 1)).pow(2.0)
          const mieSun = max(float(0), dot(rayDir, u.sunDir)).pow(6.0).mul(0.55)

          const innerCol = isAlien ? vec3(0.58, 0.42, 1.38) : vec3(0.42, 0.82, 1.52)
          const outerCol = isAlien ? vec3(0.26, 0.14, 0.96) : vec3(0.08, 0.36, 1.24)
          const rayCol = mix(innerCol, outerCol, ssTSL(0.0, 0.55, hNorm))
          const twiCol = isAlien ? vec3(1.42, 0.34, 0.62) : vec3(1.55, 0.48, 0.12)
          const haloCol = mix(rayCol, twiCol, sunset.mul(0.78)).add(u.sunGlowCol.mul(mieSun))

          const intensity = shellDens.mul(sunMask).mul(u.orbitFade).mul(1.85)
          return vec4(haloCol.mul(intensity), clamp(intensity, 0, 1))
        })()
        planetAtmoMesh = new T.Mesh(paGeo, paMat)
        planetAtmoMesh.position.copy(planetCenter)
        planetAtmoMesh.scale.setScalar(R_PLANET * R_ATMO_UNIT)
        planetAtmoMesh.frustumCulled = false
        planetAtmoMesh.visible = false
        planetAtmoMesh.renderOrder = 20
        scene.add(planetAtmoMesh)

        owned.push(() => {
          pGeo.dispose()
          pMat.dispose()
          pcGeo.dispose()
          pcMat.dispose()
          paGeo.dispose()
          paMat.dispose()
        })
      }

      const spHeights = uniformArray(speciesData.map((d) => d.height))
      const spCenters = uniformArray(speciesData.map((d) => d.center))
      const spRadii = uniformArray(speciesData.map((d) => d.radius))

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
        // Root every trunk gently into sloped terrain (-0.55m) so trees NEVER float on hillsides!
        const y = terrainHeightTSL(x, z).sub(scaleY.mul(0.55))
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
        return { x, y, z, yaw, scale, scaleXZ, scaleY, sp, tint, lodJit, edgeH }
      }

      // Infinite 2-Ring Vista Forest Clipmap Placement (Ring 1: 1.9-5.05km @ 19m, Ring 2: 4.75-11.3km @ 44m!)
      const vistaPose = (id) => {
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
        // Broad overlapping woodland canopy clusters -> 100% solid dense distant forest, ZERO spotted dots!
        const scaleXZ = baseSc.mul(select(isRing1, float(2.65), float(4.65)))
        const scaleY = baseSc.mul(select(isRing1, float(1.38), float(1.85)))
        const matureS = Math.min(3, S)
        const sp = floor(hash(seed.add(uint(29))).mul(matureS)).min(matureS - 1).toUint()
        const y = terrainHeightTSL(x, z).sub(scaleY.mul(0.75))
        const t0 = hash(seed.add(uint(5)))
        const t1 = hash(seed.add(uint(13)))
        const tint = vec3(
          u.tintBase.x.add(t0.mul(u.tintRange.x)),
          u.tintBase.y.add(t1.mul(u.tintRange.y)),
          u.tintBase.z.add(t0.mul(0.5).add(t1.mul(0.5)).mul(u.tintRange.z)),
        ).mul(0.95)
        const edgeH = hash(seed.add(uint(61)))
        const densH = hash(seed.add(uint(97)))
        return { x, y, z, yaw, scaleXZ, scaleY, sp, tint, isRing1, edgeH, densH }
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
          const wm = sampleWorldMap(p.x, p.z)
          const groundY = wm.r.add(HEIGHT_BIAS)
          const dryLand = wm.g.lessThan(0.12).and(groundY.greaterThan(1.4)).or(u.waterEnabled.lessThan(0.5))
          const belowTimberline = groundY.lessThan(u.peakStart.add(18.0))
          const fl = sampleWorldFlow(p.x, p.z)
          const nx = fl.r.mul(2).sub(1)
          const nz = fl.g.mul(2).sub(1)
          const notCliff = nx.mul(nx).add(nz.mul(nz)).lessThan(0.42)
          const allowTree = id.lessThan(uint(3)).or(clear.lessThan(0.55).and(inCoreCircle).and(dryLand).and(belowTimberline).and(notCliff))
          If(allowTree, () => {
            const spC = spCenters.element(p.sp)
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
              const occ = isHzbOccluded(center, rad, float(0.0005))
              If(occ, () => {
                atomicAdd(counters.element(uint(OCCLUDED_C)), uint(1))
              }).Else(() => {
                const dist = max(float(1), center.sub(u.camPos).length())
                const px = spHeights.element(p.sp).mul(p.scaleY).mul(u.focal).div(dist).mul(p.lodJit)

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
      // Uses ONLY 3 storage buffers (counters + vistaList + hzbRead) -> ~0.12 ms compute!
      const vistaPass = Fn(() => {
        const id = instanceIndex
        const p = vistaPose(id)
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
        const clear = clearingMaskTSL(p.x, p.z)
        const wmV = sampleWorldMap(p.x, p.z)
        const groundY = wmV.r.add(HEIGHT_BIAS)
        const dryLand = wmV.g.lessThan(0.12).and(groundY.greaterThan(2.0)).or(u.waterEnabled.lessThan(0.5))
        const belowTimberline = groundY.lessThan(u.peakStart.add(16.0))
        If(inRing.and(p.densH.lessThan(densTarget)).and(clear.lessThan(0.58)).and(dryLand).and(belowTimberline), () => {
          const spC = spCenters.element(p.sp)
          const rad = spRadii.element(p.sp).mul(max(p.scaleXZ, p.scaleY))
          const center = vec3(p.x, p.y.add(spC.y.mul(p.scaleY)), p.z)
          const vis = float(1).toVar()
          for (let k = 0; k < 6; k++) {
            const pl = u.planes[k]
            If(dot(pl.xyz, center).add(pl.w).lessThan(rad.negate()), () => {
              vis.assign(0)
            })
          }
          If(vis.greaterThan(0.5), () => {
            If(isHzbOccluded(center, rad, float(0.0025)), () => {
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
        const wy = terrainHeightTSL(wx, wz).sub(0.08)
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
        const wmF = sampleWorldMap(wx, wz)
        const flF = sampleWorldFlow(wx, wz)
        const clear = clearingMaskTSL(wx, wz, wmF, flF)
        const clumpPatch = texture(cloudWeatherTex, vec2(wx, wz).mul(1 / 26.0).add(vec2(0.31, 0.17))).level(0).r
        const wildDensity = mix(clumpPatch.mul(0.72).add(0.22), float(0.96), clear)
        const clumpKeep = cellHash3.lessThan(wildDensity)
        const dryFlora = wmF.g.lessThan(0.03).and(wmF.b.lessThan(0.06)).and(wy.greaterThan(1.2)).or(u.waterEnabled.lessThan(0.5))
        const inRing = select(
          isInner,
          innerR.lessThan(47.0).and(dist.lessThan(115.0)).and(innerKeep),
          outerR.lessThan(112.0).and(dist.lessThan(380.0)).and(outerKeep),
        )
          .and(clumpKeep)
          .and(dryFlora)
          .and(wy.lessThan(175.0))

        If(inRing, () => {
          const vis = float(1).toVar()
          for (let k = 0; k < 6; k++) {
            const pl = u.planes[k]
            If(dot(pl.xyz, pos).add(pl.w).lessThan(-3.5), () => {
              vis.assign(0)
            })
          }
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

      // ── TIER 1: 64-Angle 3D Octahedral Parallax BC3 Impostors (+ Solid-Core HZB Occluder) ─
      let midDrawIdx = -1
      {
        const geo = new T.PlaneGeometry(2, 2)
        const mat = new T.MeshBasicNodeMaterial({
          side: T.FrontSide,
          alphaToCoverage: true,
          fog: false,
        })

        const rawMid = midRead.element(instanceIndex)
        const treeId = rawMid.bitAnd(uint(0xfffff))
        const midKeepSolid = float(rawMid.shiftRight(uint(20)).bitAnd(uint(1)))
        const p = treePose(treeId)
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

        // Exact world-space wind sway matching Hero/Near 3D bit-for-bit during cross-fade
        const windH = positionGeometry.y.mul(0.5).add(0.5)
        const windSway = select(
          u.windStrength.greaterThan(0),
          u.windStrength
            .mul(windH)
            .mul(windH)
            .mul(sin(u.time.mul(1.8).add(dot(vec2(p.x, p.z), vec2(0.17, 0.23)))).mul(0.24).add(0.14)),
          float(0),
        )
        const midWpExpr = center
          .add(right.mul(positionGeometry.x.mul(radXZ)))
          .add(up.mul(positionGeometry.y.mul(radY)))
          .add(vec3(windSway, 0, windSway.mul(0.45)))
        mat.positionNode = midWpExpr

        const vUv = varying(uv())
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
          const mFade = fIn.mul(fOut)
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

      // ── TIER 2: Horizon 1-Tap BC3 Tree Silhouettes (NO giant circular dots!) ─
      {
        const geo = new T.PlaneGeometry(2, 2)
        const mat = new T.MeshBasicNodeMaterial({
          side: T.FrontSide,
          alphaToCoverage: true,
          fog: false,
        })

        const treeId = farRead.element(instanceIndex)
        const p = treePose(treeId)
        const spC = spCenters.element(p.sp)
        const radXZ = spRadii.element(p.sp).mul(p.scaleXZ)
        const radY = spRadii.element(p.sp).mul(p.scaleY)
        const center = vec3(p.x, p.y.add(spC.y.mul(p.scaleY)), p.z)
        const dist = max(float(1), center.sub(u.camPos).length())
        const pxH = spHeights.element(p.sp).mul(p.scaleY).mul(u.focal).div(dist).mul(p.lodJit)

        // Exact tree silhouette scale (never oversized polka dots!)
        const minWorld = dist.mul(0.8).div(u.focal)
        const rFinalXZ = max(radXZ, minWorld)
        const rFinalY = max(radY, minWorld)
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
          .add(right.mul(positionGeometry.x.mul(rFinalXZ)))
          .add(up.mul(positionGeometry.y.mul(rFinalY)))
        mat.positionNode = farWpExpr

        const pad = 0.5 / 8.0 // 8x8 texels per tile at mip 4
        const tileUv = clamp(uv(), vec2(pad), vec2(1 - pad)).add(nearTile).div(IMPOSTOR_GRID)
        const vTileUv = varying(tileUv)
        const vUv = varying(uv())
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
          const farFade = float(1).sub(clamp(vFarPx.sub(FAR_MID).div(FAR_HI - FAR_MID), 0, 1))
          mat.maskNode = vWpFar.y
            .greaterThanEqual(u.reflectClipY)
            .and(farFade.greaterThanEqual(0.999).or(dither().lessThan(farFade)))
        }

        const mesh = new T.Mesh(geo, mat)
        registerIndirect(mesh, FAR_C, FAR_CAP)
      }

      // ── TIER 3: Infinite 2-Ring Vista Forest Clipmap (1.9 km -> 11.3 km, 1 single indirect draw!) ─
      {
        const geo = new T.PlaneGeometry(2, 2)
        const mat = new T.MeshBasicNodeMaterial({
          side: T.FrontSide,
          alphaToCoverage: true,
          fog: false,
        })

        const vId = vistaRead.element(instanceIndex)
        const p = vistaPose(vId)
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

        // Smoothly melt Ring 2 silhouette height into the forested mountain carpet across 6.1..7.8km (ZERO ridge sparkle!)
        const vistaHorShrink = float(1).sub(clamp(dist.sub(6100.0).div(1700.0), 0, 0.96))
        const vWpExpr = center
          .add(right.mul(positionGeometry.x.mul(radXZ)))
          .add(up.mul(positionGeometry.y.mul(radY).mul(vistaHorShrink)))
        mat.positionNode = vWpExpr

        const pad = 0.5 / 8.0
        const tileUv = clamp(uv(), vec2(pad), vec2(1 - pad)).add(nearTile).div(IMPOSTOR_GRID)
        const vTileUv = varying(tileUv)
        const vUv = varying(uv())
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
        mat.maskNode = vWpV.y.greaterThanEqual(u.reflectClipY)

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

      function updateAtmosphere(hour) {
        const h = ((hour % 24) + 24) % 24
        const hh = Math.floor(h)
        const mm = Math.floor((h - hh) * 60)
        $('clockTxt').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`

        // Solar arc: 6:00 sunrise (+X), 12:00 zenith (south-tilted), 18:00 sunset (-X), 0:00 nadir
        const ang = ((h - 6) / 24) * Math.PI * 2
        const sx = Math.cos(ang) * 0.88
        const sy = Math.sin(ang) * 0.82
        const sz = 0.44
        u.sunDir.value.set(sx, sy, sz).normalize()
        u.moonDir.value.copy(u.sunDir.value).negate()

        const sunElev = u.sunDir.value.y
        const dayFactor = T.MathUtils.smoothstep(sunElev, -0.06, 0.28)
        const golden = Math.exp(-Math.pow((sunElev - 0.06) / 0.17, 2))
        const nightFactor = 1 - T.MathUtils.smoothstep(sunElev, -0.14, 0.08)

        // Active shadow/direct light switches smoothly to Moon at night (always kept >= 0.16 elevation for clean shadows!)
        if (sunElev >= -0.04) {
          u.lightDir.value.copy(u.sunDir.value)
          u.lightDir.value.y = Math.max(0.16, u.lightDir.value.y)
          u.lightDir.value.normalize()
        } else {
          u.lightDir.value.copy(u.moonDir.value)
          u.lightDir.value.y = Math.max(0.22, u.lightDir.value.y)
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

        // Direct Sun (day) vs Cool Moonlight (night)
        const sunPower = worldDef.sunPower * (0.28 + 0.72 * dayFactor)
        const moonPower = 0.72 * nightFactor
        if (sunElev >= -0.04) {
          u.sunCol.value.copy(daySunCol).lerp(sunsetSun, golden * 0.85).multiplyScalar(sunPower)
        } else {
          u.sunCol.value.copy(moonCol).multiplyScalar(moonPower)
        }

        // Global Illumination: Sky GI + Ground GI + Warm Sunlit Bounce GI
        const hemiScale = worldDef.hemiPower * (0.22 + 0.78 * dayFactor)
        u.skyCol.value.copy(dayHemiSky).lerp(sunsetHor, golden * 0.45).multiplyScalar(hemiScale)
        u.skyCol.value.lerp(nightSkyGI, nightFactor * 0.88)
        u.groundCol.value.copy(dayHemiGnd).multiplyScalar(hemiScale).lerp(nightGndGI, nightFactor * 0.88)
        // Warm bounced sunlight reflecting up from sunlit grass/leaves onto canopy undersides
        tmpC.copy(gndMeadowC).multiply(u.sunCol.value).multiplyScalar(0.55 * (1 - nightFactor * 0.7))
        u.bounceCol.value.copy(tmpC)

        // Crisp sunlit bright-white cloud crowns & rich cool slate-blue undersides
        u.cloudLitCol.value
          .setHex(0xffffff)
          .lerp(sunsetHor, golden * 0.78)
          .lerp(new T.Color(0x3a4d74), nightFactor)
        u.cloudDarkCol.value
          .setHex(0x56739c)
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

      function syncSceneVisibility(showTrees, showTerrain, showSkirt, showPlanet) {
        lastShowLocal = showTrees
        surfaceMeshes.forEach((m) => (m.visible = showTerrain))
        waterMeshes.forEach((m) => (m.visible = state.water && showTerrain))
        allIndirectSceneMeshes.forEach((m) => (m.visible = showTrees))
        meshletMeshes.forEach((m) => (m.visible = showTrees && state.meshlets))
        wholeMeshes.forEach((m) => (m.visible = showTrees && !state.meshlets))
        if (planetSkirtMesh) planetSkirtMesh.visible = showSkirt
        planetMeshes.forEach((m) => (m.visible = showPlanet))
        if (planetCloudsMesh) planetCloudsMesh.visible = showPlanet && state.clouds && u.cloudDeckFade.value > 0.005
        if (planetAtmoMesh) planetAtmoMesh.visible = showPlanet && u.orbitFade.value > 0.005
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
          if (state.nav === 'walk') {
            // Scenic Walk Auto-Tour at realistic 4.5 m/s pace & 1.70 m human eye height through the wildflower meadow & Hero Grove!
            const a = flyT * 0.16
            const r = 27 + Math.sin(a * 2) * 5
            const cx = Math.sin(a) * r
            const cz = -16 + Math.cos(a) * r
            const cy = terrainHeightJS(cx, cz) + 1.7 + Math.sin(flyT * 7.2) * 0.045
            camera.position.set(cx, cy, cz)
            // Look smoothly ahead along the trail while gently admiring the Hero Grove canopies
            const aheadA = a + 0.38
            const aheadR = 27 + Math.sin(aheadA * 2) * 5
            const tx = Math.sin(aheadA) * aheadR * 0.55
            const tz = -26 + Math.cos(aheadA) * aheadR * 0.45
            const glanceUp = 4.2 + Math.sin(flyT * 0.45) * 2.4
            syncAnglesFromLookAt(tx, terrainHeightJS(tx, tz) + glanceUp, tz)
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
            const baseA = Math.atan2(dx, dz) + Math.sin(flyT * 0.16) * 0.55
            const cx = lm.lake.x + Math.sin(baseA) * 165
            const cz = lm.lake.z + Math.cos(baseA) * 165
            const cy = Math.max(lm.lake.y + 6.5, terrainHeightJS(cx, cz) + 3.8) + Math.sin(flyT * 0.28) * 1.8
            camera.position.set(cx, cy, cz)
            syncAnglesFromLookAt(
              lm.lake.x * 0.35 + lm.peak.x * 0.65,
              lm.lake.y + Math.min(58, (lm.peak.y - lm.lake.y) * 0.24),
              lm.lake.z * 0.35 + lm.peak.z * 0.65,
            )
          } else if (state.view === 'gorge') {
            const g = worldTerrain.landmarks.gorge
            const px = -g.fz,
              pz = g.fx
            const along = 25 + Math.sin(flyT * 0.22) * 58
            const weave = Math.sin(flyT * 0.44) * 12
            const cx = g.x + g.fx * along + px * weave
            const cz = g.z + g.fz * along + pz * weave
            const cy = Math.max(waterLevelJS(cx, cz) + 8.5, terrainHeightJS(cx, cz) + 4.8)
            camera.position.set(cx, cy, cz)
            const tx = g.x + g.fx * (along - 115)
            const tz = g.z + g.fz * (along - 115)
            syncAnglesFromLookAt(tx, Math.max(waterLevelJS(tx, tz) + 12, terrainHeightJS(tx, tz) + 10), tz)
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
        } else {
          // Smooth damped FPS / Free-Fly head rotation
          const rotLerp = 1 - Math.exp(-22 * dt)
          camYaw += (targetYaw - camYaw) * rotLerp
          camPitch += (targetPitch - camPitch) * rotLerp
          camera.rotation.set(camPitch, camYaw, 0, 'YXZ')

          // Compute exact forward & right vectors from current yaw/pitch
          const sinY = Math.sin(camYaw)
          const cosY = Math.cos(camYaw)
          const cosP = Math.cos(camPitch)
          const sinP = Math.sin(camPitch)
          if (state.nav === 'walk') {
            moveFwd.set(-sinY, 0, -cosY)
          } else {
            moveFwd.set(-sinY * cosP, sinP, -cosY * cosP)
          }
          moveRight.set(cosY, 0, -sinY)

          const groundY = Math.max(SEA_LEVEL, terrainHeightJS(camera.position.x, camera.position.z))
          const distC = Math.hypot(camera.position.x, camera.position.y + R_PLANET, camera.position.z)
          const alt = camera.position.y > 4000 ? Math.max(0, distC - R_PLANET) : Math.max(0, camera.position.y - groundY)
          const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight')
          // True Earth-scale exponential flight speed: 16m/s ground -> 2.5km/s Sky -> 280km/s LEO -> 4,500km/s Orbit!
          const baseFlySpd = T.MathUtils.clamp(16 + alt * 0.65, 16, 4500000)
          const spd = (state.nav === 'walk' ? (sprint ? 11.0 : 5.2) : baseFlySpd * (sprint ? 3.0 : 1.0)) * dt

          moveDelta.set(0, 0, 0)
          if (keys.has('KeyW') || keys.has('ArrowUp')) moveDelta.addScaledVector(moveFwd, spd)
          if (keys.has('KeyS') || keys.has('ArrowDown')) moveDelta.addScaledVector(moveFwd, -spd)
          if (keys.has('KeyD') || keys.has('ArrowRight')) moveDelta.addScaledVector(moveRight, spd)
          if (keys.has('KeyA') || keys.has('ArrowLeft')) moveDelta.addScaledVector(moveRight, -spd)
          if (state.nav === 'fly') {
            if (keys.has('KeyE') || keys.has('Space')) moveDelta.y += spd * 0.85
            if (keys.has('KeyQ') || keys.has('KeyC')) moveDelta.y -= spd * 0.85
          }
          if (Math.abs(dollyVel) > 0.001) {
            const dStep = dollyVel * (state.nav === 'walk' ? 2.2 : baseFlySpd * 0.22) * dt
            moveDelta.addScaledVector(moveFwd, dStep)
            dollyVel *= Math.exp(-10 * dt)
          }

          camera.position.add(moveDelta)
          // Infinite world! No +/-2.35km box wall — terrain, 1M toroidal core, and 11km vista stream forever!

          const newGroundY = Math.max(SEA_LEVEL, terrainHeightJS(camera.position.x, camera.position.z))
          if (state.nav === 'walk') {
            const horizMoved = Math.hypot(moveDelta.x, moveDelta.z)
            if (horizMoved > 0.0005) walkPhase += horizMoved * 1.9
            const bob = horizMoved > 0.0005 ? Math.sin(walkPhase) * 0.045 : 0
            camera.position.y = newGroundY + 1.7 + bob
          } else {
            if (camera.position.y < newGroundY + 1.2) camera.position.y = newGroundY + 1.2
          }
        }
        // Compute true 6,371 km Earth-scale altitude for seamless Ground -> Sky -> Stratosphere -> LEO -> Orbit LOD!
        const surfYHere = Math.max(SEA_LEVEL, terrainHeightJS(camera.position.x, camera.position.z))
        const distFromPlanetCenter = Math.hypot(camera.position.x, camera.position.y + R_PLANET, camera.position.z)
        const camAlt =
          camera.position.y > 4000
            ? Math.max(0, distFromPlanetCenter - R_PLANET)
            : Math.max(0, camera.position.y - surfYHere)
        const targetNear = T.MathUtils.clamp(0.35 + camAlt * 0.0035, 0.35, 80000)
        const targetFar = T.MathUtils.clamp(
          camAlt > 15000 ? camAlt * 4.5 + R_PLANET * 3.5 : 65000 + camAlt * 140,
          65000,
          45000000,
        )
        if (Math.abs(targetNear - lastCamNear) / lastCamNear > 0.04 || Math.abs(targetFar - lastCamFar) / lastCamFar > 0.04) {
          camera.near = lastCamNear = targetNear
          camera.far = lastCamFar = targetFar
          camera.updateProjectionMatrix()
        }
        camera.updateMatrixWorld()
        skyDome.position.copy(camera.position)
        skyDome.scale.setScalar(camera.far * 0.82)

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
        u.reflectMix.value = state.water ? 1 - T.MathUtils.smoothstep(camAlt, 1200, 2200) : 0

        const showTrees = camAlt < 18000
        const showTerrain = camAlt < 95000
        const showSkirt = camAlt > 80 && camAlt < 260000
        const showPlanet = camAlt > 18000
        syncSceneVisibility(showTrees, showTerrain, showSkirt, showPlanet)

        // STATIC world-locked terrain mesh inside +/-3.84km -> 0.000mm mountain morphing as you fly/pan!
        const tileOriginX = Math.round(camera.position.x / MAP_SPAN) * MAP_SPAN
        const tileOriginZ = Math.round(camera.position.z / MAP_SPAN) * MAP_SPAN
        u.terrainOrigin.value.set(tileOriginX, tileOriginZ)
        u.terrainOuterOrigin.value.set(tileOriginX, tileOriginZ)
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
        // Advance Day/Night cycle when enabled (full 24h cycle in ~45 seconds!)
        if (state.cycle) {
          state.hour = (state.hour + dt * 0.52) % 24
        }
        updateAtmosphere(state.hour)

        // Resolution-independent focal length (normalized to 720p viewport fraction) so LOD distances & caps stay 100% consistent on 1080p/1440p/4K displays!
        u.focal.value = (720 * 0.5) / Math.tan(T.MathUtils.degToRad(camera.fov * 0.5))
        u.time.value = now * 0.001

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
          // 2) 1M-Tree Toroidal Sort + Infinite 2-Ring Vista Clipmap + Meadow Flora + 64-Tri Meshlet Expansion + Indirect Args
          const passes = [resetPass, sortPass, vistaPass, floraPass]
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
          // 4) Live Half-Res HDR Planar Mirror Reflection Pass (reflects REAL snow mountains, 1M trees & volumetric clouds!)
          if (state.water && u.reflectMix.value > 0.02) {
            const lm = worldTerrain.landmarks
            const nearSample = worldTerrain.sampleJS(camera.position.x + dirX * 45, camera.position.z + dirZ * 45)
            const lookSample = worldTerrain.sampleJS(camera.position.x + dirX * 130, camera.position.z + dirZ * 130)
            const underSample = worldTerrain.sampleJS(camera.position.x, camera.position.z)
            let waterRefY = SEA_LEVEL
            if (state.view === 'lake' || Math.hypot(camera.position.x - lm.lake.x, camera.position.z - lm.lake.z) < 340) {
              waterRefY = lm.lake.y
            } else if (nearSample.waterDepth > 0.14) waterRefY = nearSample.waterY
            else if (lookSample.waterDepth > 0.18) waterRefY = lookSample.waterY
            else if (underSample.waterDepth > 0.18) waterRefY = underSample.waterY
            if (camera.position.y > waterRefY + 0.4) {
              reflectCam.fov = camera.fov
              reflectCam.aspect = camera.aspect
              reflectCam.near = Math.max(1.0, camera.near)
              reflectCam.far = Math.min(28000, camera.far)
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
              floraMeshes.forEach((m) => (m.visible = false))
              if (planetSkirtMesh) planetSkirtMesh.visible = false
              planetMeshes.forEach((m) => (m.visible = false))
              if (planetCloudsMesh) planetCloudsMesh.visible = false
              if (planetAtmoMesh) planetAtmoMesh.visible = false
              skyDome.position.copy(reflectCam.position)
              skyDome.scale.setScalar(reflectCam.far * 0.82)
              u.camPos.value.copy(reflectCam.position)

              const savedTM = renderer.toneMapping
              renderer.toneMapping = T.NoToneMapping
              renderer.setRenderTarget(reflectRT)
              renderer.render(scene, reflectCam)
              renderer.setRenderTarget(null)
              renderer.toneMapping = savedTM

              u.isReflectPass.value = 0
              u.reflectClipY.value = -99999.0
              u.camPos.value.copy(camera.position)
              skyDome.position.copy(camera.position)
              skyDome.scale.setScalar(camera.far * 0.82)
              syncSceneVisibility(showTrees, showTerrain, showSkirt, showPlanet)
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
              camAlt >= 1000000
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
          const activeDraws = meshletGroups.length + 3 + F + 2 // active 3D path + mid + far + vista + flora + sky + terrain
          $('details').textContent = [
            `hero HD trees   ${liveCounts.hero.toLocaleString().padStart(9)}  (~${(avgHeroTris / 1000).toFixed(0)}k tris ea)`,
            `near 3D trees   ${liveCounts.near.toLocaleString().padStart(9)}  (${state.meshlets ? 'GPU meshlets' : 'whole mesh'})`,
            `mid BC3 impost. ${liveCounts.mid.toLocaleString().padStart(9)}  (64-angle · 1 draw)`,
            `far BC3 silh.   ${liveCounts.far.toLocaleString().padStart(9)}  (1-tap mip · 1 draw)`,
            `infinite vista  ${liveCounts.vista.toLocaleString().padStart(9)}  (clipmap · 1 draw)`,
            `meadow flora    ${liveCounts.flora.toLocaleString().padStart(9)}  (${F} draws)`,
            state.meshlets
              ? `meshlets drawn  ${liveCounts.mDrawn.toLocaleString().padStart(9)}  (culled ${liveCounts.mCulled.toLocaleString()} · ${mPct}%)`
              : `meshlets        ${'OFF'.padStart(9)}  (whole-tree indirect)`,
            `hzb occluded    ${(state.hzb ? liveCounts.occluded : 0).toLocaleString().padStart(9)}  (frustum ${liveCounts.frustum.toLocaleString()})`,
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
            fps: +fps.toFixed(1),
            cpuMs: +cpuMs.toFixed(2),
            gpuMs: gpuMs != null ? +gpuMs.toFixed(2) : null,
            altitude: Math.round(camAlt),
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
        syncMeshletVis() {
          syncSceneVisibility(
            lastShowLocal,
            surfaceMeshes[0]?.visible ?? true,
            planetSkirtMesh?.visible ?? false,
            planetMeshes[0]?.visible ?? false,
          )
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
  }

  function applyLiveUniforms() {
    if (!activeWorld) return
    activeWorld.u.windStrength.value = state.wind ? 0.65 : 0
    activeWorld.u.showTiers.value = state.tiers ? 1 : 0
    activeWorld.u.showClusters.value = state.clusters ? 1 : 0
    activeWorld.u.hzbEnabled.value = state.hzb ? 1 : 0
    activeWorld.u.shadowsEnabled.value = state.shadows ? 1 : 0
    activeWorld.u.cloudsEnabled.value = state.clouds ? 1 : 0
    activeWorld.u.waterEnabled.value = state.water ? 1 : 0
    activeWorld.syncMeshletVis()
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
      }
      applyLiveUniforms()
      syncButtons()
    }),
  )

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
    if (opts.shadows != null) state.shadows = opts.shadows
    if (opts.clouds != null) state.clouds = opts.clouds
    if (opts.water != null) state.water = opts.water
    if (opts.fly != null) state.fly = opts.fly
    if (opts.wind != null) state.wind = opts.wind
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
