import * as T from 'three/webgpu'
import {
  Fn,
  If,
  clamp,
  cos,
  dot,
  float,
  floor,
  fract,
  fwidth,
  int,
  log2,
  max,
  min,
  mix,
  normalize,
  positionGeometry,
  select,
  sin,
  sqrt,
  texture,
  texture3D,
  uint,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { MAP_SPAN, MAP_HALF, HEIGHT_BIAS, SEA_LEVEL } from './worldGen.js'
import { applyWeatherToSurfaceTSL } from './weatherSystem.js'

export { MAP_SPAN, MAP_HALF, HEIGHT_BIAS, SEA_LEVEL }

// ── Shared Planetary Constants ─────────────────────────────────────────────
export const R_PLANET = 6371000.0
export const PLANET_CENTER = Object.freeze({ x: 0, y: -R_PLANET, z: 0 })

export const HERO_INNER_RADIUS = 2500.0
export const HERO_OUTER_RADIUS = 3810.0
export const HERO_CLAMP_INNER = 3812.0
export const HERO_CLAMP_MAX = 3832.0

export const MACRO_ELEV_MIN = -5800.0
export const MACRO_ELEV_MAX = 6800.0
export const DEFAULT_PLANET_SEED = 4281

// Integer-lattice PCG/XXHash32 prime constants shared bit-for-bit by JS and WGSL/TSL
const HASH_P1 = 374761393
const HASH_P2 = 668265263
const HASH_P3 = 2246822519
const HASH_P4 = 3266489917
const LATTICE_BIAS = 1048576
const SEED_MASK = 0xfffff
const INV_24BIT = 1.0 / 16777216.0

// Exact orthonormal 3D rational rotation matrix (all 9 entries non-zero, det = +1)
const ROT00 = 0.864,
  ROT01 = -0.352,
  ROT02 = 0.36
const ROT10 = 0.48,
  ROT11 = 0.36,
  ROT12 = -0.8
const ROT20 = 0.152,
  ROT21 = 0.864,
  ROT22 = 0.48

// ── Flexible JS Vector Unpacking ───────────────────────────────────────────
function unpackVec3JS(vOrX, yArg, zArg) {
  if (typeof vOrX === 'number') {
    return [vOrX, yArg, zArg]
  }
  if (Array.isArray(vOrX) || ArrayBuffer.isView(vOrX)) {
    return [vOrX[0], vOrX[1], vOrX[2]]
  }
  if (vOrX && typeof vOrX === 'object') {
    const x = vOrX.x ?? vOrX.nx ?? 0
    const y = vOrX.y ?? vOrX.ny ?? 1
    const z = vOrX.z ?? vOrX.nz ?? 0
    return [x, y, z]
  }
  return [0, 1, 0]
}

function unpackUnitNormalJS(nOrX, nyArg, nzArg) {
  const [rx, ry, rz] = unpackVec3JS(nOrX, nyArg, nzArg)
  const len = Math.hypot(rx, ry, rz) || 1.0
  return [rx / len, ry / len, rz / len]
}

function normalizeSeedJS(seed = DEFAULT_PLANET_SEED) {
  return ((seed >>> 0) & SEED_MASK) >>> 0
}

function normalizeSeedTSL(uSeed = DEFAULT_PLANET_SEED) {
  if (uSeed == null) return uint(DEFAULT_PLANET_SEED & SEED_MASK)
  if (typeof uSeed === 'number') return uint((uSeed >>> 0) & SEED_MASK)
  return uSeed.toInt().bitAnd(int(SEED_MASK)).toUint()
}

// ── Smooth Interpolation & Coordinate Clamping Twins (JS + TSL) ────────────
export function ssJS(e0, e1, x) {
  const t = Math.min(1.0, Math.max(0.0, (x - e0) / (e1 - e0)))
  return t * t * (3.0 - 2.0 * t)
}

const ssCoreTSL = Fn(
  ([e0, e1, x]) => {
    const t = clamp(x.sub(e0).div(e1.sub(e0)), 0.0, 1.0)
    return t.mul(t).mul(float(3.0).sub(t.mul(2.0)))
  },
  { e0: 'float', e1: 'float', x: 'float', return: 'float' },
)

export const ssTSL = (e0, e1, x) => ssCoreTSL(float(e0), float(e1), float(x))

export function quinticStepJS(e0, e1, x) {
  const t = Math.min(1.0, Math.max(0.0, (x - e0) / (e1 - e0)))
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)
}

const quinticStepCoreTSL = Fn(
  ([e0, e1, x]) => {
    const t = clamp(x.sub(e0).div(e1.sub(e0)), 0.0, 1.0)
    return t.mul(t).mul(t).mul(t.mul(t.mul(6.0).sub(15.0)).add(10.0))
  },
  { e0: 'float', e1: 'float', x: 'float', return: 'float' },
)

export const quinticStepTSL = (e0, e1, x) => quinticStepCoreTSL(float(e0), float(e1), float(x))

export function heroBlendWeightJS(r) {
  return 1.0 - quinticStepJS(HERO_INNER_RADIUS, HERO_OUTER_RADIUS, r)
}

export const heroBlendWeightTSL = (r) => float(1.0).sub(quinticStepTSL(HERO_INNER_RADIUS, HERO_OUTER_RADIUS, r))

// C1-smooth per-axis coordinate saturation: 100% identity for |w| <= 3360 m,
// smoothly saturating to +/-3825 m strictly inside [-MAP_HALF, +MAP_HALF] (zero MirroredRepeat stripes!)
export function softClampHeroCoordJS(w) {
  const span = HERO_CLAMP_MAX - HERO_CLAMP_INNER
  const aw = Math.abs(w)
  if (aw <= HERO_CLAMP_INNER) return w
  const u = Math.min(1.0, (aw - HERO_CLAMP_INNER) / (1.5 * span))
  const eased = HERO_CLAMP_INNER + span * (1.5 * u - 0.5 * u * u * u)
  return w < 0 ? -eased : eased
}

export const softClampHeroCoordTSL = (wIn) => {
  const w = float(wIn)
  const span = HERO_CLAMP_MAX - HERO_CLAMP_INNER
  const aw = w.abs()
  const u = clamp(aw.sub(HERO_CLAMP_INNER).div(1.5 * span), 0.0, 1.0)
  const eased = float(HERO_CLAMP_INNER).add(float(span).mul(u.mul(1.5).sub(u.mul(u).mul(u).mul(0.5))))
  const sgn = select(w.lessThan(0.0), float(-1.0), float(1.0))
  return select(aw.lessThanEqual(HERO_CLAMP_INNER), w, sgn.mul(eased))
}

export const sampleWorldMapClampedTSL = (sampleWorldMap, tx, tz) =>
  sampleWorldMap(softClampHeroCoordTSL(tx), softClampHeroCoordTSL(tz))

export const sampleWorldFlowClampedTSL = (sampleWorldFlow, tx, tz) =>
  sampleWorldFlow(softClampHeroCoordTSL(tx), softClampHeroCoordTSL(tz))

// ── 1. North-Pole Stereographic Tangent Mapping & Precision World Pos ──────
export function normalToTangentJS(nOrX, nyArg, nzArg) {
  const [nx, ny, nz] = unpackUnitNormalJS(nOrX, nyArg, nzArg)
  const scale = (2.0 * R_PLANET) / Math.max(1.0 + ny, 1e-4)
  const tx = nx * scale
  const tz = nz * scale
  const r = Math.hypot(tx, tz)
  return { tx, tz, r, scale }
}

export const normalToTangentTSL = (nIn) => {
  const n = normalize(nIn)
  const scale = float(2.0 * R_PLANET).div(max(float(1.0).add(n.y), float(1e-4)))
  const tx = n.x.mul(scale)
  const tz = n.z.mul(scale)
  const r = sqrt(tx.mul(tx).add(tz.mul(tz)))
  return { tx, tz, r, scale }
}

export function tangentToNormalJS(tx, tz) {
  const inv2R = 1.0 / (2.0 * R_PLANET)
  const u = tx * inv2R
  const v = tz * inv2R
  const s2 = u * u + v * v
  const invDen = 1.0 / (1.0 + s2)
  return {
    x: 2.0 * u * invDen,
    y: (1.0 - s2) * invDen,
    z: 2.0 * v * invDen,
  }
}

export const tangentToNormalTSL = (txIn, tzIn) => {
  const inv2R = 1.0 / (2.0 * R_PLANET)
  const u = float(txIn).mul(inv2R)
  const v = float(tzIn).mul(inv2R)
  const s2 = u.mul(u).add(v.mul(v))
  const invDen = float(1.0).div(float(1.0).add(s2))
  return vec3(u.mul(2.0).mul(invDen), float(1.0).sub(s2).mul(invDen), v.mul(2.0).mul(invDen))
}

export function worldToNormalJS(wxOrV, wyArg, wzArg) {
  const [wx, wy, wz] = unpackVec3JS(wxOrV, wyArg, wzArg)
  const ry = wy + R_PLANET
  const len = Math.hypot(wx, ry, wz) || 1.0
  return { x: wx / len, y: ry / len, z: wz / len }
}

// Cancellation-free displaced world position: sub-4-micrometer precision at Walk mode in float32!
export function evalPlanetWorldPosJS(nOrX, elev = 0.0) {
  const [nx, ny, nz] = unpackUnitNormalJS(nOrX)
  const rad = R_PLANET + elev
  const wx = nx * rad
  const wz = nz * rad
  const wy =
    ny >= 0.0
      ? ny * elev - (R_PLANET * (nx * nx + nz * nz)) / (1.0 + ny)
      : ny * rad - R_PLANET
  return { x: wx, y: wy, z: wz }
}

export const evalPlanetWorldPosTSL = (nIn, elevIn = 0.0) => {
  const n = normalize(nIn)
  const elev = float(elevIn)
  const rad = float(R_PLANET).add(elev)
  const horiz2 = n.x.mul(n.x).add(n.z.mul(n.z))
  const wyNorth = n.y.mul(elev).sub(float(R_PLANET).mul(horiz2).div(max(float(1.0).add(n.y), float(1e-4))))
  const wySouth = n.y.mul(rad).sub(R_PLANET)
  const wy = select(n.y.greaterThanEqual(0.0), wyNorth, wySouth)
  return vec3(n.x.mul(rad), wy, n.z.mul(rad))
}

// Smooth singularity-free orthonormal tangent frame (east=+X, up=+Y, south=+Z at North Pole!)
export function evalSphereTangentFrameJS(nOrX, nyArg, nzArg) {
  const [nx, ny, nz] = unpackUnitNormalJS(nOrX, nyArg, nzArg)
  if (ny > -0.99) {
    const k = 1.0 / (1.0 + ny)
    return {
      east: { x: 1.0 - nx * nx * k, y: -nx, z: -nx * nz * k },
      up: { x: nx, y: ny, z: nz },
      south: { x: -nx * nz * k, y: -nz, z: 1.0 - nz * nz * k },
    }
  }
  // Smooth fallback only within 8 deg of South Pole antipode
  const el = Math.hypot(1.0, 0.0, 0.0)
  let ex = 1.0 - nx * nx,
    ey = -nx * ny,
    ez = -nx * nz
  const eNorm = Math.hypot(ex, ey, ez) || el
  ex /= eNorm
  ey /= eNorm
  ez /= eNorm
  // south = up x (-east) so (east, up, south) stays right-handed like (+X, +Y, +Z)
  return {
    east: { x: ex, y: ey, z: ez },
    up: { x: nx, y: ny, z: nz },
    south: {
      x: ez * ny - ey * nz,
      y: ex * nz - ez * nx,
      z: ey * nx - ex * ny,
    },
  }
}

export const evalSphereTangentFrameTSL = (nIn) => {
  const n = normalize(nIn)
  const k = float(1.0).div(max(float(1.0).add(n.y), float(1e-3)))
  const eastStereo = vec3(float(1.0).sub(n.x.mul(n.x).mul(k)), n.x.negate(), n.x.negate().mul(n.z).mul(k))
  const southStereo = vec3(n.x.negate().mul(n.z).mul(k), n.z.negate(), float(1.0).sub(n.z.mul(n.z).mul(k)))

  const eastRaw = normalize(vec3(float(1.0).sub(n.x.mul(n.x)), n.x.negate().mul(n.y), n.x.negate().mul(n.z)))
  const southFallback = vec3(
    eastRaw.z.mul(n.y).sub(eastRaw.y.mul(n.z)),
    eastRaw.x.mul(n.z).sub(eastRaw.z.mul(n.x)),
    eastRaw.y.mul(n.x).sub(eastRaw.x.mul(n.y)),
  )
  const useStereo = n.y.greaterThan(-0.99)
  return {
    east: select(useStereo, eastStereo, eastRaw),
    up: n,
    south: select(useStereo, southStereo, southFallback),
  }
}

// ── 2. Deterministic Trig-Free 3D Spherical Noise (Exact JS + TSL Twins) ───
function mixLatticeHashJS(h0) {
  let h = h0 >>> 0
  h = Math.imul(h ^ (h >>> 15), HASH_P3) >>> 0
  h = Math.imul(h ^ (h >>> 13), HASH_P4) >>> 0
  h = (h ^ (h >>> 16)) >>> 0
  return (h >>> 8) * INV_24BIT
}

const mixLatticeHashTSL = Fn(
  ([h0]) => {
    let h = h0.toUint()
    h = h.bitXor(h.shiftRight(uint(15))).mul(uint(HASH_P3))
    h = h.bitXor(h.shiftRight(uint(13))).mul(uint(HASH_P4))
    h = h.bitXor(h.shiftRight(uint(16)))
    return h.shiftRight(uint(8)).toFloat().mul(INV_24BIT)
  },
  { h0: 'uint', return: 'float' },
)

function evalValueNoise3DRawJS(px, py, pz, seedU) {
  const fx0 = Math.floor(px)
  const fy0 = Math.floor(py)
  const fz0 = Math.floor(pz)
  const xf = px - fx0
  const yf = py - fy0
  const zf = pz - fz0
  const u = xf * xf * xf * (xf * (xf * 6.0 - 15.0) + 10.0)
  const v = yf * yf * yf * (yf * (yf * 6.0 - 15.0) + 10.0)
  const w = zf * zf * zf * (zf * (zf * 6.0 - 15.0) + 10.0)

  const ix = (fx0 + LATTICE_BIAS) >>> 0
  const iy = (fy0 + LATTICE_BIAS) >>> 0
  const iz = (fz0 + LATTICE_BIAS) >>> 0
  const base = (Math.imul(ix, HASH_P1) + Math.imul(iy, HASH_P2) + Math.imul(iz, HASH_P3) + Math.imul(seedU >>> 0, HASH_P4)) >>> 0

  const c000 = mixLatticeHashJS(base)
  const c100 = mixLatticeHashJS((base + HASH_P1) >>> 0)
  const c010 = mixLatticeHashJS((base + HASH_P2) >>> 0)
  const c110 = mixLatticeHashJS((base + HASH_P1 + HASH_P2) >>> 0)
  const c001 = mixLatticeHashJS((base + HASH_P3) >>> 0)
  const c101 = mixLatticeHashJS((base + HASH_P1 + HASH_P3) >>> 0)
  const c011 = mixLatticeHashJS((base + HASH_P2 + HASH_P3) >>> 0)
  const c111 = mixLatticeHashJS((base + HASH_P1 + HASH_P2 + HASH_P3) >>> 0)

  const x00 = c000 + (c100 - c000) * u
  const x10 = c010 + (c110 - c010) * u
  const x01 = c001 + (c101 - c001) * u
  const x11 = c011 + (c111 - c011) * u
  const y0 = x00 + (x10 - x00) * v
  const y1 = x01 + (x11 - x01) * v
  return y0 + (y1 - y0) * w
}

export function valueNoise3DJS(pOrX, pyOrSeed, pzArg, seedArg = DEFAULT_PLANET_SEED) {
  if (typeof pOrX === 'number') {
    return evalValueNoise3DRawJS(pOrX, pyOrSeed, pzArg, normalizeSeedJS(seedArg))
  }
  const [px, py, pz] = unpackVec3JS(pOrX)
  return evalValueNoise3DRawJS(px, py, pz, normalizeSeedJS(pyOrSeed ?? DEFAULT_PLANET_SEED))
}

