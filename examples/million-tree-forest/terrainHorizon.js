import * as T from 'three/webgpu'
import {
  Fn,
  If,
  Loop,
  atan,
  clamp,
  cos,
  float,
  floor,
  fract,
  instanceIndex,
  max,
  min,
  sin,
  sqrt,
  storage,
  texture,
  uint,
  uniform,
  vec2,
} from 'three/tsl'
import { R_PLANET } from './planetAtmosphere.js'

export const HORIZON_AZIMUTH_BINS = 256
export const HORIZON_STEPS = 64
export const HORIZON_MIN_DIST = 45.0
export const HORIZON_MAX_DIST = 5200.0
export const HORIZON_HEIGHT_BIAS_M = 4.5
export const HORIZON_MAX_CAM_ALT = 900.0

const TWO_PI = Math.PI * 2.0

/**
 * Quadratic radial distance schedule r(k) = minDist + (maxDist - minDist) * (k / (steps - 1))^2:
 * ~1.3 m spacing right near the viewer at 45 m -> ~162 m spacing out at 5.2 km.
 */
export function horizonStepRadiusJS(
  stepIndex,
  steps = HORIZON_STEPS,
  minDist = HORIZON_MIN_DIST,
  maxDist = HORIZON_MAX_DIST,
) {
  const denom = Math.max(1, steps - 1)
  const u = Math.max(0.0, Math.min(1.0, stepIndex / denom))
  return minDist + (maxDist - minDist) * u * u
}

/**
 * Pure JS reference builder for the 256 x 64 (64 KB) radial heightfield horizon slope table.
 * Accepts either an options object `{ camX, camY, camZ, sampleHeightJS, ... }` or positional `(camPos, sampleHeightJS, opts)`.
 */
export function buildHorizonTableJS(arg0 = {}, arg1 = null, arg2 = {}) {
  let opts
  if (typeof arg1 === 'function') {
    const p = arg0 || {}
    opts = {
      ...arg2,
      camX: p.x ?? p[0] ?? 0.0,
      camY: p.y ?? p[1] ?? 0.0,
      camZ: p.z ?? p[2] ?? 0.0,
      sampleHeightJS: arg1,
    }
  } else {
    opts = arg0 || {}
  }

  const camPos = opts.camPos
  const camX = Number(camPos ? (camPos.x ?? camPos[0] ?? 0.0) : (opts.camX ?? 0.0))
  const camY = Number(camPos ? (camPos.y ?? camPos[1] ?? 0.0) : (opts.camY ?? 0.0))
  const camZ = Number(camPos ? (camPos.z ?? camPos[2] ?? 0.0) : (opts.camZ ?? 0.0))
  const azimuthBins = opts.azimuthBins ?? HORIZON_AZIMUTH_BINS
  const steps = opts.steps ?? HORIZON_STEPS
  const minDist = opts.minDist ?? HORIZON_MIN_DIST
  const maxDist = opts.maxDist ?? HORIZON_MAX_DIST
  const heightMargin = opts.heightMargin ?? HORIZON_HEIGHT_BIAS_M
  const maxCamAlt = opts.maxCamAlt ?? HORIZON_MAX_CAM_ALT
  const planetRadius = opts.planetRadius ?? R_PLANET
  const heightSampler = opts.sampleHeightJS || opts.heightFn || (() => 0.0)

  const readH = (wx, wz) => {
    const v = heightSampler(wx, wz)
    return typeof v === 'object' && v !== null ? Number(v.height) : Number(v)
  }

  const table = new Float32Array(azimuthBins * steps)
  const invStepsM1 = 1.0 / Math.max(1, steps - 1)
  const spanDist = maxDist - minDist
  const invTwoR = 1.0 / (2.0 * planetRadius)

  for (let b = 0; b < azimuthBins; b++) {
    const ang = (b / azimuthBins) * TWO_PI
    const dirX = Math.cos(ang)
    const dirZ = Math.sin(ang)
    let maxSlope = -1e6
    const rowBase = b * steps

    for (let k = 0; k < steps; k++) {
      const u = k * invStepsM1
      const r = minDist + spanDist * u * u
      const sx = camX + dirX * r
      const sz = camZ + dirZ * r
      const h = readH(sx, sz) - r * r * invTwoR
      const slope = (h - camY) / r
      if (slope > maxSlope) maxSlope = slope
      table[rowBase + k] = maxSlope
    }
  }

  const groundHere = readH(camX, camZ)
  const camAlt = opts.camAlt != null ? Number(opts.camAlt) : Math.max(0.0, camY - Math.max(0.0, groundHere))

  return {
    table,
    byteLength: table.byteLength,
    camX,
    camY,
    camZ,
    camAlt,
    azimuthBins,
    steps,
    minDist,
    maxDist,
    heightMargin,
    maxCamAlt,
    planetRadius,
  }
}

