import * as T from 'three/webgpu'
import { clamp as clampTSL, cos, dot, float, fract, max, mix, sin, vec2 } from 'three/tsl'

const TAU = Math.PI * 2
const RAW_WIND_X = 0.86
const RAW_WIND_Z = 0.51
const RAW_WIND_LEN = Math.hypot(RAW_WIND_X, RAW_WIND_Z)

export const WIND_DIR = Object.freeze({
  x: RAW_WIND_X / RAW_WIND_LEN,
  z: RAW_WIND_Z / RAW_WIND_LEN,
})

export const WIND_PERP_DIR = Object.freeze({
  x: -WIND_DIR.z,
  z: WIND_DIR.x,
})

export const WIND_ADVECT_SPEED = 14.5
export const GUST_WAVELENGTH_SHORT = 95.0
export const GUST_WAVELENGTH_LONG = 240.0
export const GUST_CROSS_WARP_FREQ = 0.018
const GUST_CROSS_WARP_PERIOD = TAU / GUST_CROSS_WARP_FREQ
export const ATMO_SCALE_HEIGHT_M = 7200.0

function clampJS(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x
}

function clamp01(x) {
  if (!Number.isFinite(x)) return 0
  return x < 0 ? 0 : x > 1 ? 1 : x
}

function fractJS(x) {
  return x - Math.floor(x)
}

