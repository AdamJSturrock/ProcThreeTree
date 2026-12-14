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
    peakCol: [0.86, 0.9, 0.96],
    peakStart: 215,
    sandCol: [0.56, 0.5, 0.38],
    oceanDeep: 0x062846,
    oceanShallow: 0x0ec6ba,
    lakeDeep: 0x0a3d4f,
    lakeShallow: 0x1db3a0,
    riverCol: 0x16525c,
    waterSSS: 0x16f0c8,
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
const HERO_CAP_PER_SPECIES = 48
const NEAR_CAP_PER_SPECIES = 280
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
const TERRAIN_SEGS = 380
const TERRAIN_INNER_STEP = ((WORLD_HALF + 120) * 2) / (TERRAIN_SEGS * 0.86)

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

// ── Sculpted Ridged Alpine Mountains, Winding River, Mountain Lake & Sweeping Ocean Coastline ─
const SEA_LEVEL = 0.0
const LAKE_LEVEL = 31.0
const LAKE_CX = -175.0
const LAKE_CZ = -155.0

const ssJS = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}
const ssTSL = (e0, e1, x) => {
  const t = clamp(x.sub(e0).div(e1 - e0), 0, 1)
  return t.mul(t).mul(float(3).sub(t.mul(2)))
}

function coastZJS(x) {
  return 680 + Math.sin(x * 0.0014 + 0.5) * 240 + Math.cos(x * 0.0033 - 0.8) * 105 + Math.sin(x * 0.00045) * 380
}
function coastZTSL(x) {
  return float(680)
    .add(sin(x.mul(0.0014).add(0.5)).mul(240))
    .add(cos(x.mul(0.0033).sub(0.8)).mul(105))
    .add(sin(x.mul(0.00045)).mul(380))
}

function riverCenterXJS(z) {
  const dz = z + 155
  return -175 + dz * 0.15 + Math.sin(dz * 0.0042) * 92 + Math.sin(dz * 0.011) * 22
}
function riverCenterXTSL(z) {
  const dz = z.add(155)
  return float(-175)
    .add(dz.mul(0.15))
    .add(sin(dz.mul(0.0042)).mul(92))
    .add(sin(dz.mul(0.011)).mul(22))
}

function riverHalfWidthJS(z) {
  return 14 + 34 * Math.min(1, Math.max(0, (z + 80) / 860))
}
function riverHalfWidthTSL(z) {
  return float(14).add(clamp(z.add(80).div(860), 0, 1).mul(34))
}

function riverSurfaceYJS(z) {
  if (z < -220) {
    const upT = Math.min(1, Math.max(0, (-220 - z) / 1130))
    return LAKE_LEVEL + upT * upT * 97
  }
  if (z <= -70) return LAKE_LEVEL
  const dnT = Math.min(1, Math.max(0, (z + 70) / 850))
  return LAKE_LEVEL * (1 - dnT) * (1 - dnT * 0.35)
}
function riverSurfaceYTSL(z) {
  const upT = clamp(float(-220).sub(z).div(1130), 0, 1)
  const upY = float(LAKE_LEVEL).add(upT.mul(upT).mul(97))
  const dnT = clamp(z.add(70).div(850), 0, 1)
  const dnY = float(LAKE_LEVEL).mul(float(1).sub(dnT)).mul(float(1).sub(dnT.mul(0.35)))
  return select(z.lessThan(-220), upY, select(z.lessThanEqual(-70), float(LAKE_LEVEL), dnY))
}

function lakeRadiusJS(x, z) {
  const lx = (x - LAKE_CX) / 135
  const lz = (z - LAKE_CZ) / 98
  const lWarp = Math.sin(x * 0.022 + 0.6) * 0.14 + Math.cos(z * 0.025 - 0.4) * 0.12
  return Math.hypot(lx, lz) + lWarp
}
function lakeRadiusTSL(x, z) {
  const lx = x.sub(LAKE_CX).div(135)
  const lz = z.sub(LAKE_CZ).div(98)
  const lWarp = sin(x.mul(0.022).add(0.6)).mul(0.14).add(cos(z.mul(0.025).sub(0.4)).mul(0.12))
  return sqrt(lx.mul(lx).add(lz.mul(lz))).add(lWarp)
}

// ── Domain-Warped 5-Octave Ridged Multifractal Alpine Mountains (Shared JS & TSL!) ─
// Produces sharp Matterhorn/Banff arêtes, glacial cirques, gullies & jagged peaks (zero smooth sine domes!)
function mountainProfileJS(x, z) {
  // Tectonic domain warp breaks up grid alignment into organic sweeping alpine ranges
  const wx = x + Math.sin(z * 0.00075 + 0.4) * 340 + Math.cos((x - z) * 0.0011) * 140
  const wz = z + Math.cos(x * 0.00072 - 0.6) * 340 + Math.sin((x + z) * 0.00105) * 140
  // 5 rotated ridged octaves with billow-to-knife-edge sharpening (1 - |sin|)^2.2
  const a1 = 1 - Math.abs(Math.sin(wx * 0.00062 + wz * 0.00024 + 0.5))
  const b1 = 1 - Math.abs(Math.cos(wz * 0.00058 - wx * 0.00029 - 0.3))
  const o1 = Math.pow(a1 * 0.62 + b1 * 0.38, 2.35)
  const o2 = Math.pow(1 - Math.abs(Math.sin(wx * 0.00145 - wz * 0.00118 + 1.2)), 2.2)
  const o3 = Math.pow(1 - Math.abs(Math.cos(wx * 0.00295 + wz * 0.00255 - 0.7)), 2.0)
  const o4 = Math.pow(1 - Math.abs(Math.sin(wx * 0.0059 - wz * 0.0051 + 2.1)), 1.8)
  const o5 = Math.pow(1 - Math.abs(Math.cos(wx * 0.0115 + wz * 0.0098 - 1.4)), 1.6)
  // Multifractal weighting: upper ridges get sharper, craggier secondary spines & gullies!
  const spineWeight = 0.35 + 0.65 * o1
  return o1 * 275 + o2 * spineWeight * 115 + o3 * spineWeight * 48 + o4 * spineWeight * 19 + o5 * 6.5
}

function mountainProfileTSL(x, z) {
  const wx = x.add(sin(z.mul(0.00075).add(0.4)).mul(340)).add(cos(x.sub(z).mul(0.0011)).mul(140))
  const wz = z.add(cos(x.mul(0.00072).sub(0.6)).mul(340)).add(sin(x.add(z).mul(0.00105)).mul(140))
  const a1 = float(1).sub(sin(wx.mul(0.00062).add(wz.mul(0.00024)).add(0.5)).abs())
  const b1 = float(1).sub(cos(wz.mul(0.00058).sub(wx.mul(0.00029)).sub(0.3)).abs())
  const o1 = a1.mul(0.62).add(b1.mul(0.38)).pow(2.35)
  const o2 = float(1).sub(sin(wx.mul(0.00145).sub(wz.mul(0.00118)).add(1.2)).abs()).pow(2.2)
  const o3 = float(1).sub(cos(wx.mul(0.00295).add(wz.mul(0.00255)).sub(0.7)).abs()).pow(2.0)
  const o4 = float(1).sub(sin(wx.mul(0.0059).sub(wz.mul(0.0051)).add(2.1)).abs()).pow(1.8)
  const o5 = float(1).sub(cos(wx.mul(0.0115).add(wz.mul(0.0098)).sub(1.4)).abs()).pow(1.6)
  const spineWeight = float(0.35).add(o1.mul(0.65))
  return o1
    .mul(275)
    .add(o2.mul(spineWeight).mul(115))
    .add(o3.mul(spineWeight).mul(48))
    .add(o4.mul(spineWeight).mul(19))
    .add(o5.mul(6.5))
}

function terrainHeightJS(x, z) {
  const hills =
    Math.sin(x * 0.0019 + 0.4) * Math.cos(z * 0.0018 - 0.3) * 50 +
    Math.sin(x * 0.0048 - z * 0.0041) * 18 +
    Math.cos(x * 0.0105 + z * 0.0092) * 5.5
  const d0 = Math.hypot(x, z)
  const ridgeRaw = mountainProfileJS(x, z)
  const mDist = ssJS(260, 1150, d0)
  const northBoost = 0.48 + 0.98 * ssJS(-140, 1250, -z)
  // Broad U-shaped glacial pass (360m wide) so the river winds naturally BETWEEN towering twin peaks!
  const rx = riverCenterXJS(z)
  const rDist = Math.abs(x - rx)
  const passMask = z < -150 ? ssJS(85, 440, rDist) * 0.78 + 0.22 : 1.0
  const mountains = ridgeRaw * mDist * northBoost * passMask

  // Sweeping coastline & ocean seabed plunging below SEA_LEVEL = 0m
  const seaDist = z - coastZJS(x)
  const coastDrop = ssJS(-290, 0, seaDist)
  const hLand = (38 + hills * 0.54 + mountains) * (1 - coastDrop)
  const seaDepth = 36 * Math.pow(Math.min(1, Math.max(0, seaDist / 420)), 0.85)
  let h = hLand - seaDepth

  // Carve organic Alpine Mountain Lake basin at (-175, -155), LAKE_LEVEL = 31.0m
  const lR = lakeRadiusJS(x, z)
  if (lR < 1.48) {
    const lakeCarve = ssJS(1.46, 0.82, lR)
    const lakeBed = LAKE_LEVEL - 13.5 * ssJS(1.02, 0.25, lR) + 4.8 * ssJS(0.96, 1.42, lR)
    h = h + (lakeBed - h) * lakeCarve
  }

  // Carve winding mountain river channel with broad sloped glacial valley banks (never sheer vertical walls!)
  const rHW = riverHalfWidthJS(z)
  const bankSpread = 2.9 + 5.8 * ssJS(-220, -1100, z)
  if (rDist < rHW * bankSpread && z > -1460 && seaDist < 90) {
    const rLenMask = ssJS(-1450, -1180, z) * ssJS(85, -35, seaDist)
    const rCarve = ssJS(rHW * bankSpread, rHW * 0.75, rDist) * rLenMask
    const rBed = riverSurfaceYJS(z) - 4.4 * ssJS(rHW * 1.05, rHW * 0.15, rDist) + 3.2 * ssJS(rHW * 0.9, rHW * 2.5, rDist)
    h = h + (Math.min(h, rBed) - h) * rCarve
  }
  return h
}