/**
 * Pure JS reference visibility query matching isHorizonVisibleTSL bit-for-bit:
 * - Always visible when disabled, when camAlt > 900 m, or inside step 1 (~46.3 m).
 * - Tests bracketing azimuth bins min(s0, s1) at step - 1 with a +4.5 m conservative height bias.
 */
export function isHorizonVisibleJS(horizon, wx, wz, topY, overrides = {}) {
  const enabled = overrides.enabled ?? true
  const maxCamAlt = overrides.maxCamAlt ?? horizon.maxCamAlt ?? HORIZON_MAX_CAM_ALT
  const camAlt = overrides.camAlt ?? horizon.camAlt ?? 0.0
  if (!enabled || camAlt > maxCamAlt) return true

  const dx = Number(wx) - horizon.camX
  const dz = Number(wz) - horizon.camZ
  const r = Math.hypot(dx, dz)

  const steps = horizon.steps
  const minDist = horizon.minDist
  const maxDist = horizon.maxDist
  const rStep1 = horizonStepRadiusJS(1, steps, minDist, maxDist)
  if (!(r > rStep1)) return true

  const uNorm = Math.sqrt(Math.max(0.0, Math.min(1.0, (r - minDist) / (maxDist - minDist))))
  const fk = uNorm * (steps - 1)
  const step = Math.max(1, Math.min(steps - 1, Math.floor(fk)))
  const prevStep = step - 1

  const azimuthBins = horizon.azimuthBins
  const ang = Math.atan2(dz, dx)
  const uAz = (((ang / TWO_PI) % 1.0) + 1.0) % 1.0
  const b0 = Math.floor(uAz * azimuthBins) % azimuthBins
  const b1 = (b0 + 1) % azimuthBins

  const s0 = horizon.table[b0 * steps + prevStep]
  const s1 = horizon.table[b1 * steps + prevStep]
  const ridgeSlope = Math.min(s0, s1)

  const heightMargin = overrides.heightMargin ?? horizon.heightMargin ?? HORIZON_HEIGHT_BIAS_M
  const planetRadius = horizon.planetRadius ?? R_PLANET
  const curveDrop = (r * r) / (2.0 * planetRadius)
  const targetSlope = (Number(topY) + heightMargin - curveDrop - horizon.camY) / r

  return targetSlope >= ridgeSlope
}

let activeHorizonContext = null

/**
 * 1-read WebGPU TSL behind-ridge visibility test before HZB projection.
 * Returns float(1) when visible (or disabled / camAlt > 900 m), float(0) when occluded behind terrain ridge.
 */
export function isHorizonVisibleTSL(wx, wz, topY, horizonCtx = activeHorizonContext) {
  if (!horizonCtx) {
    throw new Error('Horizon context not initialized; call createTerrainHorizon first or pass context.')
  }
  const {
    horizonRead,
    uHorizonCamPos,
    uHorizonCamAlt,
    uHorizonEnabled,
    azimuthBins,
    steps,
    minDist,
    maxDist,
    heightMargin,
    maxCamAlt,
  } = horizonCtx

  const rStep1 = horizonStepRadiusJS(1, steps, minDist, maxDist)

  return Fn(() => {
    const vis = float(1.0).toVar()

    If(uHorizonEnabled.greaterThan(0.5).and(uHorizonCamAlt.lessThanEqual(maxCamAlt)), () => {
      const dx = float(wx).sub(uHorizonCamPos.x)
      const dz = float(wz).sub(uHorizonCamPos.z)
      const r = vec2(dx, dz).length()

      If(r.greaterThan(rStep1), () => {
        const uNorm = sqrt(clamp(r.sub(minDist).div(maxDist - minDist), 0.0, 1.0))
        const fk = uNorm.mul(float(steps - 1))
        const step = clamp(floor(fk), float(1.0), float(steps - 1)).toUint()
        const prevStep = step.sub(uint(1))

        const ang = atan(dz, dx)
        const uAz = fract(ang.div(TWO_PI).add(1.0))
        const b0 = floor(uAz.mul(float(azimuthBins))).toUint().mod(uint(azimuthBins))
        const b1 = b0.add(uint(1)).mod(uint(azimuthBins))

        const s0 = horizonRead.element(b0.mul(uint(steps)).add(prevStep))
        const s1 = horizonRead.element(b1.mul(uint(steps)).add(prevStep))
        const ridgeSlope = min(s0, s1)

        const curveDrop = r.mul(r).div(float(2.0 * R_PLANET))
        const targetSlope = float(topY).add(heightMargin).sub(curveDrop).sub(uHorizonCamPos.y).div(r)
        If(targetSlope.lessThan(ridgeSlope), () => {
          vis.assign(0.0)
        })
      })
    })

    return vis
  })()
}

/**
 * Creates the 64 KB WebGPU Radial Heightfield Horizon Culler (256 azimuths x 64 quadratic steps).
 * Uses ONLY 1 StorageBufferAttribute so sortPass / vistaPass / floraPass stay well within WebGPU's 8-storage-buffer limit.
 */