function smoothstepJS(e0, e1, x) {
  const t = clampJS((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

/**
 * Travelling topographic wind-gust multiplier (CPU / JavaScript).
 * Matches `evalWindGustTSL` bit-for-bit so visual canopy sway and spatial wind audio
 * stay in lockstep.
 *
 * Returns dimensionless `gustMult` (`effectiveWind = windStrength * gustMult`).
 */
export function evalWindGustJS(wx, wz, groundY = 60, time = 0, _windStrength = 1) {
  const x = Number.isFinite(wx) ? wx : 0
  const z = Number.isFinite(wz) ? wz : 0
  const gy = Number.isFinite(groundY) ? groundY : 0
  const t = Number.isFinite(time) ? time : 0

  const along = x * WIND_DIR.x + z * WIND_DIR.z - t * WIND_ADVECT_SPEED
  const across = x * WIND_PERP_DIR.x + z * WIND_PERP_DIR.z

  const warpShort = Math.sin(fractJS(across / GUST_CROSS_WARP_PERIOD) * TAU) * 0.85
  const warpLong = Math.cos(fractJS((across * 0.65) / GUST_CROSS_WARP_PERIOD) * TAU + 0.7) * 0.65

  const phaseShort = fractJS(along / GUST_WAVELENGTH_SHORT) * TAU + warpShort
  const phaseLong = fractJS(along / GUST_WAVELENGTH_LONG) * TAU + warpLong + 0.9

  const wShort = Math.sin(phaseShort)
  const wLong = Math.sin(phaseLong)
  const u01 = clampJS((wShort * 0.58 + wLong * 0.42) * 0.5 + 0.5, 0, 1)
  const shaped = u01 * (0.68 + 0.32 * u01)
  const gustWave = 0.42 + (1.55 - 0.42) * shaped

  const topoExposure = 0.74 + (1.32 - 0.74) * smoothstepJS(25.0, 210.0, gy)
  return gustWave * topoExposure
}

/**
 * Travelling topographic wind-gust multiplier (GPU / Three.js TSL Node).
 * Exact shader counterpart to `evalWindGustJS`.
 */
export function evalWindGustTSL(wx, wz, groundY, time, _windStrength = null) {
  const pos = vec2(wx, wz)
  const windDir = vec2(WIND_DIR.x, WIND_DIR.z)
  const perpDir = vec2(WIND_PERP_DIR.x, WIND_PERP_DIR.z)

  const along = dot(pos, windDir).sub(float(time).mul(WIND_ADVECT_SPEED))
  const across = dot(pos, perpDir)

  const warpShort = sin(fract(across.div(GUST_CROSS_WARP_PERIOD)).mul(TAU)).mul(0.85)
  const warpLong = cos(fract(across.mul(0.65).div(GUST_CROSS_WARP_PERIOD)).mul(TAU).add(0.7)).mul(0.65)

  const phaseShort = fract(along.div(GUST_WAVELENGTH_SHORT)).mul(TAU).add(warpShort)
  const phaseLong = fract(along.div(GUST_WAVELENGTH_LONG)).mul(TAU).add(warpLong).add(0.9)

  const wShort = sin(phaseShort)
  const wLong = sin(phaseLong)
  const u01 = clampTSL(wShort.mul(0.58).add(wLong.mul(0.42)).mul(0.5).add(0.5), 0.0, 1.0)
  const shaped = u01.mul(float(0.68).add(u01.mul(0.32)))
  const gustWave = mix(float(0.42), float(1.55), shaped)

  const tTopo = clampTSL(float(groundY).sub(25.0).div(185.0), 0.0, 1.0)
  const sTopo = tTopo.mul(tTopo).mul(float(3.0).sub(tTopo.mul(2.0)))
  const topoExposure = mix(float(0.74), float(1.32), sTopo)
  return gustWave.mul(topoExposure)
}

export function evalEffectiveWindJS(wx, wz, groundY, time, windStrength) {
  const ws = Number.isFinite(windStrength) ? Math.max(0, windStrength) : 0
  return ws * evalWindGustJS(wx, wz, groundY, time, ws)
}

export function evalEffectiveWindTSL(wx, wz, groundY, time, windStrength) {
  return max(float(0), float(windStrength)).mul(evalWindGustTSL(wx, wz, groundY, time, windStrength))
}

/**
 * Pure deterministic mixing curves for all environmental audio layers + physical
 * exponential barometric atmosphere attenuation (`exp(-max(0, camAlt) / 7200)`).
 */
export function computeAudioLayerGains({
  camAlt = 0,
  windStrength = 0.65,
  gust = 1.0,
  riverFlux = 0,
  oceanProximity = 0,
  forestProximity = 0.7,
} = {}) {
  const alt = Math.max(0, Number.isFinite(camAlt) ? camAlt : 0)
  const ws = Math.max(0, Number.isFinite(windStrength) ? windStrength : 0)
  const g = Math.max(0, Number.isFinite(gust) ? gust : 0)
  const rFlux = clamp01(riverFlux)
  const oProx = clamp01(oceanProximity)
  const fProx = clamp01(forestProximity)

  // Physical scale-height vacuum attenuation: hushes stratosphere -> silence in LEO & Orbit
  const atmoDensity = Math.exp(-alt / ATMO_SCALE_HEIGHT_M)
  const canopyVertical = (0.28 + 0.72 * Math.exp(-alt / 1400.0)) * atmoDensity
  const surfaceVertical = Math.exp(-alt / 650.0) * atmoDensity

  const effectiveWind = ws * g
  const windNorm = clamp01(effectiveWind / 1.45)

  // 1) Canopy wind & pine/broadleaf rustle (320 Hz -> 1,150 Hz filter sweep)
  const windBase = Math.min(0.52, effectiveWind * (0.075 + 0.285 * fProx))
  const windGain = windBase * canopyVertical
  const rustleGain = Math.min(0.32, effectiveWind * 0.22 * fProx) * canopyVertical
  const windCutoffHz = 320 + (1150 - 320) * windNorm
  const rustleCutoffHz = 520 + 1320 * windNorm

  // 2) Mountain river & gorge rapids
  const riverShape = Math.pow(rFlux, 0.75)
  const riverGain = 0.36 * riverShape * surfaceVertical
  const riverBubbleGain = 0.15 * (rFlux * rFlux) * surfaceVertical
  const riverCutoffHz = 480 + 1350 * rFlux

  // 3) Coastal ocean surf (~0.12 Hz breaker swell across 180 Hz -> 900 Hz)
  const surfShape = oProx * oProx * (3 - 2 * oProx)
  const surfGain = 0.34 * surfShape * surfaceVertical
  const surfLfoHz = 0.12
  const surfMinHz = 180
  const surfMaxHz = 900

  // 4) Walk-mode footsteps & master air transmission
  const footstepGain = atmoDensity
  const masterGain = atmoDensity

  return {
    atmoDensity,
    effectiveWind,
    windGain,
    rustleGain,
    windCutoffHz,
    rustleCutoffHz,
    riverGain,
    riverBubbleGain,
    riverCutoffHz,
    surfGain,
    surfLfoHz,
    surfMinHz,
    surfMaxHz,
    footstepGain,
    masterGain,
  }
}

/**
 * Evaluates the asymmetric ~0.12 Hz coastal wave-breaker swell envelope in `[0, 1]`
 * (brisk shoreward breaker crest followed by long foamy wash recession).
 */
export function evalSurfBreakerEnvelope(time, lfoHz = 0.12) {
  const phase = fractJS((Number.isFinite(time) ? time : 0) * lfoHz)
  if (phase < 0.28) {
    return Math.sin((phase / 0.28) * (Math.PI * 0.5))
  }
  return Math.pow(Math.max(0, 1 - (phase - 0.28) / 0.72), 1.65)
}

function mirrorUnit(u) {
  const f = Math.floor(u)
  const frac = u - f
  return (f & 1) !== 0 ? 1 - frac : frac
}

/**
 * Samples `{ groundY, riverFlux, oceanProximity, forestProximity, surfaceType }` from
 * `worldTerrain` (`buildWorldTerrain` in `worldGen.js`), decoding half-float `streamFlux`
 * from `worldMapTex` when not directly returned by `sampleJS`.
 */
export function sampleWorldAudioEnv(worldTerrain, wx, wz, peakStart = 222, mapSpan = 7680.0) {
  if (!worldTerrain || typeof worldTerrain.sampleJS !== 'function') {
    return {
      groundY: 40,
      riverFlux: 0,
      oceanProximity: 0,
      forestProximity: 0.7,
      surfaceType: 'forest',
    }
  }

  const center = worldTerrain.sampleJS(wx, wz)
  const groundY = Number.isFinite(center?.height) ? center.height : 40
  const waterDepth = Number.isFinite(center?.waterDepth) ? center.waterDepth : 0

  const halfData = worldTerrain.worldMapTex?.image?.data
  const texW = worldTerrain.worldMapTex?.image?.width || 512
  const fromHalf = T.DataUtils?.fromHalfFloat

  const readFluxAt = (qx, qz) => {
    const s = worldTerrain.sampleJS(qx, qz)
    if (Number.isFinite(s?.riverFlux)) return clamp01(s.riverFlux)
    if (Number.isFinite(s?.streamFlux)) return clamp01(s.streamFlux)
    if (halfData && fromHalf) {
      const ix = Math.max(0, Math.min(texW - 1, Math.round(mirrorUnit(qx / mapSpan + 0.5) * texW - 0.5)))
      const iz = Math.max(0, Math.min(texW - 1, Math.round(mirrorUnit(qz / mapSpan + 0.5) * texW - 0.5)))
      return clamp01(fromHalf(halfData[(iz * texW + ix) * 4 + 2]))
    }
    return s && s.height > 2.5 && s.waterDepth > 0.08 ? clamp01(s.waterDepth * 0.6) : 0
  }

  // Sample local 5-tap neighbourhood so riverbanks hear nearby rapids cleanly
  let riverFlux = readFluxAt(wx, wz)
  const offsets = [
    [28, 0, 0.85],
    [-28, 0, 0.85],
    [0, 28, 0.85],
    [0, -28, 0.85],
    [56, 0, 0.55],
    [-56, 0, 0.55],
    [0, 56, 0.55],
    [0, -56, 0.55],
  ]
  for (let i = 0; i < offsets.length; i++) {
    const [dx, dz, w] = offsets[i]
    const f = readFluxAt(wx + dx, wz + dz) * w
    if (f > riverFlux) riverFlux = f
  }
  // Suppress river rapids out in open ocean below sea level
  if (groundY < 0.25) riverFlux *= clamp01((groundY + 1.5) / 1.75)

  // Detect sea-level ocean proximity (distinguishing sea-level ocean from high alpine lakes)
  let oceanProximity = 0
  if (groundY < 18.0) {
    const seaProbes = [
      [0, 0, 1.0],
      [45, 0, 0.82],
      [-45, 0, 0.82],
      [0, 45, 0.82],
      [0, -45, 0.82],
      [95, 0, 0.55],
      [-95, 0, 0.55],
      [0, 95, 0.55],
      [0, -95, 0.55],
    ]
    for (let i = 0; i < seaProbes.length; i++) {
      const [dx, dz, w] = seaProbes[i]
      const p = i === 0 ? center : worldTerrain.sampleJS(wx + dx, wz + dz)
      if (p && p.height <= 0.85 && p.waterDepth > 0.12) {
        if (w > oceanProximity) oceanProximity = w
      }
    }
    oceanProximity *= 1 - smoothstepJS(4.0, 18.0, groundY)
  }

  // Forest canopy proximity peaks in dry land below timberline
  const aboveShore = smoothstepJS(1.2, 6.0, groundY)
  const belowTimber = 1 - smoothstepJS(peakStart - 12, peakStart + 18, groundY)
  const dryFactor = 1 - smoothstepJS(0.05, 0.45, waterDepth)
  const forestProximity = clamp01(0.08 + 0.92 * aboveShore * belowTimber * dryFactor)

  let surfaceType = 'forest'
  if (oceanProximity > 0.42 && groundY < 5.5) {
    surfaceType = 'sand'
  } else if (riverFlux > 0.26 || (waterDepth > 0.03 && groundY < peakStart - 16)) {
    surfaceType = 'cobble'
  } else if (groundY > peakStart - 16) {
    surfaceType = 'rock'
  }

  return {
    groundY,
    riverFlux: clamp01(riverFlux),
    oceanProximity: clamp01(oceanProximity),
    forestProximity,
    surfaceType,
  }
}

function mulberry32(seed) {
  let a = seed >>> 0 || 1
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function createStereoPinkNoiseBuffer(ctx, durationSec = 4.0, seedBase = 1337) {
  const sr = ctx.sampleRate || 44100
  const len = Math.max(2048, Math.floor(sr * durationSec))
  const fade = Math.min(2048, Math.floor(len * 0.1))
  const buf = ctx.createBuffer(2, len, sr)

  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch)
    const rnd = mulberry32(seedBase + ch * 7919)
    let b0 = 0
    let b1 = 0
    let b2 = 0
    let b3 = 0
    let b4 = 0
    let b5 = 0
    let b6 = 0
    const tail = new Float32Array(fade)

    for (let i = 0; i < len + fade; i++) {
      const white = rnd() * 2 - 1
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.969 * b2 + white * 0.153852
      b3 = 0.8665 * b3 + white * 0.3104856
      b4 = 0.55 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.016898
      const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11
      b6 = white * 0.115926
      if (i < fade) {
        tail[i] = sample
      }
      if (i >= fade) {
        out[i - fade] = sample
      }
    }

    // Equal-power crossfade across the loop boundary for a 100% click-free seamless loop
    for (let i = 0; i < fade; i++) {
      const t = i / fade
      const wA = Math.cos(t * Math.PI * 0.5)
      const wB = Math.sin(t * Math.PI * 0.5)
      const idx = len - fade + i
      out[idx] = out[idx] * wA + tail[i] * wB
    }
  }
  return buf
}

function createStereoWhiteNoiseBuffer(ctx, durationSec = 2.5, seedBase = 9001) {
  const sr = ctx.sampleRate || 44100
  const len = Math.max(1024, Math.floor(sr * durationSec))
  const buf = ctx.createBuffer(2, len, sr)
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch)
    const rnd = mulberry32(seedBase + ch * 3571)
    for (let i = 0; i < len; i++) {
      out[i] = (rnd() * 2 - 1) * 0.45
    }
  }
  return buf
}

