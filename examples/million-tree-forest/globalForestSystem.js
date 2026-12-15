import * as T from 'three/webgpu'
import {
  Fn,
  If,
  abs,
  attribute,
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
  int,
  length,
  log2,
  max,
  min,
  mix,
  normalize,
  positionGeometry,
  screenCoordinate,
  select,
  sin,
  sqrt,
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
import {
  DEFAULT_PLANET_SEED,
  R_PLANET,
  SEA_LEVEL,
  evalMacroElevationTSL,
  evalPlanetWorldPosJS,
  evalSphereTangentFrameJS,
  evalSphereTangentFrameTSL,
  fbm3DJS,
  fbm3DTSL,
  heroBlendWeightTSL,
  normalToTangentJS,
  normalToTangentTSL,
  quinticStepJS,
  quinticStepTSL,
  ssJS,
  ssTSL,
  valueNoise3DJS,
  valueNoise3DTSL,
  worldToNormalJS,
} from './planetSurface.js'
import { createHullTemplateGeometry, evalHullVertexTSL } from './impostorSilhouettes.js'
import { WIND_DIR } from './spatialWindAndAudio.js'

const TAU = Math.PI * 2.0
const IMPOSTOR_GRID = 8
const IMPOSTOR_TILE = 128
const MAX_SAFE_MIP = 5

// ── Shared Streaming Grid & LOD Constants ──────────────────────────────────
export const REANCHOR_DIST_M = 120000.0
export const MAX_VISIBLE_ALT_M = 32000.0

export const NEAR_GRID_SIDE = 156
export const NEAR_INSTANCE_COUNT = NEAR_GRID_SIDE * NEAR_GRID_SIDE // 24,336 (156 x 156 toroidal grid)
export const NEAR_CELL_STEP = 26.0
export const NEAR_MAX_DIST_M = 2400.0
export const NEAR_FADE_START_M = 1850.0
export const NEAR_HERO_FADE_IN_M = 2400.0
export const NEAR_HERO_FADE_OUT_M = 3600.0
export const NEAR_ALT_FADE_START_M = 14000.0
export const NEAR_ALT_FADE_END_M = 26000.0

export const MACRO_GRID_SIDE = 128
export const MACRO_INSTANCE_COUNT = MACRO_GRID_SIDE * MACRO_GRID_SIDE // 16,384 (128 x 128 toroidal grid)
export const MACRO_CELL_STEP = 280.0
export const MACRO_FADE_IN_START_M = 1800.0
export const MACRO_FADE_IN_END_M = 4200.0
export const MACRO_FADE_OUT_START_M = 16000.0
export const MACRO_FADE_OUT_END_M = 26000.0
export const MACRO_ALT_FADE_START_M = 22000.0
export const MACRO_ALT_FADE_END_M = 32000.0

export const ROCK_GRID_SIDE = 64
export const ROCK_INSTANCE_COUNT = ROCK_GRID_SIDE * ROCK_GRID_SIDE // 4,096 (64 x 64 toroidal grid)
export const ROCK_CELL_STEP = 9.5
export const ROCK_FADE_START_M = 260.0
export const ROCK_MAX_DIST_M = 340.0
export const ROCK_ALT_FADE_START_M = 1100.0
export const ROCK_ALT_FADE_END_M = 1600.0
export const ROCK_SEAT_OFFSET_M = -0.35

export const TREE_MIN_ELEV_M = SEA_LEVEL + 2.5
export const TREE_COAST_FULL_ELEV_M = SEA_LEVEL + 12.0
export const HERO_NEAR_CUTOFF = 0.85
export const HERO_MACRO_CUTOFF = 0.75

// Integer hash primes matching planetSurface.js
const HASH_P1 = 374761393
const HASH_P2 = 668265263
const HASH_P3 = 2246822519
const HASH_P4 = 3266489917
const LATTICE_BIAS = 1048576

// ── Pure JS Spherical Anchor, Biome & Geometry Helpers ─────────────────────

function unpackVec3JS(v) {
  if (Array.isArray(v) || ArrayBuffer.isView(v)) return [v[0], v[1], v[2]]
  if (v && typeof v === 'object') {
    if (v.position && typeof v.position === 'object') {
      return [v.position.x ?? 0, v.position.y ?? 0, v.position.z ?? 0]
    }
    return [v.x ?? 0, v.y ?? 0, v.z ?? 0]
  }
  return [0, 0, 0]
}

function resolveUnitNormalJS(posOrNormal) {
  const [x, y, z] = unpackVec3JS(posOrNormal)
  const rawLen = Math.hypot(x, y, z)
  // Detect unit-sphere normal vs world-space camera position:
  // Any unit normal has |v| in [0.5, 1.5] and world positions near the surface are converted
  // via worldToNormalJS((x, y + R_PLANET, z)).
  if (posOrNormal && posOrNormal.isUnitNormal) {
    const inv = rawLen > 1e-12 ? 1.0 / rawLen : 1.0
    return { x: x * inv, y: y * inv, z: z * inv }
  }
  return worldToNormalJS(x, y, z)
}

function hashAnchorNormalJS(n) {
  const qx = (Math.round(n.x * 16384) + 32768) >>> 0
  const qy = (Math.round(n.y * 16384) + 32768) >>> 0
  const qz = (Math.round(n.z * 16384) + 32768) >>> 0
  return (Math.imul(qx, HASH_P1) + Math.imul(qy, HASH_P2) + Math.imul(qz, HASH_P3)) >>> 0
}

/**
 * Computes a Float64 orthonormal spherical tangent anchor frame at the given world camera
 * position (or unit sphere normal when `opts.isNormal === true`).
 */
export function computeAnchorFrameJS(camPosOrNormal, opts = {}) {
  const n = opts.isNormal
    ? (() => {
        const [x, y, z] = unpackVec3JS(camPosOrNormal)
        const len = Math.hypot(x, y, z) || 1.0
        return { x: x / len, y: y / len, z: z / len }
      })()
    : resolveUnitNormalJS(camPosOrNormal)

  const frame = evalSphereTangentFrameJS(n)
  const anchorWorld = evalPlanetWorldPosJS(frame.up, 0.0)
  return {
    anchorN: frame.up,
    east: frame.east,
    up: frame.up,
    south: frame.south,
    anchorWorld,
    anchorHash: hashAnchorNormalJS(frame.up),
  }
}

/**
 * Computes exact Float64 great-circle surface arc distance in meters between an existing
 * anchor normal `currentAnchorN` and a new camera position (or unit normal).
 */
export function computeAnchorDistanceJS(currentAnchorN, camPosOrNormal, opts = {}) {
  if (!currentAnchorN) return Infinity
  const [ax, ay, az] = unpackVec3JS(currentAnchorN)
  const aLen = Math.hypot(ax, ay, az) || 1.0
  const anx = ax / aLen
  const any = ay / aLen
  const anz = az / aLen

  const nCam = opts.isNormal
    ? (() => {
        const [x, y, z] = unpackVec3JS(camPosOrNormal)
        const len = Math.hypot(x, y, z) || 1.0
        return { x: x / len, y: y / len, z: z / len }
      })()
    : resolveUnitNormalJS(camPosOrNormal)

  const chord = Math.hypot(nCam.x - anx, nCam.y - any, nCam.z - anz)
  const halfChord = Math.min(1.0, chord * 0.5)
  return 2.0 * R_PLANET * Math.asin(halfChord)
}

/**
 * Returns `true` when the camera has moved farther than `thresholdMeters` (default 120 km)
 * from `currentAnchorN` along the planet surface and requires re-anchoring.
 */
export function shouldReanchorJS(currentAnchorN, camPosOrNormal, thresholdMeters = REANCHOR_DIST_M, opts = {}) {
  if (!currentAnchorN) return true
  return computeAnchorDistanceJS(currentAnchorN, camPosOrNormal, opts) > thresholdMeters
}

/**
 * Deterministic planet-wide forest biome density evaluator (pure JS twin of GPU TSL shader).
 *
 * Returns a scalar density in `[0, 1]`:
 * - Strictly `0` underwater / below `SEA_LEVEL + 2.5 m`
 * - Strictly `0` on alpine snowpeaks above latitude-adjusted snowline
 * - Strictly `0` on polar ice caps (`|n.z| -> 1`)
 * - Very low in subtropical arid desert belts
 * - High (`0.25..1.0`) in moist temperate/boreal valleys with organic grove clumping
 */
export function evalGlobalBiomeDensityJS(nSphere, elev, opts = {}) {
  if (!Number.isFinite(elev) || elev <= TREE_MIN_ELEV_M) return 0.0

  const [rx, ry, rz] = unpackVec3JS(nSphere)
  const len = Math.hypot(rx, ry, rz) || 1.0
  const nx = rx / len
  const ny = ry / len
  const nz = rz / len

  const seed = opts.seed ?? DEFAULT_PLANET_SEED
  const peakStart = opts.peakStart ?? 222.0

  const coastMask = ssJS(TREE_MIN_ELEV_M, TREE_COAST_FULL_ELEV_M, elev)
  if (coastMask <= 0.0) return 0.0

  const clim1 = fbm3DJS(nx * 3.2 + 2.1, ny * 3.2 - 1.4, nz * 3.2 + 3.7, (seed + 601) >>> 0, 2)
  const clim2 = valueNoise3DJS(nx * 11.5 - 4.2, ny * 11.5 + 2.8, nz * 11.5 - 1.9, (seed + 709) >>> 0) * 2.0 - 1.0

  const lat = Math.min(1.0, Math.max(0.0, Math.abs(nz) + clim1 * 0.08))
  const moisture = Number.isFinite(opts.moisture)
    ? Math.min(1.0, Math.max(0.0, opts.moisture))
    : Math.min(1.0, Math.max(0.0, clim1 * 0.32 + clim2 * 0.24 + 0.52))

  const { r } = normalToTangentJS(nx, ny, nz)
  const globalSnowStart = 960.0 + (210.0 - 960.0) * ssJS(0.28, 0.8, lat)
  const effPeakStart = globalSnowStart + (peakStart - globalSnowStart) * ssJS(32000.0, 6500.0, r)
  const snowLine = effPeakStart - 12.0
  if (elev >= snowLine) return 0.0

  const timberlineMask = 1.0 - ssJS(effPeakStart - 115.0, snowLine, elev)
  if (timberlineMask <= 0.0) return 0.0

  const nearHome = 1.0 - quinticStepJS(45000.0, 650000.0, r)
  const polarIce = ssJS(0.76, 0.89, lat + clim2 * 0.05) * (1.0 - nearHome)
  if (polarIce >= 0.999) return 0.0

  const subtropBelt = ssJS(0.12, 0.3, lat) * (1.0 - ssJS(0.48, 0.66, lat))
  const savannaMask = subtropBelt * ssJS(0.62, 0.36, moisture) * (1.0 - nearHome)
  const desertMask = subtropBelt * ssJS(0.42, 0.18, moisture) * (1.0 - nearHome)
  const aridFactor = (1.0 - desertMask * 0.94) * (1.0 - savannaMask * 0.55)

  const macroGrove = valueNoise3DJS(nx * 1800.0, ny * 1800.0, nz * 1800.0, (seed + 823) >>> 0)
  const localGrove = valueNoise3DJS(nx * 18000.0, ny * 18000.0, nz * 18000.0, (seed + 887) >>> 0)
  const groveMask = 0.28 + 0.72 * ssJS(0.22, 0.78, macroGrove * 0.55 + localGrove * 0.45)

  const density = coastMask * timberlineMask * (1.0 - polarIce) * aridFactor * groveMask
  return Math.min(1.0, Math.max(0.0, density))
}

/**
 * Builds a closed, watertight, 42-triangle procedural granite boulder `BufferGeometry`
 * with creased facet normals, baked vertex AO (`color.r`), upward-facing moss mask
 * (`color.g`), and mineral grain variation (`color.b`).
 */
export function buildProceduralRockGeometry(opts = {}) {
  const seed = (opts.seed ?? 1337) >>> 0
  const radialSegs = 7 // 7 top + 14 upper + 14 lower + 7 bottom = exact 42 triangles!

  // Helper deterministic 3D faceted granite displacement
  const rockDisp = (dx, dy, dz) => {
    const n1 = valueNoise3DJS(dx * 2.1 + 3.7, dy * 2.1 - 1.9, dz * 2.1 + 5.3, seed + 17) * 2.0 - 1.0
    const n2 = valueNoise3DJS(dx * 4.7 - 2.3, dy * 4.7 + 4.1, dz * 4.7 - 3.1, seed + 59) * 2.0 - 1.0
    // Sharp fracture planes via folded noise ridges
    const ridge = 1.0 - Math.abs(n1)
    const facet = ridge * 0.22 + n2 * 0.11
    return 0.86 + facet
  }

  // Construct 23 unique topological vertices:
  //   0: top apex
  //   1..7: upper ring (phi ~ 46 deg)
  //   8..14: equatorial ring (phi ~ 94 deg, staggered by half-sector)
  //   15..21: base ring (phi ~ 136 deg)
  //   22: bottom center
  const baseVerts = []
  const vertDisp = []

  const pushDir = (dx, dy, dz, scaleX, scaleY, scaleZ) => {
    const len = Math.hypot(dx, dy, dz) || 1.0
    const ux = dx / len
    const uy = dy / len
    const uz = dz / len
    const d = rockDisp(ux, uy, uz)
    // Gently flatten underside so boulders sit naturally embedded in terrain
    const flatY = uy < -0.15 ? -0.15 + (uy + 0.15) * 0.58 : uy
    baseVerts.push([ux * d * scaleX, flatY * d * scaleY, uz * d * scaleZ])
    vertDisp.push(d)
  }

  // Slight organic boulder proportions (wider footprint than height)
  const sx = 1.16
  const sy = 0.78
  const sz = 1.04

  // 0: Apex
  pushDir(0.06, 1.0, -0.04, sx, sy, sz)

  // Ring definitions: [polarAngleRad, phaseOffsetRad]
  const rings = [
    [0.82, 0.0],
    [1.62, Math.PI / radialSegs],
    [2.36, 0.0],
  ]
  for (let r = 0; r < rings.length; r++) {
    const [phi, phase] = rings[r]
    const sp = Math.sin(phi)
    const cp = Math.cos(phi)
    for (let s = 0; s < radialSegs; s++) {
      const th = (s / radialSegs) * TAU + phase
      pushDir(Math.cos(th) * sp, cp, Math.sin(th) * sp, sx, sy, sz)
    }
  }

  // 22: Bottom center
  pushDir(-0.03, -1.0, 0.05, sx, sy, sz)

  // Build 42 outward CCW triangles (right-handed Y-up: looking from outside, CCW winding)
  const triIndices = []
  const ring1 = 1
  const ring2 = 1 + radialSegs
  const ring3 = 1 + radialSegs * 2
  const bottomIdx = 1 + radialSegs * 3

  // Top cap (7 tris)
  for (let s = 0; s < radialSegs; s++) {
    const next = (s + 1) % radialSegs
    triIndices.push(0, ring1 + next, ring1 + s)
  }
  // Upper band (14 tris)
  for (let s = 0; s < radialSegs; s++) {
    const next = (s + 1) % radialSegs
    const a = ring1 + s
    const b = ring1 + next
    const c = ring2 + s
    const d = ring2 + next
    triIndices.push(a, b, c)
    triIndices.push(b, d, c)
  }
  // Lower band (14 tris)
  for (let s = 0; s < radialSegs; s++) {
    const next = (s + 1) % radialSegs
    const a = ring2 + s
    const b = ring2 + next
    const c = ring3 + s
    const d = ring3 + next
    triIndices.push(a, b, d)
    triIndices.push(a, d, c)
  }
  // Bottom cap (7 tris)
  for (let s = 0; s < radialSegs; s++) {
    const next = (s + 1) % radialSegs
    triIndices.push(bottomIdx, ring3 + s, ring3 + next)
  }

  const triCount = triIndices.length / 3 // 42
  // Compute smooth per-vertex normals for subtle crease blending (72% flat facet + 28% smooth)
  const smoothN = Array.from({ length: baseVerts.length }, () => [0, 0, 0])
  const faceNormals = new Array(triCount)

  for (let t = 0; t < triCount; t++) {
    const i0 = triIndices[t * 3]
    const i1 = triIndices[t * 3 + 1]
    const i2 = triIndices[t * 3 + 2]
    const p0 = baseVerts[i0]
    const p1 = baseVerts[i1]
    const p2 = baseVerts[i2]
    const e1x = p1[0] - p0[0]
    const e1y = p1[1] - p0[1]
    const e1z = p1[2] - p0[2]
    const e2x = p2[0] - p0[0]
    const e2y = p2[1] - p0[1]
    const e2z = p2[2] - p0[2]
    let fx = e1y * e2z - e1z * e2y
    let fy = e1z * e2x - e1x * e2z
    let fz = e1x * e2y - e1y * e2x
    const fLen = Math.hypot(fx, fy, fz) || 1.0
    fx /= fLen
    fy /= fLen
    fz /= fLen
    // Ensure outward orientation relative to triangle centroid
    const cx = (p0[0] + p1[0] + p2[0]) / 3.0
    const cy = (p0[1] + p1[1] + p2[1]) / 3.0
    const cz = (p0[2] + p1[2] + p2[2]) / 3.0
    if (fx * cx + fy * cy + fz * cz < 0) {
      // Flip winding so every facet is guaranteed outward CCW
      triIndices[t * 3 + 1] = i2
      triIndices[t * 3 + 2] = i1
      fx = -fx
      fy = -fy
      fz = -fz
    }
    faceNormals[t] = [fx, fy, fz]
    for (const vi of [i0, i1, i2]) {
      smoothN[vi][0] += fx
      smoothN[vi][1] += fy
      smoothN[vi][2] += fz
    }
  }

  for (let i = 0; i < smoothN.length; i++) {
    const n = smoothN[i]
    const l = Math.hypot(n[0], n[1], n[2]) || 1.0
    n[0] /= l
    n[1] /= l
    n[2] /= l
  }

  // Emit non-indexed triangle geometry for crisp creased granite facets + baked vertex data
  const vertCount = triCount * 3
  const positions = new Float32Array(vertCount * 3)
  const normals = new Float32Array(vertCount * 3)
  const colors = new Float32Array(vertCount * 3)

  for (let t = 0; t < triCount; t++) {
    const fn = faceNormals[t]
    const facetHash = ((Math.imul(t + 1, HASH_P1) ^ Math.imul(seed + 7, HASH_P2)) >>> 8) / 16777216.0
    for (let k = 0; k < 3; k++) {
      const vi = triIndices[t * 3 + k]
      const p = baseVerts[vi]
      const sn = smoothN[vi]
      // Creased granite normal: mostly crisp flat facet with slight bevel smoothing
      let nx = fn[0] * 0.72 + sn[0] * 0.28
      let ny = fn[1] * 0.72 + sn[1] * 0.28
      let nz = fn[2] * 0.72 + sn[2] * 0.28
      const nLen = Math.hypot(nx, ny, nz) || 1.0
      nx /= nLen
      ny /= nLen
      nz /= nLen

      const outIdx = (t * 3 + k) * 3
      positions[outIdx] = p[0]
      positions[outIdx + 1] = p[1]
      positions[outIdx + 2] = p[2]

      normals[outIdx] = nx
      normals[outIdx + 1] = ny
      normals[outIdx + 2] = nz

      // Baked vertex AO (darker buried base + concave crevices, bright upper ridges)
      const hAO = ssJS(-0.65, 0.42, p[1])
      const dispAO = ssJS(0.76, 1.08, vertDisp[vi])
      const ao = Math.min(1.0, Math.max(0.38, 0.42 + hAO * 0.42 + dispAO * 0.16))

      // Mossy upward-facing top mask
      const mossUp = ssJS(0.32, 0.82, ny) * ssJS(-0.18, 0.28, p[1])
      const mossPatch = Math.min(1.0, Math.max(0.0, mossUp * (0.72 + 0.28 * facetHash)))

      // Mineral grain / facet albedo contrast
      const grain = 0.78 + 0.34 * facetHash

      colors[outIdx] = ao
      colors[outIdx + 1] = mossPatch
      colors[outIdx + 2] = grain
    }
  }

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3))
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  return geo
}

