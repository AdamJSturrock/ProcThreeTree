import * as T from 'three/webgpu'
import {
  abs,
  clamp,
  cos,
  cross,
  dot,
  exp,
  float,
  floor,
  fract,
  hash,
  instanceIndex,
  length,
  max,
  mix,
  mod,
  normalize,
  positionGeometry,
  sin,
  smoothstep,
  sqrt,
  uint,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
} from 'three/tsl'

const TAU = Math.PI * 2

// Matches WIND_DIR in spatialWindAndAudio.js so precipitation leans in lockstep with canopy sway
const RAW_WIND_X = 0.86
const RAW_WIND_Z = 0.51
const RAW_WIND_LEN = Math.hypot(RAW_WIND_X, RAW_WIND_Z)
const WIND_DIR_X = RAW_WIND_X / RAW_WIND_LEN
const WIND_DIR_Z = RAW_WIND_Z / RAW_WIND_LEN
const WIND_PERP_X = -WIND_DIR_Z
const WIND_PERP_Z = WIND_DIR_X

export const WEATHER_MODES = Object.freeze(['clear', 'rain', 'snow', 'leaves'])

export const WEATHER_PRESETS = Object.freeze({
  clear: Object.freeze({
    rain: 0,
    snow: 0,
    leaves: 0,
    wetness: 0,
    snowAccum: 0,
    cloudBoost: 0,
    fogBoost: 0,
    lightDim: 1.0,
    windBoost: 1.0,
  }),
  rain: Object.freeze({
    rain: 1,
    snow: 0,
    leaves: 0,
    wetness: 0.92,
    snowAccum: 0,
    cloudBoost: 0.32,
    fogBoost: 0.45,
    lightDim: 0.62,
    windBoost: 1.55,
  }),
  snow: Object.freeze({
    rain: 0,
    snow: 1,
    leaves: 0,
    wetness: 0.15,
    snowAccum: 0.85,
    cloudBoost: 0.24,
    fogBoost: 0.35,
    lightDim: 0.78,
    windBoost: 1.25,
  }),
  leaves: Object.freeze({
    rain: 0,
    snow: 0,
    leaves: 1,
    wetness: 0.08,
    snowAccum: 0,
    cloudBoost: 0.08,
    fogBoost: 0.08,
    lightDim: 0.96,
    windBoost: 1.45,
  }),
})

export const WEATHER_BOX_SIZE = Object.freeze({ x: 68.0, y: 36.0, z: 68.0 })
export const WEATHER_PARTICLE_COUNT = 10000
export const WEATHER_FADE_START_ALT_M = 1650.0
export const WEATHER_MAX_ALT_M = 2200.0
export const WEATHER_MIN_ACTIVE = 0.01
export const WEATHER_FALL_SPEEDS = Object.freeze({
  rain: 18.0,
  snow: 1.9,
  leaves: 1.4,
})

const FAST_KEYS = ['rain', 'snow', 'leaves', 'cloudBoost', 'fogBoost', 'lightDim', 'windBoost']
const SURFACE_KEYS = ['wetness', 'snowAccum']
const ALL_WEATHER_KEYS = [...FAST_KEYS, ...SURFACE_KEYS]

const WEATHER_TAU_FAST_S = 1.6
const WEATHER_TAU_SURFACE_S = 3.2
const SNAP_EPS = 1e-6

function resolveWeatherMode(mode) {
  return Object.prototype.hasOwnProperty.call(WEATHER_PRESETS, mode) ? mode : 'clear'
}