const FOOTSTEP_PROFILES = {
  forest: { freq: 620, q: 1.15, noiseAmp: 0.24, thudStart: 96, thudEnd: 42, thudAmp: 0.16, dur: 0.068 },
  meadow: { freq: 650, q: 1.1, noiseAmp: 0.22, thudStart: 94, thudEnd: 42, thudAmp: 0.15, dur: 0.066 },
  soil: { freq: 580, q: 1.05, noiseAmp: 0.24, thudStart: 92, thudEnd: 40, thudAmp: 0.17, dur: 0.066 },
  sand: { freq: 1650, q: 0.9, noiseAmp: 0.26, thudStart: 82, thudEnd: 38, thudAmp: 0.09, dur: 0.072 },
  beach: { freq: 1650, q: 0.9, noiseAmp: 0.26, thudStart: 82, thudEnd: 38, thudAmp: 0.09, dur: 0.072 },
  cobble: {
    freq: 2150,
    q: 1.45,
    noiseAmp: 0.28,
    thudStart: 142,
    thudEnd: 62,
    thudAmp: 0.14,
    dur: 0.058,
  },
  river: { freq: 2100, q: 1.4, noiseAmp: 0.27, thudStart: 138, thudEnd: 60, thudAmp: 0.14, dur: 0.06 },
  rock: { freq: 1920, q: 1.85, noiseAmp: 0.25, thudStart: 168, thudEnd: 74, thudAmp: 0.15, dur: 0.054 },
  alpine: {
    freq: 1920,
    q: 1.85,
    noiseAmp: 0.25,
    thudStart: 168,
    thudEnd: 74,
    thudAmp: 0.15,
    dur: 0.054,
  },
}

