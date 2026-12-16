/*! Sierra water optics, lake swell, shoaling and surface atlas adapted from
Sierra Water by Rehan — https://patch.gg/rehan/sierra-water
Modified for the ProcThreeTree million-tree showcase: ported from GLSL/WebGL to
three.js TSL/WebGPU, re-expressed for a planet-scale procedural world and
composited as a two-pass spectral overlay. See SIERRA-WATER-NOTICE.md.

MIT License

Copyright (c) 2026 Rehan and Sierra Water contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

// Sierra water for the million-tree showcase.
//
// The near-hero water clipmap is drawn twice when this style is active:
//   1. A multiply pass scales the already rendered lakebed/seabed by the
//      Sierra spectral transmittance (true per-channel RGB extinction).
//   2. A premultiplied pass adds the water-column veil, Fresnel reflection,
//      sun glint and foam, with the aerial haze composited exactly.
// Both use only standard blend factors on the renderer's linear HDR target.

import * as T from 'three/webgpu'
import {
  Fn,
  abs,
  clamp,
  cos,
  dot,
  float,
  fract,
  max,
  min,
  mix,
  normalize,
  reflect,
  select,
  sin,
  sqrt,
  tanh,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'

export const SIERRA_SOURCE_URL = 'https://patch.gg/rehan/sierra-water'

// ── 1. Sierra optical coefficients (lake-optics.js) ─────────────────────────
// Measured spectral absorption reduced to linear RGB along 1–6 m paths (m⁻¹).
export const SIERRA_ABSORPTION = Object.freeze([0.298, 0.058, 0.044])
export const SIERRA_BEAM_LOSS = 0.22
export const SIERRA_DIFFUSE_LOSS = 0.03
// Diffuse upwelling flux returned by the water-air interface (bed return fit).
export const SIERRA_RETURN_FIT = Object.freeze([0.47459, 5.8254, 2.6168, 29.6214])
export const WATER_IOR = 1.333
// Normal-incidence Fresnel reflectance of an air-water interface.
export const WATER_F0 = ((WATER_IOR - 1) / (WATER_IOR + 1)) ** 2

// Additions for the veil (not part of the Sierra reference): molecular water
// backscatter per RGB band and the particle backscatter ratio of the Sierra
// beam loss. Used in Gordon's irradiance reflectance R = 0.33 bb / (a + bb).
export const WATER_BACKSCATTER = Object.freeze([0.0004, 0.001, 0.0024])
export const PARTICLE_BACKSCATTER_RATIO = 0.019
export const NOMINAL_BED_ALBEDO = 0.24

export const SIERRA_DEFAULTS = Object.freeze({ clarity: 1.0, ripple: 1.0, current: 1.0 })
export const SIERRA_LIMITS = Object.freeze({
  clarity: Object.freeze([0.4, 1.6]),
  ripple: Object.freeze([0.0, 1.5]),
  current: Object.freeze([0.25, 2.0]),
})
export const WATER_STYLES = Object.freeze(['classic', 'sierra'])

const TAU = Math.PI * 2
const GRAVITY = 9.81
// Kinematic surface tension of clean water, m³/s².
const SURFACE_TENSION = 7.28e-5
// Atlas scroll velocities are integers per CLOCK_PERIOD, so the wrapped clock never jumps.
export const SIERRA_CLOCK_PERIOD = 1000

const clampJS = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const smoothJS = (e0, e1, x) => {
  const t = clampJS((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

/**
 * Sierra `lakeOpticalDepth`: absorption over the view and solar paths, beam loss
 * over the view path and diffuse loss over the vertical drop. `clarity` divides the
 * optical depth (1 = reference water, 0.4–1.6 matches Sierra's 40–160 % range).
 * `turbidity` scales the beam loss for suspended sediment.
 */
export function sierraOpticalDepth(path, incoming, drop, clarity = 1, turbidity = 1) {
  const c = Math.max(0.05, clarity)
  return SIERRA_ABSORPTION.map(
    (a) =>
      (a * (path + incoming) + SIERRA_BEAM_LOSS * turbidity * path + SIERRA_DIFFUSE_LOSS * drop) / c,
  )
}

export function sierraTransmittance(path, incoming, drop, clarity = 1, turbidity = 1) {
  return sierraOpticalDepth(path, incoming, drop, clarity, turbidity).map((tau) => Math.exp(-tau))
}

/**
 * Sierra `refractedSun`: a collimated ray bent at the lake surface. `w` keeps the
 * cosine ratio so sloping beds can use their own normals for shading.
 */
export function refractedSun(light) {
  const n = WATER_IOR
  const y = Math.sqrt(1 - (1 - light.y * light.y) / (n * n))
  return { x: light.x / n, y, z: light.z / n, w: light.y / y }
}

/** Cosine of the refracted angle for a ray meeting the surface at cosine `cosIncident`. */
export function refractedCosine(cosIncident) {
  const c = clampJS(cosIncident, 0, 1)
  return Math.sqrt(1 - (1 - c * c) / (WATER_IOR * WATER_IOR))
}

/**
 * Sierra `bedReturnGLSL`: fraction of diffuse upwelling flux returned to the bed by the
 * water-air interface, summed over successive reflections. Returns an RGB gain.
 */
export function sierraBedReturn(
  depth,
  { albedo = NOMINAL_BED_ALBEDO, turbidity = 1, clarity = 1 } = {},
) {
  const [r, a, b, c] = SIERRA_RETURN_FIT
  const weight = smoothJS(0.04, 0.28, depth)
  return SIERRA_ABSORPTION.map((abs) => {
    const tau = (Math.max(0, depth) * turbidity * (abs + SIERRA_DIFFUSE_LOSS)) / Math.max(0.05, clarity)
    const poly = 1 + tau * (a + tau * (b + c * tau))
    return poly / (poly - r * weight * Math.min(albedo, 0.81))
  })
}

/** Schlick Fresnel reflectance for an air-water interface. */
export function waterFresnel(cosTheta) {
  const m = 1 - clampJS(cosTheta, 0, 1)
  const m2 = m * m
  return WATER_F0 + (1 - WATER_F0) * m2 * m2 * m
}

/**
 * Infinitely deep water irradiance reflectance per RGB band (Gordon's approximation)
 * from the Sierra absorption and the backscattered share of its beam loss.
 */