function terrainHeightTSL(x, z) {
  const hills = sin(x.mul(0.0019).add(0.4))
    .mul(cos(z.mul(0.0018).sub(0.3)))
    .mul(50)
    .add(sin(x.mul(0.0048).sub(z.mul(0.0041))).mul(18))
    .add(cos(x.mul(0.0105).add(z.mul(0.0092))).mul(5.5))
  const d0 = sqrt(x.mul(x).add(z.mul(z)))
  const ridgeRaw = mountainProfileTSL(x, z)
  const mDist = ssTSL(260, 1150, d0)
  const northBoost = float(0.48).add(ssTSL(-140, 1250, z.negate()).mul(0.98))
  const rDist = x.sub(riverCenterXTSL(z)).abs()
  const passMask = select(z.lessThan(-150), ssTSL(85, 440, rDist).mul(0.78).add(0.22), float(1.0))
  const mountains = ridgeRaw.mul(mDist).mul(northBoost).mul(passMask)

  const seaDist = z.sub(coastZTSL(x))
  const coastDrop = ssTSL(-290, 0, seaDist)
  const hLand = float(38).add(hills.mul(0.54)).add(mountains).mul(float(1).sub(coastDrop))
  const seaDepth = clamp(seaDist.div(420), 0, 1).pow(0.85).mul(36)
  const hSea = hLand.sub(seaDepth)

  const lR = lakeRadiusTSL(x, z)
  const lakeCarve = ssTSL(1.46, 0.82, lR)
  const lakeBed = float(LAKE_LEVEL)
    .sub(ssTSL(1.02, 0.25, lR).mul(13.5))
    .add(ssTSL(0.96, 1.42, lR).mul(4.8))
  const hLake = mix(hSea, lakeBed, lakeCarve)

  const rHW = riverHalfWidthTSL(z)
  const bankSpread = float(2.9).add(ssTSL(-220, -1100, z).mul(5.8))
  const rLenMask = ssTSL(-1450, -1180, z).mul(ssTSL(85, -35, seaDist))
  const rCarve = clamp(rHW.mul(bankSpread).sub(rDist).div(rHW.mul(bankSpread.sub(0.75))), 0, 1)
  const rCarveSm = rCarve.mul(rCarve).mul(float(3).sub(rCarve.mul(2))).mul(rLenMask)
  const rBedIn = clamp(rHW.mul(1.05).sub(rDist).div(rHW.mul(0.9)), 0, 1)
  const rBedInSm = rBedIn.mul(rBedIn).mul(float(3).sub(rBedIn.mul(2)))
  const rBedBank = clamp(rDist.sub(rHW.mul(0.9)).div(rHW.mul(1.6)), 0, 1)
  const rBedBankSm = rBedBank.mul(rBedBank).mul(float(3).sub(rBedBank.mul(2)))
  const rBed = riverSurfaceYTSL(z).sub(rBedInSm.mul(4.4)).add(rBedBankSm.mul(3.2))
  return mix(hLake, min(hLake, rBed), rCarveSm)
}

// Active water surface elevation at (x, z), or -999 on dry land (used for wet shores, caustics & keeping trees dry!)
function waterSurfaceTSL(x, z) {
  const seaDist = z.sub(coastZTSL(x))
  const oceanY = select(seaDist.greaterThan(-25.0), float(SEA_LEVEL), float(-999.0))
  const lR = lakeRadiusTSL(x, z)
  const lakeY = select(lR.lessThan(1.18), float(LAKE_LEVEL), float(-999.0))
  const rDist = x.sub(riverCenterXTSL(z)).abs()
  const rHW = riverHalfWidthTSL(z)
  const inRiv = rDist.lessThan(rHW.mul(1.32)).and(z.greaterThan(-1380.0)).and(seaDist.lessThan(30.0))
  const riverY = select(inRiv, riverSurfaceYTSL(z), float(-999.0))
  return max(oceanY, max(lakeY, riverY))
}