function smoothstepJS(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

function expApproach(current, target, alpha) {
  const next = current + (target - current) * alpha
  return Math.abs(target - next) < SNAP_EPS ? target : next
}

function syncWeatherUniforms(stateObj, uniforms) {
  if (!uniforms) return
  if (uniforms.rainAmount) uniforms.rainAmount.value = stateObj.rain
  if (uniforms.snowAmount) uniforms.snowAmount.value = stateObj.snow
  if (uniforms.leavesAmount) uniforms.leavesAmount.value = stateObj.leaves
  if (uniforms.wetness) uniforms.wetness.value = stateObj.wetness
  if (uniforms.snowAccum) uniforms.snowAccum.value = stateObj.snowAccum
  if (uniforms.weatherCloudBoost) uniforms.weatherCloudBoost.value = stateObj.cloudBoost
  if (uniforms.weatherFogBoost) uniforms.weatherFogBoost.value = stateObj.fogBoost
  if (uniforms.weatherLightDim) uniforms.weatherLightDim.value = stateObj.lightDim
}

/**
 * Creates all shared WebGPU TSL weather uniforms initialized to `initialMode` (default `'clear'`).
 */
export function createWeatherUniforms(initialMode = 'clear') {
  const preset = WEATHER_PRESETS[resolveWeatherMode(initialMode)]
  return {
    rainAmount: uniform(preset.rain),
    snowAmount: uniform(preset.snow),
    leavesAmount: uniform(preset.leaves),
    wetness: uniform(preset.wetness),
    snowAccum: uniform(preset.snowAccum),
    weatherCloudBoost: uniform(preset.cloudBoost),
    weatherFogBoost: uniform(preset.fogBoost),
    weatherLightDim: uniform(preset.lightDim),
  }
}

/**
 * Convenience constructor for a mutable weather state object bound to TSL uniforms.
 */
export function createWeatherState(initialMode = 'clear', uniforms = null) {
  const mode = resolveWeatherMode(initialMode)
  const preset = WEATHER_PRESETS[mode]
  const stateObj = {
    mode,
    rain: preset.rain,
    snow: preset.snow,
    leaves: preset.leaves,
    wetness: preset.wetness,
    snowAccum: preset.snowAccum,
    cloudBoost: preset.cloudBoost,
    fogBoost: preset.fogBoost,
    lightDim: preset.lightDim,
    windBoost: preset.windBoost,
    uniforms,
  }
  syncWeatherUniforms(stateObj, uniforms)
  return stateObj
}

/**
 * Smoothly exponentially interpolates `stateObj` toward `WEATHER_PRESETS[targetMode]`
 * over `dt` seconds and syncs the updated values into attached TSL uniforms.
 *
 * Accepts uniforms via `stateObj.uniforms`, `stateObj.weatherU`, or the optional 4th argument.
 */
export function stepWeatherState(stateObj, targetMode, dt, uniformsOverride = null) {
  if (!stateObj || typeof stateObj !== 'object') {
    throw new TypeError('stepWeatherState requires a mutable stateObj')
  }

  const mode = resolveWeatherMode(targetMode)
  const target = WEATHER_PRESETS[mode]
  const clear = WEATHER_PRESETS.clear
  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(10, dt)) : 0

  for (let i = 0; i < ALL_WEATHER_KEYS.length; i++) {
    const k = ALL_WEATHER_KEYS[i]
    if (!Number.isFinite(stateObj[k])) stateObj[k] = clear[k]
  }

  if (safeDt > 0) {
    const alphaFast = 1 - Math.exp(-safeDt / WEATHER_TAU_FAST_S)
    const alphaSurface = 1 - Math.exp(-safeDt / WEATHER_TAU_SURFACE_S)

    for (let i = 0; i < FAST_KEYS.length; i++) {
      const k = FAST_KEYS[i]
      stateObj[k] = expApproach(stateObj[k], target[k], alphaFast)
    }
    for (let i = 0; i < SURFACE_KEYS.length; i++) {
      const k = SURFACE_KEYS[i]
      stateObj[k] = expApproach(stateObj[k], target[k], alphaSurface)
    }
  }

  stateObj.mode = mode
  const uniforms = uniformsOverride || stateObj.uniforms || stateObj.weatherU || null
  syncWeatherUniforms(stateObj, uniforms)
  return stateObj
}

// ── Procedural Raindrop Ripples on Water (Zero Texture Fetches!) ────────────