const evalValueNoise3DRawTSL = Fn(
  ([pIn, seedIn]) => {
    const p = vec3(pIn)
    const seedUint = seedIn.toUint()
    const fl = floor(p)
    const f = p.sub(fl)
    const u = f.mul(f).mul(f).mul(f.mul(f.mul(6.0).sub(15.0)).add(10.0))

    const ix = fl.x.toInt().add(LATTICE_BIAS).toUint()
    const iy = fl.y.toInt().add(LATTICE_BIAS).toUint()
    const iz = fl.z.toInt().add(LATTICE_BIAS).toUint()

    const p1 = uint(HASH_P1)
    const p2 = uint(HASH_P2)
    const p3 = uint(HASH_P3)
    const p12 = uint((HASH_P1 + HASH_P2) >>> 0)
    const p13 = uint((HASH_P1 + HASH_P3) >>> 0)
    const p23 = uint((HASH_P2 + HASH_P3) >>> 0)
    const p123 = uint((HASH_P1 + HASH_P2 + HASH_P3) >>> 0)

    const base = ix.mul(p1).add(iy.mul(p2)).add(iz.mul(p3)).add(seedUint.mul(uint(HASH_P4)))

    const c000 = mixLatticeHashTSL(base)
    const c100 = mixLatticeHashTSL(base.add(p1))
    const c010 = mixLatticeHashTSL(base.add(p2))
    const c110 = mixLatticeHashTSL(base.add(p12))
    const c001 = mixLatticeHashTSL(base.add(p3))
    const c101 = mixLatticeHashTSL(base.add(p13))
    const c011 = mixLatticeHashTSL(base.add(p23))
    const c111 = mixLatticeHashTSL(base.add(p123))

    const x00 = mix(c000, c100, u.x)
    const x10 = mix(c010, c110, u.x)
    const x01 = mix(c001, c101, u.x)
    const x11 = mix(c011, c111, u.x)
    return mix(mix(x00, x10, u.y), mix(x01, x11, u.y), u.z)
  },
  { pIn: 'vec3', seedIn: 'uint', return: 'float' },
)

export const valueNoise3DTSL = (p, uSeed = DEFAULT_PLANET_SEED) =>
  evalValueNoise3DRawTSL(p, normalizeSeedTSL(uSeed))

function evalFbm3DRawJS(px, py, pz, seedU, octaves = 5) {
  let sum = 0.0
  let amp = 0.5
  let norm = 0.0
  let x = px
  let y = py
  let z = pz
  for (let o = 0; o < octaves; o++) {
    const n = evalValueNoise3DRawJS(x, y, z, (seedU + o * 131) >>> 0) * 2.0 - 1.0
    sum += n * amp
    norm += amp
    const nx = (ROT00 * x + ROT01 * y + ROT02 * z) * 2.03 + 13.7
    const ny = (ROT10 * x + ROT11 * y + ROT12 * z) * 2.03 - 9.3
    const nz = (ROT20 * x + ROT21 * y + ROT22 * z) * 2.03 + 7.1
    x = nx
    y = ny
    z = nz
    amp *= 0.5
  }
  return sum / norm
}

export function fbm3DJS(pOrX, pyOrSeed, pzOrOct, seedArg = DEFAULT_PLANET_SEED, octavesArg = 5) {
  if (typeof pOrX === 'number') {
    return evalFbm3DRawJS(pOrX, pyOrSeed, pzOrOct, normalizeSeedJS(seedArg), octavesArg)
  }
  const [px, py, pz] = unpackVec3JS(pOrX)
  return evalFbm3DRawJS(px, py, pz, normalizeSeedJS(pyOrSeed ?? DEFAULT_PLANET_SEED), pzOrOct ?? 5)
}

const fbm3DFnCache = new Map()
const evalFbm3DRawTSL = (pIn, seedUint, octaves = 5) => {
  let fn = fbm3DFnCache.get(octaves)
  if (!fn) {
    fn = Fn(
      ([pArg, sArg]) => {
        let sum = float(0.0)
        let amp = 0.5
        let norm = 0.0
        let p = vec3(pArg)
        const su = sArg.toUint()
        for (let o = 0; o < octaves; o++) {
          const n = evalValueNoise3DRawTSL(p, su.add(uint(o * 131))).mul(2.0).sub(1.0)
          sum = sum.add(n.mul(amp))
          norm += amp
          if (o + 1 < octaves) {
            const nx = p.x.mul(ROT00).add(p.y.mul(ROT01)).add(p.z.mul(ROT02)).mul(2.03).add(13.7)
            const ny = p.x.mul(ROT10).add(p.y.mul(ROT11)).add(p.z.mul(ROT12)).mul(2.03).sub(9.3)
            const nz = p.x.mul(ROT20).add(p.y.mul(ROT21)).add(p.z.mul(ROT22)).mul(2.03).add(7.1)
            p = vec3(nx, ny, nz)
            amp *= 0.5
          }
        }
        return sum.mul(1.0 / norm)
      },
      { pArg: 'vec3', sArg: 'uint', return: 'float' },
    )
    fbm3DFnCache.set(octaves, fn)
  }
  return fn(pIn, seedUint)
}

export const fbm3DTSL = (p, uSeed = DEFAULT_PLANET_SEED, octaves = 5) =>
  evalFbm3DRawTSL(p, normalizeSeedTSL(uSeed), octaves)

function evalRidged3DRawJS(px, py, pz, seedU, octaves = 4) {
  let sum = 0.0
  let amp = 0.5
  let weight = 1.0
  let norm = 0.0
  let x = px
  let y = py
  let z = pz
  for (let o = 0; o < octaves; o++) {
    let n = 1.0 - Math.abs(evalValueNoise3DRawJS(x, y, z, (seedU + o * 197) >>> 0) * 2.0 - 1.0)
    n = n * n * weight
    weight = Math.min(1.0, Math.max(0.18, n * 1.65))
    sum += n * amp
    norm += amp
    const nx = (ROT00 * x + ROT01 * y + ROT02 * z) * 2.07 - 7.9
    const ny = (ROT10 * x + ROT11 * y + ROT12 * z) * 2.07 + 11.3
    const nz = (ROT20 * x + ROT21 * y + ROT22 * z) * 2.07 - 5.7
    x = nx
    y = ny
    z = nz
    amp *= 0.5
  }
  return sum / norm
}

export function ridged3DJS(pOrX, pyOrSeed, pzOrOct, seedArg = DEFAULT_PLANET_SEED, octavesArg = 4) {
  if (typeof pOrX === 'number') {
    return evalRidged3DRawJS(pOrX, pyOrSeed, pzOrOct, normalizeSeedJS(seedArg), octavesArg)
  }
  const [px, py, pz] = unpackVec3JS(pOrX)
  return evalRidged3DRawJS(px, py, pz, normalizeSeedJS(pyOrSeed ?? DEFAULT_PLANET_SEED), pzOrOct ?? 4)
}

const ridged3DFnCache = new Map()
const evalRidged3DRawTSL = (pIn, seedUint, octaves = 4) => {
  let fn = ridged3DFnCache.get(octaves)
  if (!fn) {
    fn = Fn(
      ([pArg, sArg]) => {
        let sum = float(0.0)
        let amp = 0.5
        let weight = float(1.0)
        let norm = 0.0
        let p = vec3(pArg)
        const su = sArg.toUint()
        for (let o = 0; o < octaves; o++) {
          const raw = float(1.0).sub(evalValueNoise3DRawTSL(p, su.add(uint(o * 197))).mul(2.0).sub(1.0).abs())
          const n = raw.mul(raw).mul(weight)
          weight = clamp(n.mul(1.65), 0.18, 1.0)
          sum = sum.add(n.mul(amp))
          norm += amp
          if (o + 1 < octaves) {
            const nx = p.x.mul(ROT00).add(p.y.mul(ROT01)).add(p.z.mul(ROT02)).mul(2.07).sub(7.9)
            const ny = p.x.mul(ROT10).add(p.y.mul(ROT11)).add(p.z.mul(ROT12)).mul(2.07).add(11.3)
            const nz = p.x.mul(ROT20).add(p.y.mul(ROT21)).add(p.z.mul(ROT22)).mul(2.07).sub(5.7)
            p = vec3(nx, ny, nz)
            amp *= 0.5
          }
        }
        return sum.mul(1.0 / norm)
      },
      { pArg: 'vec3', sArg: 'uint', return: 'float' },
    )
    ridged3DFnCache.set(octaves, fn)
  }
  return fn(pIn, seedUint)
}

export const ridged3DTSL = (p, uSeed = DEFAULT_PLANET_SEED, octaves = 4) =>
  evalRidged3DRawTSL(p, normalizeSeedTSL(uSeed), octaves)

export const valueNoise3D = valueNoise3DJS
export const fbm3D = fbm3DJS
export const ridged3D = ridged3DJS

// ── 3. Seamless Hero-to-Macro Elevation Bridge (Exact JS + TSL Twins) ──────
function softCapMacroElevJS(rawElev) {
  let elev = rawElev
  if (elev > 5600.0) {
    const ex = elev - 5600.0
    elev = 5600.0 + (950.0 * ex) / Math.sqrt(950.0 * 950.0 + ex * ex)
  } else if (elev < -4600.0) {
    const def = -4600.0 - elev
    elev = -4600.0 - (950.0 * def) / Math.sqrt(950.0 * 950.0 + def * def)
  }
  return elev
}

const softCapMacroElevTSL = (rawElev) => {
  const ex = max(float(0.0), rawElev.sub(5600.0))
  const cappedHigh = float(5600.0).add(ex.mul(950.0).div(sqrt(float(950.0 * 950.0).add(ex.mul(ex)))))
  const def = max(float(0.0), float(-4600.0).sub(rawElev))
  const cappedLow = float(-4600.0).sub(def.mul(950.0).div(sqrt(float(950.0 * 950.0).add(def.mul(def)))))
  return select(rawElev.greaterThan(5600.0), cappedHigh, select(rawElev.lessThan(-4600.0), cappedLow, rawElev))
}

export function evalMacroElevationJS(nOrX, nyOrSeed, nzArg, seedArg = DEFAULT_PLANET_SEED) {
  let nx, ny, nz, seed
  if (typeof nOrX === 'number') {
    ;[nx, ny, nz] = unpackUnitNormalJS(nOrX, nyOrSeed, nzArg)
    seed = seedArg
  } else {
    ;[nx, ny, nz] = unpackUnitNormalJS(nOrX)
    seed = nyOrSeed ?? DEFAULT_PLANET_SEED
  }
  const su = normalizeSeedJS(seed)

  const scale = (2.0 * R_PLANET) / Math.max(1.0 + ny, 1e-4)
  const tx = nx * scale
  const tz = nz * scale
  const r = Math.hypot(tx, tz)

  // 3D domain-warped tectonic plates (~33% continents, ~67% global ocean basins)
  const wx = evalFbm3DRawJS(nx * 2.1 + 3.1, ny * 2.1 - 1.7, nz * 2.1 + 2.3, (su + 11) >>> 0, 2)
  const wy = evalFbm3DRawJS(nx * 2.1 - 2.9, ny * 2.1 + 4.3, nz * 2.1 - 1.1, (su + 23) >>> 0, 2)
  const wz = evalFbm3DRawJS(nx * 2.1 + 1.7, ny * 2.1 - 3.5, nz * 2.1 + 4.7, (su + 37) >>> 0, 2)

  const px = nx * 2.35 + wx * 0.52
  const py = ny * 2.35 + wy * 0.52
  const pz = nz * 2.35 + wz * 0.52

  const contFbm = evalFbm3DRawJS(px, py, pz, (su + 101) >>> 0, 4)
  const mtnRidged = evalRidged3DRawJS(px * 2.15 + 5.2, py * 2.15 - 3.8, pz * 2.15 + 1.9, (su + 211) >>> 0, 3)
  const alpineRidge = evalRidged3DRawJS(nx * 18.0 + wx * 0.45, ny * 18.0 + wy * 0.45, nz * 18.0 + wz * 0.45, (su + 263) >>> 0, 3)
  const mesoFbm = evalFbm3DRawJS(nx * 88.0 + wx * 0.35, ny * 88.0 + wy * 0.35, nz * 88.0 + wz * 0.35, (su + 307) >>> 0, 3)
  const localFbm = evalFbm3DRawJS(nx * 520.0, ny * 520.0, nz * 520.0, (su + 409) >>> 0, 2)

  // Global tectonic land & bathymetry profile (C-infinity smooth across every shoreline c = 0)
  // Smooth organic continental margin near North Pole so Hero Valley sits on a natural curving ocean coastline
  const cGlobal = contFbm + mesoFbm * 0.14 + localFbm * 0.035 - 0.09
  const homeMarginW = 1.0 - quinticStepJS(18000.0, 240000.0, r)
  const coastalMarginZ =
    tz -
    680.0 -
    mesoFbm * 16000.0 * quinticStepJS(16000.0, 95000.0, r) -
    contFbm * 26000.0 * quinticStepJS(22000.0, 140000.0, r)
  const marginSlope = -coastalMarginZ / Math.sqrt(3200.0 * 3200.0 + coastalMarginZ * coastalMarginZ)
  const cMargin = marginSlope * 0.23 + mesoFbm * 0.055 + localFbm * 0.02
  const c = cGlobal + (cMargin - cGlobal) * homeMarginW
  const cPos = Math.max(0.0, c)
  const cNeg = Math.max(0.0, -c)
  const landExtra =
    quinticStepJS(0.008, 0.26, cPos) *
    (135.0 +
      mesoFbm * 72.0 +
      localFbm * 20.0 +
      Math.pow(mtnRidged, 1.55) * (2950.0 + 1450.0 * quinticStepJS(0.1, 0.38, cPos)) +
      Math.pow(alpineRidge, 1.7) *
        (420.0 * quinticStepJS(0.012, 0.14, cPos) +
          1450.0 * Math.pow(mtnRidged, 1.25) * quinticStepJS(0.06, 0.3, cPos)))
  const seaExtra =
    quinticStepJS(0.038, 0.34, cNeg) *
    (4650.0 + mesoFbm * 420.0 - Math.pow(mtnRidged, 1.75) * 1450.0 - Math.pow(alpineRidge, 2.0) * 320.0)
  const globalElev = (85.0 * c) / Math.sqrt(0.022 * 0.022 + c * c) + landExtra - seaExtra

  // Local Hero Valley Southern Coastline Transition (r = 5.5..32 km around North Pole -> seamless organic bathymetry!)
  const wHome = 1.0 - quinticStepJS(5500.0, 32000.0, r)
  if (wHome <= 0.0) {
    return softCapMacroElevJS(globalElev)
  }

  const bridgeRidge = evalRidged3DRawJS(nx * 540.0 + 1.3, ny * 540.0 - 0.9, nz * 540.0 + 2.1, (su + 503) >>> 0, 3)
  // Dramatic organic fjords, bays & headlands carving into the coast outside Hero Valley (kills straight ruler coast!)
  const fjordMeander = quinticStepJS(2200.0, 10500.0, r) * (mesoFbm * 1300.0 - bridgeRidge * 1450.0)
  const nearCoastAmp = localFbm * 260.0 + mesoFbm * 240.0 + fjordMeander
  const farCoastAmp = quinticStepJS(13500.0, 26000.0, r) * (mesoFbm * 6000.0 + contFbm * 12000.0)
  const coastLineZ = 680.0 + nearCoastAmp + farCoastAmp

  const s = coastLineZ - tz
  const sPos = Math.max(0.0, s)
  const seaDist = Math.max(0.0, -s)
  const valleyCarve = 0.5 + 0.5 * mesoFbm

  const inlandMask = quinticStepJS(120.0, 2400.0, sPos)
  const foothillBase =
    54.0 + 96.0 * quinticStepJS(600.0, 6500.0, sPos) + 75.0 * quinticStepJS(6000.0, 22000.0, sPos)
  const bridgePeaks =
    Math.pow(bridgeRidge, 1.65) *
    (180.0 + 150.0 * quinticStepJS(1800.0, 9500.0, sPos)) *
    (0.45 + 0.55 * valleyCarve)
  const cordilleraMask = quinticStepJS(6000.0, 16500.0, sPos) * quinticStepJS(9800.0, 17500.0, r)
  const cordilleraPeaks =
    (Math.pow(bridgeRidge, 1.35) * 3400.0 +
      Math.pow(mtnRidged, 1.35) * 1450.0 +
      Math.pow(alpineRidge, 1.55) * 950.0 +
      620.0) *
    cordilleraMask *
    (0.58 + 0.42 * valleyCarve)
  const valleyUndulation = localFbm * 20.0 * quinticStepJS(300.0, 2200.0, sPos)
  const extraLandRise = inlandMask * (foothillBase + bridgePeaks + cordilleraPeaks + valleyUndulation)

  const oceanMask = quinticStepJS(0.0, 1200.0, seaDist)
  const shelfT = quinticStepJS(1200.0, 22000.0, seaDist)
  const shelfShoal = (0.5 + 0.5 * localFbm) * 10.0 * shelfT
  const extraOceanDrop = oceanMask * (shelfT * 65.0 - shelfShoal)

  const homeElev = (42.0 * s) / Math.sqrt(650.0 * 650.0 + s * s) + extraLandRise - extraOceanDrop
  const rawElev = globalElev + (homeElev - globalElev) * wHome
  return softCapMacroElevJS(rawElev)
}