// ── TSL Helpers Shared Across Global Streaming Layers ──────────────────────

const srgbToLinTSL = (c) => c.mul(c.mul(c.mul(0.305306011).add(0.682171111)).add(0.012522878))

const ditherTSL = () => {
  const p = floor(screenCoordinate.xy)
  return fract(float(52.9829189).mul(fract(dot(p, vec2(0.06711056, 0.00583715)))))
}

function evalGlobalBiomeTSL(nSphere, elev, uSeed, uPeakStart, uSeaLevelOffset = float(0.0)) {
  const minDryElev = float(TREE_MIN_ELEV_M).add(uSeaLevelOffset)
  const fullDryElev = float(TREE_COAST_FULL_ELEV_M).add(uSeaLevelOffset)
  const coastMask = ssTSL(minDryElev, fullDryElev, elev)
  const su = uSeed
  const clim1 = fbm3DTSL(nSphere.mul(3.2).add(vec3(2.1, -1.4, 3.7)), su.add(601), 2)
  const clim2 = valueNoise3DTSL(nSphere.mul(11.5).add(vec3(-4.2, 2.8, -1.9)), su.add(709)).mul(2.0).sub(1.0)

  const lat = clamp(abs(nSphere.z).add(clim1.mul(0.08)), 0.0, 1.0)
  const moisture = clamp(clim1.mul(0.32).add(clim2.mul(0.24)).add(0.52), 0.0, 1.0)

  const { r } = normalToTangentTSL(nSphere)
  const globalSnowStart = mix(float(960.0), float(210.0), ssTSL(0.28, 0.8, lat))
  const effPeakStart = mix(globalSnowStart, uPeakStart, ssTSL(32000.0, 6500.0, r))
  const snowLine = effPeakStart.sub(12.0)
  const timberlineMask = float(1.0).sub(ssTSL(effPeakStart.sub(115.0), snowLine, elev))

  const nearHome = float(1.0).sub(quinticStepTSL(45000.0, 650000.0, r))
  const polarIce = ssTSL(0.76, 0.89, lat.add(clim2.mul(0.05))).mul(float(1.0).sub(nearHome))
  const subtropBelt = ssTSL(0.12, 0.3, lat).mul(float(1.0).sub(ssTSL(0.48, 0.66, lat)))
  const savannaMask = subtropBelt.mul(ssTSL(0.62, 0.36, moisture)).mul(float(1.0).sub(nearHome))
  const desertMask = subtropBelt.mul(ssTSL(0.42, 0.18, moisture)).mul(float(1.0).sub(nearHome))
  const aridFactor = float(1.0).sub(desertMask.mul(0.94)).mul(float(1.0).sub(savannaMask.mul(0.55)))

  const macroGrove = valueNoise3DTSL(nSphere.mul(1800.0), su.add(823))
  const localGrove = valueNoise3DTSL(nSphere.mul(18000.0), su.add(887))
  const groveMask = float(0.28).add(ssTSL(0.22, 0.78, macroGrove.mul(0.55).add(localGrove.mul(0.45))).mul(0.72))

  const density = clamp(
    coastMask.mul(timberlineMask).mul(float(1.0).sub(polarIce)).mul(aridFactor).mul(groveMask),
    0.0,
    1.0,
  )
  return { density, r, effPeakStart, snowLine, polarIce, desertMask, moisture, lat }
}