function hashCell2D(cell, seedOffset) {
  // Wrap cell indices into [0, 256) so sin() hash stays f32-crisp anywhere on the planet
  const wrapped = mod(cell, float(256.0))
  const s = float(seedOffset)
  const h1 = fract(sin(dot(wrapped, vec2(127.1, 311.7)).add(s)).mul(43758.5453))
  const h2 = fract(sin(dot(wrapped, vec2(269.5, 183.3)).add(s.mul(1.73))).mul(43758.5453))
  const h3 = fract(sin(dot(wrapped, vec2(419.2, 371.9)).add(s.mul(2.41))).mul(43758.5453))
  return { h1, h2, h3 }
}

function evalRippleLayerTSL(p, t, rain, layerSeed) {
  const baseCell = floor(p.sub(0.5))
  let accum = vec2(0.0, 0.0)

  const offsets = [
    [0.0, 0.0],
    [1.0, 0.0],
    [0.0, 1.0],
    [1.0, 1.0],
  ]

  for (let i = 0; i < offsets.length; i++) {
    const cell = baseCell.add(vec2(offsets[i][0], offsets[i][1]))
    const { h1, h2, h3 } = hashCell2D(cell, layerSeed)

    // Variable per-cell drop cadence + fresh random splash location every cycle
    const speed = mix(float(1.15), float(1.85), h3)
    const phase = t.mul(speed).add(h1.mul(17.3))
    const cycle = floor(phase)
    const age = fract(phase)

    const dropHash = hashCell2D(cell.add(vec2(cycle.mul(0.37), cycle.mul(0.71))), layerSeed + 19.7)
    const center = cell.add(vec2(0.16, 0.16)).add(vec2(dropHash.h1, dropHash.h2).mul(0.68))

    const d = p.sub(center)
    const dist = sqrt(dot(d, d).add(1e-5))
    const radialDir = d.div(dist)

    // Expanding concentric wave packet around the moving wavefront
    const front = age.mul(0.46)
    const delta = dist.sub(front)
    const env = exp(delta.mul(delta).negate().mul(155.0))

    // Smooth WGSL-safe birth fade-in & inverse-age^1.5 decay (never calls pow(0, nonInt))
    const invAge = max(float(0.0), float(1.0).sub(age))
    const lifeFade = smoothstep(float(0.0), float(0.07), age).mul(invAge).mul(sqrt(invAge))
    const radFade = float(1.0).sub(smoothstep(float(0.3), float(0.48), dist))

    // Stochastic drop density gating so light rain triggers sparser rings
    const densityGate = smoothstep(float(0.0), float(0.28), rain.sub(h2.mul(0.62)))

    const wave = sin(delta.mul(44.0)).mul(env).mul(lifeFade).mul(radFade).mul(densityGate)
    accum = accum.add(radialDir.mul(wave))
  }

  return accum
}

/**
 * Fast procedural multi-cell expanding concentric raindrop ring normal perturbation (`vec2` slope
 * offset `(dH/dx, dH/dz)`) for lakes, rivers, and oceans — zero texture fetches.
 * Returns exact `vec2(0, 0)` when `uRainAmount == 0`.
 */
export function evalRainRipplesTSL(wx, wz, uTime, uRainAmount) {
  const x = float(wx)
  const z = float(wz)
  const t = float(uTime)
  const rain = clamp(float(uRainAmount), 0.0, 1.0)

  // Layer 1: primary drop scale (~0.72 m cells)
  const p1 = vec2(x, z).mul(1.38)
  const slope1 = evalRippleLayerTSL(p1, t, rain, 3.17)

  // Layer 2: finer rotated drop scale (~0.43 m cells, rotated 37 deg) to break any grid symmetry
  const cRot = 0.7986355
  const sRot = 0.601815
  const rx = x.mul(cRot).sub(z.mul(sRot))
  const rz = x.mul(sRot).add(z.mul(cRot))
  const p2 = vec2(rx, rz).mul(2.32).add(vec2(11.3, -7.9))
  const g2 = evalRippleLayerTSL(p2, t.mul(1.18).add(2.7), rain, 41.93)

  // Rotate layer-2 gradient back into world (x, z) coordinates
  const slope2 = vec2(g2.x.mul(cRot).add(g2.y.mul(sRot)), g2.y.mul(cRot).sub(g2.x.mul(sRot)))

  return slope1.mul(0.22).add(slope2.mul(0.14)).mul(rain)
}