export function createTerrainHorizon({
  worldMapTex,
  mapSpan = 7680.0,
  heightBias = 36.0,
  azimuthBins = HORIZON_AZIMUTH_BINS,
  steps = HORIZON_STEPS,
  minDist = HORIZON_MIN_DIST,
  maxDist = HORIZON_MAX_DIST,
  heightMargin = HORIZON_HEIGHT_BIAS_M,
  maxCamAlt = HORIZON_MAX_CAM_ALT,
  clampToHero = false,
  terrainHeightTSL = null,
  u = null,
} = {}) {
  const totalFloats = azimuthBins * steps
  const bufferAttr = new T.StorageBufferAttribute(new Float32Array(totalFloats), 1)
  const horizonRW = storage(bufferAttr, 'float', totalFloats)
  const horizonRead = storage(bufferAttr, 'float', totalFloats).toReadOnly()

  const uHorizonCamPos = u?.camPos || uniform(new T.Vector3())
  const uHorizonCamAlt = uniform(0.0)
  const uHorizonEnabled = uniform(1.0)

  const sampleHeightNode = (sx, sz) => {
    if (typeof terrainHeightTSL === 'function') {
      return terrainHeightTSL(sx, sz)
    }
    const rawUv = vec2(sx.div(mapSpan).add(0.5), sz.div(mapSpan).add(0.5))
    const sampleUv = clampToHero ? clamp(rawUv, vec2(0.5 / 512.0), vec2(1.0 - 0.5 / 512.0)) : rawUv
    return texture(worldMapTex, sampleUv).level(0).r.add(heightBias)
  }

  const computePass = Fn(() => {
    const bin = instanceIndex
    If(bin.lessThan(uint(azimuthBins)), () => {
      const ang = float(bin).div(float(azimuthBins)).mul(TWO_PI)
      const dirX = cos(ang)
      const dirZ = sin(ang)
      const maxSlope = float(-1e6).toVar()
      const rowBase = bin.mul(uint(steps))
      const invStepsM1 = 1.0 / Math.max(1, steps - 1)
      const spanDist = maxDist - minDist

      Loop(steps, ({ i }) => {
        const uStep = float(i).mul(invStepsM1)
        const r = float(minDist).add(float(spanDist).mul(uStep).mul(uStep))
        const sx = uHorizonCamPos.x.add(dirX.mul(r))
        const sz = uHorizonCamPos.z.add(dirZ.mul(r))
        const rawH = sampleHeightNode(sx, sz)
        const h = rawH.sub(r.mul(r).div(float(2.0 * R_PLANET)))
        const slope = h.sub(uHorizonCamPos.y).div(r)
        maxSlope.assign(max(maxSlope, slope))
        horizonRW.element(rowBase.add(uint(i))).assign(maxSlope)
      })
    })
  })().compute(azimuthBins)

  const ctx = {
    bufferAttr,
    horizonRW,
    horizonRead,
    uHorizonCamPos,
    uHorizonCamAlt,
    uHorizonEnabled,
    azimuthBins,
    steps,
    minDist,
    maxDist,
    heightMargin,
    maxCamAlt,
  }
  activeHorizonContext = ctx

  function update(arg0, arg1 = 0.0, arg2 = true, arg3 = true) {
    // Support both update(cameraOrVec3, camAlt, enabled) and update(renderer, cameraOrVec3, camAlt, enabled)
    let renderer = null
    let camSource = arg0
    let camAlt = arg1
    let enabled = arg2
    if (arg0 && typeof arg0.compute === 'function') {
      renderer = arg0
      camSource = arg1
      camAlt = typeof arg2 === 'number' ? arg2 : 0.0
      enabled = arg3
    }
    const pos = camSource?.position || camSource
    if (pos && uHorizonCamPos.value !== pos) {
      uHorizonCamPos.value.set(pos.x, pos.y, pos.z)
    }
    const altVal = Number.isFinite(camAlt) ? Number(camAlt) : 0.0
    const isOn = Boolean(enabled)
    uHorizonCamAlt.value = altVal
    uHorizonEnabled.value = isOn ? 1.0 : 0.0

    const shouldDispatch = isOn && altVal <= maxCamAlt
    if (renderer && shouldDispatch) {
      renderer.compute(computePass)
    }
    return shouldDispatch
  }

  function dispose() {
    if (activeHorizonContext === ctx) activeHorizonContext = null
    bufferAttr.dispose()
  }

  return {
    computePass,
    pass: computePass,
    buildPass: computePass,
    bufferAttr,
    byteLength: bufferAttr.array.byteLength,
    horizonRead,
    uHorizonCamPos,
    uHorizonCamAlt,
    uHorizonEnabled,
    isHorizonVisibleTSL: (wx, wz, topY) => isHorizonVisibleTSL(wx, wz, topY, ctx),
    update,
    dispose,
  }
}