function buildCancellationFreeSpherePosTSL({
  gridSide,
  cellStep,
  uAnchorN,
  uAnchorEast,
  uAnchorSouth,
  uAnchorHash,
  uOrigin,
  uOriginDelta,
  uCamAnchorUp,
  jitterLo = 0.1,
  jitterHi = 0.9,
}) {
  const halfGrid = gridSide >> 1
  const gx = instanceIndex.mod(uint(gridSide))
  const gz = instanceIndex.div(uint(gridSide))

  const cellIx = uOrigin.x.toInt().add(gx.toInt()).sub(int(halfGrid))
  const cellIz = uOrigin.y.toInt().add(gz.toInt()).sub(int(halfGrid))

  const ixU = cellIx.add(int(LATTICE_BIAS)).toUint()
  const izU = cellIz.add(int(LATTICE_BIAS)).toUint()
  const cellKey = ixU.mul(uint(HASH_P1)).add(izU.mul(uint(HASH_P2))).add(uAnchorHash)

  const jx = mix(float(jitterLo), float(jitterHi), hash(cellKey.add(uint(11))))
  const jz = mix(float(jitterLo), float(jitterHi), hash(cellKey.add(uint(29))))

  const lx = cellIx.toFloat().add(jx).mul(cellStep)
  const lz = cellIz.toFloat().add(jz).mul(cellStep)

  // Cancellation-free horizontal offsets relative to camera in anchor tangent frame
  const dx = gx.toFloat().sub(float(halfGrid)).add(jx).mul(cellStep).add(uOriginDelta.x)
  const dz = gz.toFloat().sub(float(halfGrid)).add(jz).mul(cellStep).add(uOriginDelta.y)

  const invR = float(1.0 / R_PLANET)
  const angX = lx.mul(invR)
  const angZ = lz.mul(invR)
  const r2 = angX.mul(angX).add(angZ.mul(angZ))
  const Lq = sqrt(float(1.0).add(r2))
  const invLq = float(1.0).div(Lq)

  // Exact unit normal on the 6,371 km sphere (orthogonal anchor tangent projection)
  const nSphere = uAnchorN.add(uAnchorEast.mul(angX)).add(uAnchorSouth.mul(angZ)).mul(invLq)

  // Cancellation-free sea-level displacement relative to camera:
  // deltaSea - (camPos - P_anchor) = east*(dx - lx*k) + south*(dz - lz*k) - anchorN*(R*k + camAnchorUp)
  const kCurv = r2.div(Lq.mul(Lq.add(1.0)))
  const eOff = dx.sub(lx.mul(kCurv))
  const sOff = dz.sub(lz.mul(kCurv))
  const uOff = kCurv.mul(R_PLANET).add(uCamAnchorUp).negate()

  const relSea = uAnchorEast.mul(eOff).add(uAnchorSouth.mul(sOff)).add(uAnchorN.mul(uOff))

  return { cellKey, lx, lz, nSphere, relSea }
}

// ── Main Factory: Planet-Wide Spherical Streaming Forest & Geology Engine ──