const evalMacroElevationCoreTSL = Fn(
  ([nArg, suArg]) => {
    const n = normalize(vec3(nArg))
    const su = suArg.toUint()
    const { tz, r } = normalToTangentTSL(n)

    const wx = evalFbm3DRawTSL(n.mul(2.1).add(vec3(3.1, -1.7, 2.3)), su.add(uint(11)), 2)
    const wy = evalFbm3DRawTSL(n.mul(2.1).add(vec3(-2.9, 4.3, -1.1)), su.add(uint(23)), 2)
    const wz = evalFbm3DRawTSL(n.mul(2.1).add(vec3(1.7, -3.5, 4.7)), su.add(uint(37)), 2)
    const warp = vec3(wx, wy, wz)

    const pTect = n.mul(2.35).add(warp.mul(0.52))
    const contFbm = evalFbm3DRawTSL(pTect, su.add(uint(101)), 4)
    const mtnRidged = evalRidged3DRawTSL(pTect.mul(2.15).add(vec3(5.2, -3.8, 1.9)), su.add(uint(211)), 3)
    const alpineRidge = evalRidged3DRawTSL(n.mul(18.0).add(warp.mul(0.45)), su.add(uint(263)), 3)
    const mesoFbm = evalFbm3DRawTSL(n.mul(88.0).add(warp.mul(0.35)), su.add(uint(307)), 3)
    const localFbm = evalFbm3DRawTSL(n.mul(520.0), su.add(uint(409)), 2)

    const cGlobal = contFbm.add(mesoFbm.mul(0.14)).add(localFbm.mul(0.035)).sub(0.09)
    const homeMarginW = float(1.0).sub(quinticStepTSL(18000.0, 240000.0, r))
    const coastalMarginZ = tz
      .sub(680.0)
      .sub(mesoFbm.mul(16000.0).mul(quinticStepTSL(16000.0, 95000.0, r)))
      .sub(contFbm.mul(26000.0).mul(quinticStepTSL(22000.0, 140000.0, r)))
    const marginSlope = coastalMarginZ.negate().div(sqrt(float(3200.0 * 3200.0).add(coastalMarginZ.mul(coastalMarginZ))))
    const cMargin = marginSlope.mul(0.23).add(mesoFbm.mul(0.055)).add(localFbm.mul(0.02))
    const c = mix(cGlobal, cMargin, homeMarginW)
    const cPos = max(float(0.0), c)
    const cNeg = max(float(0.0), c.negate())
    const landExtra = quinticStepTSL(0.008, 0.26, cPos).mul(
      float(135.0)
        .add(mesoFbm.mul(72.0))
        .add(localFbm.mul(20.0))
        .add(mtnRidged.pow(1.55).mul(float(2950.0).add(quinticStepTSL(0.1, 0.38, cPos).mul(1450.0))))
        .add(
          alpineRidge
            .pow(1.7)
            .mul(
              quinticStepTSL(0.012, 0.14, cPos)
                .mul(420.0)
                .add(mtnRidged.pow(1.25).mul(1450.0).mul(quinticStepTSL(0.06, 0.3, cPos))),
            ),
        ),
    )
    const seaExtra = quinticStepTSL(0.038, 0.34, cNeg).mul(
      float(4650.0)
        .add(mesoFbm.mul(420.0))
        .sub(mtnRidged.pow(1.75).mul(1450.0))
        .sub(alpineRidge.pow(2.0).mul(320.0)),
    )
    const globalElev = c.mul(85.0).div(sqrt(float(0.022 * 0.022).add(c.mul(c)))).add(landExtra).sub(seaExtra)

    const wHome = float(1.0).sub(quinticStepTSL(5500.0, 32000.0, r))
    const outElev = globalElev.toVar()

    If(wHome.greaterThan(0.0), () => {
      const bridgeRidge = evalRidged3DRawTSL(n.mul(540.0).add(vec3(1.3, -0.9, 2.1)), su.add(uint(503)), 3)
      const fjordMeander = quinticStepTSL(2200.0, 10500.0, r).mul(
        mesoFbm.mul(1300.0).sub(bridgeRidge.mul(1450.0)),
      )
      const nearCoastAmp = localFbm.mul(260.0).add(mesoFbm.mul(240.0)).add(fjordMeander)
      const farCoastAmp = quinticStepTSL(13500.0, 26000.0, r).mul(mesoFbm.mul(6000.0).add(contFbm.mul(12000.0)))
      const coastLineZ = float(680.0).add(nearCoastAmp).add(farCoastAmp)

      const s = coastLineZ.sub(tz)
      const sPos = max(float(0.0), s)
      const seaDist = max(float(0.0), s.negate())
      const valleyCarve = mesoFbm.mul(0.5).add(0.5)

      const inlandMask = quinticStepTSL(120.0, 2400.0, sPos)
      const foothillBase = float(54.0)
        .add(quinticStepTSL(600.0, 6500.0, sPos).mul(96.0))
        .add(quinticStepTSL(6000.0, 22000.0, sPos).mul(75.0))
      const bridgePeaks = bridgeRidge
        .pow(1.65)
        .mul(float(180.0).add(quinticStepTSL(1800.0, 9500.0, sPos).mul(150.0)))
        .mul(valleyCarve.mul(0.55).add(0.45))
      const cordilleraMask = quinticStepTSL(6000.0, 16500.0, sPos).mul(quinticStepTSL(9800.0, 17500.0, r))
      const cordilleraPeaks = bridgeRidge
        .pow(1.35)
        .mul(3400.0)
        .add(mtnRidged.pow(1.35).mul(1450.0))
        .add(alpineRidge.pow(1.55).mul(950.0))
        .add(620.0)
        .mul(cordilleraMask)
        .mul(valleyCarve.mul(0.42).add(0.58))
      const valleyUndulation = localFbm.mul(20.0).mul(quinticStepTSL(300.0, 2200.0, sPos))
      const extraLandRise = inlandMask.mul(foothillBase.add(bridgePeaks).add(cordilleraPeaks).add(valleyUndulation))

      const oceanMask = quinticStepTSL(0.0, 1200.0, seaDist)
      const shelfT = quinticStepTSL(1200.0, 22000.0, seaDist)
      const shelfShoal = localFbm.mul(0.5).add(0.5).mul(10.0).mul(shelfT)
      const extraOceanDrop = oceanMask.mul(shelfT.mul(65.0).sub(shelfShoal))

      const homeElev = s.mul(42.0).div(sqrt(float(650.0 * 650.0).add(s.mul(s)))).add(extraLandRise).sub(extraOceanDrop)
      outElev.assign(mix(globalElev, homeElev, wHome))
    })

    return softCapMacroElevTSL(outElev)
  },
  { nArg: 'vec3', suArg: 'uint', return: 'float' },
)

export const evalMacroElevationTSL = (nIn, uSeed = DEFAULT_PLANET_SEED) =>
  evalMacroElevationCoreTSL(nIn, normalizeSeedTSL(uSeed))

function resolveHeroSamplerAndSeedJS(heroSource, seedArg) {
  let seed = seedArg
  let sampleFn = null

  if (typeof heroSource === 'function') {
    sampleFn = (x, z) => {
      const res = heroSource(x, z)
      if (typeof res === 'number') return { height: res, waterDepth: 0.0 }
      return { height: res?.height ?? 0.0, waterDepth: res?.waterDepth ?? 0.0 }
    }
  } else if (heroSource && typeof heroSource === 'object') {
    if (typeof heroSource.sampleJS === 'function') {
      if (seed == null && typeof heroSource.seed === 'number') seed = heroSource.seed
      sampleFn = (x, z) => heroSource.sampleJS(x, z)
    } else {
      if (seed == null && typeof heroSource.seed === 'number') seed = heroSource.seed
      if (typeof heroSource.heroHeightFn === 'function') {
        const fn = heroSource.heroHeightFn
        sampleFn = (x, z) => {
          const res = fn(x, z)
          if (typeof res === 'number') return { height: res, waterDepth: 0.0 }
          return { height: res?.height ?? 0.0, waterDepth: res?.waterDepth ?? 0.0 }
        }
      } else if (heroSource.worldTerrain && typeof heroSource.worldTerrain.sampleJS === 'function') {
        if (seed == null && typeof heroSource.worldTerrain.seed === 'number') seed = heroSource.worldTerrain.seed
        sampleFn = (x, z) => heroSource.worldTerrain.sampleJS(x, z)
      }
    }
  } else if (typeof heroSource === 'number' && seedArg === undefined) {
    seed = heroSource
  }

  return { sampleFn, seed: seed ?? DEFAULT_PLANET_SEED }
}

export function evalPlanetSurfaceSampleJS(nOrX, heroSource = null, seedArg = undefined) {
  const [nx, ny, nz] = unpackUnitNormalJS(nOrX)
  const { sampleFn, seed } = resolveHeroSamplerAndSeedJS(heroSource, seedArg)
  const { tx, tz, r } = normalToTangentJS(nx, ny, nz)
  const wHero = sampleFn ? heroBlendWeightJS(r) : 0.0

  if (wHero >= 1.0 && sampleFn) {
    const hero = sampleFn(tx, tz)
    const elev = hero.height
    const waterDepth = Math.max(hero.waterDepth ?? 0.0, Math.max(0.0, SEA_LEVEL - elev))
    return {
      elev,
      macroElev: elev,
      heroElev: elev,
      wHero: 1.0,
      waterDepth,
      waterY: elev + waterDepth,
      tx,
      tz,
      r,
    }
  }

  const macroElev = evalMacroElevationJS(nx, ny, nz, seed)
  if (wHero <= 0.0 || !sampleFn) {
    const waterDepth = Math.max(0.0, SEA_LEVEL - macroElev)
    return {
      elev: macroElev,
      macroElev,
      heroElev: macroElev,
      wHero: 0.0,
      waterDepth,
      waterY: macroElev + waterDepth,
      tx,
      tz,
      r,
    }
  }

  const cx = softClampHeroCoordJS(tx)
  const cz = softClampHeroCoordJS(tz)
  const hero = sampleFn(cx, cz)
  const heroElev = hero.height
  const elev = macroElev + (heroElev - macroElev) * wHero
  const waterDepth = Math.max((hero.waterDepth ?? 0.0) * wHero, Math.max(0.0, SEA_LEVEL - elev))
  return {
    elev,
    macroElev,
    heroElev,
    wHero,
    waterDepth,
    waterY: elev + waterDepth,
    tx,
    tz,
    r,
  }
}

export function evalPlanetElevationJS(nOrX, heroSource = null, seedArg = undefined) {
  return evalPlanetSurfaceSampleJS(nOrX, heroSource, seedArg).elev
}

export const evalPlanetElevationTSL = (nIn, sampleWorldMap = null, uSeed = DEFAULT_PLANET_SEED) =>
  Fn(() => {
    const n = normalize(nIn)
    if (!sampleWorldMap) return evalMacroElevationTSL(n, uSeed)
    const { tx, tz, r } = normalToTangentTSL(n)
    const wHero = heroBlendWeightTSL(r)
    const outElev = float(0.0).toVar()
    // Short-circuit: inside Hero Valley (r <= 2.5 km, wHero == 1.0), skip 100% of 3D spherical FBM!
    // Cuts GPU cost of 1M-tree sortPass, vistaPass, floraPass & Hero CDLOD vertices by 10x+!
    If(wHero.greaterThanEqual(0.9999), () => {
      outElev.assign(sampleWorldMapClampedTSL(sampleWorldMap, tx, tz).r.add(HEIGHT_BIAS))
    }).Else(() => {
      const macroElev = evalMacroElevationTSL(n, uSeed)
      outElev.assign(macroElev)
      If(wHero.greaterThan(0.0), () => {
        const heroElev = sampleWorldMapClampedTSL(sampleWorldMap, tx, tz).r.add(HEIGHT_BIAS)
        outElev.assign(mix(macroElev, heroElev, wHero))
      })
    })
    return outElev
  })()

export function evalPlanetSurfaceNormalJS(nOrX, heroSource = null, seedArg = undefined, epsMeters = 24.0) {
  const [nx, ny, nz] = unpackUnitNormalJS(nOrX)
  const frame = evalSphereTangentFrameJS(nx, ny, nz)
  const dAng = epsMeters / R_PLANET
  const h0 = evalPlanetElevationJS([nx, ny, nz], heroSource, seedArg)
  const hE = evalPlanetElevationJS(
    [nx + frame.east.x * dAng, ny + frame.east.y * dAng, nz + frame.east.z * dAng],
    heroSource,
    seedArg,
  )
  const hS = evalPlanetElevationJS(
    [nx + frame.south.x * dAng, ny + frame.south.y * dAng, nz + frame.south.z * dAng],
    heroSource,
    seedArg,
  )
  const dhE = (hE - h0) / epsMeters
  const dhS = (hS - h0) / epsMeters
  const rx = nx - frame.east.x * dhE - frame.south.x * dhS
  const ry = ny - frame.east.y * dhE - frame.south.y * dhS
  const rz = nz - frame.east.z * dhE - frame.south.z * dhS
  const len = Math.hypot(rx, ry, rz) || 1.0
  return { x: rx / len, y: ry / len, z: rz / len }
}

// ── 4. Unified Surface Normal & Material Shader (0 m -> 11,500 km) ─────────
const hash2TSL = (p) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453))
const vNoise2TSL = Fn(
  ([pIn]) => {
    const p = vec2(pIn)
    const i = floor(p)
    const f = fract(p)
    const u2 = f.mul(f).mul(float(3.0).sub(f.mul(2.0)))
    const a = hash2TSL(i)
    const b = hash2TSL(i.add(vec2(1.0, 0.0)))
    const c = hash2TSL(i.add(vec2(0.0, 1.0)))
    const d = hash2TSL(i.add(vec2(1.0, 1.0)))
    return mix(mix(a, b, u2.x), mix(c, d, u2.x), u2.y)
  },
  { pIn: 'vec2', return: 'float' },
)

const fbmRot2TSL = Fn(
  ([pIn]) => {
    const p = vec2(pIn)
    const n1 = vNoise2TSL(p)
    const p2 = vec2(p.x.mul(1.64).sub(p.y.mul(1.23)), p.x.mul(1.23).add(p.y.mul(1.64))).add(vec2(17.3, 9.1))
    const n2 = vNoise2TSL(p2)
    const p3 = vec2(p2.x.mul(1.64).sub(p2.y.mul(1.23)), p2.x.mul(1.23).add(p2.y.mul(1.64))).add(vec2(31.7, -14.2))
    const n3 = vNoise2TSL(p3)
    const p4 = vec2(p3.x.mul(1.64).sub(p3.y.mul(1.23)), p3.x.mul(1.23).add(p3.y.mul(1.64))).add(vec2(-11.4, 27.9))
    const n4 = vNoise2TSL(p4)
    return n1.mul(0.5).add(n2.mul(0.26)).add(n3.mul(0.15)).add(n4.mul(0.09))
  },
  { pIn: 'vec2', return: 'float' },
)