// ── Procedural Surface Wetness & Snow Accumulation ──────────────────────────

/**
 * Applies rain wetness darkening/gloss and upward-facing snow dusting to any terrain, rock, or
 * bark surface in TSL.
 *
 * Returns `{ albedo, roughnessBoost, snowMask }`:
 * - `albedo`: darkened wet surface mixed into crisp winter white `vec3(0.88, 0.92, 0.96)`
 * - `roughnessBoost`: signed roughness delta (negative in rain for glossy sheen, mild matte boost on snow)
 * - `snowMask`: `[0, 1]` upward-facing snow accumulation mask
 */
export function applyWeatherToSurfaceTSL(baseAlb, upCos, elev, uWetness, uSnowAccum, noiseVal) {
  const wetness = clamp(float(uWetness), 0.0, 1.0)
  const snowAccum = clamp(float(uSnowAccum), 0.0, 1.0)
  const up = float(upCos)
  const h = float(elev)
  const n = float(noiseVal)

  // Puddle / rain-catch mask: horizontal surfaces hold water film, steeper rock/bark still dampens
  const flatCatch = smoothstep(float(0.35), float(0.92), up.add(n.mul(0.14)))
  const puddleMask = mix(float(0.45), float(1.0), flatCatch)
  const wetFactor = wetness.mul(puddleMask)

  // Rain wetness darkens porous soil/rock/bark
  const wetDarken = mix(float(1.0), float(0.66), wetFactor)
  const wetAlb = baseAlb.mul(wetDarken)

  // Crisp winter white snow dusting on upward-facing surfaces above submerged seafloor
  const aboveSeabed = smoothstep(float(-1.5), float(-0.1), h)
  const snowMask = smoothstep(float(0.58), float(0.86), up.add(n.mul(0.22)))
    .mul(snowAccum)
    .mul(aboveSeabed)

  const snowAlb = vec3(0.88, 0.92, 0.96)
  const albedo = mix(wetAlb, snowAlb, snowMask)

  // Glossy rain-slick sheen lowers roughness; snow blankets wet sheen with crisp powdery matte
  const wetRoughDelta = wetFactor.mul(-0.42)
  const roughnessBoost = wetRoughDelta.mul(float(1.0).sub(snowMask)).add(snowMask.mul(0.12))

  return { albedo, roughnessBoost, snowMask }
}

// ── GPU-Instanced Toroidal Weather Particle System (Zero CPU Per-Particle Work) ──

/**
 * Builds a single ultra-fast GPU-instanced `InstancedMesh` (default 10,000 quads) wrapped
 * toroidally inside a `68 m × 36 m × 68 m` volume centered around `u.camPos`.
 *
 * Smoothly adapts shape, fall speed, wind drift, 3D tumble, and color across Rain, Snow,
 * and Autumn Leaves with zero CPU per-particle updates and automatic high-altitude / clear culling.
 */