/**
 * Zero-asset procedural WebAudio spatial soundscape:
 *   1. Stereo-decorrelated canopy wind & travelling gust rustle
 *   2. Mountain river & gorge rapids + whitewater bubble shimmer
 *   3. Coastal ocean surf (~0.12 Hz asymmetric breaker swell, 180 -> 900 Hz)
 *   4. Walk-mode surface-typed footsteps (65 ms bursts at bottom dead center)
 *   5. Exponential physical atmosphere attenuation into LEO / Orbit silence
 */
export class ProceduralWorldAudio {
  constructor(options = {}) {
    this._AudioContextCtor =
      options.AudioContextClass || globalThis.AudioContext || globalThis.webkitAudioContext || null
    this.enabled = false
    this.ctx = null
    this._nodes = null
    this._stepRng = mulberry32(options.seed || 20261214)
    this._lastStepCycle = null
    this._lastFootstepTime = -1
    this.stepCount = 0
    this.lastSurfaceType = 'forest'
    this.lastGust = 1.0
    this.lastGains = computeAudioLayerGains()
  }

  get isSupported() {
    return typeof this._AudioContextCtor === 'function'
  }

  _initGraph() {
    if (this.ctx || !this.isSupported) return false
    const Ctor = this._AudioContextCtor
    const ctx = new Ctor()
    const pinkBuf = createStereoPinkNoiseBuffer(ctx, 4.0, 1337)
    const whiteBuf = createStereoWhiteNoiseBuffer(ctx, 2.5, 9001)

    const masterGain = ctx.createGain()
    masterGain.gain.value = 0.0001
    masterGain.connect(ctx.destination)

    const makeLoopSource = (buffer, offsetSec = 0) => {
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.loop = true
      src.start(0, offsetSec % buffer.duration)
      return src
    }

    // 1) Canopy wind bough swell + pine/leaf rustle
    const windSrc = makeLoopSource(pinkBuf, 0.0)
    const windLowpass = ctx.createBiquadFilter()
    windLowpass.type = 'lowpass'
    windLowpass.frequency.value = 480
    windLowpass.Q.value = 1.15
    const windGain = ctx.createGain()
    windGain.gain.value = 0

    const rustleBandpass = ctx.createBiquadFilter()
    rustleBandpass.type = 'bandpass'
    rustleBandpass.frequency.value = 780
    rustleBandpass.Q.value = 1.85
    const rustleGain = ctx.createGain()
    rustleGain.gain.value = 0

    windSrc.connect(windLowpass)
    windLowpass.connect(windGain)
    windGain.connect(masterGain)

    windSrc.connect(rustleBandpass)
    rustleBandpass.connect(rustleGain)
    rustleGain.connect(masterGain)

    // 2) Mountain river rapids + high-band bubble shimmer
    const riverSrc = makeLoopSource(pinkBuf, 1.37)
    const riverFilter = ctx.createBiquadFilter()
    riverFilter.type = 'bandpass'
    riverFilter.frequency.value = 820
    riverFilter.Q.value = 0.78
    const riverGain = ctx.createGain()
    riverGain.gain.value = 0
    riverSrc.connect(riverFilter)
    riverFilter.connect(riverGain)
    riverGain.connect(masterGain)

    const bubbleSrc = makeLoopSource(whiteBuf, 0.61)
    const bubbleFilter = ctx.createBiquadFilter()
    bubbleFilter.type = 'bandpass'
    bubbleFilter.frequency.value = 2150
    bubbleFilter.Q.value = 2.35
    const bubbleGain = ctx.createGain()
    bubbleGain.gain.value = 0
    bubbleSrc.connect(bubbleFilter)
    bubbleFilter.connect(bubbleGain)
    bubbleGain.connect(masterGain)

    const bubbleLfo = ctx.createOscillator()
    bubbleLfo.type = 'sine'
    bubbleLfo.frequency.value = 3.7
    const bubbleLfoDepth = ctx.createGain()
    bubbleLfoDepth.gain.value = 290
    bubbleLfo.connect(bubbleLfoDepth)
    bubbleLfoDepth.connect(bubbleFilter.frequency)
    bubbleLfo.start()

    // 3) Coastal ocean surf (180 -> 900 Hz breaker sweep)
    const surfSrc = makeLoopSource(pinkBuf, 2.71)
    const surfFilter = ctx.createBiquadFilter()
    surfFilter.type = 'bandpass'
    surfFilter.frequency.value = 340
    surfFilter.Q.value = 1.05
    const surfGain = ctx.createGain()
    surfGain.gain.value = 0
    surfSrc.connect(surfFilter)
    surfFilter.connect(surfGain)
    surfGain.connect(masterGain)

    this.ctx = ctx
    this._nodes = {
      pinkBuf,
      whiteBuf,
      masterGain,
      windSrc,
      windLowpass,
      windGain,
      rustleBandpass,
      rustleGain,
      riverSrc,
      riverFilter,
      riverGain,
      bubbleSrc,
      bubbleFilter,
      bubbleGain,
      bubbleLfo,
      bubbleLfoDepth,
      surfSrc,
      surfFilter,
      surfGain,
    }
    return true
  }