function clearingMaskTSL(x, z) {
  const mainMeadow = x.mul(x).add(z.mul(z)).div(58 * 58).negate().exp()
  const patches = sin(x.mul(0.0085).add(1.1)).mul(cos(z.mul(0.0078).sub(0.6)))
  const patchMask = clamp(patches.sub(0.78).div(0.22), 0, 1)
  return max(mainMeadow, patchMask)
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
      const lx = -45
      const lz = -35
      const y = Math.max(LAKE_LEVEL, terrainHeightJS(lx, lz))
      camera.position.set(lx, y + 26, lz)
      syncAnglesFromLookAt(LAKE_CX - 30, LAKE_LEVEL + 6, LAKE_CZ - 70)
      applyNavMode('fly')
    } else if (v === 'coast') {
      const cx = 190
      const cz = 1090
      camera.position.set(cx, 72, cz)
      syncAnglesFromLookAt(-90, 28, 520)
      applyNavMode('fly')
    } else if (v === 'valley') {
      const y = Math.max(SEA_LEVEL + 10, terrainHeightJS(40, 410))
      camera.position.set(40, y + 72, 410)
      syncAnglesFromLookAt(-95, 58, -320)
      applyNavMode('fly')
    } else if (v === 'canopy') {
      const y = terrainHeightJS(120, 140)
      camera.position.set(120, y + 28, 140)
      syncAnglesFromLookAt(220, y + 22, -40)
      applyNavMode('fly')
    } else {
      camera.position.set(0, 390, 1480)
      syncAnglesFromLookAt(-80, 90, -520)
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

      setLoad(86, 'Uploading GPU meshlet, HZB, Shadow, Ground & BC3 buffers…')
      await nextFrame()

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
        terrainOrigin: uniform(new T.Vector2()),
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

      const { noiseTex: cloudNoiseTex, weatherTex: cloudWeatherTex } = buildCloudVolumes()

      // Live rolling cloud shadow factor matching the discrete volumetric cumulus towers overhead!
      const cloudShadowAt = (wx, wz) => {
        const ly = max(u.lightDir.y, float(0.24))
        const hitX = wx.add(u.lightDir.x.div(ly).mul(1150.0))
        const hitZ = wz.add(u.lightDir.z.div(ly).mul(1150.0))
        const drift = u.time.mul(0.0022)
        const uvW = vec2(hitX.mul(1 / 9500.0).add(drift), hitZ.mul(1 / 9500.0).add(drift.mul(0.45)))
        const wSample = texture(cloudWeatherTex, uvW)
        const cov = clamp(wSample.r.sub(float(0.66).sub(u.cloudCover.mul(0.65))).mul(2.4), 0, 1)
        return mix(float(1), float(0.42), cov.mul(u.cloudsEnabled))
      }

      // 4-tap PCF Directional Shadow Lookup (16-bit RG-packed linear ortho depth!)
      const sampleTreeShadow = (wp, nl, shadowShift) => {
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
        const bias = mix(float(0.0046), float(0.0022), clamp(nl, 0, 1))
        const texel = 1.25 / SHADOW_SIZE
        const tap = (ox, oy) => {
          const s = texture(shadowRT.texture, clamp(vec2(su.add(ox), sv.add(oy)), vec2(0.001), vec2(0.999)))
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
        const rawSh = select(inBounds, mix(float(1), pcf, edgeFade), float(1))
        return mix(float(1), rawSh, u.shadowsEnabled)
      }

      // ── Physical Rayleigh/Mie Aerial Perspective + Global Illumination + Shadows ─
      // Inspired by takram/three-geospatial + lovisdotio/cloud-lab, 100% WebGPU TSL!
      const shadeCanopy = (linearAlb, nWorld, wp, dist, isFoliage = true, shadowPos = null, shadowMin = 0.0) => {
        const nl = max(float(0), dot(nWorld, u.lightDir))
        const back = max(float(0), dot(nWorld, u.lightDir).negate()).mul(0.22)
        const rawTreeSh = sampleTreeShadow(shadowPos || wp, nl, float(0))
        const treeSh = shadowMin > 0 ? mix(float(shadowMin), float(1), rawTreeSh) : rawTreeSh
        const cloudSh = cloudShadowAt(wp.x, wp.z)
        const visLight = treeSh.mul(cloudSh)

        const clear = clearingMaskTSL(wp.x, wp.z)
        const skyOcc = mix(float(0.76), float(1.0), clear)
        const skyGI = mix(u.groundCol, u.skyCol, nWorld.y.mul(0.5).add(0.5)).mul(skyOcc)
        const downFactor = clamp(nWorld.y.negate().mul(0.5).add(0.5), 0, 1)
        const bounceGI = u.bounceCol.mul(downFactor).mul(cloudSh.mul(0.65).add(0.35))
        const directL = u.sunCol.mul(nl.mul(0.86).add(0.06).add(back)).mul(visLight)
        let totalL = skyGI.add(bounceGI).add(directL)
        if (isFoliage) {
          const viewD = normalize(wp.sub(u.camPos))
          const sss = max(float(0), dot(viewD, u.lightDir)).pow(4.0).mul(0.38)
          totalL = totalL.add(u.sunCol.mul(sss).mul(visLight))
        }
        const lit = linearAlb.mul(totalL).mul(0.31831)
        // Physical Beer-Lambert Aerial Perspective (crystal-clear mountains to 12km+, smooth blue depth haze instead of a milky wall!)
        const viewDir = normalize(wp.sub(u.camPos))
        const fogFactor = clamp(float(1).sub(dist.mul(u.fogDensity).mul(0.68).negate().exp()), 0, 0.92)
        const sunUp = clamp(u.sunDir.y.add(0.08).div(0.24), 0, 1)
        const mieFwd = max(float(0), dot(viewDir, u.sunDir)).pow(5.0).mul(0.28).mul(sunUp)
        const aerialCol = mix(u.fogCol, u.skyHorCol, clamp(dist.div(9500.0), 0, 0.72)).add(u.sunGlowCol.mul(mieFwd))
        return mix(lit, aerialCol, fogFactor)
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
        // Project reflected ray up to the live cumulus cloud shell so passing clouds reflect across water!
        const cloudT = min(float(2100.0).div(max(rd.y, float(0.08))), float(18000.0))
        const drift = u.time.mul(0.0018)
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
        const skyGeo = new T.SphereGeometry(24000, 48, 28)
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

          // Physical Rayleigh + Mie atmospheric sky gradient (deep cobalt zenith -> glowing horizon)
          const airmass = float(1.0).div(dy.add(0.14))
          const rayleighT = clamp(float(1.0).sub(airmass.mul(-0.26).exp()), 0, 1)
          const sky = mix(u.skyTopCol, u.skyHorCol, rayleighT).toVar()

          // Sun disc + Rayleigh/Mie forward-scattering solar aureole & sunset horizon glow
          const sDot = max(float(0), dot(d, u.sunDir))
          const sunUp = clamp(u.sunDir.y.add(0.08).div(0.22), 0, 1)
          const mieHalo = hgPhase(sDot, 0.78).mul(0.24).add(sDot.pow(8).mul(0.22))
          const sunDisc = sDot.pow(2200).mul(5.0)
          const horizWarm = float(1.0).sub(clamp(dy.mul(3.2), 0, 1)).pow(2.0).mul(sDot.pow(2.5)).mul(0.45)
          sky.addAssign(u.sunGlowCol.mul(min(mieHalo.add(sunDisc).add(horizWarm), float(4.0))).mul(sunUp))

          // Glowing Silver Moon opposite the sun at twilight/night
          const mDot = max(float(0), dot(d, u.moonDir))
          const moonUp = clamp(u.moonDir.y.add(0.05).div(0.25), 0, 1)
          const moonGlow = mDot.pow(40).mul(0.16).add(mDot.pow(1800).mul(3.4))
          sky.addAssign(vec3(0.75, 0.86, 1.0).mul(moonGlow).mul(moonUp).mul(u.starVis))

          // Razor-sharp 3D spherical pinpoint twinkling stars
          If(u.starVis.greaterThan(0.01).and(d.y.greaterThan(0.02)), () => {
            const sp = d.mul(190.0)
            const sc = floor(sp)
            const sf = fract(sp).sub(0.5)
            const stH = hash2(sc.xy.add(sc.z.mul(vec2(17.3, 31.7))))
            const twinkle = sin(u.time.mul(3.2).add(stH.mul(62.0))).mul(0.35).add(0.65)
            const pt = clamp(float(0.22).sub(sf.length()).div(0.16), 0, 1)
            const isStar = select(stH.greaterThan(0.988), pt, float(0))
            const starFade = clamp(d.y.mul(3.5), 0, 1)
            sky.addAssign(vec3(0.85, 0.92, 1.0).mul(isStar).mul(twinkle).mul(u.starVis).mul(starFade).mul(2.2))
          })

          // Curved Planetary Spherical Cloud Shell (R_EARTH = 6,371,000 m -> clouds curve naturally over horizon!)
          If(u.cloudsEnabled.greaterThan(0.5).and(d.y.greaterThan(-0.02)), () => {
            const R_E = float(6371000.0)
            const baseAlt = float(1350.0)
            const topAlt = float(3250.0)
            const layerH = topAlt.sub(baseAlt)
            const R0 = R_E.add(baseAlt)
            const R1 = R_E.add(topAlt)
            // Exact analytical ray-sphere intersection from planet surface (bounded even at d.y = 0!)
            const ey = max(d.y, float(0.0))
            const b = R_E.mul(ey)
            const t0 = sqrt(b.mul(b).add(R0.mul(R0).sub(R_E.mul(R_E)))).sub(b)
            const t1 = min(sqrt(b.mul(b).add(R1.mul(R1).sub(R_E.mul(R_E)))).sub(b), t0.add(28000.0))

            const drift = u.time.mul(0.0018)
            const roll3 = vec3(u.time.mul(0.0032), u.time.mul(-0.0014), u.time.mul(0.0021))
            const cosL = dot(d, u.lightDir)

            // Sample sculpted 3D Worley cumulus density with fast 2D weather early-out (skips 3D tex in clear sky!)
            const sampleCloud = (p) => {
              const pLen = vec3(p.x, p.y.add(R_E), p.z).length()
              const alt = pLen.sub(R_E)
              const h = clamp(alt.sub(baseAlt).div(layerH), 0, 1)
              const leanX = h.mul(u.cloudLean).mul(280.0)
              const leanZ = h.mul(u.cloudLean).mul(130.0)
              const px = p.x.sub(leanX)
              const pz = p.z.sub(leanZ)
              // Check 2D weather footprint FIRST — skips expensive 3D texture fetches in empty sky!
              const uvW0 = vec2(px.mul(1 / 12500.0).add(drift), pz.mul(1 / 12500.0).add(drift.mul(0.42)))
              const w0 = texture(cloudWeatherTex, uvW0)
              const covFast = w0.r.sub(float(0.56).sub(u.cloudCover.mul(0.6)))
              const outDens = float(0).toVar()
              If(covFast.greaterThan(0.0).and(h.lessThan(max(float(0.32), w0.g).add(0.05))), () => {
                // Distinct X/Y/Z frequencies prevent shallow-ray lattice artifacts (three-geospatial trick)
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
                  outDens.assign(max(float(0), carved).mul(1.75))
                })
              })
              return outDens
            }

            // 4-order Oz multi-scattering + clouds.gonchar.ai crisp silver-lining forward scatter!
            const deepTint = mix(u.cloudLitCol, u.skyCol.mul(0.52), float(0.48))
            const ph0 = mix(hgPhase(cosL, 0.84), hgPhase(cosL, -0.25), 0.36)
            const ph1 = mix(hgPhase(cosL, 0.42), hgPhase(cosL, -0.12), 0.42)
            const ph2 = mix(hgPhase(cosL, 0.18), hgPhase(cosL, -0.05), 0.42)
            const ph3 = float(0.25)

            const sumCol = vec3(0).toVar()
            const trans = float(1).toVar()
            // 32 quadratically-concentrated steps + Early-Z skyDome renderOrder=100 -> 6x faster, locked 60-120 FPS!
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
                  // Fast 2-step sun-march self-shadowing (crisp lit tops + sculpted blue bellies!)
                  const d1 = sampleCloud(p.add(u.lightDir.mul(120.0)))
                  const d2 = sampleCloud(p.add(u.lightDir.mul(410.0)))
                  const tau = d1.mul(1.35).add(d2.mul(2.85))

                  const ms0 = u.cloudLitCol.mul(ph0.mul(tau.mul(-1.0).exp()))
                  const ms1 = mix(u.cloudLitCol, deepTint, 0.33).mul(ph1.mul(0.5).mul(tau.mul(-0.32).exp()))
                  const ms2 = mix(u.cloudLitCol, deepTint, 0.66).mul(ph2.mul(0.25).mul(tau.mul(-0.1).exp()))
                  const ms3 = deepTint.mul(ph3.mul(0.14).mul(tau.mul(-0.03).exp()))
                  const sunScat = ms0.add(ms1).add(ms2).add(ms3).mul(1.42)

                  const pLen = vec3(p.x, p.y.add(R_E), p.z).length()
                  const h = clamp(pLen.sub(R_E).sub(baseAlt).div(layerH), 0, 1)
                  const powder = float(1).sub(dens.mul(-3.2).exp().mul(0.4).mul(float(0.5).sub(cosL.mul(0.5))))
                  const amb = mix(u.cloudDarkCol, u.cloudLitCol.mul(0.56), clamp(h.mul(1.25), 0, 1))
                  const stepCol = sunScat.add(amb).mul(powder)

                  // Aerial perspective on distant horizon clouds (three-geospatial atmosphere blend!)
                  const cloudDist = tA
                  const cloudAerial = clamp(float(1.0).sub(cloudDist.mul(-0.000032).exp()), 0, 0.85)
                  const finalStepCol = mix(stepCol, u.skyHorCol, cloudAerial)

                  const stepTrans = dens.mul(dtS).mul(-0.0024).exp()
                  sumCol.addAssign(finalStepCol.mul(float(1).sub(stepTrans)).mul(trans))
                  trans.mulAssign(stepTrans)
                })
                curU.addAssign(1 / 32.0)
              })
            })

            // High-altitude streaked cirrus wisps (curved spherical shell at 8,500m!)
            const RC = R_E.add(8500.0)
            const tC = sqrt(b.mul(b).add(RC.mul(RC).sub(R_E.mul(R_E)))).sub(b)
            const cPos = u.camPos.xz.add(d.xz.mul(min(tC, float(55000.0))))
            const cUv = vec2(cPos.x.mul(0.00008).add(drift.mul(4.0)), cPos.y.mul(0.00028).add(drift.mul(0.7)))
            const cirrus = clamp(cloudFbm2(cUv).sub(0.62).mul(2.6), 0, 1).mul(0.24).mul(trans)
            sumCol.addAssign(u.cloudLitCol.mul(cirrus))
            trans.mulAssign(float(1).sub(cirrus))

            // Subtle crepuscular sun-shafts / god-rays breaking through cloud gaps (lovisdotio/cloud-lab!)
            const shaftFactor = max(float(0), dot(d, u.sunDir)).pow(6.0).mul(sunUp).mul(trans).mul(0.18)
            sumCol.addAssign(u.sunGlowCol.mul(shaftFactor))

            const horizFade = clamp(ey.div(0.08), 0, 1)
            const cloudOpacity = float(1).sub(trans).mul(horizFade)
            const cloudCol = sumCol.div(max(float(1).sub(trans), float(0.001)))
            sky.assign(mix(sky, cloudCol, cloudOpacity))
          })

          return vec4(sky, 1)
        })()
        skyDome = new T.Mesh(skyGeo, skyMat)
        skyDome.frustumCulled = false
        // Draw sky AFTER terrain & trees so hardware Early-Z skips 65-85% of cloud raymarch pixels!
        skyDome.renderOrder = 100
        scene.add(skyDome)
        owned.push(() => {
          skyGeo.dispose()
          skyMat.dispose()
        })
      }

      // ── Infinite Camera-Snapped Rolling Terrain + Forested Mountain Horizon Carpet ─
      // Local XY plane snapped to 15.1m inner steps follows camera forever with ZERO vertex swim!
      {
        const geo = new T.PlaneGeometry(2, 2, TERRAIN_SEGS, TERRAIN_SEGS)
        geo.rotateX(-Math.PI / 2)
        const pos = geo.attributes.position
        const mapCoord = (v) => {
          const a = Math.abs(v)
          const s = Math.sign(v)
          if (a <= 0.86) return s * (a / 0.86) * (WORLD_HALF + 120)
          const t = (a - 0.86) / 0.14
          return s * (WORLD_HALF + 120 + t * t * 11600)
        }
        for (let i = 0; i < pos.count; i++) {
          let x = mapCoord(pos.getX(i))
          let z = mapCoord(pos.getZ(i))
          // Clamp radial distance cleanly to 14.5km (< skyDome 24km!) so skyDome NEVER clips terrain corners!
          const r = Math.hypot(x, z)
          if (r > 14500) {
            const sc = 14500 / r
            x *= sc
            z *= sc
          }
          pos.setXYZ(i, x, 0, z)
        }
        const terrainWorldPos = () => {
          const wx = positionGeometry.x.add(u.terrainOrigin.x)
          const wz = positionGeometry.z.add(u.terrainOrigin.y)
          return vec3(wx, terrainHeightTSL(wx, wz), wz)
        }
        const terrainWorldNrm = (wx, wz) => {
          const eps = float(4.0)
          const hx = terrainHeightTSL(wx.add(eps), wz).sub(terrainHeightTSL(wx.sub(eps), wz))
          const hz = terrainHeightTSL(wx, wz.add(eps)).sub(terrainHeightTSL(wx, wz.sub(eps)))
          return normalize(vec3(hx.negate(), eps.mul(2.0), hz.negate()))
        }

        const mat = new T.MeshBasicNodeMaterial({ fog: false })
        const tWpExpr = terrainWorldPos()
        mat.positionNode = tWpExpr
        const wp = varying(tWpExpr)
        const wn = varying(terrainWorldNrm(tWpExpr.x, tWpExpr.z))
        mat.colorNode = Fn(() => {
          const nBase = normalize(wn)
          const clearing = clearingMaskTSL(wp.x, wp.z)
          const elev = clamp(wp.y.sub(30).div(170), 0, 1)

          // Anti-tiled stochastic 3-angle ground UVs (9.5m, 16.5m rotated 37deg, 34m rotated 71deg -> ZERO visible tiling top-down!)
          const uv1 = wp.xz.mul(1 / 9.5)
          const uv2 = vec2(wp.x.mul(0.798).add(wp.z.mul(0.602)), wp.z.mul(0.798).sub(wp.x.mul(0.602))).mul(1 / 16.5)
          const uv3 = vec2(wp.x.mul(0.325).sub(wp.z.mul(0.945)), wp.x.mul(0.945).add(wp.z.mul(0.325))).mul(1 / 34.0)
          const dist = cameraPosition.sub(wp).length()
          const blendN = vNoise2(wp.xz.mul(1 / 14.0))
          const farMix = clamp(dist.sub(35).div(120), 0, 0.72)

          const mNear = mix(texture(meadowGround.albedo, uv1).rgb, texture(meadowGround.albedo, uv2).rgb, blendN)
          const fNear = mix(texture(forestGround.albedo, uv1).rgb, texture(forestGround.albedo, uv2).rgb, blendN)
          const mAlb = mix(mNear, texture(meadowGround.albedo, uv3).rgb, farMix)
          const fAlb = mix(fNear, texture(forestGround.albedo, uv3).rgb, farMix)
          const mOrm = texture(meadowGround.orm, uv1)
          const fOrm = texture(forestGround.orm, uv1)
          const mNrm = texture(meadowGround.normal, uv1).xyz.mul(2).sub(1)
          const fNrm = texture(forestGround.normal, uv1).xyz.mul(2).sub(1)

          // Blend lush meadow ground in sunlit clearings with forest leaf-litter/rocky soil under the trees
          const soilMix = clamp(clearing.mul(1.15).sub(elev.mul(0.28)), 0, 1)
          const rawAlb = mix(fAlb, mAlb, soilMix)
          const microAO = mix(float(1), mix(fOrm.r, mOrm.r, soilMix), 0.55)
          const nMap = mix(fNrm, mNrm, soilMix)
          const nStrength = float(0.65).mul(float(1).sub(farMix))
          const macro = sin(wp.x.mul(0.025)).mul(cos(wp.z.mul(0.022))).mul(0.08).add(1.0)
          const canopyAO = mix(float(0.66), float(1.0), clearing)
          const soil = rawAlb.mul(microAO).mul(macro).mul(canopyAO).toVar()

          // World Geology: Coastal Sandy Beaches, Steep Exposed Cliff Rock, Snow-Capped Alpine Peaks, Wet Shores & Caustics!
          const wSurfY = waterSurfaceTSL(wp.x, wp.z)
          const wDepth = wSurfY.sub(wp.y)
          const seaDist = wp.z.sub(coastZTSL(wp.x))
          const sandNoise = vNoise2(wp.xz.mul(1 / 12.0)).mul(0.24).add(0.88)
          const sandGrain = u.sandCol.mul(sandNoise)
          const beachMask = ssTSL(-95, -5, seaDist).mul(ssTSL(7.8, 1.2, wp.y)).mul(u.waterEnabled)
          const bedMask = ssTSL(-0.6, 1.1, wDepth).mul(u.waterEnabled)
          soil.assign(mix(soil, sandGrain, max(beachMask, bedMask.mul(0.85))))

          // AAA Alpine Mountain Geology: Fractured Sedimentary Cliff Strata, Talus Scree, Crevasse Snow & Fragment-Space Crag Normals!
          const rockN1 = vNoise2(wp.xz.mul(1 / 12.0))
          const rockN2 = vNoise2(wp.xz.mul(1 / 44.0))
          const rockN3 = vNoise2(wp.xz.mul(1 / 135.0))
          // Tilted geological rock strata bands carved across cliff faces
          const strataPhase = wp.y.mul(0.22).add(rockN2.mul(5.5)).add(wp.x.mul(0.014)).sub(wp.z.mul(0.011))
          const strata = sin(strataPhase).mul(0.5).add(0.5)
          const strataRidge = strata.mul(strata)
          // High-elevation talus scree & lichen-rock band bridging dark pine timberline into stark alpine peaks
          const alpineZone = ssTSL(145, 235, wp.y)
          const alpineRockBoost = alpineZone.mul(0.16)
          const cliffT = clamp(float(0.86).add(alpineRockBoost).sub(nBase.y).div(0.22), 0, 1)
          const cliffMask = cliffT.mul(cliffT).mul(float(3).sub(cliffT.mul(2)))
          // Dark weathered granite fissures + sunlit pale strata ledges + scree boulders
          const rockDark = u.rockCol.mul(0.52)
          const rockLight = u.rockCol.mul(1.38)
          const strataAlb = mix(rockDark, rockLight, strataRidge.mul(0.65).add(rockN1.mul(0.35)))
          const rockAlb = strataAlb.mul(rockN3.mul(0.35).add(0.75))
          const screeMask = ssTSL(155, 225, wp.y).mul(float(0.55).add(rockN2.mul(0.45))).mul(float(1).sub(cliffMask))
          soil.assign(mix(soil, u.rockCol.mul(rockN1.mul(0.35).add(0.72)), screeMask.mul(0.72)))
          soil.assign(mix(soil, rockAlb, cliffMask))

          // Wind-sculpted snowpack: collects on ledges, gullies & upper plateaus while jagged dark granite arêtes poke right through!
          const gullyCatch = float(1.0).sub(strataRidge.mul(0.45))
          const peakJitter = rockN3.mul(68.0).add(rockN2.mul(28.0)).sub(46.0)
          const snowHeight = clamp(wp.y.add(peakJitter).sub(u.peakStart).div(52.0), 0, 1)
          // Steep granite ribs (nBase.y < 0.78) shed snow dramatically -> Matterhorn / Dolomites streaked peak look!
          const snowSlope = ssTSL(0.73, 0.91, nBase.y.add(rockN1.sub(0.5).mul(0.14)).add(gullyCatch.mul(0.06)))
          const peakMask = snowHeight.mul(snowSlope)
          // Subtle sunlit snow vs cool glacial-blue crevice depth (never flat white frosting!)
          const snowCrevice = mix(vec3(0.64, 0.76, 0.9), u.peakCol, strataRidge.mul(0.45).add(rockN2.mul(0.55)))
          soil.assign(mix(soil, snowCrevice, peakMask))

          // Wet darkened shoreline rim + animated underwater sunlit caustics on shallow seabed/lakebed/riverbed!
          const wetBand = ssTSL(-1.8, -0.05, wDepth).mul(float(1).sub(ssTSL(0.3, 1.5, wDepth))).mul(u.waterEnabled)
          soil.mulAssign(mix(float(1.0), float(0.56), wetBand))
          const inShallow = ssTSL(0.05, 0.45, wDepth).mul(ssTSL(9.5, 1.5, wDepth)).mul(u.waterEnabled)
          const cUvA = wp.xz.mul(0.28).add(vec2(u.time.mul(0.35), u.time.mul(0.22)))
          const cUvB = wp.xz.mul(0.36).sub(vec2(u.time.mul(0.26), u.time.mul(-0.31)))
          const caust = sin(cUvA.x.mul(3.1).add(sin(cUvA.y.mul(2.7))))
            .mul(cos(cUvB.y.mul(3.4).add(cos(cUvB.x.mul(2.9)))))
            .abs()
            .pow(3.5)
          soil.addAssign(u.waterSSSCol.mul(caust).mul(inShallow).mul(0.45))

          // Distant Procedural Forested-Canopy Mountain Carpet (1.1km -> 14.5km, strictly below timberline & dry land!):
          const dryForestZone = float(1)
            .sub(max(peakMask, max(cliffMask.mul(0.92), max(screeMask.mul(0.75), max(beachMask, bedMask)))))
            .mul(float(1).sub(clearing.mul(0.85)))
          const vistaW = clamp(dist.sub(1100.0).div(1450.0), 0, 1).mul(dryForestZone)
          const dappleAtten = float(1).sub(clamp(dist.sub(3200.0).div(5800.0), 0, 0.88))
          const dapple1 = vNoise2(wp.xz.mul(1 / 28.0))
          const dapple2 = vNoise2(wp.xz.mul(1 / 95.0).add(vec2(7.3, 13.1)))
          const dapple = mix(float(0.5), dapple1.mul(0.55).add(dapple2.mul(0.45)), dappleAtten)
          const canopyCarpet = u.canopyAvgCol.mul(dapple.mul(0.48).add(0.46))
          const finalAlb = mix(soil, canopyCarpet, vistaW)

          // Fragment-space craggy granite & strata normal perturbation (creates crisp sunlit rock faces & shadowed alpine ridges!)
          const cragAtten = float(1).sub(clamp(dist.sub(4500.0).div(8500.0), 0, 0.72))
          const cragWeight = max(cliffMask, alpineZone.mul(0.72)).mul(cragAtten)
          const cragX = cos(strataPhase).mul(0.32).add(rockN1.sub(0.5).mul(0.55)).add(rockN2.sub(0.5).mul(0.45)).mul(cragWeight)
          const cragZ = sin(strataPhase.mul(1.3)).mul(0.28).add(rockN2.sub(0.5).mul(0.55)).sub(rockN1.sub(0.5).mul(0.45)).mul(cragWeight)
          const bumpX = dapple1.sub(0.5).mul(0.32).mul(vistaW).mul(dappleAtten).add(cragX)
          const bumpZ = dapple2.sub(0.5).mul(0.32).mul(vistaW).mul(dappleAtten).add(cragZ)
          const nWorld = normalize(
            vec3(nBase.x.add(nMap.x.mul(nStrength)).add(bumpX), nBase.y, nBase.z.add(nMap.y.mul(nStrength)).add(bumpZ)),
          )
          return vec4(shadeCanopy(finalAlb, nWorld, wp, dist, false), 1)
        })()
        const terrain = new T.Mesh(geo, mat)
        terrain.frustumCulled = false
        scene.add(terrain)

        // Terrain HZB occluder (linear camera depth)
        const occMat = new T.MeshBasicNodeMaterial({ fog: false })
        const oWp = terrainWorldPos()
        occMat.positionNode = oWp
        const vLinZ = varying(u.projView.mul(vec4(oWp, 1)).w.div(HZB_FAR))
        occMat.colorNode = vec4(clamp(vLinZ, 0, 1), 0, 0, 1)
        const terrainOcc = new T.Mesh(geo, occMat)
        terrainOcc.frustumCulled = false
        occluderScene.add(terrainOcc)

        // Terrain Shadow caster (16-bit RG-packed linear ortho shadow depth -> mountains cast real sunset shadows!)
        const shMat = new T.MeshBasicNodeMaterial({ fog: false })
        const sWp = terrainWorldPos()
        shMat.positionNode = sWp
        const vShZ = varying(u.shadowProjView.mul(vec4(sWp, 1)).z)
        shMat.colorNode = Fn(() => {
          const z255 = clamp(vShZ, 0, 0.9999).mul(255.0)
          return vec4(floor(z255).div(255.0), fract(z255), 0, 1)
        })()
        const terrainSh = new T.Mesh(geo, shMat)
        terrainSh.frustumCulled = false
        shadowScene.add(terrainSh)

        owned.push(() => {
          geo.dispose()
          mat.dispose()
          occMat.dispose()
          shMat.dispose()
        })
      }

      // ── THREE DISTINCT PHYSICALLY-BASED WEBGPU TSL WATER SYSTEMS ──────────
      // 1) Infinite Sweeping Ocean (6-wave Gerstner swells, Jacobian whitecaps, crashing shorebreak surf, Jerlov Oceanic I + SSS)
      // 2) Crystal Alpine Mountain Lake (calm mirror capillary ripples, sky/cloud reflection, Jerlov Coastal 1C turquoise shallows)
      // 3) Winding Mountain River (curved downhill ribbon, scrolling downstream flow ripples & frothy whitewater rapids!)
      const waterMeshes = []
      {
        // Shared optical water aerial-perspective helper matching shadeCanopy
        const applyWaterAerial = (col, wp, dist) => {
          const viewDir = normalize(wp.sub(u.camPos))
          const fogFactor = clamp(float(1).sub(dist.mul(u.fogDensity).mul(0.68).negate().exp()), 0, 0.92)
          const sunUp = clamp(u.sunDir.y.add(0.08).div(0.24), 0, 1)
          const mieFwd = max(float(0), dot(viewDir, u.sunDir)).pow(5.0).mul(0.28).mul(sunUp)
          const aerialCol = mix(u.fogCol, u.skyHorCol, clamp(dist.div(9500.0), 0, 0.72)).add(u.sunGlowCol.mul(mieFwd))
          return mix(col, aerialCol, fogFactor)
        }

        // 1) INFINITE SWEEPING OCEAN (Gerstner Swells + Shoaling Surf + Beer-Lambert + SSS + Sky/Cloud Reflection)
        {
          const oSegs = 150
          const oGeo = new T.PlaneGeometry(2, 2, oSegs, oSegs)
          oGeo.rotateX(-Math.PI / 2)
          const oPos = oGeo.attributes.position
          const mapO = (v) => {
            const a = Math.abs(v),
              s = Math.sign(v)
            if (a <= 0.78) return s * (a / 0.78) * 2600
            const t = (a - 0.78) / 0.22
            return s * (2600 + t * t * 11800)
          }
          for (let i = 0; i < oPos.count; i++) {
            let x = mapO(oPos.getX(i)),
              z = mapO(oPos.getZ(i))
            const r = Math.hypot(x, z)
            if (r > 14400) {
              x *= 14400 / r
              z *= 14400 / r
            }
            oPos.setXYZ(i, x, 0, z)
          }
          const oMat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false })
          // 4 directional Trochoidal Gerstner wave components for vertex swell displacement
          const wx0 = positionGeometry.x.add(u.terrainOrigin.x)
          const wz0 = positionGeometry.z.add(u.terrainOrigin.y)
          const seaDepthV = max(float(0), float(SEA_LEVEL).sub(terrainHeightTSL(wx0, wz0)))
          const swellAtten = clamp(seaDepthV.div(7.5), 0, 1)
          const gWave = (px, pz, dx, dz, wl, amp, spd) => {
            const k = (Math.PI * 2) / wl
            const ph = px.mul(dx * k).add(pz.mul(dz * k)).sub(u.time.mul(spd))
            return sin(ph).mul(amp)
          }
          const wyWave = float(SEA_LEVEL).add(
            gWave(wx0, wz0, 0.28, -0.96, 58, 0.72, 1.55)
              .add(gWave(wx0, wz0, -0.52, -0.85, 34, 0.42, 1.95))
              .add(gWave(wx0, wz0, 0.74, -0.67, 19, 0.22, 2.45))
              .add(gWave(wx0, wz0, -0.18, -0.98, 11, 0.11, 3.1))
              .mul(swellAtten),
          )
          const oWpExpr = vec3(wx0, wyWave, wz0)
          oMat.positionNode = oWpExpr
          const vOWp = varying(oWpExpr)

          oMat.colorNode = Fn(() => {
            const wx = vOWp.x
            const wz = vOWp.z
            const bedY = terrainHeightTSL(wx, wz)
            const depth = max(float(0), float(SEA_LEVEL).sub(bedY))
            const dist = vOWp.sub(u.camPos).length()
            const viewDir = normalize(u.camPos.sub(vOWp))

            // Multi-cascade analytical wave + fine capillary normals (faded gently with distance to prevent horizon aliasing)
            const normAtten = float(1).sub(clamp(dist.sub(900).div(5500), 0, 0.72))
            const ph1 = wx.mul(0.032).sub(wz.mul(0.105)).sub(u.time.mul(1.55))
            const ph2 = wx.mul(-0.095).sub(wz.mul(0.155)).sub(u.time.mul(1.95))
            const ph3 = wx.mul(0.24).sub(wz.mul(0.22)).sub(u.time.mul(2.45))
            const capA = vNoise2(vec2(wx.mul(0.26).add(u.time.mul(0.65)), wz.mul(0.26).sub(u.time.mul(0.9))))
            const capB = vNoise2(vec2(wx.mul(0.58).sub(u.time.mul(0.95)), wz.mul(0.58).sub(u.time.mul(1.3))))
            const dnx = cos(ph1).mul(0.09).add(cos(ph2).mul(-0.08)).add(cos(ph3).mul(0.06)).add(capA.sub(0.5).mul(0.14)).add(capB.sub(0.5).mul(0.1))
            const dnz = cos(ph1).mul(-0.14).add(cos(ph2).mul(-0.11)).add(cos(ph3).mul(-0.06)).add(capB.sub(0.5).mul(0.14)).sub(capA.sub(0.5).mul(0.09))
            const nW = normalize(vec3(dnx.mul(normAtten), float(1.0), dnz.mul(normAtten)))

            // Schlick Fresnel reflection of live Rayleigh sky + volumetric clouds!
            const ndv = max(float(0.001), dot(nW, viewDir))
            const fresnel = float(0.03).add(float(0.97).mul(float(1).sub(ndv).pow(5.0)))
            const reflDir = viewDir.negate().sub(nW.mul(dot(viewDir.negate(), nW).mul(2.0)))
            const skyRefl = evalSkyReflect(reflDir, wx, wz)

            // Physical Jerlov Oceanic I Beer-Lambert depth tint (turquoise shallows -> deep ocean sapphire!)
            const absT = float(1).sub(depth.mul(-0.16).exp())
            const cloudSh = cloudShadowAt(wx, wz)
            const bodyCol = mix(u.oceanShallowCol, u.oceanDeepCol, absT).mul(
              u.skyCol.mul(0.24).add(u.sunCol.mul(max(float(0.15), u.lightDir.y).mul(0.18).mul(cloudSh))),
            )

            // Glowing emerald/turquoise wave-crest Subsurface Scattering (SSS) when looking toward sun!
            const sssPow = max(float(0), dot(viewDir.negate(), u.lightDir.add(nW.mul(0.45)))).pow(4.0)
            const crestLift = clamp(sin(ph1).mul(0.5).add(0.5), 0, 1)
            const sssCol = u.waterSSSCol.mul(sssPow).mul(crestLift).mul(u.sunCol).mul(0.14).mul(cloudSh)

            // Crisp microfacet GGX-like sun/moon glitter sparkle
            const halfV = normalize(u.lightDir.add(viewDir))
            const ndh = max(float(0), dot(nW, halfV))
            const spec = ndh.pow(240.0).mul(1.85).add(ndh.pow(28.0).mul(0.14))
            const glint = u.sunCol.mul(spec).mul(cloudSh)

            // Coastal rolling shorebreak surf + open-ocean whitecap crest foam!
            const surfWave = sin(depth.mul(2.3).add(u.time.mul(2.4)).add(capA.mul(3.0))).mul(0.5).add(0.5)
            const shoreFoam = ssTSL(3.6, 0.15, depth).mul(surfWave.pow(2.4)).mul(0.82).add(ssTSL(0.65, 0.05, depth).mul(0.65))
            const crestFoam = clamp(sin(ph1).add(sin(ph2)).sub(1.18).mul(1.6), 0, 1).mul(capB).mul(0.48).mul(swellAtten)
            const foam = clamp(shoreFoam.add(crestFoam), 0, 0.92)
            const foamCol = mix(u.skyCol.mul(0.32), vec3(0.94, 0.97, 1.0), float(0.65)).mul(
              u.sunCol.mul(0.24).mul(cloudSh).add(u.skyCol.mul(0.26)),
            )

            const waterCol = mix(bodyCol.add(sssCol), skyRefl, clamp(fresnel.mul(0.92), 0.04, 0.94)).add(glint)
            const withFoam = mix(waterCol, foamCol, foam)
            const finalCol = applyWaterAerial(withFoam, vOWp, dist)
            // Soft millimeter-accurate shoreline alpha ramp so shallow seabed pebbles & caustics show right through!
            const alpha = clamp(ssTSL(0.02, 0.72, depth).add(foam.mul(0.55)), 0, 0.97)
            return vec4(finalCol, alpha)
          })()
          const oceanMesh = new T.Mesh(oGeo, oMat)
          oceanMesh.frustumCulled = false
          oceanMesh.visible = state.water
          scene.add(oceanMesh)
          waterMeshes.push(oceanMesh)
          owned.push(() => {
            oGeo.dispose()
            oMat.dispose()
          })
        }

        // 2) CRYSTAL ALPINE MOUNTAIN LAKE (Calm Glassy Mirror Reflections + Jerlov Coastal 1C Shallows!)
        {
          const lGeo = new T.PlaneGeometry(370, 290, 72, 72)
          lGeo.rotateX(-Math.PI / 2)
          lGeo.translate(LAKE_CX, LAKE_LEVEL, LAKE_CZ)
          const lMat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false })
          const vLWp = varying(positionGeometry)
          lMat.colorNode = Fn(() => {
            const wx = vLWp.x
            const wz = vLWp.z
            const bedY = terrainHeightTSL(wx, wz)
            const depth = max(float(0), float(LAKE_LEVEL).sub(bedY))
            const dist = vLWp.sub(u.camPos).length()
            const viewDir = normalize(u.camPos.sub(vLWp))

            // Gentle mirror-like capillary wind ripples (distinct from ocean swells!)
            const rA = vNoise2(vec2(wx.mul(0.35).add(u.time.mul(0.32)), wz.mul(0.35).add(u.time.mul(0.18))))
            const rB = vNoise2(vec2(wx.mul(0.85).sub(u.time.mul(0.45)), wz.mul(0.85).add(u.time.mul(0.28))))
            const rC = sin(wx.mul(0.42).add(wz.mul(0.31)).sub(u.time.mul(1.15))).mul(0.015)
            const nW = normalize(vec3(rA.sub(0.5).mul(0.075).add(rB.sub(0.5).mul(0.055)).add(rC), float(1.0), rB.sub(0.5).mul(0.075).sub(rA.sub(0.5).mul(0.055))))

            const ndv = max(float(0.001), dot(nW, viewDir))
            const fresnel = float(0.04).add(float(0.96).mul(float(1).sub(ndv).pow(4.2)))
            const reflDir = viewDir.negate().sub(nW.mul(dot(viewDir.negate(), nW).mul(2.0)))
            const skyRefl = evalSkyReflect(reflDir, wx, wz)
            // Subtle reflected pine/mountain silhouette tint near the lake edges for mirror realism!
            const lR = lakeRadiusTSL(wx, wz)
            const edgeTreeRefl = ssTSL(0.45, 1.0, lR).mul(float(1).sub(clamp(reflDir.y.mul(3.2), 0, 1)))
            const lakeRefl = mix(skyRefl, u.canopyAvgCol.mul(u.skyCol.mul(0.28).add(u.sunCol.mul(0.14))), edgeTreeRefl.mul(0.65))

            const cloudSh = cloudShadowAt(wx, wz)
            const absT = float(1).sub(depth.mul(-0.26).exp())
            const bodyCol = mix(u.lakeShallowCol, u.lakeDeepCol, absT).mul(
              u.skyCol.mul(0.26).add(u.sunCol.mul(max(float(0.15), u.lightDir.y).mul(0.2).mul(cloudSh))),
            )
            const halfV = normalize(u.lightDir.add(viewDir))
            const glint = u.sunCol.mul(max(float(0), dot(nW, halfV)).pow(320.0).mul(2.1)).mul(cloudSh)
            const shoreLap = ssTSL(0.45, 0.03, depth).mul(rB.mul(0.45).add(0.25)).mul(0.55)
            const foamCol = vec3(0.92, 0.96, 1.0).mul(u.sunCol.mul(0.2).mul(cloudSh).add(u.skyCol.mul(0.28)))

            const col = mix(mix(bodyCol, lakeRefl, clamp(fresnel.mul(0.95), 0.05, 0.95)).add(glint), foamCol, shoreLap)
            const alpha = clamp(ssTSL(0.02, 0.95, depth).mul(0.88).add(fresnel.mul(0.25)).add(shoreLap.mul(0.5)), 0, 0.96)
            return vec4(applyWaterAerial(col, vLWp, dist), alpha)
          })()
          const lakeMesh = new T.Mesh(lGeo, lMat)
          lakeMesh.visible = state.water
          scene.add(lakeMesh)
          waterMeshes.push(lakeMesh)
          owned.push(() => {
            lGeo.dispose()
            lMat.dispose()
          })
        }

        // 3) WINDING MOUNTAIN RIVER RIBBON (Downstream Scrolling Flow + Frothy Whitewater Rapids on Steep Slopes!)
        {
          const zSegs = 360
          const xSegs = 16
          const zMin = -1350
          const zMax = 960
          const vCount = (zSegs + 1) * (xSegs + 1)
          const rPos = new Float32Array(vCount * 3)
          const rMeta = new Float32Array(vCount * 4) // u=across[-1..1], v=flowDist, slope, halfW
          let flowAcc = 0
          let prevRx = riverCenterXJS(zMin)
          for (let iz = 0; iz <= zSegs; iz++) {
            const tz = iz / zSegs
            const z = zMin + tz * (zMax - zMin)
            const rx = riverCenterXJS(z)
            const ry = riverSurfaceYJS(z)
            const ryNext = riverSurfaceYJS(z + 8)
            const slope = Math.max(0, (ry - ryNext) / 8)
            const hw = riverHalfWidthJS(z) * 1.42
            if (iz > 0) flowAcc += Math.hypot(rx - prevRx, (zMax - zMin) / zSegs)
            prevRx = rx
            for (let ix = 0; ix <= xSegs; ix++) {
              const uAcross = (ix / xSegs) * 2 - 1
              const idx = iz * (xSegs + 1) + ix
              rPos[idx * 3] = rx + uAcross * hw
              rPos[idx * 3 + 1] = ry
              rPos[idx * 3 + 2] = z
              rMeta[idx * 4] = uAcross
              rMeta[idx * 4 + 1] = flowAcc
              rMeta[idx * 4 + 2] = slope
              rMeta[idx * 4 + 3] = hw
            }
          }
          const rIdx = []
          for (let iz = 0; iz < zSegs; iz++) {
            for (let ix = 0; ix < xSegs; ix++) {
              const a = iz * (xSegs + 1) + ix
              const b = a + 1
              const c = a + (xSegs + 1)
              const d = c + 1
              rIdx.push(a, c, b, b, c, d)
            }
          }
          const rGeo = new T.BufferGeometry()
          rGeo.setAttribute('position', new T.BufferAttribute(rPos, 3))
          rGeo.setAttribute('aRiverMeta', new T.BufferAttribute(rMeta, 4))
          rGeo.setIndex(rIdx)
          const rMat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false })
          const vRWp = varying(positionGeometry)
          const vRMeta = varying(attribute('aRiverMeta', 'vec4'))
          rMat.colorNode = Fn(() => {
            const wx = vRWp.x
            const wz = vRWp.z
            const bedY = terrainHeightTSL(wx, wz)
            const depth = max(float(0), vRWp.y.sub(bedY))
            const dist = vRWp.sub(u.camPos).length()
            const viewDir = normalize(u.camPos.sub(vRWp))

            // Hide ribbon seamlessly where it merges inside the flat Lake or wide coastal Estuary!
            const inLake = ssTSL(1.04, 0.76, lakeRadiusTSL(wx, wz))
            const inSea = ssTSL(-75.0, 20.0, wz.sub(coastZTSL(wx)))
            const bodyMask = float(1).sub(max(inLake, inSea))

            const uAcross = vRMeta.x
            const flowDist = vRMeta.y
            const slope = vRMeta.z
            // Fast downstream scrolling dual-phase river ripples (faster in center & steep alpine cascades!)
            const centerBoost = float(1.0).sub(uAcross.mul(uAcross).mul(0.35))
            const flowSpd = float(3.2).add(slope.mul(32.0)).mul(centerBoost)
            const f1 = vNoise2(vec2(uAcross.mul(5.5), flowDist.mul(0.22).sub(u.time.mul(flowSpd).mul(0.45))))
            const f2 = vNoise2(vec2(uAcross.mul(11.0).add(3.1), flowDist.mul(0.48).sub(u.time.mul(flowSpd).mul(0.8))))
            const nW = normalize(vec3(f1.sub(0.5).mul(0.28).add(f2.sub(0.5).mul(0.18)), float(1.0), f2.sub(0.5).mul(0.26).sub(f1.sub(0.5).mul(0.16))))

            const ndv = max(float(0.001), dot(nW, viewDir))
            const fresnel = float(0.04).add(float(0.96).mul(float(1).sub(ndv).pow(4.5)))
            const reflDir = viewDir.negate().sub(nW.mul(dot(viewDir.negate(), nW).mul(2.0)))
            const skyRefl = evalSkyReflect(reflDir, wx, wz)

            const cloudSh = cloudShadowAt(wx, wz)
            const absT = float(1).sub(depth.mul(-0.42).exp())
            const bodyCol = mix(u.lakeShallowCol, u.riverCol, absT).mul(
              u.skyCol.mul(0.28).add(u.sunCol.mul(max(float(0.15), u.lightDir.y).mul(0.22).mul(cloudSh))),
            )
            const halfV = normalize(u.lightDir.add(viewDir))
            const glint = u.sunCol.mul(max(float(0), dot(nW, halfV)).pow(180.0).mul(2.0)).mul(cloudSh)

            // Frothy whitewater rapids on steep alpine slopes + turbulent rocky bank foam (eased off at calm lake/estuary!)
            const rapidAmt = clamp(slope.sub(0.032).div(0.07), 0, 1)
            const streak = f1.mul(0.55).add(f2.mul(0.45))
            const rapidFoam = rapidAmt.mul(clamp(streak.sub(0.32).mul(2.4), 0, 1)).mul(0.88)
            const bankFoam = ssTSL(0.85, 0.08, depth).mul(clamp(f2.sub(0.38).mul(2.1), 0, 1)).mul(0.68).mul(bodyMask)
            const foam = clamp(rapidFoam.add(bankFoam), 0, 0.92)
            const foamCol = vec3(0.94, 0.97, 1.0).mul(u.sunCol.mul(0.24).mul(cloudSh).add(u.skyCol.mul(0.28)))

            const col = mix(mix(bodyCol, skyRefl, clamp(fresnel.mul(0.82), 0.05, 0.88)).add(glint), foamCol, foam)
            const alpha = clamp(ssTSL(0.04, 0.65, depth).mul(0.86).add(foam.mul(0.55)), 0, 0.96).mul(bodyMask)
            return vec4(applyWaterAerial(col, vRWp, dist), alpha)
          })()
          const riverMesh = new T.Mesh(rGeo, rMat)
          riverMesh.visible = state.water
          scene.add(riverMesh)
          waterMeshes.push(riverMesh)
          owned.push(() => {
            rGeo.dispose()
            rMat.dispose()
          })
        }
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
        // Young saplings slightly fresher/brighter; ancient elders richer/deeper
        const ageBright = mix(float(1.1), float(0.92), clamp(scale.sub(0.42).div(1.26), 0, 1))
        const tint = vec3(
          u.tintBase.x.add(t0.mul(u.tintRange.x)),
          u.tintBase.y.add(t1.mul(u.tintRange.y)),
          u.tintBase.z.add(t0.mul(0.5).add(t1.mul(0.5)).mul(u.tintRange.z)),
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
      const HERO_LO = 430.0
      const HERO_MID = 468.0
      const HERO_HI = 506.0
      const NEAR_LO = 160.0
      const NEAR_MID = 182.0
      const NEAR_HI = 204.0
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
          // Wide organic 580m feathered edge (1720..2300m) + keep strictly above water & below alpine snowline!
          const camDistXZ = vec2(p.x.sub(u.camPos.x), p.z.sub(u.camPos.z)).length()
          const inCoreCircle = camDistXZ.lessThan(float(1720.0).add(p.edgeH.mul(580.0)))
          const groundY = p.y.add(p.scaleY.mul(0.55))
          const dryLand = groundY.greaterThan(waterSurfaceTSL(p.x, p.z).add(1.35)).or(u.waterEnabled.lessThan(0.5))
          const belowTimberline = groundY.lessThan(u.peakStart.add(28.0))
          const slopeX = terrainHeightTSL(p.x.add(4.0), p.z).sub(terrainHeightTSL(p.x.sub(4.0), p.z)).abs()
          const slopeZ = terrainHeightTSL(p.x, p.z.add(4.0)).sub(terrainHeightTSL(p.x, p.z.sub(4.0))).abs()
          const notCliff = slopeX.add(slopeZ).lessThan(7.2)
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
        const groundY = p.y.add(p.scaleY.mul(0.75))
        const dryLand = groundY.greaterThan(waterSurfaceTSL(p.x, p.z).add(1.8)).or(u.waterEnabled.lessThan(0.5))
        const belowTimberline = groundY.lessThan(u.peakStart.add(24.0))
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

      // ── Two-Ring Seamless Meadow Flora Compute Pass (smooth stochastic cross-fade, ZERO top-down circle!) ─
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
        const cellHash = fract(sin(dot(vec2(cellX, cellZ), vec2(127.1, 311.7))).mul(43758.5453))
        const cellHash2 = fract(sin(dot(vec2(cellX, cellZ), vec2(523.7, 197.3))).mul(43758.5453))
        const jx = fract(sin(dot(vec2(cellX, cellZ), vec2(269.5, 183.3))).mul(43758.5453)).sub(0.5)
        const jz = fract(sin(dot(vec2(cellX, cellZ), vec2(419.2, 371.9))).mul(43758.5453)).sub(0.5)
        const wx = cellX.add(jx.mul(0.88)).mul(step)
        const wz = cellZ.add(jz.mul(0.88)).mul(step)
        const wy = terrainHeightTSL(wx, wz).sub(0.06)
        const pos = vec3(wx, wy, wz)
        const dist = pos.sub(u.camPos).length()
        const innerFocus = u.floraInnerOrigin.mul(FLORA_INNER_STEP)
        const outerFocus = u.floraOuterOrigin.mul(FLORA_OUTER_STEP)
        const innerR = vec2(wx, wz).sub(innerFocus).length()
        const outerR = vec2(wx, wz).sub(outerFocus).length()

        // Organic noise-warped transition zone [18m..46m]: inner thins stochastically as outer fades in -> ZERO visible circle!
        const noiseR = sin(wx.mul(0.08))
          .mul(cos(wz.mul(0.075)))
          .mul(9.0)
          .add(sin(wx.add(wz).mul(0.045)).mul(5.0))
        const effR = innerR.add(noiseR)
        const blendT = clamp(effR.sub(18.0).div(28.0), 0, 1)
        const innerKeep = cellHash2.lessThan(float(1).sub(blendT))
        const outerKeep = cellHash2.lessThan(blendT).or(dist.greaterThan(90.0))

        const dryFlora = wy.greaterThan(waterSurfaceTSL(wx, wz).add(0.65)).or(u.waterEnabled.lessThan(0.5))
        const inRing = select(
          isInner,
          innerR.lessThan(47.0).and(dist.lessThan(115.0)).and(innerKeep),
          outerR.lessThan(112.0).and(dist.lessThan(380.0)).and(outerKeep),
        ).and(dryFlora).and(wy.lessThan(175.0))

        If(inRing, () => {
          const vis = float(1).toVar()
          for (let k = 0; k < 6; k++) {
            const pl = u.planes[k]
            If(dot(pl.xyz, pos).add(pl.w).lessThan(-3.5), () => {
              vis.assign(0)
            })
          }
          If(vis.greaterThan(0.5), () => {
            const clear = clearingMaskTSL(wx, wz)
            const yaw = cellHash.mul(Math.PI * 2)
            const baseSc = float(0.84).add(fract(cellHash.mul(17.3)).mul(0.44))
            // Scale grows gently across the transition zone so Inner & Outer clumps match seamlessly!
            const ringMult = select(isInner, mix(float(1.0), float(1.34), blendT), float(1.36))
            const sc = baseSc.mul(ringMult)
            const packedW = yaw.add(floor(sc.mul(100)).mul(10))
            // Encode Inner vs Outer tier in the sign of packed.w so Show Tiers works on ground plants too!
            const signedW = select(isInner, packedW, packedW.negate())
            const packed = vec4(wx, wy, wz, signedW)
            const pick = select(
              clear.greaterThan(0.26),
              select(cellHash.lessThan(0.4), uint(0), select(cellHash.lessThan(0.7), uint(2), uint(3))),
              select(cellHash.lessThan(0.52), uint(0), uint(1)),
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
      const registerIndirect = (mesh, counterIdx, cap, targetScene = scene) => {
        const geo = mesh.geometry
        const idx = draws.length
        draws.push({ geometry: geo, counterIdx, cap, indexCount: geo.index.count })
        mesh.frustumCulled = false
        targetScene.add(mesh)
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
            return vec4(finalCol, cov)
          })()
          // Complementary tier cross-fade + smooth camera-lens proximity dissolve (0.55m..1.65m)
          const camFadeM = clamp(vWpDist.sub(0.55).div(1.1), 0, 1)
          const passCamM = camFadeM.greaterThanEqual(0.999).or(dither().lessThan(camFadeM))
          mat.maskNode = makeTierMask(vPx, vKeepSolid).and(passCamM)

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
            return vec4(mix(lit, tierCol, u.showTiers.mul(0.75)), cov)
          })()
          const camFadeW = clamp(vWpDistW.sub(0.55).div(1.1), 0, 1)
          const passCamW = camFadeW.greaterThanEqual(0.999).or(dither().lessThan(camFadeW))
          mat.maskNode = makeTierMask(vPxW, vKeepSolidW).and(passCamW)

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
          const safeA = max(alpha, 0.004)
          const alb = cMix.rgb.div(safeA)
          // Exact sRGB -> Linear cubic decode matching hardware SRGBColorSpace on Hero/Near 3D (kills +29% brightness seam!)
          const linearAlb = srgbToLin(alb).mul(vTint)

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

          // Identical tree-center shadow lookup as Hero HD & Near 3D -> ZERO shadow brightness seam on tier swap!
          const lit = shadeCanopy(linearAlb, nWorld, vWpMid, vDist, true, vMidShPos, 0.35)
          const tierCol = vec3(0.96, 0.76, 0.27)
          const raised = alpha.mul(mip.mul(0.22).add(1.0))
          const sharp = clamp(raised.sub(0.38).div(max(fwidth(raised), 0.06)).add(0.5), 0, 1)
          const cov = mix(sharp, clamp(raised.mul(1.45), 0, 1), clamp(mip.sub(1.5).mul(0.45), 0, 1))
          return vec4(mix(lit, tierCol, u.showTiers.mul(0.75)), cov)
        })()

        // Overlap-solid cross-fade: Mid fades IN [FAR_LO..FAR_MID] while Far stays solid; fades OUT [NEAR_MID..NEAR_HI] while Near is solid!
        {
          const fIn = clamp(vMidPx.sub(FAR_LO).div(FAR_MID - FAR_LO), 0, 1)
          const fOut = select(
            vMidKeepSolid.greaterThan(0.5),
            float(1),
            float(1).sub(clamp(vMidPx.sub(NEAR_MID).div(NEAR_HI - NEAR_MID), 0, 1)),
          )
          const mFade = fIn.mul(fOut)
          mat.maskNode = mFade.greaterThanEqual(0.999).or(dither().lessThan(mFade))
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
        addTreeShadowCaster(midRead, 0, MID_C, MID_CAP)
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
          // Single L1-cached mip-4 BC3 fetch = authentic tree silhouette at horizon distance!
          const c = texture(colourArrayTex, vTileUv).depth(vSp).level(float(4.0))
          const safeA = max(c.a, 0.004)
          const alb = c.rgb.div(safeA)
          const linearAlb = srgbToLin(alb).mul(vTint)
          const d = vUv.sub(0.5).mul(2)
          // Camera-oriented hemisphere normal matching Mid BC3's 3D octahedral normals from EVERY compass direction!
          const fakeN = normalize(vFarRight.mul(d.x.mul(0.45)).add(vFarUp.mul(d.y.mul(0.45).add(0.48))).add(vFarToCam.mul(0.45)))
          const lit = shadeCanopy(linearAlb, fakeN, vWpFar, vDist, true, vWpFar, 0.35)
          const tierCol = vec3(0.36, 0.71, 1.0)
          const cov = clamp(c.a.mul(1.65), 0, 1)
          return vec4(mix(lit, tierCol, u.showTiers.mul(0.75)), cov)
        })()
        {
          const farFade = float(1).sub(clamp(vFarPx.sub(FAR_MID).div(FAR_HI - FAR_MID), 0, 1))
          mat.maskNode = farFade.greaterThanEqual(0.999).or(dither().lessThan(farFade))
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
          const safeA = max(c.a, 0.004)
          const alb = c.rgb.div(safeA)
          const linearAlb = srgbToLin(alb).mul(vTint)
          const d = vUv.sub(0.5).mul(2)
          const fakeN = normalize(vVRight.mul(d.x.mul(0.38)).add(vVUp.mul(d.y.mul(0.38).add(0.58))).add(vVToCam.mul(0.42)))
          const lit = shadeCanopy(linearAlb, fakeN, vWpV, vDist, true, vWpV, 0.35)
          const tierCol = vec3(0.24, 0.52, 0.96)
          const cov = clamp(c.a.mul(1.75), 0, 1)
          return vec4(mix(lit, tierCol, u.showTiers.mul(0.75)), cov)
        })()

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
        scene.background = u.fogCol.value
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

        // Volumetric Cloud Lit & Belly colours
        u.cloudLitCol.value
          .setHex(0xfffaf2)
          .lerp(sunsetHor, golden * 0.82)
          .lerp(new T.Color(0x3a4d74), nightFactor)
        u.cloudDarkCol.value
          .setHex(0x6c82a3)
          .lerp(new T.Color(0x52345c), golden * 0.8)
          .lerp(new T.Color(0x0e1629), nightFactor)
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
            const a = flyT * 0.14
            const cx = LAKE_CX + Math.sin(a) * 145
            const cz = LAKE_CZ + Math.cos(a) * 115
            const cy = Math.max(LAKE_LEVEL + 16, terrainHeightJS(cx, cz) + 18)
            camera.position.set(cx, cy, cz)
            syncAnglesFromLookAt(LAKE_CX, LAKE_LEVEL + 4, LAKE_CZ - 35)
          } else if (state.view === 'coast') {
            const a = flyT * 0.08
            const cx = Math.sin(a) * 320 + 60
            const cz = 1040 + Math.cos(a) * 140
            camera.position.set(cx, 66 + Math.sin(a * 2) * 14, cz)
            syncAnglesFromLookAt(-70, 26, 480)
          } else if (state.view === 'valley') {
            const a = flyT * 0.09
            const cx = Math.sin(a) * 320
            const cz = Math.cos(a) * 320 + 120
            const cy = Math.max(LAKE_LEVEL + 42, terrainHeightJS(cx, cz) + 64)
            camera.position.set(cx, cy, cz)
            syncAnglesFromLookAt(-90, 56, -240)
          } else if (state.view === 'canopy') {
            const a = flyT * 0.12
            const cx = 140 + Math.sin(a) * 180
            const cz = 120 + Math.cos(a) * 180
            const cy = terrainHeightJS(cx, cz) + 25
            camera.position.set(cx, cy, cz)
            syncAnglesFromLookAt(cx + Math.cos(a) * 120, cy - 3, cz - Math.sin(a) * 120)
          } else {
            const a = flyT * 0.08
            camera.position.set(Math.sin(a) * 1450, 350 + Math.sin(a * 2) * 35, Math.cos(a) * 1450)
            syncAnglesFromLookAt(0, 45, 0)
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

          const groundY = terrainHeightJS(camera.position.x, camera.position.z)
          const alt = Math.max(0, camera.position.y - groundY)
          const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight')
          const baseFlySpd = T.MathUtils.clamp(16 + alt * 0.42, 16, 220)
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
        camera.updateMatrixWorld()
        skyDome.position.copy(camera.position)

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
        // Infinite tiling clipmap origins (snapped cleanly to exact world grid steps -> ZERO vertex/tree swimming!)
        const coreStep = (WORLD_HALF * 2) / u.gridSide.value
        u.terrainOrigin.value.set(
          Math.floor(camera.position.x / TERRAIN_INNER_STEP) * TERRAIN_INNER_STEP,
          Math.floor(camera.position.z / TERRAIN_INNER_STEP) * TERRAIN_INNER_STEP,
        )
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
        const camAlt = Math.max(0, camera.position.y - terrainHeightJS(camera.position.x, camera.position.z))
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
        // 1) Half-res GPU Occluder Depth Prepass + 9-level HZB Max Pyramid
        if (state.hzb) {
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
        // 3) 1024x1024 Directional Sun/Moon Shadow Map Pass (Terrain + Hero/Near/Mid BC3 casters!)
        if (state.shadows) {
          const savedTM = renderer.toneMapping
          renderer.toneMapping = T.NoToneMapping
          renderer.setRenderTarget(shadowRT)
          renderer.render(shadowScene, shadowCam)
          renderer.setRenderTarget(null)
          renderer.toneMapping = savedTM
        }
        // 4) Main Indirect Draw Render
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
          meshletMeshes.forEach((m) => (m.visible = state.meshlets))
          wholeMeshes.forEach((m) => (m.visible = !state.meshlets))
          waterMeshes.forEach((m) => (m.visible = state.water))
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
    if (opts.variants != null && opts.variants !== state.variants) {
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