const beerColTSL = Fn(
  ([shallowC, deepC, depth, sigR, sigG, sigB]) => {
    const tRgb = vec3(depth.mul(sigR.negate()).exp(), depth.mul(sigG.negate()).exp(), depth.mul(sigB.negate()).exp())
    return mix(deepC, shallowC, tRgb)
  },
  { shallowC: 'vec3', deepC: 'vec3', depth: 'float', sigR: 'float', sigG: 'float', sigB: 'float', return: 'vec3' },
)

// Lightweight 4-octave tectonic + alpine height proxy (2-octave contFbm + tectonic ridge + alpine crag)
// for 5x faster vertex-stage macro normal gradients matching real 2–6 km Earth-scale mountain belts!
const evalFastTectonicHTSL = Fn(
  ([nArg, suArg]) => {
    const n = normalize(vec3(nArg))
    const su = suArg.toUint()
    const cont = evalFbm3DRawTSL(n.mul(2.35), su.add(uint(101)), 2)
    const rRaw = float(1.0).sub(
      evalValueNoise3DRawTSL(n.mul(5.05).add(vec3(5.2, -3.8, 1.9)), su.add(uint(211)))
        .mul(2.0)
        .sub(1.0)
        .abs(),
    )
    const mtn = rRaw.mul(rRaw)
    const aRaw = float(1.0).sub(
      evalValueNoise3DRawTSL(n.mul(18.0), su.add(uint(263)))
        .mul(2.0)
        .sub(1.0)
        .abs(),
    )
    const alp = aRaw.mul(aRaw)
    const cPos = max(float(0.0), cont.sub(0.02))
    const landH = quinticStepTSL(0.008, 0.26, cPos).mul(
      float(145.0)
        .add(mtn.pow(1.5).mul(3150.0))
        .add(alp.pow(1.65).mul(float(420.0).add(mtn.mul(1250.0)))),
    )
    return cont.mul(95.0).add(landH)
  },
  { nArg: 'vec3', suArg: 'uint', return: 'float' },
)

export const evalFastMacroSlopeTSL = (nNode, frameVert, uSeed = DEFAULT_PLANET_SEED, opts = {}) => {
  const n = normalize(vec3(nNode))
  const su = normalizeSeedTSL(uSeed)
  const dist = opts.dist ? float(opts.dist) : float(4000.0)
  const reliefExag = opts.reliefExag || mix(float(1.0), float(3.4), ssTSL(25000.0, 450000.0, dist))
  const dMetersTect = opts.dMeters || clamp(dist.mul(0.008), 380.0, 6000.0)
  const dAngTect = dMetersTect.div(R_PLANET)

  const h0 = evalFastTectonicHTSL(n, su)
  const hE = evalFastTectonicHTSL(normalize(n.add(frameVert.east.mul(dAngTect))), su)
  const hS = evalFastTectonicHTSL(normalize(n.add(frameVert.south.mul(dAngTect))), su)
  const dhE = hE.sub(h0).div(dMetersTect).mul(reliefExag).toVar()
  const dhS = hS.sub(h0).div(dMetersTect).mul(reliefExag).toVar()

  if (opts.cloudNoiseTex) {
    // Ultra-cheap 3-tap hardware-trilinear 3D gradient for crisp medium/fine alpine ridge lighting
    const landMask = opts.elev ? ssTSL(15.0, 420.0, opts.elev) : ssTSL(-0.04, 0.14, h0.div(120.0))
    const dMetersMed = clamp(dist.mul(0.0045), 140.0, 2600.0)
    const dAngMed = dMetersMed.div(R_PLANET)
    const t0 = texture3D(opts.cloudNoiseTex, n.mul(32.0)).level(0)
    const tE = texture3D(opts.cloudNoiseTex, normalize(n.add(frameVert.east.mul(dAngMed))).mul(32.0)).level(0)
    const tS = texture3D(opts.cloudNoiseTex, normalize(n.add(frameVert.south.mul(dAngMed))).mul(32.0)).level(0)
    const m0 = t0.r.mul(220.0).add(t0.g.mul(t0.g).mul(480.0))
    const mE = tE.r.mul(220.0).add(tE.g.mul(tE.g).mul(480.0))
    const mS = tS.r.mul(220.0).add(tS.g.mul(tS.g).mul(480.0))
    const medScale = landMask.mul(mix(float(1.0), float(2.2), ssTSL(18000.0, 220000.0, dist)))
    dhE.addAssign(mE.sub(m0).div(dMetersMed).mul(medScale))
    dhS.addAssign(mS.sub(m0).div(dMetersMed).mul(medScale))
  }

  return normalize(n.sub(frameVert.east.mul(dhE)).sub(frameVert.south.mul(dhS)))
}

export const evalPlanetSurfaceNormalTSL = (nIn, deps = {}) =>
  Fn(() => {
    const { sampleWorldFlow = null, uSeed = DEFAULT_PLANET_SEED, dist = null, macroElevIn = null } = deps
    const n = normalize(nIn)
    const frame = evalSphereTangentFrameTSL(n)
    const { tx, tz, r } = normalToTangentTSL(n)
    const wHero = sampleWorldFlow ? heroBlendWeightTSL(r) : float(0.0)

    const dMeters = dist ? clamp(float(dist).mul(0.0028), 22.0, 4200.0) : float(48.0)
    const reliefExag = dist ? mix(float(1.0), float(3.4), ssTSL(25000.0, 450000.0, dist)) : float(1.0)

    const nOut = n.toVar()

    // Macro finite-difference spherical relief normal (skipped inside pure Hero core wHero == 1)
    If(wHero.lessThan(0.9999), () => {
      const dAng = dMeters.div(R_PLANET)
      const h0 = macroElevIn || evalMacroElevationTSL(n, uSeed)
      const hE = evalMacroElevationTSL(normalize(n.add(frame.east.mul(dAng))), uSeed)
      const hS = evalMacroElevationTSL(normalize(n.add(frame.south.mul(dAng))), uSeed)
      const dhE = hE.sub(h0).div(dMeters).mul(reliefExag)
      const dhS = hS.sub(h0).div(dMeters).mul(reliefExag)
      nOut.assign(normalize(n.sub(frame.east.mul(dhE)).sub(frame.south.mul(dhS))))
    })

    // Hero hydraulic-erosion normal rotated smoothly onto the local spherical tangent frame
    if (sampleWorldFlow) {
      If(wHero.greaterThan(0.0001), () => {
        const fl = sampleWorldFlowClampedTSL(sampleWorldFlow, tx, tz)
        const lx = fl.r.mul(2.0).sub(1.0)
        const lz = fl.g.mul(2.0).sub(1.0)
        const ly = sqrt(max(float(0.02), float(1.0).sub(lx.mul(lx)).sub(lz.mul(lz))))
        const nHero = normalize(frame.east.mul(lx).add(n.mul(ly)).add(frame.south.mul(lz)))
        nOut.assign(normalize(mix(nOut, nHero, wHero)))
      })
    }

    return nOut
  })()

// 1024 m-periodic 3D Gerstner ocean swell trains: integer multiples of 2*PI/1024 ensure 100% seamless
// camera-anchored evaluation (0.06 mm Float32 precision everywhere on the 6,371 km sphere, zero patch cracks!)
const K_1024 = (2.0 * Math.PI) / 1024.0
const OCEAN_SWELL_WAVES = [
  // [kx, ky, kz, speed, amp, steepness, fadeStartDist, fadeEndDist]
  [9 * K_1024, 4 * K_1024, 12 * K_1024, 0.95, 0.42, 0.85, 850.0, 2600.0],
  [-15 * K_1024, 7 * K_1024, 13 * K_1024, 1.18, 0.30, 0.85, 650.0, 2100.0],
  [29 * K_1024, -13 * K_1024, -19 * K_1024, 1.52, 0.20, 0.80, 420.0, 1500.0],
  [-53 * K_1024, 21 * K_1024, 37 * K_1024, 1.95, 0.12, 0.78, 260.0, 1000.0],
  [109 * K_1024, -47 * K_1024, 79 * K_1024, 2.55, 0.06, 0.75, 140.0, 620.0],
]

// Crack-free open-ocean vertex Gerstner swell height (evaluated identically at every patch vertex)
const evalOceanSwellHeightTSL = Fn(
  ([anchor1024, tIn]) => {
    const p = vec3(anchor1024)
    const t = float(tIn)
    let h = float(0.0)
    for (let i = 0; i < 3; i++) {
      const [kx, ky, kz, spd, amp] = OCEAN_SWELL_WAVES[i]
      const ph = dot(p, vec3(kx, ky, kz)).sub(t.mul(spd))
      const s = sin(ph)
      // Trochoidal Gerstner sharpening (sharper crests, broader troughs)
      h = h.add(s.add(s.mul(s).sub(0.5).mul(0.28)).mul(amp))
    }
    return h
  },
  { anchor1024: 'vec3', tIn: 'float', return: 'float' },
)

// Full 5-train analytical Gerstner wave gradient (vec3 world slope) + sharpened crestiness (w)
const evalOceanSwellGradTSL = Fn(
  ([anchor1024, tIn, distIn]) => {
    const p = vec3(anchor1024)
    const t = float(tIn)
    const d = float(distIn)
    let gx = float(0.0)
    let gy = float(0.0)
    let gz = float(0.0)
    let crest = float(0.0)
    for (let i = 0; i < OCEAN_SWELL_WAVES.length; i++) {
      const [kx, ky, kz, spd, amp, steep, f0, f1] = OCEAN_SWELL_WAVES[i]
      const att = float(1.0).sub(ssTSL(f0, f1, d))
      const ph = dot(p, vec3(kx, ky, kz)).sub(t.mul(spd))
      const s = sin(ph)
      const c = cos(ph)
      const dHdPh = c.mul(float(1.0).add(s.mul(0.45 * steep))).mul(amp).mul(att)
      gx = gx.add(dHdPh.mul(kx))
      gy = gy.add(dHdPh.mul(ky))
      gz = gz.add(dHdPh.mul(kz))
      crest = crest.add(max(float(0.0), s).pow(2.4).mul(amp * 0.95).mul(att))
    }
    return vec4(gx, gy, gz, crest)
  },
  { anchor1024: 'vec3', tIn: 'float', distIn: 'float', return: 'vec4' },
)