  setEnabled(flag) {
    const want = Boolean(flag)
    if (!want) {
      this.enabled = false
      if (this.ctx && this._nodes) {
        const now = this.ctx.currentTime || 0
        this._setParamSmooth(this._nodes.masterGain.gain, 0.0001, now, 0.025)
        if (typeof this.ctx.suspend === 'function' && this.ctx.state === 'running') {
          Promise.resolve(this.ctx.suspend()).catch(() => {})
        }
      }
      return false
    }

    if (!this.isSupported) {
      this.enabled = false
      return false
    }

    if (!this.ctx) {
      this._initGraph()
    }
    if (!this.ctx) {
      this.enabled = false
      return false
    }

    if (typeof this.ctx.resume === 'function' && this.ctx.state === 'suspended') {
      Promise.resolve(this.ctx.resume()).catch(() => {})
    }
    this.enabled = true
    const now = this.ctx.currentTime || 0
    this._setParamSmooth(this._nodes.masterGain.gain, this.lastGains.masterGain, now, 0.06)
    return true
  }

  toggle() {
    return this.setEnabled(!this.enabled)
  }

  _setParamSmooth(param, target, now, timeConstant = 0.07) {
    if (!param) return
    const safe = Number.isFinite(target) ? target : 0
    if (typeof param.setTargetAtTime === 'function') {
      param.setTargetAtTime(safe, now, timeConstant)
    } else {
      param.value = safe
    }
  }