export function sierraDeepReflectance(clarity = 1, turbidity = 1) {
  const c = Math.max(0.05, clarity)
  const bbp = (PARTICLE_BACKSCATTER_RATIO * SIERRA_BEAM_LOSS * turbidity) / c
  return SIERRA_ABSORPTION.map((a, i) => {
    const bb = bbp + WATER_BACKSCATTER[i]
    return (0.33 * bb) / (a + bb)
  })
}

// ── 2. Waves: dispersion, Sierra lake swell and shoaling ───────────────────

/** Deep-water gravity–capillary dispersion ω(k) in rad/s. */
export function gravityCapillaryOmega(k) {
  return Math.sqrt(GRAVITY * k + SURFACE_TENSION * k * k * k)
}

/**
 * Sierra `lakeModes`: four incommensurate gravity waves across the main fetch.
 * [kx, kz] in rad/m along (wind, cross-wind), amplitude a in metres, phase f in radians.
 */
export const SIERRA_LAKE_MODES = Object.freeze(
  [
    [0.96, -0.36, 0.01904, 0.35],
    [1.15, -0.09, 0.0168, 2.48],
    [0.81, 0.31, 0.0224, 3.11],
    [1.27, 0.55, 0.01344, 5.8],
  ].map(([x, z, a, f]) => {
    const k = Math.hypot(x, z)
    return Object.freeze({ x, z, a, f, k, omega: gravityCapillaryOmega(k) })
  }),
)
export const SIERRA_MEAN_K = SIERRA_LAKE_MODES.reduce((s, m) => s + m.k, 0) / SIERRA_LAKE_MODES.length
// Equivalent deep-water path over which the shoaling delay acts. Sierra solves an
// eikonal delay map for its fixed valley; a procedural planet uses this local estimate.
export const SIERRA_SHOAL_DELAY = 6.0
export const SIERRA_MAX_INDEX = 1.48

/** Rotate the Sierra modes so their fetch follows the scene wind direction. */
export function rotateLakeModes(windDir = { x: 1, z: 0 }) {
  const len = Math.hypot(windDir.x, windDir.z) || 1
  const wx = windDir.x / len
  const wz = windDir.z / len
  // Along-wind axis (wx, wz), cross-wind axis (-wz, wx).
  return SIERRA_LAKE_MODES.map((m) => ({
    kx: m.x * wx - m.z * wz,
    kz: m.x * wz + m.z * wx,
    a: m.a,
    f: m.f,
    k: m.k,
    omega: m.omega,
  }))
}

/** Per-mode phases ω t wrapped to [0, 2π), as Sierra keeps GPU time bounded. */
export function lakePhases(time, out = new Float32Array(4)) {
  const t = Math.max(0, Number.isFinite(time) ? time : 0)
  for (let i = 0; i < 4; i++) out[i] = (t * SIERRA_LAKE_MODES[i].omega) % TAU
  return out
}

/**
 * Sierra `fixedFrequency` (shoal.js): Airy waves entering shallow water hold frequency
 * fixed. Solves k tanh(kh) = k0 and returns the shoaling amplitude gain.
 */
export function fixedFrequency(h, reference = SIERRA_MEAN_K) {
  if (!(h > 0)) throw new RangeError('Depth must be positive')
  if (h > 16) return { k: reference, gain: 1 }
  let k = Math.sqrt(reference * reference + reference / h)
  for (let i = 0; i < 5; i++) {
    const t = Math.tanh(k * h)
    k -= (k * t - reference) / (t + k * h * (1 - t * t))
  }
  const t = Math.tanh(k * h)
  return { k, gain: 1 / Math.sqrt(t + k * h * (1 - t * t)) }
}

/**
 * Closed-form shoaling index used on the GPU (Eckart): n = k/k0 ≈ 1/sqrt(tanh(k0 h)),
 * capped at Sierra's 1.48 to prevent unbounded steepening at the waterline.
 * Returns the index, its depth derivative and the Sierra amplitude gain with the
 * waterline taper (.34 + .66 smooth(.05, .35, h)).
 */
export function shoalingIndex(h, k0 = SIERRA_MEAN_K) {
  const depth = Math.max(0.18, h)
  const t0 = Math.tanh(Math.min(k0 * depth, 8))
  const raw = 1 / Math.sqrt(Math.max(t0, 1e-3))
  const n = Math.min(raw, SIERRA_MAX_INDEX)
  const dn = raw < SIERRA_MAX_INDEX && h > 0.18 ? -0.5 * raw * raw * raw * k0 * (1 - t0 * t0) : 0
  const kh = k0 * n * depth
  const t = Math.tanh(Math.min(kh, 8))
  const g = Math.min(1 / Math.sqrt(t + kh * (1 - t * t)), 2.2)
  const gain = g * (0.34 + 0.66 * smoothJS(0.05, 0.35, h))
  return { n, dn, gain }
}

/**
 * JS twin of the GPU lake swell: the four Sierra modes with the local shoaling delay
 * and gain. `gradH` is the horizontal gradient of water depth. Returns height (m)
 * and surface slope.
 */
export function sierraLakeSwellJS(
  x,
  z,
  time,
  depth,
  { windDir, gradH = { x: 0, z: 0 }, amplitude = 1 } = {},
) {
  const modes = rotateLakeModes(windDir)
  const phases = lakePhases(time)
  const { n, dn, gain } = shoalingIndex(depth)
  const weight = smoothJS(0.01, 0.36, depth)
  const delay = (n - 1) * weight * SIERRA_SHOAL_DELAY
  const dDelay = dn * weight * SIERRA_SHOAL_DELAY
  let h = 0
  let sx = 0
  let sz = 0
  for (let i = 0; i < 4; i++) {
    const m = modes[i]
    const ph = m.kx * x + m.kz * z + m.f - phases[i] + m.k * delay
    const a = m.a * gain * amplitude
    h += a * Math.cos(ph)
    const s = Math.sin(ph)
    sx -= a * s * (m.kx + m.k * dDelay * gradH.x)
    sz -= a * s * (m.kz + m.k * dDelay * gradH.z)
  }
  return { h, sx, sz }
}

// ── 3. Sierra surface atlas (water.js `surfaceAtlas`) ──────────────────────
// One periodic 256² tile: R,G = two wave slopes, B = intensity field, A = distance
// to the nearest bubble edge. Built once so every octave mips cleanly.