export function createPlanetSurfaceShaderTSL(deps = {}) {
  const {
    u,
    meadowGround = null,
    forestGround = null,
    cloudNoiseTex = null,
    sampleWorldMap = null,
    sampleWorldFlow = null,
    clearingMaskTSL = null,
    cloudShadowAt = null,
    sampleTreeShadow = null,
    evalSkyReflect = null,
    applyAtmosphereTSL = null,
    isAlien = false,
  } = deps

  const uSeed = deps.uSeed ?? u?.seed ?? deps.seed ?? DEFAULT_PLANET_SEED
  const su = normalizeSeedTSL(uSeed)

  // Default fallback atmosphere when applyAtmosphereTSL is not injected
  const defaultAtmosphereTSL = (litCol, relToCam, unitDir, dist, nSphere) => {
    const camAlt = max(float(0.0), vec3(u.camPos.x, u.camPos.y.add(R_PLANET), u.camPos.z).length().sub(R_PLANET))
    const fragAlt = max(float(0.0), vec3(u.camPos.x, u.camPos.y.add(R_PLANET), u.camPos.z).add(relToCam).length().sub(R_PLANET))
    const yMin = min(camAlt, fragAlt)
    const dyH = max(camAlt, fragAlt).sub(yMin).div(850.0)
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
    const altClear = float(1.0).sub(ssTSL(1200.0, 6500.0, camAlt).mul(0.55))
    const distFog = clamp(
      float(1.0).sub(dist.mul(u.fogDensity).mul(0.42).mul(airAvg).mul(altClear).negate().exp()),
      0.0,
      0.78,
    )
    const sunUp = clamp(u.sunDir.y.add(0.08).div(0.24), 0.0, 1.0)
    const mieFwd = max(float(0.0), dot(unitDir, u.sunDir)).pow(7.0).mul(0.28).mul(sunUp).mul(altClear)
    const highRayleigh = ssTSL(400.0, 4000.0, camAlt)
    const baseAerial = mix(
      mix(u.fogCol, u.skyHorCol, clamp(dist.div(11000.0), 0.0, 0.65)),
      u.skyTopCol.mul(0.92),
      highRayleigh.mul(0.58),
    )
    const spaceW = u.spaceFactor ?? ssTSL(18000.0, 160000.0, camAlt)
    const aerialCol = baseAerial.add(u.sunGlowCol.mul(mieFwd)).mul(float(1.0).sub(spaceW.mul(0.55)))
    const nearOut = mix(litCol, aerialCol, distFog.mul(float(1.0).sub(spaceW.mul(0.85))))

    const ndv = max(float(0.001), dot(nSphere, unitDir.negate()))
    const ndl = dot(nSphere, u.sunDir)
    const rim = float(1.0).sub(ndv).pow(3.4)
    const twiBand = float(1.0).sub(clamp(ndl.sub(0.01).abs().div(0.16), 0.0, 1.0)).pow(2.0)
    const rayleighLimb = isAlien ? vec3(0.42, 0.24, 1.12) : vec3(0.14, 0.48, 1.22)
    const twiCol = isAlien ? vec3(1.15, 0.36, 0.58) : vec3(1.22, 0.52, 0.22)
    const limbVis = rim.mul(0.76).mul(ssTSL(-0.22, 0.34, ndl)).mul(spaceW)
    return mix(nearOut, mix(rayleighLimb, twiCol.mul(0.92), twiBand.mul(0.32)), limbVis)
  }

  const applyMtnScale = (rawElev) => {
    if (!u?.mtnScale) return rawElev
    return select(rawElev.greaterThan(SEA_LEVEL), float(SEA_LEVEL).add(rawElev.sub(SEA_LEVEL).mul(u.mtnScale)), rawElev)
  }

  const evalElevation = (nSphereIn) => applyMtnScale(evalPlanetElevationTSL(nSphereIn, sampleWorldMap, uSeed))

  const evalWorldPos = (nSphereIn, elevOpt = null) => {
    const n = normalize(nSphereIn)
    const elev = elevOpt || evalElevation(n)
    const basePos = evalPlanetWorldPosTSL(n, elev)
    if (!u?.time || !u?.waterEnabled || !u?.camPos) return basePos
    // Crack-free open-ocean Gerstner swell vertex displacement (strictly 0 at shorelines, far distances, and underwater)
    const effSeaV = u?.seaLevelOffset ? float(SEA_LEVEL).add(u.seaLevelOffset) : float(SEA_LEVEL)
    const waterDepthV = max(float(0.0), effSeaV.sub(elev))
    const relV = basePos.sub(u.camPos)
    const distV = relV.length()
    const subV = u?.camSubmerged ? clamp(float(u.camSubmerged), 0.0, 1.0) : float(0.0)
    const { r: rV } = normalToTangentTSL(n)
    const wOpenOcean = ssTSL(1.5, 8.0, waterDepthV)
      .mul(float(1.0).sub(ssTSL(800.0, 2400.0, distV)))
      .mul(ssTSL(2400.0, 3200.0, rV))
      .mul(u.waterEnabled)
      .mul(float(1.0).sub(subV))
    const anchor1024V = u.camPos.sub(floor(u.camPos.div(1024.0)).mul(1024.0)).add(relV)
    const swellH = evalOceanSwellHeightTSL(anchor1024V, u.time).mul(wOpenOcean)
    return basePos.add(n.mul(swellH))
  }

  const evalSurfaceNormal = (nSphereIn, distOpt = null, macroElevOpt = null) =>
    evalPlanetSurfaceNormalTSL(nSphereIn, {
      sampleWorldFlow,
      uSeed,
      dist: distOpt,
      macroElevIn: macroElevOpt,
    })

  const shadeSurface = (nSphereIn, wpIn, opts = {}) =>
    Fn(() => {
      const nSphere = normalize(nSphereIn)
      const wp = wpIn
      const frame = evalSphereTangentFrameTSL(nSphere)
      const { tx, tz, r } = normalToTangentTSL(nSphere)
      const pXZ = vec2(tx, tz)

      const relToCam = opts.relToCam || wp.sub(u.camPos)
      const dist = max(float(1e-3), relToCam.length())
      const viewRayDir = relToCam.div(dist)
      const viewFromFrag = viewRayDir.negate()

      // Uniform-control-flow screen-space footprints for WGSL-safe explicit mip sampling inside branches
      const pxFootprint = fwidth(pXZ).length()
      // Camera-anchored local tangent coordinates (0.24 mm Float32 precision everywhere on the 6,371 km sphere!)
      const camFromCenter = vec3(u.camPos.x, u.camPos.y.add(R_PLANET), u.camPos.z)
      const camElevSigned = camFromCenter.length().sub(R_PLANET)
      const camAltPx = u?.camAlt ? float(u.camAlt) : max(float(0.0), camElevSigned)
      const nCam = normalize(camFromCenter)
      const anCam = nCam.abs()
      const anchorPos = u.camPos.sub(floor(u.camPos.div(850.0)).mul(850.0)).add(relToCam)
      const anchor1024 = u.camPos.sub(floor(u.camPos.div(1024.0)).mul(1024.0)).add(relToCam)
      const gXZ = select(
        anCam.y.greaterThanEqual(max(anCam.x, anCam.z)),
        vec2(anchorPos.x, anchorPos.z),
        select(anCam.x.greaterThanEqual(anCam.z), vec2(anchorPos.z, anchorPos.y), vec2(anchorPos.x, anchorPos.y)),
      )
      const pxFootprintGlobal = fwidth(gXZ).length()

      const wHero = sampleWorldMap ? heroBlendWeightTSL(r) : float(0.0)
      const needMacroElev = !opts.elev || !opts.macroNormal
      const macroElev = opts.macroElev || (needMacroElev ? applyMtnScale(evalMacroElevationTSL(nSphere, uSeed)) : float(opts.elev))

      const elev = (opts.elev ? float(opts.elev) : macroElev).toVar()
      // 100% Altitude Persistence outside Hero Valley: in LEO/Orbit (> 45 km, where zero trees/shadows run),
      // evaluate exact per-pixel macro elevation so coastlines, islands, fjords, and mountain ridges stay razor-sharp!
      if (opts.elev) {
        If(camAltPx.greaterThan(45000.0).and(wHero.lessThan(0.9999)), () => {
          elev.assign(applyMtnScale(evalMacroElevationTSL(nSphere, uSeed)))
        })
      }
      const heroWaterDepth = float(0.0).toVar()
      const heroFlux = float(0.0).toVar()
      const heroEroRock = float(0.0).toVar()
      const clearing = float(0.0).toVar()

      if (sampleWorldMap) {
        If(wHero.greaterThan(0.0001), () => {
          const cx = softClampHeroCoordTSL(tx)
          const cz = softClampHeroCoordTSL(tz)
          const wm = sampleWorldMap(cx, cz)
          // ALWAYS lock Hero Valley coastline, lake, and riverbeds to pixel-exact height at EVERY altitude!
          const hHero = applyMtnScale(wm.r.add(HEIGHT_BIAS))
          elev.assign(mix(elev, hHero, wHero))
          heroWaterDepth.assign(max(float(0.0), wm.g))
          heroFlux.assign(max(float(0.0), wm.b))
          heroEroRock.assign(max(float(0.0), wm.a))
          if (clearingMaskTSL && sampleWorldFlow) {
            const fl = sampleWorldFlow(cx, cz)
            clearing.assign(clearingMaskTSL(cx, cz, wm, fl).mul(wHero))
          }
        })
      }

      // Continuous Hero + Macro 3D spherical surface normal (uses vertex-evaluated macroNormal when available -> 10x faster GPU!)
      let nBase
      if (opts.macroNormal) {
        const nMacro = normalize(opts.macroNormal).toVar()
        if (cloudNoiseTex) {
          // Cheap 1-tap hardware-trilinear 3D micro-relief normal perturbation on regional/continental mountains
          const reliefFade = float(1.0)
            .sub(wHero)
            .mul(ssTSL(35.0, 520.0, elev))
            .mul(float(1.0).sub(ssTSL(350000.0, 2200000.0, dist)))
          const rnFreq = mix(float(145.0), float(42.0), ssTSL(35000.0, 450000.0, dist))
          const rn = texture3D(cloudNoiseTex, nSphere.mul(rnFreq)).level(0)
          nMacro.assign(
            normalize(
              nMacro
                .add(frame.east.mul(rn.g.sub(0.5).mul(0.42).mul(reliefFade)))
                .add(frame.south.mul(rn.b.sub(0.5).mul(0.42).mul(reliefFade))),
            ),
          )
        }
        if (sampleWorldFlow) {
          If(wHero.greaterThan(0.0001), () => {
            const fl = sampleWorldFlow(tx, tz)
            const lx = fl.r.mul(2.0).sub(1.0)
            const lz = fl.g.mul(2.0).sub(1.0)
            const ly = sqrt(max(float(0.02), float(1.0).sub(lx.mul(lx)).sub(lz.mul(lz))))
            const nHero = normalize(frame.east.mul(lx).add(nSphere.mul(ly)).add(frame.south.mul(lz)))
            nMacro.assign(normalize(mix(nMacro, nHero, wHero)))
          })
        }
        nBase = nMacro
      } else {
        nBase = evalPlanetSurfaceNormalTSL(nSphere, {
          sampleWorldFlow,
          uSeed,
          dist,
          macroElevIn: macroElev,
        })
      }
      const upCos = clamp(dot(nBase, nSphere), 0.0, 1.0)
      const concavity = opts.concavity ? float(opts.concavity) : float(0.0)

      // Top-level uniform-control-flow cloud shadow & sky reflection evaluations (WGSL textureSample-safe!)
      const localCloudSh = cloudShadowAt ? cloudShadowAt(tx, tz, nSphere) : float(1.0)
      const baseReflDir = viewRayDir.sub(nSphere.mul(dot(viewRayDir, nSphere).mul(2.0)))
      const nearSkyRefl = evalSkyReflect
        ? evalSkyReflect(baseReflDir, tx, tz)
        : mix(u.skyTopCol, u.skyHorCol, float(0.5))

      // ── Global Climate, Hadley Belts & Canopy-into-Continent Albedo ──────
      const nearHome = float(1.0).sub(quinticStepTSL(45000.0, 650000.0, r))
      const clim1 = opts.climVec
        ? opts.climVec.x
        : evalFbm3DRawTSL(nSphere.mul(3.2).add(vec3(2.1, -1.4, 3.7)), su.add(uint(601)), 3)
      const clim2 = opts.climVec
        ? opts.climVec.y
        : evalFbm3DRawTSL(nSphere.mul(11.5).add(vec3(-4.2, 2.8, -1.9)), su.add(uint(709)), 3)
      const microBio = cloudNoiseTex
        ? texture3D(cloudNoiseTex, nSphere.mul(38.0)).level(0).r
        : evalValueNoise3DRawTSL(nSphere.mul(420.0), su.add(uint(811)))

      const lat = clamp(nSphere.z.abs().add(clim1.mul(0.08)), 0.0, 1.0)
      const moisture = clamp(clim1.mul(0.32).add(clim2.mul(0.24)).add(0.52), 0.0, 1.0)
      const polarIce = ssTSL(0.8, 0.91, lat.add(clim2.mul(0.05)))
        .mul(u.waterEnabled)
        .mul(float(1.0).sub(nearHome))

      const subtropBelt = ssTSL(0.12, 0.3, lat).mul(float(1.0).sub(ssTSL(0.48, 0.66, lat)))
      const savannaMask = subtropBelt.mul(ssTSL(0.62, 0.36, moisture)).mul(float(1.0).sub(nearHome))
      const desertMask = subtropBelt.mul(ssTSL(0.42, 0.18, moisture)).mul(float(1.0).sub(nearHome))

      // Earth-scale latitude-adjusted alpine snowline (Hero Valley -> 1.6-2.8 km Cordillera -> 2-6 km Continental Belts)
      const globalSnowStart = mix(
        mix(float(3200.0), float(1850.0), ssTSL(0.08, 0.45, lat)),
        float(420.0),
        ssTSL(0.45, 0.82, lat),
      )
      const regionalSnowStart = mix(float(1320.0), globalSnowStart, ssTSL(28000.0, 110000.0, r))
      const effPeakStart = mix(regionalSnowStart, u.peakStart, ssTSL(14000.0, 5200.0, r))

      // Multi-scale aperiodic canopy dapple that Toksvig-filters to exact u.canopyAvgCol * 0.70 across Vista fadeout!
      const dappleAtten = float(1.0).sub(clamp(dist.sub(3200.0).div(8800.0), 0.0, 0.94)).mul(wHero.mul(0.65).add(0.35))
      const dapple1 = vNoise2TSL(pXZ.mul(1.0 / 28.0))
      const dapple2 = vNoise2TSL(pXZ.mul(1.0 / 95.0).add(vec2(7.3, 13.1)))
      const dapple = mix(float(0.5), dapple1.mul(0.55).add(dapple2.mul(0.45)), dappleAtten)
      const orbitalForestVar = clim2.mul(0.09).add(microBio.sub(0.5).mul(0.07)).mul(ssTSL(16000.0, 65000.0, dist))
      const canopyCarpet = u.canopyAvgCol.mul(dapple.mul(0.48).add(0.46).add(orbitalForestVar))

      const savannaCol = isAlien
        ? mix(u.canopyAvgCol.mul(0.65), vec3(0.32, 0.18, 0.28), 0.58)
        : mix(u.canopyAvgCol.mul(0.66), vec3(0.34, 0.3, 0.13), 0.62)
      const desertCol = isAlien
        ? mix(vec3(0.28, 0.14, 0.24), vec3(0.44, 0.21, 0.33), clim2.mul(0.5).add(0.5))
        : mix(vec3(0.41, 0.29, 0.15), vec3(0.57, 0.4, 0.21), clim2.mul(0.5).add(0.5))
      const vegBiomeAlb = mix(mix(canopyCarpet, savannaCol, savannaMask), desertCol, desertMask)

      const macroBeachFade = float(1.0).sub(ssTSL(5500.0, 15500.0, dist))
      const macroBeachMask = ssTSL(6.5, 0.8, elev)
        .mul(ssTSL(-2.5, 0.2, elev.add(4.0)))
        .mul(u.waterEnabled)
        .mul(float(1.0).sub(polarIce))
        .mul(macroBeachFade)
      const macroCliffMask = ssTSL(0.88, 0.64, upCos)
      const alpineSpan = max(float(92.0), effPeakStart.mul(0.42))
      const macroAlpineZone = ssTSL(effPeakStart.sub(alpineSpan), effPeakStart.add(alpineSpan.mul(0.15)), elev)
      const strataBand = sin(elev.mul(0.024).add(clim2.mul(5.2))).mul(0.5).add(0.5)
      const darkGranite = u.rockCol
        .mul(mix(float(0.62), float(1.18), strataBand))
        .mul(microBio.mul(0.32).add(0.78))
      const glacialRockTint = isAlien ? vec3(0.34, 0.28, 0.44) : vec3(0.28, 0.31, 0.34)
      const macroRockAlb = mix(darkGranite, glacialRockTint, macroAlpineZone.mul(0.28))

      const snowTransition = max(float(52.0), effPeakStart.mul(0.16))
      const snowNoiseJitter = clim2
        .mul(snowTransition.mul(0.75))
        .add(microBio.sub(0.5).mul(snowTransition.mul(0.65)))
      const macroSnowH = clamp(elev.add(snowNoiseJitter).sub(effPeakStart).div(snowTransition), 0.0, 1.0)
      const macroSnowS = ssTSL(0.6, 0.85, upCos.add(concavity.mul(0.22)))
      const macroSnowMask = clamp(macroSnowH.mul(macroSnowS).add(polarIce), 0.0, 1.0)
      const iceSnowCol = mix(u.peakCol, isAlien ? vec3(0.7, 0.66, 0.9) : vec3(0.86, 0.91, 0.97), polarIce)

      const macroLandBase = mix(vegBiomeAlb, u.sandCol.mul(microBio.mul(0.18).add(0.9)), macroBeachMask)
      const macroWithRock = mix(macroLandBase, macroRockAlb, max(macroCliffMask, macroAlpineZone.mul(0.68)))
      const macroLandAlb = mix(macroWithRock, iceSnowCol, macroSnowMask)

      // ── Near-Ground Hero PBR Detail (< 3,200 m & wHero > 0.01) ───────────
      const landAlb = macroLandAlb.toVar()
      const surfRough = mix(float(0.88), float(0.44), macroSnowMask).toVar()
      const nPerturbEast = dapple1.sub(0.5).mul(0.28).mul(dappleAtten).mul(float(1.0).sub(macroSnowMask)).toVar()
      const nPerturbSouth = dapple2.sub(0.5).mul(0.28).mul(dappleAtten).mul(float(1.0).sub(macroSnowMask)).toVar()
      const wetGlint = vec3(0.0).toVar()
      const snowSparkle = float(0.0).toVar()

      const nearGroundW =
        meadowGround && forestGround
          ? wHero.mul(float(1.0).sub(ssTSL(2200.0, 3200.0, dist)))
          : float(0.0)

      if (meadowGround && forestGround) {
        If(nearGroundW.greaterThan(0.001), () => {
          const rockN1 = vNoise2TSL(pXZ.mul(1.0 / 12.0))
          const rockN2 = vNoise2TSL(pXZ.mul(1.0 / 44.0))
          const rockN3 = vNoise2TSL(pXZ.mul(1.0 / 135.0))

          const elevNorm = clamp(elev.sub(30.0).div(170.0), 0.0, 1.0)
          const uv1 = pXZ.mul(1.0 / 8.5)
          const uv2 = vec2(tx.mul(0.798).add(tz.mul(0.602)), tz.mul(0.798).sub(tx.mul(0.602))).mul(1.0 / 15.5)
          const uv3 = vec2(tx.mul(0.325).sub(tz.mul(0.945)), tx.mul(0.945).add(tz.mul(0.325))).mul(1.0 / 32.0)
          const uvMicro = vec2(tx.mul(0.91).sub(tz.mul(0.41)), tx.mul(0.41).add(tz.mul(0.91))).mul(1.0 / 2.6)

          const mip1 = clamp(log2(max(pxFootprint.mul(512.0 / 8.5), float(1.0))), 0.0, 8.0)
          const mip2 = clamp(log2(max(pxFootprint.mul(512.0 / 15.5), float(1.0))), 0.0, 8.0)
          const mip3 = clamp(log2(max(pxFootprint.mul(512.0 / 32.0), float(1.0))), 0.0, 8.0)
          const mipMicro = clamp(log2(max(pxFootprint.mul(512.0 / 2.6), float(1.0))), 0.0, 8.0)

          const blendN = vNoise2TSL(pXZ.mul(1.0 / 13.0))
          const farMix = clamp(dist.sub(35.0).div(120.0), 0.0, 0.72)
          const microMix = float(1.0).sub(clamp(dist.sub(8.0).div(24.0), 0.0, 1.0))

          const mOrm1 = texture(meadowGround.orm, uv1).level(mip1)
          const mOrm2 = texture(meadowGround.orm, uv2).level(mip2)
          const fOrm1 = texture(forestGround.orm, uv1).level(mip1)
          const fOrm2 = texture(forestGround.orm, uv2).level(mip2)

          const hBlendM = clamp(mOrm2.a.sub(mOrm1.a).mul(3.5).add(blendN), 0.0, 1.0)
          const hBlendF = clamp(fOrm2.a.sub(fOrm1.a).mul(3.5).add(blendN), 0.0, 1.0)

          const mNear = mix(
            texture(meadowGround.albedo, uv1).level(mip1).rgb,
            texture(meadowGround.albedo, uv2).level(mip2).rgb,
            hBlendM,
          )
          const fNear = mix(
            texture(forestGround.albedo, uv1).level(mip1).rgb,
            texture(forestGround.albedo, uv2).level(mip2).rgb,
            hBlendF,
          )
          const mAlb = mix(mNear, texture(meadowGround.albedo, uv3).level(mip3).rgb, farMix)
          const fAlb = mix(fNear, texture(forestGround.albedo, uv3).level(mip3).rgb, farMix)

          const mNrm = mix(
            texture(meadowGround.normal, uv1).level(mip1).xyz.mul(2.0).sub(1.0),
            texture(meadowGround.normal, uv2).level(mip2).xyz.mul(2.0).sub(1.0),
            hBlendM,
          )
          const fNrm = mix(
            texture(forestGround.normal, uv1).level(mip1).xyz.mul(2.0).sub(1.0),
            texture(forestGround.normal, uv2).level(mip2).xyz.mul(2.0).sub(1.0),
            hBlendF,
          )
          const microDetail = mix(
            texture(forestGround.albedo, uvMicro).level(mipMicro).rgb,
            texture(meadowGround.albedo, uvMicro).level(mipMicro).rgb,
            clearing,
          )

          const soilMix = clamp(clearing.mul(1.15).sub(elevNorm.mul(0.28)), 0.0, 1.0)
          const rawAlb = mix(fAlb, mAlb, soilMix)
          const mossPatch = ssTSL(0.56, 0.78, fbmRot2TSL(pXZ.mul(1.0 / 18.0))).mul(float(1.0).sub(clearing)).mul(0.32)
          const mossyAlb = mix(rawAlb, vec3(0.08, 0.16, 0.045), mossPatch)
          const detailedAlb = mix(mossyAlb, mossyAlb.mul(microDetail.mul(0.85).add(0.58)), microMix.mul(0.55))

          const microAO = mix(
            float(1.0),
            mix(mix(fOrm1.r, fOrm2.r, hBlendF), mix(mOrm1.r, mOrm2.r, hBlendM), soilMix),
            0.58,
          )
          const nMap = mix(fNrm, mNrm, soilMix)
          const nStrength = float(0.72).mul(float(1.0).sub(farMix))
          const nearRough = mix(float(0.92), float(0.84), soilMix).toVar()

          const macroFloor = fbmRot2TSL(pXZ.mul(1.0 / 58.0)).mul(0.28).add(0.86)
          const canopyAO = mix(float(0.66), float(1.0), clearing)
          const soil = detailedAlb.mul(microAO).mul(macroFloor).mul(canopyAO).toVar()

          // Organic Multi-Scale Shoreline Breakup (kills 7.5 m worldMap texel staircases!) + Rich Wet River Stones & Coastal Sand
          const shoreWarpCoarse = fbmRot2TSL(pXZ.mul(1.0 / 6.5)).sub(0.5)
          const shoreWarpMed = vNoise2TSL(pXZ.mul(1.0 / 1.85)).sub(0.5)
          const shoreWarpFine = vNoise2TSL(pXZ.mul(1.0 / 0.42)).sub(0.5)
          const shoreNoise = shoreWarpCoarse.mul(0.55).add(shoreWarpMed.mul(0.32)).add(shoreWarpFine.mul(0.13))

          const sandFine = vNoise2TSL(pXZ.mul(3.8))
          const sandGrain = u.sandCol.mul(rockN1.mul(0.2).add(sandFine.mul(0.14)).add(0.82))
          const beachElevOrg = elev.add(shoreNoise.mul(1.85))
          const beachMask = ssTSL(5.8, 0.65, beachElevOrg)
            .mul(ssTSL(-2.0, 0.25, beachElevOrg.add(4.0)))
            .mul(u.waterEnabled)
          const bedDepthOrg = heroWaterDepth.add(shoreNoise.mul(0.42))
          const bedMask = ssTSL(0.02, 0.48, bedDepthOrg).mul(u.waterEnabled)
          const rivBankFade = float(1.0).sub(clamp(dist.sub(480.0).div(1350.0), 0.0, 0.92))
          const fluxOrg = heroFlux.add(shoreNoise.mul(0.24))
          const rivBankCobble = ssTSL(0.14, 0.5, fluxOrg).mul(u.waterEnabled).mul(rivBankFade)

          // Rich multi-tone wet river stones, dark damp pebbles & mossy shoreline boulders
          const pebLarge = vNoise2TSL(pXZ.mul(0.65))
          const pebMed = vNoise2TSL(pXZ.mul(1.95).add(vec2(pebLarge.mul(1.4), shoreWarpMed.mul(1.2))))
          const pebFine = vNoise2TSL(pXZ.mul(5.4))
          const pebHue = vNoise2TSL(pXZ.mul(1.35).add(vec2(19.3, -11.7)))
          const stoneDark = vec3(0.1, 0.11, 0.12)
          const stoneWarm = vec3(0.25, 0.2, 0.15)
          const stoneMoss = vec3(0.11, 0.17, 0.075)
          const stoneBase = mix(stoneDark, stoneWarm, ssTSL(0.24, 0.78, pebHue))
          const stoneMossW = ssTSL(0.54, 0.82, pebLarge).mul(float(1.0).sub(bedMask.mul(0.85))).mul(0.58)
          const cobbleCol = mix(stoneBase, stoneMoss, stoneMossW).mul(pebMed.mul(0.55).add(pebFine.mul(0.45)).mul(0.76).add(0.4))
          const cobbleMask = max(bedMask.mul(0.92), rivBankCobble.mul(0.78))
          soil.assign(mix(soil, sandGrain, beachMask))
          soil.assign(mix(soil, cobbleCol, cobbleMask))

          // Domain-Warped Fractured Granite Cliffs + Talus Scree
          const gWarp1 = vNoise2TSL(pXZ.mul(1.0 / 68.0).add(vec2(elev.mul(0.016), elev.mul(-0.013))))
          const gWarp2 = vNoise2TSL(pXZ.mul(1.0 / 22.0).add(vec2(gWarp1.mul(3.2), elev.mul(0.038))))
          const bedCoord = elev.mul(0.048).add(gWarp1.mul(4.2)).add(tx.mul(0.007)).sub(tz.mul(0.006))
          const bedA = vNoise2TSL(vec2(bedCoord, tx.add(tz).mul(0.009).add(gWarp2.mul(1.4))))
          const bedB = vNoise2TSL(vec2(bedCoord.mul(2.6).add(7.1), tx.sub(tz).mul(0.025).add(gWarp1.mul(2.1))))
          const crk1 = float(1.0).sub(
            vNoise2TSL(vec2(tx.add(tz).mul(0.046).add(gWarp2.mul(1.7)), elev.mul(0.062).add(gWarp1.mul(2.0))))
              .mul(2.0)
              .sub(1.0)
              .abs(),
          )
          const crk2 = float(1.0).sub(
            vNoise2TSL(vec2(tx.sub(tz).mul(0.105).sub(gWarp1.mul(1.5)), elev.mul(0.135).add(gWarp2.mul(1.6))))
              .mul(2.0)
              .sub(1.0)
              .abs(),
          )
          const fissure = crk1.pow(5.0).mul(0.62).add(crk2.pow(6.0).mul(0.38))

          const alpineZone = ssTSL(130.0, 215.0, elev)
          const convexBoost = max(float(0.0), concavity.negate()).mul(0.14)
          const eroBoost = heroEroRock.mul(0.16).add(alpineZone.mul(0.14)).add(convexBoost)
          const cliffT = clamp(float(0.86).add(eroBoost).sub(upCos).div(0.21), 0.0, 1.0)
          const cliffMask = cliffT.mul(cliffT).mul(float(3.0).sub(cliffT.mul(2.0)))

          const granVar = bedA.mul(0.55).add(bedB.mul(0.45))
          const graniteBase = mix(u.rockCol.mul(0.68), u.rockCol.mul(1.22), granVar)
          const rockAlb = mix(graniteBase, vec3(0.3, 0.25, 0.19), ssTSL(0.62, 0.85, gWarp2).mul(0.24))
            .mul(float(1.0).sub(fissure.mul(0.48)))
            .mul(rockN3.mul(0.32).add(0.76))

          const screeGrain = vNoise2TSL(pXZ.mul(0.42)).mul(0.55).add(vNoise2TSL(pXZ.mul(1.25)).mul(0.45))
          const screeMask = ssTSL(120.0, 200.0, elev)
            .mul(clamp(float(0.42).add(concavity.mul(0.65)).add(heroEroRock.mul(0.55)), 0.0, 1.0))
            .mul(float(1.0).sub(cliffMask))
          soil.assign(mix(soil, u.rockCol.mul(screeGrain.mul(0.38).add(0.66)), screeMask.mul(0.78)))
          soil.assign(mix(soil, rockAlb, cliffMask))
          nearRough.assign(mix(nearRough, float(0.78), max(cliffMask, screeMask)))

          // Wind-Sastrugi Snowpack + Crystal Sparkles
          const eastSlope = dot(nBase, frame.east)
          const southSlope = dot(nBase, frame.south)
          const aspect = eastSlope.mul(-0.55).add(southSlope.mul(0.83))
          const peakJitter = rockN3
            .mul(58.0)
            .add(rockN2.mul(24.0))
            .sub(40.0)
            .sub(concavity.mul(46.0))
            .sub(aspect.mul(18.0))
          const snowHeight = clamp(elev.add(peakJitter).sub(u.peakStart).div(42.0), 0.0, 1.0)
          const snowSlope = ssTSL(
            0.68,
            0.88,
            upCos.add(concavity.mul(0.24)).add(heroEroRock.mul(0.14)).add(rockN1.sub(0.5).mul(0.1)),
          )
          const peakMask = snowHeight.mul(snowSlope)
          const sastrugi = vNoise2TSL(vec2(dot(pXZ, vec2(0.8, 0.6)).mul(0.045), dot(pXZ, vec2(-0.6, 0.8)).mul(0.16)))
          const snowCrevice = mix(
            vec3(0.58, 0.72, 0.88),
            u.peakCol,
            clamp(sastrugi.mul(0.55).add(concavity.negate().mul(0.25)).add(0.45), 0.0, 1.0),
          )
          soil.assign(mix(soil, snowCrevice, peakMask))
          nearRough.assign(mix(nearRough, float(0.44), peakMask))

          // Wet Swash Specular + Organic Wet Shoreline Rim (0..0.6 m above water)
          const coastWet = ssTSL(0.85, -0.05, elev.add(shoreNoise.mul(0.45))).mul(ssTSL(-0.55, 0.05, elev))
          const rimWet = ssTSL(0.62, 0.0, elev.sub(float(SEA_LEVEL)).add(shoreNoise.mul(0.28))).mul(
            ssTSL(-0.25, 0.05, elev.sub(float(SEA_LEVEL))),
          )
          const bankWet = ssTSL(-0.04, 0.3, bedDepthOrg).mul(ssTSL(1.35, 0.18, bedDepthOrg))
          const wetMask = max(max(coastWet, rimWet), max(bankWet, rivBankCobble.mul(0.72))).mul(u.waterEnabled)
          soil.mulAssign(mix(float(1.0), float(0.42), wetMask))
          nearRough.assign(mix(nearRough, float(0.16), wetMask))

          const wetHalf = normalize(normalize(u.sunDir).add(viewFromFrag))
          const wetSpec = max(float(0.0), dot(nBase, wetHalf)).pow(96.0).mul(0.68)
          const wetFres = float(1.0).sub(max(float(0.0), dot(nBase, viewFromFrag))).pow(4.0).mul(0.34)
          wetGlint.assign(u.sunCol.mul(wetSpec).add(u.skyHorCol.mul(wetFres)).mul(wetMask).mul(nearGroundW))

          // Canopy-into-Continent Dissolve (1.1 km -> 3.0 km)
          const openWaterMask = ssTSL(0.45, 1.4, heroWaterDepth).mul(u.waterEnabled)
          const dryForestZone = float(1.0)
            .sub(max(peakMask, max(cliffMask.mul(0.92), max(screeMask.mul(0.75), max(beachMask, openWaterMask)))))
            .mul(float(1.0).sub(clearing.mul(0.85)))
          const canopyW = ssTSL(1100.0, 3000.0, dist).mul(dryForestZone)
          const nearFinalAlb = mix(soil, canopyCarpet, canopyW)

          // Craggy granite + river pebbles + snow + canopy crown micro-normal perturbations
          const cragWeight = max(cliffMask, max(heroEroRock.mul(0.75), alpineZone.mul(0.65)))
          const cragE = bedB.sub(0.5).mul(0.52).add(crk1.sub(0.5).mul(0.48)).add(rockN1.sub(0.5).mul(0.32)).mul(cragWeight)
          const cragS = gWarp2.sub(0.5).mul(0.52).sub(crk2.sub(0.5).mul(0.48)).add(rockN2.sub(0.5).mul(0.32)).mul(cragWeight)
          const pebBumpFade = float(1.0).sub(ssTSL(25.0, 180.0, dist))
          const pebBumpE = pebMed.sub(0.5).mul(0.46).add(pebFine.sub(0.5).mul(0.3)).mul(cobbleMask).mul(pebBumpFade)
          const pebBumpS = pebLarge.sub(0.5).mul(0.42).sub(pebFine.sub(0.5).mul(0.28)).mul(cobbleMask).mul(pebBumpFade)
          const snowBump = sastrugi.sub(0.5).mul(0.22).mul(peakMask)
          const nearBumpE = nMap.x.mul(nStrength).add(dapple1.sub(0.5).mul(0.32).mul(canopyW)).add(cragE).add(pebBumpE).add(snowBump)
          const nearBumpS = nMap.y.mul(nStrength).add(dapple2.sub(0.5).mul(0.32).mul(canopyW)).add(cragS).add(pebBumpS).sub(snowBump.mul(0.6))

          landAlb.assign(mix(landAlb, nearFinalAlb, nearGroundW))
          surfRough.assign(mix(surfRough, nearRough, nearGroundW))
          nPerturbEast.assign(mix(nPerturbEast, nearBumpE, nearGroundW))
          nPerturbSouth.assign(mix(nPerturbSouth, nearBumpS, nearGroundW))

          const halfNear = normalize(normalize(u.sunDir).add(viewFromFrag))
          const ndhNear = max(float(0.0), dot(nBase, halfNear))
          snowSparkle.assign(
            ssTSL(0.92, 0.995, hash2TSL(floor(pXZ.mul(5.5))))
              .mul(peakMask)
              .mul(ndhNear.pow(14.0))
              .mul(float(1.0).sub(clamp(dist.sub(60.0).div(220.0), 0.0, 1.0)))
              .mul(0.75)
              .mul(nearGroundW),
          )
        })
      }

      // ── Global Close-Up Surface PBR Detail Across 100% of the 6,371 km Earth (< 1,400 m) ──
      const globalNearW =
        meadowGround && forestGround
          ? float(1.0).sub(wHero).mul(float(1.0).sub(ssTSL(180.0, 1400.0, dist)))
          : float(0.0)

      if (meadowGround && forestGround) {
        If(globalNearW.greaterThan(0.001), () => {
          const gUv1 = gXZ.mul(1.0 / 8.5)
          const gUv2 = vec2(gXZ.x.mul(0.8).add(gXZ.y.mul(0.6)), gXZ.y.mul(0.8).sub(gXZ.x.mul(0.6))).mul(1.0 / 17.0)
          const gMip1 = clamp(log2(max(pxFootprintGlobal.mul(512.0 / 8.5), float(1.0))), 0.0, 8.0)
          const gMip2 = clamp(log2(max(pxFootprintGlobal.mul(512.0 / 17.0), float(1.0))), 0.0, 8.0)
          const gBlendN = vNoise2TSL(gXZ.mul(1.0 / 17.0))

          const gMeadowAlb = mix(
            texture(meadowGround.albedo, gUv1).level(gMip1).rgb,
            texture(meadowGround.albedo, gUv2).level(gMip2).rgb,
            gBlendN,
          )
          const gForestAlb = mix(
            texture(forestGround.albedo, gUv1).level(gMip1).rgb,
            texture(forestGround.albedo, gUv2).level(gMip2).rgb,
            gBlendN,
          )
          const gMeadowNrm = mix(
            texture(meadowGround.normal, gUv1).level(gMip1).xyz.mul(2.0).sub(1.0),
            texture(meadowGround.normal, gUv2).level(gMip2).xyz.mul(2.0).sub(1.0),
            gBlendN,
          )
          const gForestNrm = mix(
            texture(forestGround.normal, gUv1).level(gMip1).xyz.mul(2.0).sub(1.0),
            texture(forestGround.normal, gUv2).level(gMip2).xyz.mul(2.0).sub(1.0),
            gBlendN,
          )

          const gOpenness = clamp(savannaMask.mul(0.8).add(desertMask).add(clim2.mul(0.25)).add(0.22), 0.0, 1.0)
          const gBaseSoil = mix(gForestAlb, gMeadowAlb, gOpenness)
          const gNrm = mix(gForestNrm, gMeadowNrm, gOpenness)
          const gBiomeLuma = max(float(0.08), dot(gBaseSoil, vec3(0.299, 0.587, 0.114)))
          const gBiomeTint = vegBiomeAlb.mul(clamp(gBaseSoil.div(gBiomeLuma), 0.45, 1.65))
          const gSoil = mix(
            gBaseSoil,
            gBiomeTint,
            clamp(desertMask.mul(0.9).add(savannaMask.mul(0.65)).add(0.25), 0.0, 0.92),
          ).toVar()
          const gRough = mix(float(0.9), float(0.84), gOpenness).toVar()

          // Wet sandy shoreline detail with organic breakup
          const gSandN = vNoise2TSL(gXZ.mul(1.0 / 6.0))
          const gShoreOrg = gSandN.sub(0.5).mul(1.25).add(vNoise2TSL(gXZ.mul(1.0 / 1.4)).sub(0.5).mul(0.45))
          const gBeachMask = ssTSL(6.2, 0.7, elev.add(gShoreOrg))
            .mul(ssTSL(-2.0, 0.2, elev.add(4.0)))
            .mul(u.waterEnabled)
            .mul(float(1.0).sub(polarIce))
          gSoil.assign(mix(gSoil, u.sandCol.mul(gSandN.mul(0.24).add(0.84)), gBeachMask))
          const gCoastWet = ssTSL(0.95, -0.05, elev.add(gShoreOrg.mul(0.38)))
            .mul(ssTSL(-0.5, 0.05, elev))
            .mul(u.waterEnabled)
            .mul(float(1.0).sub(polarIce))
          gSoil.mulAssign(mix(float(1.0), float(0.44), gCoastWet))
          gRough.assign(mix(gRough, float(0.18), gCoastWet))

          // Craggy granite cliff noise & fissures
          const gRockN1 = vNoise2TSL(gXZ.mul(1.0 / 12.0))
          const gRockN2 = vNoise2TSL(gXZ.mul(1.0 / 38.0).add(vec2(elev.mul(0.02), elev.mul(-0.017))))
          const gFissure = float(1.0)
            .sub(
              vNoise2TSL(vec2(gXZ.x.add(gXZ.y).mul(0.06).add(gRockN2.mul(1.8)), elev.mul(0.08).add(gRockN1.mul(1.6))))
                .mul(2.0)
                .sub(1.0)
                .abs(),
            )
            .pow(5.0)
          const gCliffMask = max(macroCliffMask, macroAlpineZone.mul(0.55))
          const gRockAlb = mix(u.rockCol.mul(0.68), u.rockCol.mul(1.22), gRockN2)
            .mul(float(1.0).sub(gFissure.mul(0.48)))
            .mul(gRockN1.mul(0.3).add(0.8))
          gSoil.assign(mix(gSoil, gRockAlb, gCliffMask))
          gRough.assign(mix(gRough, float(0.78), gCliffMask))

          // Snow crevices & wind sastrugi
          const gSastrugi = vNoise2TSL(
            vec2(gXZ.x.mul(0.045).add(gXZ.y.mul(0.03)), gXZ.y.mul(0.14).sub(gXZ.x.mul(0.09))),
          )
          const gSnowCrev = mix(vec3(0.56, 0.71, 0.88), iceSnowCol, clamp(gSastrugi.mul(0.58).add(0.42), 0.0, 1.0))
          gSoil.assign(mix(gSoil, gSnowCrev, macroSnowMask))
          gRough.assign(mix(gRough, float(0.44), macroSnowMask))

          // Tangent-space ground PBR + crag + snow normal perturbations
          const gFarFade = float(1.0).sub(ssTSL(90.0, 950.0, dist))
          const gNStr = float(0.75).mul(gFarFade).mul(float(1.0).sub(macroSnowMask.mul(0.7)))
          const gCragE = gRockN1.sub(0.5).mul(0.46).add(gFissure.mul(0.42)).mul(gCliffMask)
          const gCragS = gRockN2.sub(0.5).mul(0.46).sub(gFissure.mul(0.36)).mul(gCliffMask)
          const gSnowBump = gSastrugi.sub(0.5).mul(0.24).mul(macroSnowMask)
          const gBumpE = gNrm.x.mul(gNStr).add(gCragE).add(gSnowBump)
          const gBumpS = gNrm.y.mul(gNStr).add(gCragS).sub(gSnowBump.mul(0.6))

          landAlb.assign(mix(landAlb, gSoil, globalNearW))
          surfRough.assign(mix(surfRough, gRough, globalNearW))
          nPerturbEast.assign(mix(nPerturbEast, gBumpE, globalNearW))
          nPerturbSouth.assign(mix(nPerturbSouth, gBumpS, globalNearW))

          const gHalf = normalize(normalize(u.sunDir).add(viewFromFrag))
          const gNdh = max(float(0.0), dot(nBase, gHalf))
          const gWetSpec = gNdh.pow(85.0).mul(0.52)
          const gWetFres = float(1.0).sub(max(float(0.0), dot(nBase, viewFromFrag))).pow(4.0).mul(0.26)
          wetGlint.addAssign(u.sunCol.mul(gWetSpec).add(u.skyHorCol.mul(gWetFres)).mul(gCoastWet).mul(globalNearW))
          snowSparkle.addAssign(
            ssTSL(0.92, 0.995, hash2TSL(floor(gXZ.mul(5.5))))
              .mul(macroSnowMask)
              .mul(gNdh.pow(14.0))
              .mul(float(1.0).sub(clamp(dist.sub(60.0).div(220.0), 0.0, 1.0)))
              .mul(0.7)
              .mul(globalNearW),
          )
        })
      }

      // Apply live Weather & Seasons surface effects (rain wetness/puddles + winter snow accumulation!)
      if (u?.wetness && u?.snowAccum) {
        const wSurf = applyWeatherToSurfaceTSL(landAlb, upCos, elev, u.wetness, u.snowAccum, microBio.sub(0.5))
        landAlb.assign(wSurf.albedo)
        surfRough.assign(clamp(surfRough.add(wSurf.roughnessBoost), 0.14, 0.96))
        const rainPuddleW = u.wetness
          .mul(ssTSL(0.74, 0.96, upCos))
          .mul(float(1.0).sub(wSurf.snowMask))
          .mul(max(nearGroundW, globalNearW))
        const rainHalf = normalize(normalize(u.sunDir).add(viewFromFrag))
        const rainSpec = max(float(0.0), dot(nBase, rainHalf)).pow(72.0).mul(0.32)
        const rainFres = float(1.0).sub(max(float(0.0), dot(nBase, viewFromFrag))).pow(4.0).mul(0.22)
        wetGlint.addAssign(u.sunCol.mul(rainSpec).add(u.skyHorCol.mul(rainFres)).mul(rainPuddleW))
      }

      const nWorld = normalize(nBase.add(frame.east.mul(nPerturbEast)).add(frame.south.mul(nPerturbSouth)))

      // ── Unified Continuous Spherical Sun & Natural Lunar Lighting (1.7 m -> 11,500 km, ZERO transition jumps!) ─
      const sunDir = normalize(u.sunDir)
      const moonDir = u?.moonDir ? normalize(u.moonDir) : sunDir.negate()
      const ndlSphere = dot(nSphere, sunDir)
      const ndlMoonSphere = dot(nSphere, moonDir)
      const sunVis = ssTSL(-0.08, 0.16, ndlSphere)
      const moonVis = ssTSL(-0.08, 0.16, ndlMoonSphere)
      const nightMask = float(1.0).sub(sunVis)

      // Restore canonical solar/sky irradiance for sunlit regions on the far hemisphere when Hero Valley is at night
      const heroIsDay = ssTSL(-0.04, 0.12, sunDir.y)
      const canonicalSunCol = isAlien ? vec3(2.4, 2.1, 2.6) : vec3(2.65, 2.45, 2.15)
      const canonicalSkyCol = isAlien ? vec3(0.65, 0.55, 0.95) : vec3(0.68, 0.84, 1.08)
      const canonicalGndCol = isAlien ? vec3(0.24, 0.18, 0.3) : vec3(0.26, 0.3, 0.2)
      const effSunCol = mix(canonicalSunCol, u.sunCol, heroIsDay)
      const effSkyCol = mix(canonicalSkyCol, u.skyCol, heroIsDay)
      const effGndCol = mix(canonicalGndCol, u.groundCol, heroIsDay)

      const nlSun = max(float(0.0), dot(nWorld, sunDir))
      const backSun = max(float(0.0), dot(nWorld, sunDir).negate()).mul(0.14).mul(sunVis)

      const receiveShadow = opts.receiveShadow !== false
      const treeSh =
        sampleTreeShadow && receiveShadow
          ? mix(float(1.0), sampleTreeShadow(wp, nlSun, float(0.0)), nearGroundW)
          : float(1.0)
      const cloudSh = mix(localCloudSh, float(1.0), ssTSL(18000.0, 65000.0, dist))
      const visLight = treeSh.mul(cloudSh)

      // Subtle warm golden-amber low-sun tint ONLY on lit terrain faces near the horizon (<= 28% tint, zero orange stripe!)
      const goldenZone = ssTSL(-0.04, 0.07, ndlSphere).mul(float(1.0).sub(ssTSL(0.09, 0.22, ndlSphere)))
      const goldenTint = isAlien ? vec3(1.18, 0.72, 0.88) : vec3(1.24, 0.84, 0.56)
      const sunLightCol = mix(effSunCol, effSunCol.mul(goldenTint), goldenZone.mul(0.26))

      const upHemi = clamp(dot(nWorld, nSphere).mul(0.5).add(0.5), 0.0, 1.0)
      const downHemi = float(1.0).sub(upHemi)
      const skyOcc = mix(float(0.82), float(1.0), clearing)
      const skyGI = mix(effGndCol.mul(1.15), effSkyCol.mul(1.12), upHemi).mul(skyOcc).mul(sunVis)
      const bounceGI = u.bounceCol.mul(downHemi).mul(cloudSh.mul(0.65).add(0.35)).mul(sunVis).mul(heroIsDay)
      const twiSkyZone = ssTSL(-0.14, 0.0, ndlSphere).mul(float(1.0).sub(ssTSL(0.02, 0.16, ndlSphere)))
      const twiSkyFill = (isAlien ? vec3(0.2, 0.14, 0.32) : vec3(0.16, 0.15, 0.26))
        .mul(upHemi.mul(0.65).add(0.35))
        .mul(twiSkyZone)
        .mul(0.42)
      const directSun = sunLightCol
        .mul(nlSun.mul(0.92).add(float(0.05).mul(sunVis)).add(backSun))
        .mul(sunVis)
        .mul(visLight)

      // 100% Natural Night-Side Illumination: silver-blue lunar mountain relief + subtle starlight (ZERO city lights!)
      const nlMoon = max(float(0.0), dot(nWorld, moonDir))
      const moonTint = isAlien ? vec3(0.46, 0.56, 0.92) : vec3(0.4, 0.52, 0.74)
      const moonDirect = moonTint.mul(nlMoon.mul(0.44).add(0.04)).mul(moonVis).mul(nightMask).mul(cloudSh)
      const starAmbient = (isAlien ? vec3(0.02, 0.024, 0.052) : vec3(0.016, 0.024, 0.046))
        .mul(upHemi.mul(0.6).add(0.4))
        .mul(nightMask)
      const totalL = skyGI.add(bounceGI).add(twiSkyFill).add(directSun).add(moonDirect).add(starAmbient)

      const halfT = normalize(sunDir.add(viewFromFrag))
      const ndhT = max(float(0.0), dot(nWorld, halfT))
      const specP = mix(float(64.0), float(8.0), surfRough)
      const microSpec = sunLightCol
        .mul(ndhT.pow(specP))
        .mul(float(1.0).sub(surfRough).mul(0.22))
        .mul(cloudSh)
        .mul(sunVis)
      const halfMoonLand = normalize(moonDir.add(viewFromFrag))
      const ndhMoonLand = max(float(0.0), dot(nWorld, halfMoonLand))
      const moonSpec = moonTint
        .mul(ndhMoonLand.pow(specP.mul(0.75)))
        .mul(float(1.0).sub(surfRough).mul(0.18))
        .mul(moonVis)
        .mul(nightMask)
        .mul(cloudSh)

      const litLand = landAlb
        .mul(totalL)
        .mul(0.31831)
        .add(wetGlint.mul(sunVis))
        .add(microSpec)
        .add(moonSpec)
        .add(sunLightCol.mul(snowSparkle).mul(sunVis))

      // ── Built-In Spherical Ocean, Gerstner Rolling Swells, Underwater Caustics & Alpine Lakes ─
      const effSeaLevel = u?.seaLevelOffset ? float(SEA_LEVEL).add(u.seaLevelOffset) : float(SEA_LEVEL)
      const waterDepth = max(heroWaterDepth.mul(wHero), max(float(0.0), effSeaLevel.sub(elev)))
      const camSubmerged = u?.camSubmerged ? clamp(float(u.camSubmerged), 0.0, 1.0) : float(0.0)
      const litSurface = litLand.toVar()

      If(u.waterEnabled.greaterThan(0.5).and(waterDepth.greaterThan(0.02)), () => {
        const isStream = ssTSL(0.04, 0.22, heroFlux.mul(wHero))
        const isOcean = ssTSL(1.5, -0.4, elev).mul(float(1.0).sub(isStream))
        const isLake = float(1.0).sub(max(isOcean, isStream))

        // Animated dual-layer sunlit seabed caustics (attenuated by Beer-Lambert depth exp(-waterDepth * 0.055) & solar elevation!)
        const cUv1 = gXZ.mul(0.24).add(vec2(u.time.mul(0.32), u.time.mul(0.21)))
        const cUv2 = vec2(gXZ.x.mul(0.82).sub(gXZ.y.mul(0.57)), gXZ.x.mul(0.57).add(gXZ.y.mul(0.82)))
          .mul(0.33)
          .add(vec2(u.time.mul(-0.27), u.time.mul(0.29)))
        const cWave1 = sin(cUv1.x.mul(3.1).add(sin(cUv1.y.mul(2.7).add(u.time.mul(0.6))))).mul(
          cos(cUv1.y.mul(2.9).sub(sin(cUv1.x.mul(2.3).sub(u.time.mul(0.5))))),
        )
        const cWave2 = sin(cUv2.x.mul(3.7).sub(cos(cUv2.y.mul(3.2).add(u.time.mul(0.8))))).mul(
          cos(cUv2.y.mul(3.5).add(sin(cUv2.x.mul(2.8).sub(u.time.mul(0.7))))),
        )
        const caustNet = clamp(float(1.0).sub(cWave1.abs()), 0.0, 1.0)
          .pow(3.2)
          .mul(0.6)
          .add(clamp(float(1.0).sub(cWave2.abs()), 0.0, 1.0).pow(3.6).mul(0.65))
        const caustDepthAtten = waterDepth.mul(-0.055).exp().mul(ssTSL(0.05, 0.35, waterDepth))
        const caustSolar = max(float(0.0), ndlSphere).pow(0.75).mul(sunVis).mul(cloudSh)
        const caustDistFade = float(1.0).sub(ssTSL(90.0, 340.0, dist))
        const caustCol = mix(u.waterSSSCol, sunLightCol.mul(0.45).add(u.waterSSSCol.mul(0.55)), 0.55)
        const seabedCaustics = caustCol
          .mul(caustNet)
          .mul(caustDepthAtten)
          .mul(caustSolar)
          .mul(caustDistFade)
          .mul(mix(float(0.2), float(0.88), camSubmerged))
          .mul(ssTSL(0.42, 0.92, upCos))
        const litSeabed = litLand.add(seabedCaustics)

        // Multi-directional rolling Gerstner ocean swell normals + capillary ripples + macro distant swell
        const notFrozen = float(1.0).sub(polarIce)
        const nearWaveAtten = float(1.0).sub(ssTSL(3500.0, 58000.0, dist)).mul(notFrozen)
        const swellGrad = evalOceanSwellGradTSL(anchor1024, u.time, dist)
        const swellSlopeVec = vec3(swellGrad.x, swellGrad.y, swellGrad.z)
        const swellE = dot(swellSlopeVec, frame.east)
        const swellS = dot(swellSlopeVec, frame.south)
        const swellCrest = swellGrad.w

        // Fine wind-driven capillary ripples (fades cleanly by 480 m to prevent shimmering)
        const capFade = float(1.0).sub(ssTSL(45.0, 480.0, dist)).mul(notFrozen)
        const capA = vNoise2TSL(gXZ.mul(0.46).add(vec2(u.time.mul(0.48), u.time.mul(-0.34)))).sub(0.5)
        const capB = vNoise2TSL(gXZ.mul(1.22).sub(vec2(u.time.mul(0.72), u.time.mul(0.58)))).sub(0.5)
        const capE = capA.mul(0.55).add(capB.mul(0.45)).mul(0.24).mul(capFade)
        const capS = capB.mul(0.55).sub(capA.mul(0.45)).mul(0.24).mul(capFade)

        // Isotropic macro swell for high-altitude flight / sky views (fades smoothly to clean orbital ocean)
        const macroWaveAtten = float(1.0).sub(ssTSL(8000.0, 65000.0, dist)).mul(notFrozen)
        const pR1 = vec2(pXZ.x.mul(0.946).add(pXZ.y.mul(0.325)), pXZ.y.mul(0.946).sub(pXZ.x.mul(0.325)))
        const pR2 = vec2(pXZ.x.mul(0.391).sub(pXZ.y.mul(0.92)), pXZ.x.mul(0.92).add(pXZ.y.mul(0.391)))
        const pR3 = vec2(pXZ.x.mul(-0.515).add(pXZ.y.mul(0.857)), pXZ.x.mul(-0.857).sub(pXZ.y.mul(0.515)))
        const w0 = vNoise2TSL(pR1.mul(1.0 / 487.0).add(vec2(u.time.mul(0.008), u.time.mul(-0.013)))).sub(0.5)
        const w1 = vNoise2TSL(pR2.mul(1.0 / 167.0).add(vec2(u.time.mul(0.018), u.time.mul(-0.027)))).sub(0.5)
        const w2 = vNoise2TSL(pR3.mul(1.0 / 53.0).sub(vec2(u.time.mul(0.032), u.time.mul(0.045)))).sub(0.5)
        const macroE = w0.mul(0.45).add(w1.mul(0.35)).add(w2.mul(0.2)).mul(0.14).mul(macroWaveAtten)
        const macroS = w1.mul(0.42).sub(w0.mul(0.33)).add(w2.mul(0.25)).mul(0.14).mul(macroWaveAtten)

        const swellAmp = mix(float(0.18), float(1.35), isOcean).mul(notFrozen)
        const totE = swellE.mul(swellAmp).add(capE).add(macroE)
        const totS = swellS.mul(swellAmp).add(capS).add(macroS)
        const nWater = normalize(nSphere.sub(frame.east.mul(totE)).sub(frame.south.mul(totS)))

        const ndvW = max(float(0.001), dot(nWater, viewFromFrag))
        const fresnel = float(0.02).add(float(0.98).mul(float(1.0).sub(ndvW).pow(5.0)))

        // Exact Beer-Lambert water absorption + continental shelf turquoise gradient + natural lunar night fill
        const waterDayIrr = effSkyCol
          .mul(0.24)
          .add(sunLightCol.mul(max(float(0.12), ndlSphere).mul(0.2).mul(cloudSh)))
          .mul(sunVis)
        const waterNightIrr = moonTint
          .mul(max(float(0.05), ndlMoonSphere).mul(0.16).mul(cloudSh))
          .mul(moonVis)
          .mul(nightMask)
          .add(starAmbient.mul(0.45))
        const waterIrr = waterDayIrr.add(waterNightIrr)

        const shelfTurquoise = waterDepth.mul(-0.014).exp().mul(ssTSL(6000.0, 35000.0, dist)).mul(0.36)
        const oceanBase = mix(
          beerColTSL(u.oceanShallowCol, u.oceanDeepCol, waterDepth, float(0.42), float(0.14), float(0.065)),
          u.oceanShallowCol.mul(0.92),
          shelfTurquoise,
        )
        const lakeBase = beerColTSL(u.lakeShallowCol, u.lakeDeepCol, waterDepth, float(0.46), float(0.2), float(0.14))
        const streamBase = beerColTSL(u.lakeShallowCol, u.riverCol, waterDepth, float(0.55), float(0.34), float(0.28))
        const bodyCol = oceanBase.mul(isOcean).add(lakeBase.mul(isLake)).add(streamBase.mul(isStream)).mul(waterIrr)

        // Backlit turquoise wave-crest subsurface scattering (SSS) through sunlit ocean swells
        const backScatter = max(float(0.0), dot(viewRayDir, sunDir)).pow(3.0).mul(0.72).add(0.28)
        const crestSSS = clamp(swellCrest.mul(1.35), 0.0, 1.0)
          .mul(backScatter)
          .mul(sunVis)
          .mul(cloudSh)
          .mul(isOcean)
          .mul(nearWaveAtten)
        const sssGlow = u.waterSSSCol.mul(sunLightCol).mul(crestSSS).mul(0.32)

        // Continuous spherical sky reflection (near sky mirror -> smooth Rayleigh orbital sky, with night sky fill!)
        const orbitalSkyRefl = mix(effSkyCol, u.skyHorCol, clamp(float(1.0).sub(ndvW).mul(1.15), 0.0, 1.0))
          .mul(sunVis.mul(0.68))
          .add(twiSkyFill.mul(0.55))
          .add(moonTint.mul(0.08).mul(moonVis).mul(nightMask))
        const skyRefl = mix(nearSkyRefl.mul(sunVis.mul(0.88).add(0.12)), orbitalSkyRefl, ssTSL(22000.0, 160000.0, dist))

        // Unified Dual-Lobe Solar Glint + Subtle Moonlit Ocean Wave Shimmer!
        const distFarW = ssTSL(12000.0, 280000.0, dist)
        const tightPow = mix(float(165.0), float(38.0), distFarW)
        const halfSunW = normalize(sunDir.add(viewFromFrag))
        const ndhSunW = max(float(0.0), dot(nWater, halfSunW))
        const sunGlint = sunLightCol
          .mul(ndhSunW.pow(tightPow).mul(mix(float(2.1), float(0.62), distFarW)).add(ndhSunW.pow(22.0).mul(0.11)))
          .mul(cloudSh)
          .mul(sunVis)
          .mul(fresnel.mul(0.65).add(0.35))
        const halfMoonW = normalize(moonDir.add(viewFromFrag))
        const ndhMoonW = max(float(0.0), dot(nWater, halfMoonW))
        const moonGlint = moonTint
          .mul(ndhMoonW.pow(tightPow.mul(0.82)).mul(0.62).add(ndhMoonW.pow(18.0).mul(0.08)))
          .mul(cloudSh)
          .mul(moonVis)
          .mul(nightMask)
          .mul(fresnel.mul(0.7).add(0.3))
        const glint = sunGlint.add(moonGlint)

        // Open-ocean whitecap foam crests (irregular gust-modulated, fades smoothly by 1.4 km -> ZERO waffle grid!) + coastal surf
        const foamTex = clamp(capA.mul(0.6).add(capB.mul(0.4)).add(0.5), 0.0, 1.0)
        const gustPatch = clamp(w0.mul(0.9).add(w1.mul(0.7)).add(0.45), 0.0, 1.0)
        const whitecapMask = ssTSL(0.72, 1.12, swellCrest.mul(1.05).add(foamTex.mul(0.32)))
          .mul(gustPatch)
          .mul(ssTSL(3.5, 18.0, waterDepth))
          .mul(isOcean)
          .mul(float(1.0).sub(ssTSL(380.0, 1450.0, dist)))
          .mul(notFrozen)
          .mul(0.48)
        const surfFade = float(1.0).sub(ssTSL(9000.0, 42000.0, dist))
        const surfWave = sin(waterDepth.mul(2.6).sub(u.time.mul(2.4)).add(w2.mul(5.5)).add(capA.mul(3.0)))
          .mul(0.5)
          .add(0.5)
        const surfMask = ssTSL(3.2, 0.08, waterDepth)
          .mul(surfWave.pow(2.1).mul(0.62).add(0.24))
          .mul(foamTex.mul(0.5).add(0.5))
          .mul(isOcean)
          .mul(surfFade)
          .mul(notFrozen)
          .mul(0.68)
        const totalFoamMask = clamp(max(surfMask, whitecapMask), 0.0, 0.92)
        const foamIrr = sunLightCol
          .mul(0.28)
          .mul(cloudSh)
          .add(effSkyCol.mul(0.32))
          .mul(sunVis)
          .add(moonTint.mul(0.24).mul(moonVis).mul(nightMask))
          .add(starAmbient.mul(0.8))
        const foamCol = mix(effSkyCol.mul(0.34), vec3(0.95, 0.98, 1.0), float(0.74)).mul(foamIrr)

        const rawWater = mix(bodyCol.add(sssGlow), skyRefl, clamp(fresnel.mul(0.95), 0.03, 0.95)).add(glint)
        const shadedWater = mix(mix(rawWater, foamCol, totalFoamMask), iceSnowCol.mul(totalL).mul(0.31831), polarIce)

        // Hero water handoff: NEVER drop Hero lakes/rivers when waterMeshes fades out, and hide opaque ocean
        // surface when camera is underwater (u.camSubmerged > 0.5) so real seabed + caustics show directly!
        const waterDetailFade = u?.waterDetailFade ? clamp(float(u.waterDetailFade), 0.0, 1.0) : float(1.0)
        const heroWaterHandoff = max(
          ssTSL(1800.0, 2550.0, r),
          max(ssTSL(4500.0, 7800.0, dist), float(1.0).sub(waterDetailFade)),
        )
        const farOpt = ssTSL(0.02, 0.22, waterDepth)
        const aboveWaterSurf = float(1.0).sub(ssTSL(0.25, 0.75, camSubmerged))
        const waterBlend = farOpt.mul(heroWaterHandoff).mul(aboveWaterSurf)
        litSurface.assign(mix(litSeabed, shadedWater, waterBlend))
      })

      const aboveAtmo = applyAtmosphereTSL
        ? applyAtmosphereTSL(litSurface, relToCam, nSphere, dist, { elev })
        : defaultAtmosphereTSL(litSurface, relToCam, viewRayDir, dist, nSphere)

      // Physically-based Underwater Beer-Lambert Depth Fog (red absorbs fastest -> green -> abyssal indigo!)
      const camSubDepth = max(float(0.0), effSeaLevel.sub(camElevSigned))
      const uwTrans = vec3(dist.mul(-0.085).exp(), dist.mul(-0.032).exp(), dist.mul(-0.016).exp())
      const uwDepthDark = camSubDepth.mul(-0.038).exp()
      const uwLightScale = sunVis
        .mul(max(float(0.15), ndlSphere))
        .mul(cloudSh)
        .mul(0.85)
        .add(moonVis.mul(nightMask).mul(0.08))
        .add(0.06)
      const uwShallowCol = isAlien ? vec3(0.08, 0.34, 0.44) : vec3(0.05, 0.34, 0.46)
      const uwAbyssCol = isAlien ? vec3(0.012, 0.018, 0.055) : vec3(0.008, 0.022, 0.052)
      const uwFogCol = mix(uwAbyssCol, uwShallowCol, uwDepthDark).mul(uwLightScale)
      const underwaterOut = litSurface.mul(uwTrans).add(uwFogCol.mul(vec3(1.0).sub(uwTrans)))

      return mix(aboveAtmo, underwaterOut, camSubmerged)
    })()

  const createMaterial = (options = {}) => {
    const mat = new T.MeshBasicNodeMaterial({ fog: false })
    const nNode = options.sphereNormalNode || normalize(positionGeometry)
    const macroElevVert = options.elevationNode ? null : evalMacroElevationTSL(nNode, uSeed)
    const elevNode =
      options.elevationNode ||
      Fn(() => {
        if (!sampleWorldMap) return macroElevVert
        const { tx, tz, r } = normalToTangentTSL(nNode)
        const wH = heroBlendWeightTSL(r)
        const outE = macroElevVert.toVar()
        If(wH.greaterThan(0.0), () => {
          outE.assign(mix(macroElevVert, sampleWorldMap(tx, tz).r.add(HEIGHT_BIAS), wH))
        })
        return outE
      })()
    const wpNode = options.worldPosNode || options.positionNode || evalWorldPos(nNode, elevNode)
    if (!options.keepGeometryPosition) {
      mat.positionNode = options.positionNode || wpNode
    }
    const relVert = options.relToCamNode || wpNode.sub(u.camPos)
    const distVert = max(float(1.0), relVert.length())
    const frameVert = evalSphereTangentFrameTSL(nNode)
    const { r: rVert } = normalToTangentTSL(nNode)
    const wHeroVert = sampleWorldFlow ? heroBlendWeightTSL(rVert) : float(0.0)
    const nMacroVert = Fn(() => {
      const outN = nNode.toVar()
      If(wHeroVert.lessThan(0.9999), () => {
        outN.assign(
          evalFastMacroSlopeTSL(nNode, frameVert, uSeed, {
            dist: distVert,
            elev: elevNode,
            cloudNoiseTex,
          }),
        )
      })
      return outN
    })()
    const climVert = vec2(
      evalFbm3DRawTSL(nNode.mul(3.2).add(vec3(2.1, -1.4, 3.7)), su.add(uint(601)), 2),
      evalFbm3DRawTSL(nNode.mul(11.5).add(vec3(-4.2, 2.8, -1.9)), su.add(uint(709)), 2),
    )

    const vNSphere = varying(nNode)
    const vWp = varying(wpNode)
    const vRelToCam = options.relToCamNode ? varying(options.relToCamNode) : null
    const vElev = varying(elevNode)
    const vMacroElev = macroElevVert ? varying(macroElevVert) : vElev
    const vMacroNormal = varying(nMacroVert)
    const vClim = varying(climVert)
    mat.colorNode = Fn(() =>
      vec4(
        shadeSurface(vNSphere, vWp, {
          elev: vElev,
          macroElev: vMacroElev,
          macroNormal: vMacroNormal,
          climVec: vClim,
          relToCam: vRelToCam,
          concavity: options.concavityNode ?? null,
          receiveShadow: options.receiveShadow !== false,
        }),
        1.0,
      ),
    )()
    if (u?.reflectClipY && options.enableReflectClip !== false) {
      mat.maskNode = u.isReflectPass
        ? u.isReflectPass.lessThan(0.5).or(vWp.y.greaterThanEqual(u.reflectClipY))
        : vWp.y.greaterThanEqual(u.reflectClipY)
    }
    return mat
  }

  const shaderFn = (nSphereIn, wpIn, opts = {}) => shadeSurface(nSphereIn, wpIn, opts)
  shaderFn.shadeSurface = shadeSurface
  shaderFn.evalColor = shadeSurface
  shaderFn.evalElevation = evalElevation
  shaderFn.evalWorldPos = evalWorldPos
  shaderFn.evalSurfaceNormal = evalSurfaceNormal
  shaderFn.createMaterial = createMaterial
  return shaderFn
}