  /**
   * Updates live spatial audio gains, gust filter cutoffs, coastal surf breaker LFO,
   * and optional walk-mode footstep triggering at `sin(walkPhase)` bottom dead center.
   */
  update(params = {}) {
    const {
      time = 0,
      camX = 0,
      camZ = 0,
      camAlt = 0,
      windStrength = 0.65,
      worldTerrain = null,
      peakStart = 222,
      walkPhase = null,
      isWalking = false,
    } = params

    let env = null
    if (
      worldTerrain &&
      (params.riverFlux == null || params.oceanProximity == null || params.forestProximity == null)
    ) {
      env = sampleWorldAudioEnv(worldTerrain, camX, camZ, peakStart)
    }

    const groundY = params.groundY != null ? params.groundY : (env?.groundY ?? 60)
    const gust =
      params.gust != null ? params.gust : evalWindGustJS(camX, camZ, groundY, time, windStrength)
    const riverFlux = params.riverFlux != null ? params.riverFlux : (env?.riverFlux ?? 0)
    const oceanProximity =
      params.oceanProximity != null ? params.oceanProximity : (env?.oceanProximity ?? 0)
    const forestProximity =
      params.forestProximity != null ? params.forestProximity : (env?.forestProximity ?? 0.7)
    const surfaceType = params.surfaceType || env?.surfaceType || 'forest'

    this.lastGust = gust
    this.lastSurfaceType = surfaceType

    const gains = computeAudioLayerGains({
      camAlt,
      windStrength,
      gust,
      riverFlux,
      oceanProximity,
      forestProximity,
    })
    this.lastGains = gains

    // Trigger walk-mode footsteps cleanly when sin(walkPhase) crosses bottom dead center (3*pi/2 + 2*pi*k)
    if (isWalking && Number.isFinite(walkPhase)) {
      const stepCycle = Math.floor((walkPhase - Math.PI * 1.5) / TAU + 0.5)
      if (this._lastStepCycle !== null && stepCycle > this._lastStepCycle) {
        this.triggerStep(surfaceType)
      }
      this._lastStepCycle = stepCycle
    } else if (!isWalking) {
      this._lastStepCycle = Number.isFinite(walkPhase)
        ? Math.floor((walkPhase - Math.PI * 1.5) / TAU + 0.5)
        : null
    }

    if (!this.enabled || !this.ctx || !this._nodes) {
      return gains
    }

    const now = this.ctx.currentTime || 0
    const n = this._nodes
    const breaker = evalSurfBreakerEnvelope(time, gains.surfLfoHz)
    const surfCutoffHz = gains.surfMinHz + (gains.surfMaxHz - gains.surfMinHz) * breaker
    const surfLiveGain = gains.surfGain * (0.48 + 0.68 * breaker)

    this._setParamSmooth(n.masterGain.gain, gains.masterGain, now, 0.08)
    this._setParamSmooth(n.windGain.gain, gains.windGain, now, 0.08)
    this._setParamSmooth(n.rustleGain.gain, gains.rustleGain, now, 0.07)
    this._setParamSmooth(n.windLowpass.frequency, gains.windCutoffHz, now, 0.08)
    this._setParamSmooth(n.rustleBandpass.frequency, gains.rustleCutoffHz, now, 0.08)

    this._setParamSmooth(n.riverGain.gain, gains.riverGain, now, 0.09)
    this._setParamSmooth(n.bubbleGain.gain, gains.riverBubbleGain, now, 0.09)
    this._setParamSmooth(n.riverFilter.frequency, gains.riverCutoffHz, now, 0.09)

    this._setParamSmooth(n.surfGain.gain, surfLiveGain, now, 0.1)
    this._setParamSmooth(n.surfFilter.frequency, surfCutoffHz, now, 0.1)

    return gains
  }