export const SIERRA_ATLAS_SIZE = 256

export function buildSierraSurfaceAtlasData() {
  const n = SIERRA_ATLAS_SIZE
  const m = n - 1
  const size = n * n
  let seed = 0x719cada
  function rng() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const randomTable = () => Float32Array.from({ length: size }, rng)
  const random = randomTable()
  function tile(x, y, cells, offset) {
    x *= cells
    y *= cells
    const i = Math.floor(x)
    const j = Math.floor(y)
    const wrap = cells - 1
    const a = (i & wrap) + offset
    const b = ((i + 1) & wrap) + offset
    const c = (j & wrap) * n
    const d = ((j + 1) & wrap) * n
    x -= i
    y -= j
    x *= x * (3 - 2 * x)
    y *= y * (3 - 2 * y)
    return (
      (random[c + a] * (1 - x) + random[c + b] * x) * (1 - y) +
      (random[d + a] * (1 - x) + random[d + b] * x) * y
    )
  }
  const foamX = randomTable()
  const foamY = randomTable()
  function edge(x, y) {
    x *= 16
    y *= 16
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    let d1 = 10
    let d2 = 10
    for (let j = iy - 1; j <= iy + 1; j++) {
      for (let i = ix - 1; i <= ix + 1; i++) {
        const p = (i & 15) + (j & 15) * 16
        const dx = i + foamX[p] - x
        const dy = j + foamY[p] - y
        const d = dx * dx + dy * dy
        d2 = Math.min(d2, Math.max(d1, d))
        d1 = Math.min(d1, d)
      }
    }
    return Math.sqrt(d2) - Math.sqrt(d1)
  }
  const data = new Uint8Array(size * 4)
  const height = new Float32Array(size)
  const packed = (x) => Math.min(255, Math.max(0, Math.round(255 * x)))
  for (let i = 0; i < size; i++) {
    const u = (i & m) / n
    const v = (i >> 8) / n
    const x = u + 0.066 * tile(u, v, 8, 0) + 0.012 * tile(u, v, 16, 16)
    const y = v + 0.065 * tile(u, v, 8, 32) + 0.012 * tile(u, v, 16, 48)
    const a = tile(x, y, 4, 60)
    const b = tile(x, y, 8, 64)
    const c = tile(x, y, 16, 72)
    const d = tile(x, y, 32, 88)
    const e = tile(x, y, 64, 120)
    height[i] = 0.43 * b + 0.33 * c + 0.17 * d + 0.07 * e
    data[4 * i + 2] = packed(a * 0.41 + b * 0.29 + c * 0.19 + d * 0.18 + e * 0.13 - 0.1)
    data[4 * i + 3] = packed(edge(x, y) * 1.64)
  }
  for (let i = 0; i < size; i++) {
    const row = i & ~m
    const dx = height[row + ((i + 1) & m)] - height[row + ((i - 1) & m)]
    const dz = height[(i + n) & (size - 1)] - height[(i - n) & (size - 1)]
    data[4 * i] = packed(0.5 - dx * 3.6)
    data[4 * i + 1] = packed(0.5 - dz * 3.6)
  }
  return data
}

let cachedAtlas = null
/** Session-cached mipmapped repeat texture of the Sierra surface atlas (~20 ms to build). */
export function getSierraSurfaceAtlas() {
  if (cachedAtlas) return cachedAtlas
  const tex = new T.DataTexture(buildSierraSurfaceAtlasData(), SIERRA_ATLAS_SIZE, SIERRA_ATLAS_SIZE)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 8
  tex.needsUpdate = true
  cachedAtlas = tex
  return tex
}

// Atlas slopes are packed as 0.5 - 3.6 dh. These gains bring the wind ripple field
// to an RMS slope of ~0.06 at 100 % ripples (calm-to-light breeze on a mountain lake).
export const SIERRA_RIPPLE_GAIN = 0.68
export const SIERRA_STREAM_GAIN = 0.85
// Caustic network: q = (1 - 3 |b1 - b2|)⁴ over two atlas intensity taps. Its mean over
// independent atlas samples normalises the focus modulation to preserve bed irradiance.
export const SIERRA_CAUSTIC_MEAN = 0.249

/** JS twin of the caustic focus pattern from two atlas intensity samples in [0, 1]. */
export function sierraCausticPatternJS(b1, b2) {
  const ridge = clampJS(1 - 3 * Math.abs(b1 - b2), 0, 1)
  const r2 = ridge * ridge
  return r2 * r2
}

// ── 4. Settings, URL persistence and uniforms ─────────────────────────────