export function createWeatherParticleSystem({
  u,
  weatherU,
  evalWindTSL = null,
  count = WEATHER_PARTICLE_COUNT,
} = {}) {
  if (!u || !u.camPos || !u.time) {
    throw new TypeError('createWeatherParticleSystem requires u with camPos and time uniforms')
  }
  if (!weatherU || !weatherU.rainAmount || !weatherU.snowAmount || !weatherU.leavesAmount) {
    throw new TypeError(
      'createWeatherParticleSystem requires weatherU with rainAmount, snowAmount, and leavesAmount uniforms',
    )
  }

  const BOX_X = WEATHER_BOX_SIZE.x
  const BOX_Y = WEATHER_BOX_SIZE.y
  const BOX_Z = WEATHER_BOX_SIZE.z
  const HALF_X = BOX_X * 0.5
  const HALF_Y = BOX_Y * 0.5
  const HALF_Z = BOX_Z * 0.5

  const uAltFade = uniform(1.0)
  const windStr = u.windStrength ? float(u.windStrength) : float(0.65)
  const lightDim = weatherU.weatherLightDim ? clamp(float(weatherU.weatherLightDim), 0.35, 1.0) : float(1.0)

  const geometry = new T.PlaneGeometry(1, 1)
  const material = new T.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
  })

  // Shared mode weights (valid in both vertex and fragment stages)
  const wRain = clamp(float(weatherU.rainAmount), 0.0, 1.0)
  const wSnow = clamp(float(weatherU.snowAmount), 0.0, 1.0)
  const wLeaves = clamp(float(weatherU.leavesAmount), 0.0, 1.0)
  const wTotal = wRain.add(wSnow).add(wLeaves)
  const invTotal = float(1.0).div(max(wTotal, float(0.0001)))
  const pRain = wRain.mul(invTotal)
  const pSnow = wSnow.mul(invTotal)
  const pLeaves = wLeaves.mul(invTotal)

  // Deterministic per-instance random seeds via WebGPU integer hash
  const idxU = uint(instanceIndex)
  const r0 = hash(idxU.mul(uint(2654435761)).add(uint(17)))
  const r1 = hash(idxU.mul(uint(2246822519)).add(uint(53)))
  const r2 = hash(idxU.mul(uint(3266489917)).add(uint(97)))
  const r3 = hash(idxU.mul(uint(668265263)).add(uint(131)))
  const r4 = hash(idxU.mul(uint(374761393)).add(uint(199)))
  const r5 = hash(idxU.mul(uint(1597334677)).add(uint(257)))

  // Stochastic density scaling: rain uses 100%, snow ~84%, autumn leaves ~36% of quads
  const targetDensity = clamp(wRain.mul(1.0).add(wSnow.mul(0.84)).add(wLeaves.mul(0.36)), 0.0, 1.0)
  const activeMask = smoothstep(float(0.0), float(0.08), targetDensity.sub(r5)).mul(
    smoothstep(float(0.005), float(0.025), wTotal),
  )

  // Camera-centered toroidal box (shifted +4 m vertically so ground walkers see rich skyfall)
  const boxCenter = vec3(u.camPos.x, u.camPos.y.add(4.0), u.camPos.z)
  const t = float(u.time)

  // Travelling wind gust evaluated across the local volume when evalWindTSL is supplied
  const windSampleX = boxCenter.x.add(r0.sub(0.5).mul(BOX_X))
  const windSampleZ = boxCenter.z.add(r2.sub(0.5).mul(BOX_Z))
  const localWind =
    typeof evalWindTSL === 'function'
      ? float(evalWindTSL(windSampleX, windSampleZ, boxCenter.y, t, windStr))
      : windStr

  // Fall speed per mode: Rain 18.0 m/s, Snow 1.9 m/s, Autumn Leaves 1.4 m/s
  const speedVar = mix(float(0.8), float(1.22), r3)
  const fallSpeed = pRain
    .mul(WEATHER_FALL_SPEEDS.rain)
    .add(pSnow.mul(WEATHER_FALL_SPEEDS.snow))
    .add(pLeaves.mul(WEATHER_FALL_SPEEDS.leaves))
    .mul(speedVar)

  // Steady wind advection + travelling gust surge + gentle mode-specific swirl
  const steadyWindSpeed = pRain
    .mul(3.8)
    .add(pSnow.mul(2.1))
    .add(pLeaves.mul(3.9))
    .mul(max(float(0.25), windStr))
  const gustSurge = localWind.mul(pRain.mul(1.1).add(pSnow.mul(0.85)).add(pLeaves.mul(2.4)))

  const swirlPhase = r0.mul(TAU).add(r1.mul(4.1))
  const snowSwirlAlong = sin(t.mul(1.25).add(swirlPhase)).mul(1.65)
  const snowSwirlPerp = cos(t.mul(1.05).add(swirlPhase.mul(1.3))).mul(1.65)
  const leafSwirlAlong = sin(t.mul(1.85).add(swirlPhase)).mul(2.1)
  const leafSwirlPerp = cos(t.mul(1.45).add(swirlPhase.mul(1.7))).mul(1.85)
  const leafBobY = sin(t.mul(2.15).add(r2.mul(TAU))).mul(0.45).mul(pLeaves)

  const alongDisp = t
    .mul(steadyWindSpeed)
    .add(gustSurge)
    .add(snowSwirlAlong.mul(pSnow))
    .add(leafSwirlAlong.mul(pLeaves))
  const perpDisp = snowSwirlPerp.mul(pSnow).add(leafSwirlPerp.mul(pLeaves))

  const driftX = alongDisp.mul(WIND_DIR_X).add(perpDisp.mul(WIND_PERP_X))
  const driftZ = alongDisp.mul(WIND_DIR_Z).add(perpDisp.mul(WIND_PERP_Z))

  const rawX = r0.mul(BOX_X).add(driftX)
  const rawY = r1.mul(BOX_Y).sub(t.mul(fallSpeed)).add(leafBobY)
  const rawZ = r2.mul(BOX_Z).add(driftZ)

  // Seamless fract toroidal wrapping around boxCenter (world-stationary particles, zero pop!)
  const relX = fract(rawX.sub(boxCenter.x).div(BOX_X).add(0.5)).sub(0.5).mul(BOX_X)
  const relY = fract(rawY.sub(boxCenter.y).div(BOX_Y).add(0.5)).sub(0.5).mul(BOX_Y)
  const relZ = fract(rawZ.sub(boxCenter.z).div(BOX_Z).add(0.5)).sub(0.5).mul(BOX_Z)
  const worldCenter = boxCenter.add(vec3(relX, relY, relZ))

  // Smooth fade at outer box edges & close to camera lens
  const edgeX = float(1.0).sub(smoothstep(float(HALF_X - 8.0), float(HALF_X - 0.5), abs(relX)))
  const edgeY = float(1.0).sub(smoothstep(float(HALF_Y - 5.0), float(HALF_Y - 0.5), abs(relY)))
  const edgeZ = float(1.0).sub(smoothstep(float(HALF_Z - 8.0), float(HALF_Z - 0.5), abs(relZ)))
  const boxFade = edgeX.mul(edgeY).mul(edgeZ)

  const toCamVec = u.camPos.sub(worldCenter)
  const camDist = sqrt(dot(toCamVec, toCamVec).add(1e-5))
  const toCam = toCamVec.div(camDist)
  const nearFade = smoothstep(float(0.85), float(2.2), camDist)

  // 1) Rain basis: stretched diagonally along true velocity vector
  const rainVelX = float(WIND_DIR_X).mul(steadyWindSpeed.add(localWind.mul(1.8)))
  const rainVelZ = float(WIND_DIR_Z).mul(steadyWindSpeed.add(localWind.mul(1.8)))
  const rainVelDir = normalize(vec3(rainVelX, fallSpeed.negate(), rainVelZ))
  const rainAxisY = rainVelDir.negate()
  const rainAxisX = normalize(cross(toCam, rainAxisY).add(vec3(1e-4, 0.0, 1e-4)))
  const rainW = float(0.024)
  const rainH = mix(float(0.68), float(1.18), r4)

  // 2) Snow basis: camera-facing billboard with gentle spin
  const camRight = normalize(cross(vec3(0.0, 1.0, 0.0), toCam).add(vec3(1e-4, 0.0, 1e-4)))
  const camUp = normalize(cross(toCam, camRight))
  const snowSpin = t.mul(mix(float(-1.5), float(1.5), r4)).add(r0.mul(TAU))
  const snowCs = cos(snowSpin)
  const snowSn = sin(snowSpin)
  const snowAxisX = camRight.mul(snowCs).add(camUp.mul(snowSn))
  const snowAxisY = camUp.mul(snowCs).sub(camRight.mul(snowSn))
  const snowSize = mix(float(0.055), float(0.125), r4)

  // 3) Autumn Leaves basis: full 3D tumbling rigid quad (yaw, pitch, roll driven by wind & time)
  const tumbleRate = float(1.0).add(localWind.mul(0.35))
  const yaw = t.mul(mix(float(1.1), float(2.7), r3)).mul(tumbleRate).add(r0.mul(TAU))
  const pitch = sin(t.mul(mix(float(1.5), float(3.2), r4)).add(r1.mul(TAU))).mul(1.15)
  const roll = t.mul(mix(float(-2.5), float(2.5), r2)).add(r5.mul(TAU))

  const cy = cos(yaw)
  const sy = sin(yaw)
  const cp = cos(pitch)
  const sp = sin(pitch)
  const cr = cos(roll)
  const sr = sin(roll)

  const leafAxisX = vec3(
    cy.mul(cr).add(sy.mul(sp).mul(sr)),
    cp.mul(sr),
    sy.negate().mul(cr).add(cy.mul(sp).mul(sr)),
  )
  const leafAxisY = vec3(
    cy.negate().mul(sr).add(sy.mul(sp).mul(cr)),
    cp.mul(cr),
    sy.mul(sr).add(cy.mul(sp).mul(cr)),
  )
  const leafW = mix(float(0.14), float(0.24), r4)
  const leafH = mix(float(0.16), float(0.28), r3)

  // Collapse inactive/faded quads to zero area in vertex shader (zero fragment overdraw!)
  const vertScale = smoothstep(float(0.0), float(0.05), activeMask.mul(uAltFade))
  const rainOff = rainAxisX.mul(positionGeometry.x.mul(rainW)).add(rainAxisY.mul(positionGeometry.y.mul(rainH)))
  const snowOff = snowAxisX.mul(positionGeometry.x.mul(snowSize)).add(snowAxisY.mul(positionGeometry.y.mul(snowSize)))
  const leafOff = leafAxisX.mul(positionGeometry.x.mul(leafW)).add(leafAxisY.mul(positionGeometry.y.mul(leafH)))
  const quadOff = rainOff.mul(pRain).add(snowOff.mul(pSnow)).add(leafOff.mul(pLeaves)).mul(vertScale)

  material.positionNode = worldCenter.add(quadOff)

  // Varyings forwarded cleanly from vertex to fragment stage
  const vSeed = varying(vec3(r3, r4, r5))
  const vFade = varying(boxFade.mul(nearFade).mul(activeMask).mul(uAltFade))
  const vLeafTilt = varying(abs(dot(normalize(cross(leafAxisX, leafAxisY)), toCam)))

  // Procedural fragment shapes & colors (zero texture fetches!)
  const q = uv().sub(0.5).mul(2.0)

  // Rain: sleek bright-core diagonal silver-blue streak
  const rainRx = float(1.0).sub(smoothstep(float(0.0), float(0.85), abs(q.x)))
  const rainRy = smoothstep(float(-1.0), float(-0.35), q.y).mul(
    float(1.0).sub(smoothstep(float(0.15), float(1.0), q.y)),
  )
  const alphaRain = rainRx.mul(rainRx).mul(rainRy).mul(0.56)
  const colRain = mix(vec3(0.68, 0.8, 0.94), vec3(0.84, 0.91, 0.99), vSeed.x).mul(
    mix(float(0.75), float(1.0), lightDim),
  )

  // Snow: soft glowing 3D flake disc (WGSL-safe sDisc^1.5 without pow(0, nonInt))
  const rad = length(q)
  const sDisc = smoothstep(float(1.0), float(0.15), rad)
  const alphaSnow = sDisc.mul(sqrt(sDisc)).mul(0.88)
  const colSnow = mix(vec3(0.86, 0.91, 0.98), vec3(0.98, 0.99, 1.0), vSeed.x).mul(
    mix(float(0.78), float(1.0), lightDim),
  )

  // Autumn Leaves: procedural lobed oak/maple silhouette + golden/amber/crimson palette
  const lx = abs(q.x)
  const ly = q.y
  const tH = clamp(ly.add(0.7).div(1.62), 0.0, 1.0)
  const baseProfile = sin(tH.mul(Math.PI)).mul(float(1.15).sub(tH.mul(0.35)))
  const lobeMod = float(1.0).add(sin(tH.mul(Math.PI * 5.0)).mul(mix(float(0.16), float(0.32), vSeed.y)))
  const halfWidth = baseProfile.mul(lobeMod).mul(0.72)
  const inBlade = smoothstep(halfWidth.add(0.08), halfWidth.sub(0.06), lx)
    .mul(smoothstep(float(-0.75), float(-0.55), ly))
    .mul(smoothstep(float(0.98), float(0.78), ly))
  const inStem = smoothstep(float(0.08), float(0.03), lx)
    .mul(smoothstep(float(-0.98), float(-0.88), ly))
    .mul(smoothstep(float(-0.52), float(-0.66), ly))
  const alphaLeaf = clamp(max(inBlade, inStem), 0.0, 1.0).mul(0.95)

  const gold = vec3(0.95, 0.72, 0.16)
  const amber = vec3(0.88, 0.44, 0.11)
  const crimson = vec3(0.76, 0.16, 0.1)
  const russet = vec3(0.58, 0.28, 0.11)
  const palA = mix(gold, amber, smoothstep(float(0.0), float(0.45), vSeed.x))
  const palB = mix(crimson, russet, smoothstep(float(0.55), float(1.0), vSeed.x))
  const leafPalette = mix(palA, palB, smoothstep(float(0.35), float(0.7), vSeed.x))
  const midrib = mix(float(0.78), float(1.0), smoothstep(float(0.0), float(0.18), lx))
  const tiltShade = mix(float(0.68), float(1.15), vLeafTilt)
  const colLeaf = leafPalette.mul(midrib).mul(tiltShade).mul(mix(float(0.72), float(1.0), lightDim))

  material.colorNode = colRain.mul(pRain).add(colSnow.mul(pSnow)).add(colLeaf.mul(pLeaves))
  material.opacityNode = alphaRain
    .mul(pRain)
    .add(alphaSnow.mul(pSnow))
    .add(alphaLeaf.mul(pLeaves))
    .mul(vFade)
    .mul(clamp(wTotal, 0.0, 1.0))

  const mesh = new T.InstancedMesh(geometry, material, count)
  mesh.frustumCulled = false
  mesh.renderOrder = 19
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.name = 'WeatherParticleSystem'

  function update(camAlt = 0) {
    const alt = Number.isFinite(camAlt) ? camAlt : 0
    const altFade = 1.0 - smoothstepJS(WEATHER_FADE_START_ALT_M, WEATHER_MAX_ALT_M, alt)
    uAltFade.value = altFade

    const totalPrecip =
      (weatherU.rainAmount?.value ?? 0) +
      (weatherU.snowAmount?.value ?? 0) +
      (weatherU.leavesAmount?.value ?? 0)

    const visible = alt <= WEATHER_MAX_ALT_M && totalPrecip >= WEATHER_MIN_ACTIVE
    mesh.visible = visible
    return visible
  }

  // Initialize visibility from starting uniform values
  update(0)

  function dispose() {
    geometry.dispose()
    material.dispose()
    if (typeof mesh.dispose === 'function') mesh.dispose()
  }

  return {
    mesh,
    material,
    geometry,
    count,
    boxSize: WEATHER_BOX_SIZE,
    uAltFade,
    update,
    dispose,
  }
}