  /**
   * Synthesizes a 65 ms procedural footstep crunch/grit/thud burst tuned to `surfaceType`
   * (`'forest' | 'meadow' | 'sand' | 'cobble' | 'rock'`). Safe no-op when disabled or in Node.
   */
  triggerStep(surfaceType = 'forest', intensity = 1.0) {
    const key = String(surfaceType || 'forest').toLowerCase()
    const profile = FOOTSTEP_PROFILES[key] || FOOTSTEP_PROFILES.forest
    this.lastSurfaceType = key

    if (!this.enabled || !this.ctx || !this._nodes) {
      return { triggered: false, surfaceType: key }
    }

    const atmo = this.lastGains?.footstepGain ?? 1.0
    if (atmo < 0.005) {
      return { triggered: false, surfaceType: key }
    }

    const now = this.ctx.currentTime || 0
    if (this._lastFootstepTime >= 0 && now - this._lastFootstepTime < 0.12) {
      return { triggered: false, surfaceType: key }
    }
    this._lastFootstepTime = now
    this.stepCount++

    const ctx = this.ctx
    const n = this._nodes
    const ampScale = clampJS(intensity, 0.15, 1.5) * atmo
    const jitter = 0.93 + this._stepRng() * 0.14
    const dur = profile.dur

    // Filtered crunch/grit burst (65 ms)
    const noiseSrc = ctx.createBufferSource()
    noiseSrc.buffer = key === 'sand' || key === 'cobble' ? n.whiteBuf : n.pinkBuf
    const maxOffset = Math.max(0.01, noiseSrc.buffer.duration - dur - 0.02)
    const startOffset = this._stepRng() * maxOffset

    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = profile.freq * jitter
    bp.Q.value = profile.q

    const env = ctx.createGain()
    const peak = Math.max(0.0002, profile.noiseAmp * ampScale)
    if (typeof env.gain.setValueAtTime === 'function') {
      env.gain.setValueAtTime(0.0001, now)
      env.gain.linearRampToValueAtTime(peak, now + 0.006)
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    } else {
      env.gain.value = peak
    }

    noiseSrc.connect(bp)
    bp.connect(env)
    env.connect(n.masterGain)

    // Subtle low heel-strike thud (45 ms)
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    const thudEnv = ctx.createGain()
    const thudPeak = Math.max(0.0002, profile.thudAmp * ampScale)
    if (typeof osc.frequency.setValueAtTime === 'function') {
      osc.frequency.setValueAtTime(profile.thudStart * jitter, now)
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, profile.thudEnd), now + 0.045)
    } else {
      osc.frequency.value = profile.thudStart * jitter
    }
    if (typeof thudEnv.gain.setValueAtTime === 'function') {
      thudEnv.gain.setValueAtTime(0.0001, now)
      thudEnv.gain.linearRampToValueAtTime(thudPeak, now + 0.004)
      thudEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.048)
    } else {
      thudEnv.gain.value = thudPeak
    }

    osc.connect(thudEnv)
    thudEnv.connect(n.masterGain)

    noiseSrc.onended = () => {
      try {
        noiseSrc.disconnect()
        bp.disconnect()
        env.disconnect()
      } catch {}
    }
    osc.onended = () => {
      try {
        osc.disconnect()
        thudEnv.disconnect()
      } catch {}
    }

    noiseSrc.start(now, startOffset, dur + 0.01)
    osc.start(now)
    osc.stop(now + 0.052)

    return { triggered: true, surfaceType: key, durationSec: dur }
  }

  dispose() {
    this.enabled = false
    if (this._nodes) {
      const stopSafe = (node) => {
        try {
          node?.stop?.()
          node?.disconnect?.()
        } catch {}
      }
      stopSafe(this._nodes.windSrc)
      stopSafe(this._nodes.riverSrc)
      stopSafe(this._nodes.bubbleSrc)
      stopSafe(this._nodes.bubbleLfo)
      stopSafe(this._nodes.surfSrc)
      try {
        this._nodes.masterGain?.disconnect?.()
      } catch {}
      this._nodes = null
    }
    if (this.ctx) {
      try {
        if (typeof this.ctx.close === 'function') {
          Promise.resolve(this.ctx.close()).catch(() => {})
        }
      } catch {}
      this.ctx = null
    }
  }
}