export function createGlobalForestSystem({
  u,
  evalElevationTSL = null,
  colourArrayTex,
  surfaceArrayTex = null,
  hullTemplateGeo = null,
  packedHulls = null,
  spHeights = null,
  spCenters = null,
  spRadii = null,
  speciesCount = 1,
  shadeCanopy = null,
  applyAerialPerspective = null,
  evalWindTSL = null,
  isAlien = false,
} = {}) {
  if (!u || !u.camPos) {
    throw new TypeError('createGlobalForestSystem requires uniforms object `u` with `u.camPos`')
  }
  if (!colourArrayTex) {
    throw new TypeError('createGlobalForestSystem requires `colourArrayTex`')
  }

  const spCount = Math.max(1, Math.floor(speciesCount || packedHulls?.speciesCount || 1))
  const uSeed = u.seed ?? float(DEFAULT_PLANET_SEED)
  const uTime = u.time ?? float(0.0)
  const uWindStrength = u.windStrength ?? float(0.0)
  const uPeakStart = u.peakStart ?? float(222.0)
  const uCanopyAvgCol = u.canopyAvgCol ?? vec3(0.08, 0.16, 0.05)
  const uRockCol = u.rockCol ?? vec3(0.24, 0.25, 0.27)
  const uPeakCol = u.peakCol ?? vec3(0.84, 0.88, 0.94)
  const uSunCol = u.sunCol ?? vec3(1.0, 0.94, 0.83)
  const uSkyCol = u.skyCol ?? vec3(0.84, 0.92, 1.0)
  const uGroundCol = u.groundCol ?? vec3(0.28, 0.32, 0.2)
  const uBounceCol = u.bounceCol ?? vec3(0.35, 0.43, 0.2)
  const uLightDir = u.lightDir ?? u.sunDir ?? vec3(-0.55, 0.58, 0.6)
  const uWetness = u.wetness ?? float(0.0)
  const uSnowAccum = u.snowAccum ?? float(0.0)
  const uShowTiers = u.showTiers ?? float(0.0)
  const uSeaLevelOffset = u.seaLevelOffset ?? float(0.0)
  const uMinDryElev = float(TREE_MIN_ELEV_M).add(uSeaLevelOffset)

  const evalElev = evalElevationTSL || ((n) => evalMacroElevationTSL(n, uSeed))
  const applyAerial = applyAerialPerspective || ((col) => col)
  const evalWind = evalWindTSL || (() => float(0.0))

  const spHeightsNode = spHeights || uniformArray(Array.from({ length: spCount }, () => 18.0))
  const spCentersNode = spCenters || uniformArray(Array.from({ length: spCount }, () => new T.Vector3(0, 9.0, 0)))
  const spRadiiNode = spRadii || uniformArray(Array.from({ length: spCount }, () => 9.5))
  const hullUniformNode = packedHulls?.uniformNode ?? (packedHulls?.isNode ? packedHulls : null)

  // Default canopy shading fallback when caller omits `shadeCanopy`
  const shadeCanopyFn =
    shadeCanopy ||
    ((linearAlb, nWorld, wp, dist, isFoliage = true) => {
      const nl = max(float(0.0), dot(nWorld, uLightDir))
      const back = max(float(0.0), dot(nWorld, uLightDir).negate()).mul(0.26)
      const upH = clamp(nWorld.y.mul(0.5).add(0.5), 0.0, 1.0)
      const skyGI = mix(uGroundCol.mul(1.18), uSkyCol.mul(1.15), upH).mul(0.86)
      const bounceGI = uBounceCol.mul(float(1.0).sub(upH))
      const directL = uSunCol.mul(nl.mul(0.88).add(0.08).add(back))
      let totalL = skyGI.add(bounceGI).add(directL)
      if (isFoliage) {
        const viewD = normalize(wp.sub(u.camPos))
        const sssDot = max(float(0.0), dot(viewD, uLightDir.sub(nWorld.mul(0.35))))
        const sss = sssDot.mul(sssDot).mul(sssDot).mul(0.62)
        totalL = totalL.add(uSunCol.mul(sss))
      }
      const lit = linearAlb.mul(totalL).mul(0.31831)
      const snowDust = ssTSL(0.28, 0.78, nWorld.y).mul(uSnowAccum).mul(isFoliage ? 0.82 : 0.45)
      const snowCol = vec3(0.86, 0.91, 0.97).mul(uSkyCol.mul(0.55).add(uSunCol.mul(0.32))).mul(0.31831)
      const weathered = mix(lit.mul(mix(float(1.0), float(0.84), uWetness)), snowCol, snowDust)
      return applyAerial(weathered, wp, dist)
    })

  // ── Lightweight Spherical Tangent Anchor Uniforms ────────────────────────
  const initFrame = computeAnchorFrameJS({ x: 0, y: 1, z: 0 }, { isNormal: true })
  const uAnchorN = uniform(new T.Vector3(initFrame.anchorN.x, initFrame.anchorN.y, initFrame.anchorN.z))
  const uAnchorEast = uniform(new T.Vector3(initFrame.east.x, initFrame.east.y, initFrame.east.z))
  const uAnchorSouth = uniform(new T.Vector3(initFrame.south.x, initFrame.south.y, initFrame.south.z))
  const uAnchorHash = uniform(initFrame.anchorHash, 'uint')
  const uCamAnchorUp = uniform(0.0)

  const uGlobalNearFade = uniform(0.0)
  const uMacroCanopyFade = uniform(1.0)
  const uRockFade = uniform(1.0)

  // Snapped toroidal cell integer origins + sub-cell Float64 camera deltas
  const uNearOrigin = uniform(new T.Vector2(0, 0))
  const uNearDelta = uniform(new T.Vector2(0, 0))
  const uMacroOrigin = uniform(new T.Vector2(0, 0))
  const uMacroDelta = uniform(new T.Vector2(0, 0))
  const uRockOrigin = uniform(new T.Vector2(0, 0))
  const uRockDelta = uniform(new T.Vector2(0, 0))

  // Camera view frustum uniforms for 1-instruction GPU vertex culling
  const uCamForward = uniform(new T.Vector3(0, 0, -1))
  const uCamRight = uniform(new T.Vector3(1, 0, 0))
  const uCamUp = uniform(new T.Vector3(0, 1, 0))
  const uFrustumTanHalf = uniform(new T.Vector2(1.25, 0.85))

  const buildFrustumCullTSL = (relCenter, padMeters) => {
    const vz = dot(relCenter, uCamForward)
    const vx = abs(dot(relCenter, uCamRight))
    const vy = abs(dot(relCenter, uCamUp))
    return vz
      .greaterThan(padMeters.negate())
      .and(vx.lessThanEqual(vz.mul(uFrustumTanHalf.x).add(padMeters)))
      .and(vy.lessThanEqual(vz.mul(uFrustumTanHalf.y).add(padMeters)))
  }

  // ── LAYER 1: Global Mid-Range 3D Forest (156 x 156 BC3 Octahedral Impostors) ─
  const nearGeo = hullTemplateGeo ? hullTemplateGeo.clone() : createHullTemplateGeometry()
  const nearMat = new T.MeshBasicNodeMaterial({
    side: T.FrontSide,
    alphaToCoverage: true,
    fog: false,
  })
  nearMat.contextNode = context({ modelViewMatrix: highpModelViewMatrix })

  {
    const { cellKey, lx, lz, nSphere, relSea } = buildCancellationFreeSpherePosTSL({
      gridSide: NEAR_GRID_SIDE,
      cellStep: NEAR_CELL_STEP,
      uAnchorN,
      uAnchorEast,
      uAnchorSouth,
      uAnchorHash,
      uOrigin: uNearOrigin,
      uOriginDelta: uNearDelta,
      uCamAnchorUp,
    })

    const elev = evalElev(nSphere)
    const biome = evalGlobalBiomeTSL(nSphere, elev, uSeed, uPeakStart, uSeaLevelOffset)
    const wHero = heroBlendWeightTSL(biome.r)

    const densRnd = hash(cellKey.add(uint(43)))
    const spRnd = hash(cellKey.add(uint(71)))
    const yaw = hash(cellKey.add(uint(97))).mul(TAU)
    const scaleXZ = mix(float(0.8), float(1.36), hash(cellKey.add(uint(131))))
    const scaleY = mix(float(0.82), float(1.38), hash(cellKey.add(uint(163))))
    const tint = vec3(
      mix(float(0.86), float(1.14), hash(cellKey.add(uint(199)))),
      mix(float(0.88), float(1.12), hash(cellKey.add(uint(227)))),
      mix(float(0.84), float(1.12), hash(cellKey.add(uint(257)))),
    )

    const spIdx = min(uint(spCount - 1), floor(spRnd.mul(float(spCount))).toUint())
    const spC = spCentersNode.element(spIdx)
    const spH = spHeightsNode.element(spIdx).mul(scaleY)
    const radXZ = spRadiiNode.element(spIdx).mul(scaleXZ)
    const radY = spRadiiNode.element(spIdx).mul(scaleY)

    const treeFrame = evalSphereTangentFrameTSL(nSphere)
    const treeUp = nSphere
    const treeEast = treeFrame.east
    const treeSouth = treeFrame.south

    const relGround = relSea.add(treeUp.mul(elev))
    const relCenter = relGround.add(treeUp.mul(spC.y.mul(scaleY)))
    const dist = max(float(1.0), length(relCenter))

    const frustumPad = max(radXZ, radY).mul(1.45).add(14.0)
    const inFrustum = buildFrustumCullTSL(relCenter, frustumPad)

    const keepTree = uGlobalNearFade
      .greaterThan(0.001)
      .and(elev.greaterThan(uMinDryElev))
      .and(biome.density.greaterThan(0.01))
      .and(densRnd.lessThan(biome.density))
      .and(wHero.lessThan(HERO_NEAR_CUTOFF))
      .and(dist.lessThan(NEAR_MAX_DIST_M))
      .and(inFrustum)

    const rawHull = hullUniformNode
      ? evalHullVertexTSL(hullUniformNode, spIdx).localXY
      : positionGeometry.xy
    const midXY = clamp(rawHull.mul(1.04), vec2(-1.0), vec2(1.0))
    const midUv = midXY.mul(0.5).add(0.5)

    // Camera-facing billboard oriented upright along local planet normal `treeUp`
    const toCam = normalize(relCenter.negate()).toVar()
    const upDot = dot(toCam, treeUp)
    const right = select(abs(upDot).greaterThan(0.9995), treeEast, normalize(cross(treeUp, toCam))).toVar()
    const up = cross(toCam, right)

    // Project view direction into local tree (east, up, south) & rotate by per-tree yaw
    const cs = cos(yaw)
    const sn = sin(yaw)
    const tcE = dot(toCam, treeEast)
    const tcU = dot(toCam, treeUp)
    const tcS = dot(toCam, treeSouth)
    const localRay = normalize(
      vec3(tcE.mul(cs).sub(tcS.mul(sn)), max(float(0.001), tcU), tcE.mul(sn).add(tcS.mul(cs))),
    ).toVar()
    const locRight = select(
      abs(localRay.y).greaterThan(0.9995),
      vec3(1.0, 0.0, 0.0),
      normalize(cross(vec3(0.0, 1.0, 0.0), localRay)),
    )
    const locUp = cross(localRay, locRight)
    const localPoint = locRight.mul(midXY.x).add(locUp.mul(midXY.y))

    const l1 = abs(localRay.x).add(abs(localRay.y)).add(abs(localRay.z))
    const oct = localRay.div(max(l1, float(1e-4)))
    const gridPos = clamp(
      vec2(oct.x.add(oct.z), oct.x.sub(oct.z)).mul(0.5).add(0.5).mul(IMPOSTOR_GRID - 1),
      vec2(0.0),
      vec2(IMPOSTOR_GRID - 1.0001),
    )
    const baseTile = floor(gridPos)
    const fracTile = fract(gridPos)

    // Travelling wind sway along local spherical surface tangent
    const windH = clamp(midXY.y.mul(0.5).add(0.5), 0.0, 1.0)
    const effWind = evalWind(lx, lz, elev, uTime, uWindStrength)
    const swayAmt = select(
      uWindStrength.greaterThan(0.0),
      effWind
        .mul(windH)
        .mul(windH)
        .mul(min(float(1.4), spH.div(18.0)))
        .mul(sin(uTime.mul(1.8).add(dot(vec2(lx, lz), vec2(0.17, 0.23)))).mul(0.22).add(0.16)),
      float(0.0),
    )
    const windOffset = treeEast.mul(swayAmt.mul(WIND_DIR.x)).add(treeSouth.mul(swayAmt.mul(WIND_DIR.z)))

    const activeRelPos = relCenter
      .add(right.mul(midXY.x.mul(radXZ)))
      .add(up.mul(midXY.y.mul(radY)))
      .add(windOffset)
    const finalRelPos = select(keepTree, activeRelPos, vec3(0.0, 0.0, 0.0))
    nearMat.positionNode = finalRelPos

    const heroOutFade = float(1.0).sub(ssTSL(0.45, HERO_NEAR_CUTOFF, wHero))
    const distOutFade = float(1.0).sub(ssTSL(NEAR_FADE_START_M, NEAR_MAX_DIST_M, dist))
    const treeFade = select(keepTree, uGlobalNearFade.mul(heroOutFade).mul(distOutFade), float(0.0))

    const wpExpr = u.camPos.add(finalRelPos)
    const vUv = varying(midUv)
    const vWp = varying(wpExpr)
    const vPoint = varying(localPoint)
    const vBaseFrac = varying(vec4(baseTile.x, baseTile.y, fracTile.x, fracTile.y)).setInterpolation('flat', 'either')
    const vTintDist = varying(vec4(tint.x, tint.y, tint.z, dist))
    const vMeta = varying(vec4(yaw, treeFade, elev, 0.0)).setInterpolation('flat', 'either')
    const vSpecies = varying(spIdx).setInterpolation('flat', 'either')
    const vTreeEast = varying(treeEast).setInterpolation('flat', 'either')
    const vTreeUp = varying(treeUp).setInterpolation('flat', 'either')
    const vTreeSouth = varying(treeSouth).setInterpolation('flat', 'either')

    const sampleTile = (tileId, mip, pad) => {
      const k = tileId.div(IMPOSTOR_GRID - 1)
      const hx = k.x.add(k.y).sub(1.0)
      const hz = k.x.sub(k.y)
      const hy = max(float(0.0), float(1.0).sub(abs(hx)).sub(abs(hz)))
      const d = normalize(vec3(hx, hy, hz))
      const rD = select(abs(d.y).greaterThan(0.9995), vec3(1.0, 0.0, 0.0), normalize(cross(vec3(0.0, 1.0, 0.0), d)))
      const uD = cross(d, rD)
      const qXY = vec2(dot(rD, vPoint), dot(uD, vPoint))
      const uvBase = clamp(qXY.mul(0.5).add(0.5), vec2(pad), vec2(float(1.0).sub(pad)))
      const texUv = uvBase.add(tileId).div(IMPOSTOR_GRID)
      return {
        c: texture(colourArrayTex, texUv).depth(vSpecies).level(mip),
        s: surfaceArrayTex ? texture(surfaceArrayTex, texUv).depth(vSpecies).level(mip) : null,
      }
    }

    nearMat.colorNode = Fn(() => {
      const dx = dFdx(vUv).mul(IMPOSTOR_TILE)
      const dy = dFdy(vUv).mul(IMPOSTOR_TILE)
      const rho2 = max(dot(dx, dx), dot(dy, dy))
      const mip = clamp(log2(max(rho2, float(1e-6))).mul(0.5), 0.0, MAX_SAFE_MIP)
      const pad = float(0.5).mul(float(2.0).pow(mip)).div(IMPOSTOR_TILE)

      const base = vBaseFrac.xy
      const fx = vBaseFrac.z
      const fy = vBaseFrac.w
      const w0 = float(1.0).sub(max(fx, fy))
      const w1 = abs(fx.sub(fy))
      const w2 = min(fx, fy)
      const off1 = select(fx.greaterThan(fy), vec2(1.0, 0.0), vec2(0.0, 1.0))

      const t0 = sampleTile(base, mip, pad)
      const t1 = sampleTile(base.add(off1), mip, pad)
      const t2 = sampleTile(base.add(vec2(1.0, 1.0)), mip, pad)

      const cMix = t0.c.mul(w0).add(t1.c.mul(w1)).add(t2.c.mul(w2))
      const alpha = cMix.a
      const safeA = max(alpha, float(0.08))
      const alb = clamp(cMix.rgb.div(safeA), 0.0, 1.0)
      const linearAlb = srgbToLinTSL(alb).mul(vTintDist.xyz)

      let nWorld
      if (surfaceArrayTex) {
        const sMix = t0.s.mul(w0).add(t1.s.mul(w1)).add(t2.s.mul(w2))
        const enc = clamp(sMix.rg.div(safeA), 0.0, 1.0).mul(2.0).sub(1.0)
        const nz = float(1.0).sub(abs(enc.x)).sub(abs(enc.y))
        const fold = max(float(0.0), nz.negate())
        const nx = enc.x.sub(select(enc.x.greaterThanEqual(0.0), fold, fold.negate()))
        const ny = enc.y.sub(select(enc.y.greaterThanEqual(0.0), fold, fold.negate()))
        const nLoc = normalize(vec3(nx, ny, nz))
        const cY = cos(vMeta.x)
        const sY = sin(vMeta.x)
        const rx = nLoc.x.mul(cY).add(nLoc.z.mul(sY))
        const rz = nLoc.z.mul(cY).sub(nLoc.x.mul(sY))
        nWorld = normalize(vTreeEast.mul(rx).add(vTreeUp.mul(nLoc.y)).add(vTreeSouth.mul(rz)))
      } else {
        const d = vUv.sub(0.5).mul(2.0)
        nWorld = normalize(
          vTreeEast.mul(d.x.mul(0.45)).add(vTreeUp.mul(d.y.mul(0.45).add(0.6))).add(vTreeSouth.mul(0.32)),
        )
      }

      const raised = alpha.mul(mip.mul(0.22).add(1.0))
      const sharp = clamp(raised.sub(0.38).div(max(fwidth(raised), float(0.06))).add(0.5), 0.0, 1.0)
      const cov = mix(sharp, clamp(raised.mul(1.45), 0.0, 1.0), clamp(mip.sub(1.5).mul(0.45), 0.0, 1.0))
      cov.lessThan(0.16).discard()

      const lit = shadeCanopyFn(linearAlb, nWorld, vWp, vTintDist.w, true, vWp, 0.35, false)
      const tierCol = vec3(0.28, 0.88, 0.56)
      return vec4(mix(lit, tierCol, uShowTiers.mul(0.75)), cov)
    })()

    const fadeMask = vMeta.y.greaterThan(0.001).and(vMeta.y.greaterThanEqual(0.999).or(ditherTSL().lessThan(vMeta.y)))
    nearMat.maskNode = u.reflectClipY ? fadeMask.and(vMeta.z.greaterThanEqual(u.reflectClipY)) : fadeMask
  }

  const nearForestMesh = new T.InstancedMesh(nearGeo, nearMat, NEAR_INSTANCE_COUNT)
  nearForestMesh.name = 'GlobalNearForest'
  nearForestMesh.frustumCulled = false
  nearForestMesh.visible = false

  // ── LAYER 2: Planetary Macro-Forest Canopy Shell (128 x 128 Distance Clusters) ─
  const macroGeo = new T.PlaneGeometry(2.0, 2.0)
  const macroMat = new T.MeshBasicNodeMaterial({
    side: T.FrontSide,
    alphaToCoverage: true,
    fog: false,
  })
  macroMat.contextNode = context({ modelViewMatrix: highpModelViewMatrix })

  {
    const { cellKey, nSphere, relSea } = buildCancellationFreeSpherePosTSL({
      gridSide: MACRO_GRID_SIDE,
      cellStep: MACRO_CELL_STEP,
      uAnchorN,
      uAnchorEast,
      uAnchorSouth,
      uAnchorHash,
      uOrigin: uMacroOrigin,
      uOriginDelta: uMacroDelta,
      uCamAnchorUp,
      jitterLo: 0.12,
      jitterHi: 0.88,
    })

    const elev = evalElev(nSphere)
    const biome = evalGlobalBiomeTSL(nSphere, elev, uSeed, uPeakStart, uSeaLevelOffset)
    const wHero = heroBlendWeightTSL(biome.r)

    const densRnd = hash(cellKey.add(uint(311)))
    const spRnd = hash(cellKey.add(uint(347)))
    const yaw = hash(cellKey.add(uint(383))).mul(TAU)
    const clusterRadius = mix(float(65.0), float(125.0), hash(cellKey.add(uint(419))))
    const clusterHeight = mix(float(24.0), float(48.0), hash(cellKey.add(uint(457))))
    const tint = vec3(
      mix(float(0.84), float(1.12), hash(cellKey.add(uint(491)))),
      mix(float(0.86), float(1.12), hash(cellKey.add(uint(523)))),
      mix(float(0.82), float(1.1), hash(cellKey.add(uint(563)))),
    )

    const spIdx = min(uint(spCount - 1), floor(spRnd.mul(float(spCount))).toUint())
    const treeFrame = evalSphereTangentFrameTSL(nSphere)
    const treeUp = nSphere
    const treeEast = treeFrame.east
    const treeSouth = treeFrame.south

    // Seat cluster slightly below ridge surface so clusters on mountain flanks never float
    const relCenter = relSea.add(treeUp.mul(elev.add(clusterHeight.mul(0.34))))
    const dist = max(float(1.0), length(relCenter))

    const frustumPad = max(clusterRadius, clusterHeight).mul(1.6).add(45.0)
    const inFrustum = buildFrustumCullTSL(relCenter, frustumPad)

    const keepCluster = uMacroCanopyFade
      .greaterThan(0.001)
      .and(elev.greaterThan(uMinDryElev))
      .and(biome.density.greaterThan(0.01))
      .and(densRnd.lessThan(biome.density))
      .and(wHero.lessThan(HERO_MACRO_CUTOFF))
      .and(dist.greaterThan(MACRO_FADE_IN_START_M - 50.0))
      .and(dist.lessThan(MACRO_FADE_OUT_END_M + 250.0))
      .and(inFrustum)

    const toCam = normalize(relCenter.negate()).toVar()
    const upDot = dot(toCam, treeUp)
    const right = select(abs(upDot).greaterThan(0.9995), treeEast, normalize(cross(treeUp, toCam))).toVar()
    const up = cross(toCam, right)

    const cs = cos(yaw)
    const sn = sin(yaw)
    const tcE = dot(toCam, treeEast)
    const tcU = dot(toCam, treeUp)
    const tcS = dot(toCam, treeSouth)
    const localRay = normalize(
      vec3(tcE.mul(cs).sub(tcS.mul(sn)), max(float(0.001), tcU), tcE.mul(sn).add(tcS.mul(cs))),
    )
    const l1 = abs(localRay.x).add(abs(localRay.y)).add(abs(localRay.z))
    const oct = localRay.div(max(l1, float(1e-4)))
    const nearTile = clamp(
      floor(vec2(oct.x.add(oct.z), oct.x.sub(oct.z)).mul(0.5).add(0.5).mul(IMPOSTOR_GRID - 1).add(0.5)),
      vec2(0.0),
      vec2(IMPOSTOR_GRID - 1),
    )

    const activeRelPos = relCenter
      .add(right.mul(positionGeometry.x.mul(clusterRadius)))
      .add(up.mul(positionGeometry.y.mul(clusterHeight.mul(0.62))))
    const finalRelPos = select(keepCluster, activeRelPos, vec3(0.0, 0.0, 0.0))
    macroMat.positionNode = finalRelPos

    const fadeIn = ssTSL(MACRO_FADE_IN_START_M, MACRO_FADE_IN_END_M, dist)
    const fadeOut = float(1.0).sub(ssTSL(MACRO_FADE_OUT_START_M, MACRO_FADE_OUT_END_M, dist))
    const heroOut = float(1.0).sub(ssTSL(0.35, HERO_MACRO_CUTOFF, wHero))
    const clusterFade = select(keepCluster, uMacroCanopyFade.mul(fadeIn).mul(fadeOut).mul(heroOut), float(0.0))

    // Single mip-3 tap padded cleanly inside its 16x16 mip-3 tile
    const pad3 = 0.5 / 16.0
    const quadUv = uv()
    const tileUv = clamp(quadUv, vec2(pad3), vec2(1.0 - pad3)).add(nearTile).div(IMPOSTOR_GRID)

    const wpExpr = u.camPos.add(finalRelPos)
    const vTileUv = varying(tileUv)
    const vUv = varying(quadUv)
    const vWp = varying(wpExpr)
    const vTintDist = varying(vec4(tint.x, tint.y, tint.z, dist))
    const vMeta = varying(vec4(clusterFade, elev, 0.0, 0.0)).setInterpolation('flat', 'either')
    const vSpecies = varying(spIdx).setInterpolation('flat', 'either')
    const vRight = varying(right).setInterpolation('flat', 'either')
    const vUp = varying(up).setInterpolation('flat', 'either')
    const vToCam = varying(toCam).setInterpolation('flat', 'either')

    macroMat.colorNode = Fn(() => {
      // Single L1-cached mip-3 BC3 fetch -> alias-free soft forested ridge cluster!
      const c = texture(colourArrayTex, vTileUv).depth(vSpecies).level(float(3.0))
      const d = vUv.sub(0.5).mul(2.0)
      const radialDome = float(1.0).sub(ssTSL(0.45, 1.05, length(vec2(d.x.mul(0.95), d.y.mul(1.08)))))
      const softA = c.a.mul(radialDome.mul(0.45).add(0.65))
      softA.lessThan(0.22).discard()

      const safeA = max(c.a, float(0.08))
      const alb = clamp(c.rgb.div(safeA), 0.0, 1.0)
      const rawLinear = srgbToLinTSL(alb).mul(vTintDist.xyz)
      // Harmonize distant clusters toward continental biome carpet across 12..26 km
      const carpetBlend = ssTSL(10000.0, MACRO_FADE_OUT_END_M, vTintDist.w).mul(0.45)
      const linearAlb = mix(rawLinear, uCanopyAvgCol, carpetBlend)

      const fakeN = normalize(
        vRight.mul(d.x.mul(0.52)).add(vUp.mul(d.y.mul(0.44).add(0.62))).add(vToCam.mul(0.36)),
      )
      const lit = shadeCanopyFn(linearAlb, fakeN, vWp, vTintDist.w, true, vWp, 0.35, false)
      const tierCol = vec3(0.48, 0.56, 0.98)
      const cov = clamp(softA.mul(1.45), 0.0, 1.0)
      return vec4(mix(lit, tierCol, uShowTiers.mul(0.75)), cov)
    })()

    const fadeMask = vMeta.x.greaterThan(0.001).and(vMeta.x.greaterThanEqual(0.999).or(ditherTSL().lessThan(vMeta.x)))
    macroMat.maskNode = u.reflectClipY ? fadeMask.and(vMeta.y.greaterThanEqual(u.reflectClipY)) : fadeMask
  }

  const macroCanopyMesh = new T.InstancedMesh(macroGeo, macroMat, MACRO_INSTANCE_COUNT)
  macroCanopyMesh.name = 'GlobalMacroCanopy'
  macroCanopyMesh.frustumCulled = false
  macroCanopyMesh.visible = true

  // ── LAYER 3: Procedural Surface Resources & Geology (64 x 64 Granite Boulders) ─
  const rockGeo = buildProceduralRockGeometry({ seed: 1337 })
  const rockMat = new T.MeshBasicNodeMaterial({
    side: T.FrontSide,
    fog: false,
  })
  rockMat.contextNode = context({ modelViewMatrix: highpModelViewMatrix })

  {
    const { cellKey, nSphere, relSea } = buildCancellationFreeSpherePosTSL({
      gridSide: ROCK_GRID_SIDE,
      cellStep: ROCK_CELL_STEP,
      uAnchorN,
      uAnchorEast,
      uAnchorSouth,
      uAnchorHash,
      uOrigin: uRockOrigin,
      uOriginDelta: uRockDelta,
      uCamAnchorUp,
      jitterLo: 0.08,
      jitterHi: 0.92,
    })

    const elev = evalElev(nSphere)
    const biome = evalGlobalBiomeTSL(nSphere, elev, uSeed, uPeakStart, uSeaLevelOffset)

    // Deterministic geological clustering: shorelines, alpine scree slopes, and forest clearing outcrops
    const densRnd = hash(cellKey.add(uint(607)))
    const yaw = hash(cellKey.add(uint(641))).mul(TAU)
    const tilt = hash(cellKey.add(uint(673))).sub(0.5).mul(0.48)
    const rSize = hash(cellKey.add(uint(709)))
    const sxRnd = mix(float(0.82), float(1.32), hash(cellKey.add(uint(743))))
    const syRnd = mix(float(0.68), float(1.22), hash(cellKey.add(uint(773))))
    const szRnd = mix(float(0.82), float(1.32), hash(cellKey.add(uint(809))))
    const tint = vec3(
      mix(float(0.84), float(1.14), hash(cellKey.add(uint(839)))),
      mix(float(0.86), float(1.12), hash(cellKey.add(uint(877)))),
      mix(float(0.88), float(1.15), hash(cellKey.add(uint(907)))),
    )

    const shoreCluster = ssTSL(SEA_LEVEL + 18.0, SEA_LEVEL + 1.2, elev)
    const alpineCluster = ssTSL(130.0, 240.0, elev)
    const patchNoise = valueNoise3DTSL(nSphere.mul(38000.0), uSeed.add(941))
    const patchCluster = ssTSL(0.44, 0.8, patchNoise)
    const rockProb = clamp(
      float(0.14).add(shoreCluster.mul(0.42)).add(alpineCluster.mul(0.46)).add(patchCluster.mul(0.32)),
      0.0,
      0.92,
    )

    const baseScale = mix(float(0.52), float(1.95), rSize.mul(rSize)).mul(
      float(1.0).add(max(shoreCluster, alpineCluster).mul(0.42)),
    )

    const rockFrame = evalSphereTangentFrameTSL(nSphere)
    const rockUp = nSphere
    const rockEast = rockFrame.east
    const rockSouth = rockFrame.south

    // Strictly seated into the planet surface at (elev - 0.35 m) so ZERO rocks float or sit underwater
    const relCenter = relSea.add(rockUp.mul(elev.add(ROCK_SEAT_OFFSET_M)))
    const dist = max(float(0.5), length(relCenter))

    const distScale = float(1.0).sub(ssTSL(ROCK_FADE_START_M, ROCK_MAX_DIST_M, dist)).mul(uRockFade)
    const frustumPad = baseScale.mul(2.4).add(3.0)
    const inFrustum = buildFrustumCullTSL(relCenter, frustumPad)

    const keepRock = uRockFade
      .greaterThan(0.001)
      .and(elev.greaterThan(SEA_LEVEL + 0.45))
      .and(densRnd.lessThan(rockProb))
      .and(dist.lessThan(ROCK_MAX_DIST_M))
      .and(distScale.greaterThan(0.01))
      .and(inFrustum)

    const effScale = select(keepRock, baseScale.mul(distScale), float(0.0))
    const lp = vec3(
      positionGeometry.x.mul(sxRnd).mul(effScale),
      positionGeometry.y.mul(syRnd).mul(effScale),
      positionGeometry.z.mul(szRnd).mul(effScale),
    )

    // Rotate rock in local sphere tangent frame (yaw around local up + gentle pitch tilt)
    const cY = cos(yaw)
    const sY = sin(yaw)
    const cT = cos(tilt)
    const sT = sin(tilt)

    const ty = lp.y.mul(cT).sub(lp.z.mul(sT))
    const tz = lp.y.mul(sT).add(lp.z.mul(cT))
    const rx = lp.x.mul(cY).add(tz.mul(sY))
    const rz = tz.mul(cY).sub(lp.x.mul(sY))

    const worldOff = rockEast.mul(rx).add(rockUp.mul(ty)).add(rockSouth.mul(rz))
    const finalRelPos = select(keepRock, relCenter.add(worldOff), vec3(0.0, 0.0, 0.0))
    rockMat.positionNode = finalRelPos

    // Transform baked creased granite normal identically
    const ln = attribute('normal', 'vec3')
    const nTy = ln.y.mul(cT).sub(ln.z.mul(sT))
    const nTz = ln.y.mul(sT).add(ln.z.mul(cT))
    const nRx = ln.x.mul(cY).add(nTz.mul(sY))
    const nRz = nTz.mul(cY).sub(ln.x.mul(sY))
    const worldN = normalize(rockEast.mul(nRx).add(rockUp.mul(nTy)).add(rockSouth.mul(nRz)))

    const mossBiome = float(1.0)
      .sub(biome.desertMask)
      .mul(float(1.0).sub(biome.polarIce))
      .mul(float(1.0).sub(ssTSL(biome.effPeakStart.sub(85.0), biome.effPeakStart.sub(10.0), elev)))
      .mul(ssTSL(SEA_LEVEL + 4.0, SEA_LEVEL + 16.0, elev))
    const alpineSnow = max(
      biome.polarIce,
      ssTSL(biome.effPeakStart.sub(35.0), biome.effPeakStart.add(25.0), elev),
    )

    const wpExpr = u.camPos.add(finalRelPos)
    const vWp = varying(wpExpr)
    const vWorldN = varying(worldN)
    const vSurfUp = varying(rockUp).setInterpolation('flat', 'either')
    const vRockData = varying(attribute('color', 'vec3'))
    const vMeta = varying(vec4(dist, elev, mossBiome, alpineSnow))
    const vTint = varying(tint).setInterpolation('flat', 'either')

    rockMat.colorNode = Fn(() => {
      const nW = normalize(vWorldN)
      const upDot = clamp(dot(nW, vSurfUp), 0.0, 1.0)
      const ao = vRockData.x
      const mossMask = clamp(vRockData.y.mul(vMeta.z).mul(0.85), 0.0, 1.0)
      const grain = vRockData.z

      const graniteAlb = uRockCol.mul(grain).mul(vTint)
      const mossCol = isAlien ? vec3(0.14, 0.09, 0.24) : vec3(0.085, 0.165, 0.05)
      const mossyAlb = mix(graniteAlb, mossCol, mossMask).mul(ao)

      // Live snow dusting (weather snowAccum + permanent alpine/polar snowpack)
      const snowW = clamp(
        ssTSL(0.32, 0.78, upDot).mul(max(uSnowAccum.mul(0.92), vMeta.w.mul(0.88))),
        0.0,
        1.0,
      )
      const wetDarken = mix(float(1.0), float(0.62), uWetness.mul(float(1.0).sub(snowW)))
      const surfAlb = mix(mossyAlb.mul(wetDarken), uPeakCol, snowW)

      // Unified spherical sun + sky + bounce GI + wet granite sheen
      const nl = max(float(0.0), dot(nW, uLightDir))
      const back = max(float(0.0), dot(nW, uLightDir).negate()).mul(0.22)
      const upHemi = clamp(dot(nW, vSurfUp).mul(0.5).add(0.5), 0.0, 1.0)
      const skyGI = mix(uGroundCol.mul(1.14), uSkyCol.mul(1.12), upHemi)
      const bounceGI = uBounceCol.mul(float(1.0).sub(upHemi)).mul(0.85)
      const directL = uSunCol.mul(nl.mul(0.88).add(0.08).add(back))
      const totalL = skyGI.add(bounceGI).add(directL)

      const viewFromFrag = normalize(u.camPos.sub(vWp))
      const halfV = normalize(uLightDir.add(viewFromFrag))
      const ndh = max(float(0.0), dot(nW, halfV))
      const ndh2 = ndh.mul(ndh)
      const ndh8 = ndh2.mul(ndh2).mul(ndh2).mul(ndh2)
      const wetSpec = uSunCol.mul(ndh8.mul(ndh8)).mul(uWetness.mul(0.28).add(snowW.mul(0.12)))

      const lit = surfAlb.mul(totalL).mul(0.31831).add(wetSpec)
      const finalCol = applyAerial(lit, vWp, vMeta.x)
      const tierCol = vec3(0.92, 0.45, 0.24)
      return vec4(mix(finalCol, tierCol, uShowTiers.mul(0.75)), 1.0)
    })()

    if (u.reflectClipY) {
      rockMat.maskNode = vMeta.y.greaterThanEqual(u.reflectClipY)
    }
  }

  const rockMesh = new T.InstancedMesh(rockGeo, rockMat, ROCK_INSTANCE_COUNT)
  rockMesh.name = 'GlobalSurfaceRocks'
  rockMesh.frustumCulled = false
  rockMesh.visible = true

  // ── Scene Group & Anchor Lifecycle State ─────────────────────────────────
  const group = new T.Group()
  group.name = 'GlobalForestSystem'
  group.frustumCulled = false
  group.add(nearForestMesh, macroCanopyMesh, rockMesh)

  let userVisible = true
  let hasAnchor = false
  let curAnchor = initFrame
  const _fwd = new T.Vector3(0, 0, -1)
  const _right = new T.Vector3(1, 0, 0)
  const _up = new T.Vector3(0, 1, 0)

  const stats = {
    nearCount: NEAR_INSTANCE_COUNT,
    macroCount: MACRO_INSTANCE_COUNT,
    rockCount: ROCK_INSTANCE_COUNT,
    totalInstances: NEAR_INSTANCE_COUNT + MACRO_INSTANCE_COUNT + ROCK_INSTANCE_COUNT,
    activeDrawCalls: 0,
    nearFade: 0,
    macroFade: 1,
    rockFade: 1,
    reanchorCount: 0,
    anchorDistM: 0,
    camAlt: 0,
    heroDist: 0,
    visible: true,
  }

  function applyAnchorToUniforms(frame) {
    uAnchorN.value.set(frame.anchorN.x, frame.anchorN.y, frame.anchorN.z)
    uAnchorEast.value.set(frame.east.x, frame.east.y, frame.east.z)
    uAnchorSouth.value.set(frame.south.x, frame.south.y, frame.south.z)
    uAnchorHash.value = frame.anchorHash
  }

  function updateVisibilityFlags() {
    const orbitCulled = stats.camAlt > MAX_VISIBLE_ALT_M
    const active = userVisible && !orbitCulled
    group.visible = active
    nearForestMesh.visible = active && stats.nearFade > 1e-4
    macroCanopyMesh.visible = active && stats.macroFade > 1e-4
    rockMesh.visible = active && stats.rockFade > 1e-4
    stats.activeDrawCalls =
      (nearForestMesh.visible ? 1 : 0) + (macroCanopyMesh.visible ? 1 : 0) + (rockMesh.visible ? 1 : 0)
    stats.visible = group.visible
  }

  function update(camera, camAltArg, heroDistArg) {
    const [camX, camY, camZ] = unpackVec3JS(camera)
    const rx = camX
    const ry = camY + R_PLANET
    const rz = camZ
    const rMag = Math.hypot(rx, ry, rz) || R_PLANET
    const nCam = { x: rx / rMag, y: ry / rMag, z: rz / rMag }

    const camAlt = Number.isFinite(camAltArg) ? camAltArg : rMag - R_PLANET
    let heroDist = heroDistArg
    if (!Number.isFinite(heroDist)) {
      const chordPole = Math.hypot(nCam.x, nCam.y - 1.0, nCam.z)
      heroDist = 2.0 * R_PLANET * Math.asin(Math.min(1.0, chordPole * 0.5))
    }

    stats.camAlt = camAlt
    stats.heroDist = heroDist

    // Zero GPU cost above 32 km (LEO / Orbit)
    if (camAlt > MAX_VISIBLE_ALT_M) {
      stats.nearFade = 0.0
      stats.macroFade = 0.0
      stats.rockFade = 0.0
      uGlobalNearFade.value = 0.0
      uMacroCanopyFade.value = 0.0
      uRockFade.value = 0.0
      updateVisibilityFlags()
      return stats
    }

    // Re-anchor cleanly on first update or whenever camera moves > 120 km from current anchor
    const distFromAnchor = hasAnchor ? computeAnchorDistanceJS(curAnchor.anchorN, nCam, { isNormal: true }) : Infinity
    if (!hasAnchor || distFromAnchor > REANCHOR_DIST_M) {
      curAnchor = computeAnchorFrameJS(nCam, { isNormal: true })
      applyAnchorToUniforms(curAnchor)
      hasAnchor = true
      stats.reanchorCount++
      stats.anchorDistM = 0.0
    } else {
      stats.anchorDistM = distFromAnchor
    }

    // Camera-relative group placement (paired with highpModelViewMatrix -> sub-mm precision everywhere on Earth!)
    group.position.set(camX, camY, camZ)

    // Decompose (camPos - anchorWorld) in exact Float64 into the fixed anchor tangent basis
    const vcx = camX - curAnchor.anchorWorld.x
    const vcy = camY - curAnchor.anchorWorld.y
    const vcz = camZ - curAnchor.anchorWorld.z

    const camE = vcx * curAnchor.east.x + vcy * curAnchor.east.y + vcz * curAnchor.east.z
    const camS = vcx * curAnchor.south.x + vcy * curAnchor.south.y + vcz * curAnchor.south.z
    const camU = vcx * curAnchor.anchorN.x + vcy * curAnchor.anchorN.y + vcz * curAnchor.anchorN.z
    uCamAnchorUp.value = camU

    // Extract camera basis & frustum half-tangents (when a Three.js Camera is supplied)
    let lookE = 0.0
    let lookS = 0.0
    if (camera && typeof camera.getWorldDirection === 'function' && camera.matrixWorld) {
      camera.getWorldDirection(_fwd)
      _right.setFromMatrixColumn(camera.matrixWorld, 0).normalize()
      _up.setFromMatrixColumn(camera.matrixWorld, 1).normalize()
      uCamForward.value.copy(_fwd)
      uCamRight.value.copy(_right)
      uCamUp.value.copy(_up)
      const fovRad = ((camera.fov ?? 60) * Math.PI) / 180.0
      const aspect = Math.max(0.5, camera.aspect ?? 1.6)
      const tanHalfY = Math.tan(fovRad * 0.5) * 1.15
      const tanHalfX = tanHalfY * aspect
      uFrustumTanHalf.value.set(tanHalfX, tanHalfY)

      // Bias the 4 km near forest window slightly ahead of camera look direction (still snapped to integer cells!)
      const fE = _fwd.x * curAnchor.east.x + _fwd.y * curAnchor.east.y + _fwd.z * curAnchor.east.z
      const fS = _fwd.x * curAnchor.south.x + _fwd.y * curAnchor.south.y + _fwd.z * curAnchor.south.z
      const fLen = Math.hypot(fE, fS)
      if (fLen > 0.1) {
        lookE = (fE / fLen) * 320.0
        lookS = (fS / fLen) * 320.0
      }
    } else {
      // Wide fallback frustum when plain Vector3 position is supplied in headless tests
      uFrustumTanHalf.value.set(2.5, 2.5)
    }

    // Snap integer toroidal origins (cell 0 centered at anchor) + Float64 sub-cell deltas so ZERO trees/rocks swim
    const nearIx = Math.floor((camE + lookE) / NEAR_CELL_STEP + 0.5)
    const nearIz = Math.floor((camS + lookS) / NEAR_CELL_STEP + 0.5)
    uNearOrigin.value.set(nearIx, nearIz)
    uNearDelta.value.set(nearIx * NEAR_CELL_STEP - camE, nearIz * NEAR_CELL_STEP - camS)

    const macroIx = Math.floor(camE / MACRO_CELL_STEP + 0.5)
    const macroIz = Math.floor(camS / MACRO_CELL_STEP + 0.5)
    uMacroOrigin.value.set(macroIx, macroIz)
    uMacroDelta.value.set(macroIx * MACRO_CELL_STEP - camE, macroIz * MACRO_CELL_STEP - camS)

    const rockIx = Math.floor(camE / ROCK_CELL_STEP + 0.5)
    const rockIz = Math.floor(camS / ROCK_CELL_STEP + 0.5)
    uRockOrigin.value.set(rockIx, rockIz)
    uRockDelta.value.set(rockIx * ROCK_CELL_STEP - camE, rockIz * ROCK_CELL_STEP - camS)

    // Smooth altitude & Hero-valley handoff fade curves
    const nearHeroRamp = ssJS(NEAR_HERO_FADE_IN_M, NEAR_HERO_FADE_OUT_M, heroDist)
    const nearAltFade = 1.0 - ssJS(NEAR_ALT_FADE_START_M, NEAR_ALT_FADE_END_M, camAlt)
    const nearFade = nearHeroRamp * nearAltFade

    const macroFade = 1.0 - ssJS(MACRO_ALT_FADE_START_M, MACRO_ALT_FADE_END_M, camAlt)
    const rockFade = 1.0 - ssJS(ROCK_ALT_FADE_START_M, ROCK_ALT_FADE_END_M, camAlt)

    stats.nearFade = nearFade
    stats.macroFade = macroFade
    stats.rockFade = rockFade

    uGlobalNearFade.value = nearFade
    uMacroCanopyFade.value = macroFade
    uRockFade.value = rockFade

    updateVisibilityFlags()
    return stats
  }

  function setVisible(v) {
    userVisible = Boolean(v)
    updateVisibilityFlags()
  }

  function dispose() {
    nearGeo.dispose()
    nearMat.dispose()
    macroGeo.dispose()
    macroMat.dispose()
    rockGeo.dispose()
    rockMat.dispose()
  }

  return {
    group,
    nearForestMesh,
    macroCanopyMesh,
    rockMesh,
    update,
    setVisible,
    stats,
    dispose,
    uniforms: {
      uAnchorN,
      uAnchorEast,
      uAnchorSouth,
      uAnchorHash,
      uGlobalNearFade,
      uMacroCanopyFade,
      uRockFade,
      uNearOrigin,
      uMacroOrigin,
      uRockOrigin,
    },
  }
}