const toNumber = (v, fallback) => {
  if (v == null || v === '') return fallback
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

/** Clamp and default Sierra settings: { style, clarity, ripple, current }. */
export function normalizeSierraSettings(raw = {}) {
  const style = WATER_STYLES.includes(raw.style) ? raw.style : 'classic'
  const pick = (key) => clampJS(toNumber(raw[key], SIERRA_DEFAULTS[key]), ...SIERRA_LIMITS[key])
  return { style, clarity: pick('clarity'), ripple: pick('ripple'), current: pick('current') }
}

export const SIERRA_QUERY_KEYS = Object.freeze({
  style: 'waterStyle',
  clarity: 'waterClarity',
  ripple: 'waterRipples',
  current: 'waterCurrent',
})

/** Read Sierra settings from URLSearchParams (missing or invalid values use defaults). */
export function parseSierraParams(params) {
  const get = (k) => (params && typeof params.get === 'function' ? params.get(k) : null)
  return normalizeSierraSettings({
    style: get(SIERRA_QUERY_KEYS.style),
    clarity: get(SIERRA_QUERY_KEYS.clarity),
    ripple: get(SIERRA_QUERY_KEYS.ripple),
    current: get(SIERRA_QUERY_KEYS.current),
  })
}

/**
 * Write Sierra settings into URLSearchParams in place. Defaults are removed, so the
 * original showcase URL is restored when Classic water and default tuning are selected.
 */
export function writeSierraParams(params, settings) {
  const s = normalizeSierraSettings(settings)
  const setOrDelete = (key, value, isDefault) =>
    isDefault ? params.delete(key) : params.set(key, value)
  setOrDelete(SIERRA_QUERY_KEYS.style, s.style, s.style === 'classic')
  for (const k of ['clarity', 'ripple', 'current']) {
    setOrDelete(
      SIERRA_QUERY_KEYS[k],
      String(+s[k].toFixed(2)),
      Math.abs(s[k] - SIERRA_DEFAULTS[k]) < 1e-6,
    )
  }
  return params
}

/**
 * Effective ripple wind: the Sierra ripple setting scaled by the showcase wind
 * toggle and slider, so the global Wind control also calms or roughens the water.
 */
export function effectiveRippleWind(ripple, windOn = true, windSpeed = 1) {
  return windOn ? Math.max(0, ripple) * Math.max(0, windSpeed) : 0
}

/**
 * Shader uniforms. `ripple` is the effective ripple wind (see `effectiveRippleWind`),
 * so it may exceed the user slider range when the showcase wind speed is above 1×.
 */
export function createSierraUniforms({ clarity, ripple, current } = SIERRA_DEFAULTS) {
  const s = normalizeSierraSettings({ clarity, current })
  return {
    sierraClarity: uniform(s.clarity),
    sierraRipple: uniform(Math.max(0, toNumber(ripple, SIERRA_DEFAULTS.ripple))),
    sierraCurrent: uniform(s.current),
    sierraClock: uniform(0),
    sierraLakePhase: uniform(new T.Vector4()),
  }
}

/** Push the current showcase state into existing Sierra uniforms. */
export function applySierraState(u, state) {
  if (!u?.sierraClarity) return
  const s = normalizeSierraSettings({
    clarity: state.sierraClarity,
    ripple: state.sierraRipple,
    current: state.sierraCurrent,
  })
  u.sierraClarity.value = s.clarity
  u.sierraRipple.value = effectiveRippleWind(s.ripple, state.wind, state.windSpeed)
  u.sierraCurrent.value = s.current
}

/** Per-frame Sierra clock: wrapped atlas clock and bounded lake mode phases. */
export function updateSierraClock(u, timeSeconds) {
  if (!u?.sierraClock) return
  const t = Math.max(0, Number.isFinite(timeSeconds) ? timeSeconds : 0)
  u.sierraClock.value = t % SIERRA_CLOCK_PERIOD
  const p = lakePhases(t)
  u.sierraLakePhase.value.set(p[0], p[1], p[2], p[3])
}

// ── 5. TSL passes ─────────────────────────────────────────────────────────

const INV_PI = 1 / Math.PI

const ss = (e0, e1, x) => {
  const t = clamp(
    float(x)
      .sub(e0)
      .div(e1 - e0),
    0.0,
    1.0,
  )
  return t.mul(t).mul(float(3).sub(t.mul(2)))
}

const schlickTSL = (cosTheta) => {
  const m = float(1).sub(clamp(cosTheta, 0.0, 1.0))
  const m2 = m.mul(m)
  return float(WATER_F0).add(float(1 - WATER_F0).mul(m2.mul(m2).mul(m)))
}

/**
 * Creates the two Sierra materials for one water clipmap tier. They reuse the tier's
 * vertex position and varyings so they cover exactly the same surface.
 *
 * Required `ctx` fields: `u` (showcase uniforms incl. Sierra uniforms), `positionNode`,
 * `vWp`, `vBedY`, `vGerstN`, `vGerstFoam`, `sampleWorldMap`, `sampleWorldWater`,
 * `sampleWorldFlow`, `heroBlendWeight`, `softClampHeroCoord`, `cloudShadowAt`,
 * `evalSkyReflect`, `applyAerial`, `reflectTexture`.
 * Optional: `makeMask` (returns a fresh mask node), `rainRipples`, `reflectSize`,
 * `seaLevel`, `heightBias`, `windDir`, `atlas`.
 */
export function createSierraWaterPasses(ctx) {
  const {
    u,
    positionNode,
    makeMask = null,
    vWp,
    vBedY,
    vGerstN,
    vGerstFoam,
    sampleWorldMap,
    sampleWorldWater,
    sampleWorldFlow,
    heroBlendWeight,
    softClampHeroCoord,
    cloudShadowAt,
    evalSkyReflect,
    applyAerial,
    rainRipples = null,
    reflectTexture,
    reflectSize = [384, 216],
    seaLevel = 0,
    heightBias = 0,
    windDir = { x: 1, z: 0 },
    atlas = getSierraSurfaceAtlas(),
  } = ctx

  const wLen = Math.hypot(windDir.x, windDir.z) || 1
  const WD = [windDir.x / wLen, windDir.z / wLen]
  const PD = [-WD[1], WD[0]]
  const modes = rotateLakeModes({ x: WD[0], z: WD[1] })
  const KX = vec4(...modes.map((m) => m.kx))
  const KZ = vec4(...modes.map((m) => m.kz))
  const KM = vec4(...modes.map((m) => m.k))
  const AMP = vec4(...modes.map((m) => m.a))
  const PH0 = vec4(...modes.map((m) => m.f))
  const ABS = vec3(...SIERRA_ABSORPTION)
  const ABS_DIFF = vec3(...SIERRA_ABSORPTION.map((a) => a + SIERRA_DIFFUSE_LOSS))
  const BW = vec3(...WATER_BACKSCATTER)
  const [FIT_R, FIT_A, FIT_B, FIT_C] = SIERRA_RETURN_FIT
  const CAUSTIC_NORM = 1 / SIERRA_CAUSTIC_MEAN
  const INV_N2 = 1 / (WATER_IOR * WATER_IOR)
  const tap = (uvNode) => texture(atlas, uvNode)

  // Water classification and depth: the same rules as the classic clipmap shader.
  const waterColumn = () => {
    const wx = vWp.x
    const wz = vWp.z
    const rF = vec2(wx, wz).length()
    const wHero = heroBlendWeight(rF)
    const cx = softClampHeroCoord(wx)
    const cz = softClampHeroCoord(wz)
    const wm = sampleWorldMap(cx, cz)
    const ww = sampleWorldWater(cx, cz)
    const fl = sampleWorldFlow(cx, cz)
    const rawHeroBed = wm.r.add(heightBias)
    const heroBed = select(
      rawHeroBed.greaterThan(seaLevel),
      float(seaLevel).add(rawHeroBed.sub(seaLevel).mul(u.mtnScale)),
      rawHeroBed,
    )
    const bedY = mix(vBedY, heroBed, wHero)
    const flux = wm.b.mul(wHero)
    const effSea = float(seaLevel).add(u.seaLevelOffset)
    const isStream = ss(0.04, 0.22, flux)
    const isOcean = ss(1.2, -0.4, bedY.sub(u.seaLevelOffset)).mul(float(1).sub(isStream))
    const isLake = float(1).sub(max(isOcean, isStream))
    const riverLift = isStream.mul(ss(0.08, 0.28, ww.g)).mul(0.14)
    const surfY = mix(max(effSea, ww.r.add(heightBias).add(riverLift)), effSea, isOcean)
    const wet = select(ww.g.greaterThan(0.06).or(isOcean.greaterThan(0.1)), float(1), float(0))
    const depth = max(float(0), surfY.sub(bedY)).mul(wet)
    // Terrain normal (xz) gives the depth gradient; BA is the smoothed flow direction.
    const tnx = fl.r.mul(2).sub(1)
    const tnz = fl.g.mul(2).sub(1)
    const tny = sqrt(max(float(0.05), float(1).sub(tnx.mul(tnx)).sub(tnz.mul(tnz))))
    const gradH = vec2(tnx, tnz).div(tny)
    const slopeMag = vec2(tnx, tnz).length()
    const flowDir = normalize(vec2(fl.b.mul(2).sub(1), fl.a.mul(2).sub(1)).add(vec2(0.001, 0.001)))
    return { wx, wz, rF, wHero, flux, isStream, isOcean, isLake, depth, gradH, slopeMag, flowDir }
  }

  const rippleWind = () => max(u.sierraRipple, float(0.0))

  // Suspended sediment: rivers, rain runoff and wave-stirred shallows lower clarity.
  const turbidityAt = (col, wind) =>
    float(1)
      .add(col.isStream.mul(ss(0.25, 1.1, col.flux)).mul(0.9))
      .add(clamp(float(u.rainAmount ?? 0), 0.0, 1.0).mul(0.6))
      .add(
        float(1)
          .sub(ss(0.2, 1.4, col.depth))
          .mul(min(wind, float(1.5)))
          .mul(0.35),
      )

  // Coverage (bank fade, clipmap dissolve) and the spectral weight. Beyond ~1.8 km the
  // planet surface draws its own water instead of the lakebed, so the multiply pass
  // hands off to a plain alpha overlay there, using the planet shader's own blend.
  const coverageAt = (col, dist) => {
    const radialFade = float(1).sub(ss(2500.0, 3760.0, col.rF))
    const detail = clamp(float(u.waterDetailFade), 0.0, 1.0)
    const cov = ss(0.015, 0.14, col.depth).mul(radialFade).mul(detail)
    const covFoam = ss(0.002, 0.019, col.depth).mul(radialFade).mul(detail)
    const handoff = max(ss(1800.0, 2550.0, col.rF), max(ss(4500.0, 7800.0, dist), float(1).sub(detail)))
    return { cov, covFoam, wS: float(1).sub(handoff) }
  }

  const opticsAt = (col, viewDir, nFlat, turbidity) => {
    const clarity = max(float(u.sierraClarity), float(0.2))
    const cosI = clamp(dot(viewDir, nFlat), 0.02, 1.0)
    const cosT = sqrt(float(1).sub(float(1).sub(cosI.mul(cosI)).mul(INV_N2)))
    const L = normalize(u.lightDir)
    const ly = clamp(L.y, 0.03, 1.0)
    const sunT = sqrt(float(1).sub(float(1).sub(ly.mul(ly)).mul(INV_N2)))
    const d = col.depth
    const path = d.div(cosT)
    const incoming = d.div(sunT)
    const tau = ABS.mul(path.add(incoming))
      .add(vec3(path.mul(SIERRA_BEAM_LOSS).mul(turbidity)))
      .add(vec3(d.mul(SIERRA_DIFFUSE_LOSS)))
      .div(clarity)
    const tBed = tau.negate().exp()
    const fView = schlickTSL(cosI)
    const fSun = schlickTSL(ly)
    const tauR = ABS_DIFF.mul(d.mul(turbidity)).div(clarity)
    const poly = vec3(1).add(tauR.mul(vec3(FIT_A).add(tauR.mul(vec3(FIT_B).add(tauR.mul(FIT_C))))))
    const ret = poly.div(poly.sub(ss(0.04, 0.28, d).mul(FIT_R * NOMINAL_BED_ALBEDO)))
    // Sierra contact shade at the waterline and the green shallow shelf.
    const contact = float(1).sub(ss(0.01, 0.14, d))
    const contactTint = vec3(1).sub(vec3(0.98, 0.88, 0.75).mul(contact.mul(0.39)))
    const shelf = float(1).sub(ss(0.84, 2.09, d))
    const shelfTint = mix(vec3(1), vec3(1.08, 1.23, 0.969), shelf)
    const bed = tBed
      .mul(float(1).sub(fView))
      .mul(float(1).sub(fSun))
      .mul(ret)
      .mul(contactTint)
      .mul(shelfTint)
    return { clarity, cosI, L, ly, sunT, d, tBed, fView, fSun, bed, contactTint }
  }

  const common = { transparent: true, depthWrite: false, fog: false, side: T.FrontSide }

  // ── Pass 1: spectral transmittance of the lakebed (dst *= M) ──
  const mulMaterial = new T.MeshBasicNodeMaterial(common)
  mulMaterial.name = 'sierraWaterTransmittance'
  mulMaterial.blending = T.CustomBlending
  mulMaterial.blendEquation = T.AddEquation
  mulMaterial.blendSrc = T.ZeroFactor
  mulMaterial.blendDst = T.SrcColorFactor
  mulMaterial.blendEquationAlpha = T.AddEquation
  mulMaterial.blendSrcAlpha = T.ZeroFactor
  mulMaterial.blendDstAlpha = T.OneFactor
  mulMaterial.colorNode = Fn(() => {
    const col = waterColumn()
    const dist = vWp.sub(u.camPos).length()
    const viewDir = normalize(u.camPos.sub(vWp))
    const nFlat = normalize(vGerstN)
    const wind = rippleWind()
    const o = opticsAt(col, viewDir, nFlat, turbidityAt(col, wind))
    const w = coverageAt(col, dist)

    // Caustics focus the sunlight that reached the bed (mean-preserving modulation).
    const clock = u.sierraClock
    const shift = vec2(o.L.x, o.L.z).mul(o.d.div(o.sunT.mul(WATER_IOR)))
    const p = vec2(col.wx, col.wz).add(shift)
    const c1 = tap(
      vec2(p.x.mul(0.83).add(p.y.mul(0.56)), p.y.mul(0.83).sub(p.x.mul(0.56)))
        .mul(0.29)
        .add(clock.mul(vec2(0.031, -0.022))),
    ).b
    const c2 = tap(p.mul(0.47).sub(clock.mul(vec2(0.017, 0.029)))).b
    const ridge = clamp(float(1).sub(abs(c1.sub(c2)).mul(3.0)), 0.0, 1.0)
    const r2 = ridge.mul(ridge)
    const q = r2.mul(r2)
    const day = ss(0.0, 0.25, u.sunDir.y)
    const strength = ss(0.06, 0.5, o.d)
      .mul(o.d.mul(-0.09).exp())
      .mul(ss(0.0, 0.3, o.ly))
      .mul(day)
      .mul(float(0.35).add(min(wind, float(1.2)).mul(0.55)))
      .mul(float(1).sub(ss(60.0, 380.0, dist)))
      .mul(float(1).sub(col.isStream.mul(0.5)))
    const caustic = float(1).add(strength.mul(q.mul(CAUSTIC_NORM).sub(1.0)).mul(0.55))

    const m = mix(vec3(1), o.bed.mul(caustic), w.cov.mul(w.wS))
    return vec4(min(m, vec3(2.0)), 1.0)
  })()

  // ── Pass 2: veil, reflection, glint and foam (premultiplied over) ──
  const addMaterial = new T.MeshBasicNodeMaterial(common)
  addMaterial.name = 'sierraWaterSurface'
  addMaterial.blending = T.CustomBlending
  addMaterial.blendEquation = T.AddEquation
  addMaterial.blendSrc = T.OneFactor
  addMaterial.blendDst = T.OneMinusSrcAlphaFactor
  addMaterial.blendEquationAlpha = T.AddEquation
  addMaterial.blendSrcAlpha = T.OneFactor
  addMaterial.blendDstAlpha = T.OneMinusSrcAlphaFactor
  addMaterial.colorNode = Fn(() => {
    const col = waterColumn()
    const dist = vWp.sub(u.camPos).length()
    const viewDir = normalize(u.camPos.sub(vWp))
    const nFlat = normalize(vGerstN)
    const wind = rippleWind()
    const turb = turbidityAt(col, wind)
    const o = opticsAt(col, viewDir, nFlat, turb)
    const w = coverageAt(col, dist)
    const clock = u.sierraClock
    const st = vec2(col.wx, col.wz)

    // Sierra lake taps in the wind frame (x along wind, z across).
    const q = vec2(st.x.mul(WD[0]).add(st.y.mul(WD[1])), st.x.mul(PD[0]).add(st.y.mul(PD[1])))
    const swellT = tap(q.mul(vec2(0.041, 0.072)).add(clock.mul(vec2(-0.005, -0.045))))
    const windT = tap(q.mul(vec2(0.332, 0.59)).add(clock.mul(vec2(-0.19, -0.16))))
    const rq = vec2(q.x.mul(0.83).add(q.y.mul(0.56)), q.y.mul(0.83).sub(q.x.mul(0.56)))
    const fleckT = tap(rq.mul(vec2(0.63, 0.84)).sub(clock.mul(vec2(0.12, 0.35))))
    const gustT = tap(st.mul(1 / 170).add(clock.mul(vec2(0.003, 0.002))))
    const gust = clamp(gustT.b.sub(0.5).mul(1.8).add(0.85), 0.3, 1.5)
    // Long wind waves that stay resolved far away, where fine ripples mip out and the
    // vertex Gerstner swell has faded (open water would otherwise turn glassy).
    const macroT = tap(rq.mul(1 / 96).add(clock.mul(vec2(0.004, -0.007))))

    // River current: Sierra two-phase flow map, a quarter-free blend with contrast gain.
    const speed = mix(float(0.45), float(2.4), ss(0.04, 1.0, col.flux))
      .mul(float(1).add(min(col.slopeMag, float(0.35)).mul(3.0)))
      .mul(max(float(u.sierraCurrent), float(0.0)))
    const phase = fract(clock.mul(0.8))
    const phaseB = fract(phase.add(0.5))
    const blend = ss(0.0, 1.0, abs(phase.mul(2).sub(1)))
    const travel = col.flowDir.mul(speed.mul(1.25 / 6.5))
    const fq = st.mul(1 / 6.5)
    const flowA = tap(fq.sub(travel.mul(phase.sub(0.5))))
    const flowB = tap(fq.sub(travel.mul(phaseB.sub(0.5))).add(vec2(0.37, 0.61)))
    const flowT = mix(flowA, flowB, blend)
    const contrast = float(1).div(
      sqrt(blend.mul(blend).add(float(1).sub(blend).mul(float(1).sub(blend)))),
    )
    const tke = col.isStream.mul(
      ss(0.05, 0.32, col.slopeMag)
        .mul(0.75)
        .add(ss(0.3, 1.2, col.flux).mul(0.25)),
    )

    // Slopes. Sierra's calm-lake taps scale with turbulence; the wind term stands in
    // for Sierra's capillary wind spectrum and follows the ripple and wind controls.
    const fineFade = float(1).sub(ss(70.0, 900.0, dist).mul(0.75))
    const shoreDamp = ss(0.0, 0.25, col.depth).mul(0.7).add(0.3)
    const sierraTaps = swellT.rg
      .sub(0.5)
      .mul(0.46)
      .add(windT.rg.sub(0.5).mul(0.39))
      .add(fleckT.rg.sub(0.5).mul(0.4))
      .mul(vec2(0.78, 1.0))
    const windRipple = windT.rg
      .sub(0.5)
      .mul(0.55)
      .add(fleckT.rg.sub(0.5).mul(0.45))
      .mul(wind.mul(gust).mul(SIERRA_RIPPLE_GAIN))
    const lakeFrame = sierraTaps.mul(float(0.036).add(tke.mul(0.76))).add(windRipple)
    const lakeFine = vec2(
      lakeFrame.x.mul(WD[0]).add(lakeFrame.y.mul(PD[0])),
      lakeFrame.x.mul(WD[1]).add(lakeFrame.y.mul(PD[1])),
    )
    const streamFine = flowT.rg
      .sub(0.5)
      .mul(contrast)
      .mul(float(0.22).add(tke.mul(1.6)))
      .mul(SIERRA_STREAM_GAIN)
      .add(windRipple.mul(0.3))
    const fineSlope = mix(lakeFine.mul(shoreDamp), streamFine, col.isStream).mul(fineFade)

    // Four Sierra lake modes with local shoaling delay and gain (fragment-resolved).
    const depthC = max(col.depth, float(0.18))
    const t0 = tanh(min(depthC.mul(SIERRA_MEAN_K), float(8.0)))
    const nRaw = float(1).div(sqrt(max(t0, float(0.001))))
    const nIdx = min(nRaw, float(SIERRA_MAX_INDEX))
    const dn = select(
      nRaw.lessThan(SIERRA_MAX_INDEX).and(col.depth.greaterThan(0.18)),
      nRaw
        .mul(nRaw)
        .mul(nRaw)
        .mul(-0.5 * SIERRA_MEAN_K)
        .mul(float(1).sub(t0.mul(t0))),
      float(0.0),
    )
    const idxW = ss(0.01, 0.36, col.depth)
    const delay = nIdx.sub(1).mul(idxW).mul(SIERRA_SHOAL_DELAY)
    const dDelay = dn.mul(idxW).mul(SIERRA_SHOAL_DELAY)
    const khL = depthC.mul(SIERRA_MEAN_K).mul(nIdx)
    const tL = tanh(min(khL, float(8.0)))
    const g = min(float(1).div(sqrt(tL.add(khL.mul(float(1).sub(tL.mul(tL)))))), float(2.2))
    const swellAmp = wind
      .mul(mix(float(1), gust, 0.6))
      .mul(float(1).sub(col.isStream))
      .mul(float(1).sub(ss(250.0, 1400.0, dist)))
      .mul(g.mul(float(0.34).add(ss(0.05, 0.35, col.depth).mul(0.66))))
    const ph = KX.mul(col.wx).add(KZ.mul(col.wz)).add(PH0).sub(u.sierraLakePhase).add(KM.mul(delay))
    const sPh = sin(ph)
    const swellH = dot(AMP, cos(ph)).mul(swellAmp)
    const swellSlope = vec2(
      dot(AMP.mul(sPh), KX.add(KM.mul(dDelay.mul(col.gradH.x)))),
      dot(AMP.mul(sPh), KZ.add(KM.mul(dDelay.mul(col.gradH.y)))),
    )
      .negate()
      .mul(swellAmp)

    const gerstSlope = vec2(vGerstN.x, vGerstN.z)
      .div(max(vGerstN.y, float(0.35)))
      .mul(col.isOcean)
      .mul(0.92)
    const macroW = col.isOcean
      .mul(float(0.45).add(ss(200.0, 1500.0, dist).mul(0.55)))
      .add(col.isLake.mul(ss(300.0, 2000.0, dist)).mul(0.3))
      .mul(min(wind, float(1.5)))
    const macroFrame = macroT.rg.sub(0.5).mul(0.5).mul(macroW)
    const macroSlope = vec2(
      macroFrame.x.mul(WD[0]).add(macroFrame.y.mul(PD[0])),
      macroFrame.x.mul(WD[1]).add(macroFrame.y.mul(PD[1])),
    )
    const rainSlope = rainRipples
      ? rainRipples(col.wx, col.wz).mul(float(1).sub(clamp(dist.sub(90.0).div(320.0), 0.0, 1.0)))
      : vec2(0.0)
    const longSlope = swellSlope.add(gerstSlope).add(macroSlope)
    const slope = longSlope.add(fineSlope).add(rainSlope)
    const nW = normalize(vec3(slope.x, float(1.0), slope.y))
    const cosV = clamp(dot(nW, viewDir), 0.02, 1.0)
    const fV = schlickTSL(cosV)

    // Reflection: analytic sky plus the live planar mirror, distorted by long waves.
    const reflDir = reflect(viewDir.negate(), nW)
    const skyRefl = evalSkyReflect(reflDir, col.wx, col.wz)
    const rc = u.reflectProjView.mul(vec4(vWp, 1.0))
    const rNdc = rc.xy.div(max(rc.w, float(0.001)))
    const baseUv = vec2(rNdc.x.mul(0.5).add(0.5), float(0.5).sub(rNdc.y.mul(0.5)))
    const mirrorSlope = longSlope.add(fineSlope.mul(0.45)).add(rainSlope)
    const reflUv = clamp(
      baseUv.add(vec2(mirrorSlope.x, mirrorSlope.y.negate()).mul(0.02)),
      vec2(0.006),
      vec2(0.994),
    )
    const edgePad = max(baseUv.x.sub(0.5).abs(), baseUv.y.sub(0.5).abs())
    const inFrustum = ss(0.495, 0.42, edgePad).mul(select(rc.w.greaterThan(0.1), float(1), float(0)))
    const rough = mix(float(1.1), float(0.8), col.isLake)
      .add(col.isStream.mul(1.1))
      .add(clamp(dist.div(3200.0), 0.0, 1.1))
    const rx = float(1.0 / reflectSize[0]).mul(rough)
    const ry = float(1.0 / reflectSize[1]).mul(rough)
    const rTap = (ox, oy) =>
      min(
        texture(reflectTexture, clamp(reflUv.add(vec2(ox, oy)), vec2(0.004), vec2(0.996))).rgb,
        vec3(3.5),
      )
    const liveMirror = rTap(rx.mul(0.85), ry.mul(0.35))
      .add(rTap(rx.mul(-0.35), ry.mul(0.85)))
      .add(rTap(rx.mul(-0.85), ry.mul(-0.35)))
      .add(rTap(rx.mul(0.35), ry.mul(-0.85)))
      .mul(0.25)
    const liveWeight = float(u.reflectMix)
      .mul(inFrustum)
      .mul(float(1).sub(clamp(dist.sub(3600.0).div(5000.0), 0.0, 0.78)))
    const refl = mix(skyRefl, liveMirror, liveWeight)

    // Light below the surface and the Sierra-coefficient veil.
    const cloudSh = cloudShadowAt(col.wx, col.wz)
    const sunLight = u.sunCol.mul(o.ly.mul(float(1).sub(o.fSun)).mul(cloudSh))
    const eD = sunLight.add(u.skyCol.mul(0.92))
    const bbp = float(PARTICLE_BACKSCATTER_RATIO * SIERRA_BEAM_LOSS)
      .mul(turb)
      .div(o.clarity)
    const bb = BW.add(vec3(bbp))
    const rInf = bb.mul(0.33).div(ABS.add(bb))
    const deepVeil = eD.mul(rInf).mul(INV_PI)
    const veil = deepVeil.mul(vec3(1).sub(o.tBed))

    // Sun glint with sub-pixel roughness that grows with wind and distance.
    const H = normalize(o.L.add(viewDir))
    const ndh = max(dot(nW, H), float(0.0001))
    const power = mix(
      mix(float(1100.0), float(320.0), clamp(wind.mul(0.6), 0.0, 1.0)),
      float(90.0),
      ss(150.0, 2500.0, dist),
    )
    const fH = schlickTSL(dot(viewDir, H))
    const glint = min(
      u.sunCol.mul(
        ndh
          .pow(power)
          .mul(power.add(8.0).mul(1 / (8 * Math.PI)))
          .mul(fH)
          .mul(cloudSh)
          .mul(ss(-0.02, 0.06, o.L.y)),
      ),
      vec3(40.0),
    )

    // Foam: Sierra swash line, ocean surf and Gerstner whitecaps, river rapids.
    const lace = float(1).sub(ss(0.03, 0.26, min(windT.a, fleckT.a.add(0.05))))
    const crest = max(swellH, float(0.0))
    const flecks = ss(
      0.49,
      0.8,
      fleckT.g.add(windT.r.sub(0.5).mul(0.62)).add(fleckT.b.sub(0.5).mul(0.39)),
    )
    const swash = ss(0.003, 0.056, crest.add(min(wind, float(1.5)).mul(0.012)))
      .mul(float(1).sub(ss(0.016, 0.144, col.depth)))
      .mul(float(0.057).add(flecks.mul(0.71)))
      .mul(float(1).sub(col.isStream.mul(0.5)))
    const surfA = sin(col.depth.mul(2.3).add(u.time.mul(2.0)).add(swellT.b.mul(4.8)))
      .mul(0.5)
      .add(0.5)
    const surfB = sin(col.depth.mul(4.1).add(u.time.mul(2.7)).add(windT.b.mul(3.6)))
      .mul(0.5)
      .add(0.5)
    const oceanSurf = ss(2.8, 0.16, col.depth)
      .mul(surfA.mul(surfA).mul(surfA).mul(0.72).add(surfB.mul(surfB).mul(surfB).mul(0.38)))
      .mul(lace.mul(0.75).add(0.25))
      .mul(0.78)
      .add(ss(0.42, 0.08, col.depth).mul(lace.mul(0.55).add(0.45)).mul(0.48))
      .mul(col.isOcean)
    const whitecaps = max(
      ss(0.72, 0.94, swellT.b.mul(0.55).add(windT.b.mul(0.45)))
        .mul(0.28)
        .mul(min(wind, float(1.5))),
      clamp(float(vGerstFoam).mul(0.72), 0.0, 0.58),
    )
      .mul(lace.mul(0.75).add(0.25))
      .mul(ss(2.2, 8.0, col.depth))
      .mul(float(1).sub(ss(450.0, 1450.0, dist)))
      .mul(col.isOcean)
    const flowLace = float(1).sub(ss(0.03, 0.3, flowT.a))
    const rapids = ss(0.18, 0.42, col.slopeMag)
      .mul(col.isStream)
      .mul(ss(0.32, 0.85, col.depth))
      .mul(clamp(flowLace.sub(0.32).mul(2.1), 0.0, 1.0))
      .mul(col.flux.mul(0.45).add(0.35))
      .mul(0.44)
    const bankWash = ss(0.42, 0.14, col.depth).mul(flowLace).mul(col.isStream.mul(0.22))
    const foam = clamp(oceanSurf.add(whitecaps).add(rapids).add(bankWash).add(swash), 0.0, 0.85).mul(
      col.wHero,
    )
    const foamCol = vec3(0.82, 0.88, 0.86)
      .mul(sunLight.add(u.skyCol))
      .mul(INV_PI)
      .mul(float(0.8).add(windT.b.mul(0.4)))

    // Composite: out = P + dst·M·(1-α), with dst already multiplied by M in pass 1.
    const aNear = veil.mul(float(1).sub(fV)).add(refl.mul(fV)).add(glint).mul(o.contactTint)
    const aFar = deepVeil.mul(float(1).sub(fV)).add(refl.mul(fV)).add(glint)
    const alphaFar = clamp(
      float(1)
        .sub(dot(o.tBed, vec3(0.2126, 0.7152, 0.0722)))
        .mul(0.88)
        .add(fV.mul(0.5)),
      0.0,
      0.97,
    )
    const farW = float(1).sub(w.wS)
    const foamA = w.covFoam.mul(foam)
    const alpha = clamp(
      float(1).sub(float(1).sub(w.cov.mul(farW).mul(alphaFar)).mul(float(1).sub(foamA))),
      0.0,
      1.0,
    )
    const surface = w.wS
      .mul(aNear)
      .add(farW.mul(alphaFar).mul(aFar))
      .mul(w.cov)
      .mul(float(1).sub(foamA))
      .add(foamCol.mul(foamA))
    // Exact haze: the bed pixel already carries aerial inscatter S, which the multiply
    // pass scaled by M. Add back S·(1 - M·(1-α)) so the result equals haze(over).
    const mNoCaustic = mix(vec3(1), o.bed, w.cov.mul(w.wS))
    const hazed = applyAerial(surface, vWp, dist)
    const haze = applyAerial(vec3(0.0), vWp, dist)
    const outRgb = max(
      hazed.sub(haze.mul(min(mNoCaustic, vec3(1.0))).mul(float(1).sub(alpha))),
      vec3(0.0),
    )
    return vec4(outRgb, alpha)
  })()

  for (const mat of [mulMaterial, addMaterial]) {
    if (positionNode) mat.positionNode = positionNode
    const mask = makeMask ? makeMask() : null
    if (mask) mat.maskNode = mask
  }

  return { mulMaterial, addMaterial }
}
