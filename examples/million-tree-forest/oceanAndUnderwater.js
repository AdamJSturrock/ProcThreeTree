import * as T from 'three/webgpu'
import {
  abs,
  clamp,
  cos,
  cross,
  dot,
  exp,
  float,
  fract,
  hash,
  instanceIndex,
  max,
  min,
  mix,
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
const GRAVITY = 9.81
const DEFAULT_AXIAL_TILT_RAD = 0.4091 // Earth's 23.44 deg axial obliquity
const LUNAR_INCLINATION_RAD = (5.145 * Math.PI) / 180 // Real 5.145 deg lunar orbital inclination
const LUNAR_SYNODIC_DAYS = 29.53059

// ── 1. TRUE 3D GERSTNER / TROCHOIDAL OCEAN WAVE SYSTEM (EXACT JS + TSL TWINS) ──

function makeGerstnerWave(wavelength, amplitude, steepness, angleDeg, phase) {
  const rad = (angleDeg * Math.PI) / 180
  const dx = Math.cos(rad)
  const dz = Math.sin(rad)
  const k = TAU / wavelength
  const omega = Math.sqrt(GRAVITY * k) // Deep-water dispersion relation: omega = sqrt(g * k)
  const horizAmp = steepness / k // So k * horizAmp === steepness, guaranteeing sum(steepness) < 1 -> non-folding!
  return Object.freeze({
    wavelength,
    amplitude,
    steepness,
    horizAmp,
    dirX: dx,
    dirZ: dz,
    k,
    omega,
    phase,
  })
}

/**
 * 6 non-commensurate directional ocean wave trains spreading +/- 45 deg around the
 * prevailing swell + cross-swell, obeying exact deep-water dispersion (omega = sqrt(9.81 * k)).
 *
 * Total vertical half-amplitude sum = 1.45 m (peak-to-trough up to 2.90 m open ocean).
 * Total horizontal steepness sum = 0.71 < 1.0 (sharp trochoidal crests, zero self-folding!).
 */
export const GERSTNER_WAVES = Object.freeze([
  makeGerstnerWave(138.0, 0.58, 0.14, -72.0, 0.0),
  makeGerstnerWave(79.0, 0.38, 0.14, -104.0, 1.37),
  makeGerstnerWave(43.0, 0.24, 0.13, -36.0, 2.91),
  makeGerstnerWave(23.0, 0.135, 0.12, -88.0, 4.18),
  makeGerstnerWave(11.5, 0.075, 0.1, -51.0, 0.73),
  makeGerstnerWave(5.7, 0.04, 0.08, -116.0, 5.29),
])

export const GERSTNER_MAX_AMPLITUDE = GERSTNER_WAVES.reduce((acc, w) => acc + w.amplitude, 0)
const MAX_STEEPNESS_SCALE = 1.25 // 1.25 * 0.71 = 0.8875 < 1.0 -> Jacobian strictly positive even in storms

function clampJS(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v))
}

function smoothstepJS(e0, e1, x) {
  const t = clampJS((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

/**
 * Exact JS twin of `evalGerstnerWaveTSL`.
 *
 * Evaluates 6 directional 3D trochoidal Gerstner waves at world horizontal coordinates `(wx, wz)`
 * and `time` (seconds), scaled by `ampScale` (`0` = flat calm, `0.05` = sheltered cove, `1.0` = open ocean).
 *
 * Returns `{ dx, dy, dz, nx, ny, nz, foam, crest }`:
 * - `dx, dy, dz`: 3D trochoidal vertex displacement in meters
 * - `nx, ny, nz`: exact unit analytical surface normal (derived from partial-derivative tangent cross product)
 * - `crest`: positive wave crest elevation in meters (`max(0, dy)`)
 * - `foam`: breaking-wave Jacobian compression & crest whitecap factor in `[0, 1]`
 */
export function evalGerstnerWaveJS(wx, wz, time, ampScale = 1.0) {
  const amp = Number.isFinite(ampScale) ? Math.max(0.0, ampScale) : 1.0
  if (amp <= 0.0) {
    return { dx: 0, dy: 0, dz: 0, nx: 0, ny: 1, nz: 0, foam: 0, crest: 0 }
  }

  const steepScale = Math.min(amp, MAX_STEEPNESS_SCALE)
  let dx = 0.0
  let dy = 0.0
  let dz = 0.0

  // Partial derivatives of displaced surface P(x, z) = (x + dx, dy, z + dz):
  // Tx = (txx, tyx, tzx), Tz = (txz, tyz, tzz); note tzx === txz by symmetry of D_x * D_z.
  let txx = 1.0
  let txz = 0.0
  let tzz = 1.0
  let tyx = 0.0
  let tyz = 0.0

  for (let i = 0; i < GERSTNER_WAVES.length; i++) {
    const w = GERSTNER_WAVES[i]
    const theta = w.k * (w.dirX * wx + w.dirZ * wz) - w.omega * time + w.phase
    const c = Math.cos(theta)
    const s = Math.sin(theta)

    const a = w.amplitude * amp
    const h = w.horizAmp * steepScale
    const ka = w.k * a
    const kh = w.steepness * steepScale // === w.k * h

    dx += w.dirX * h * c
    dy += a * s
    dz += w.dirZ * h * c

    const khs = kh * s
    txx -= w.dirX * w.dirX * khs
    txz -= w.dirX * w.dirZ * khs
    tzz -= w.dirZ * w.dirZ * khs

    const kac = ka * c
    tyx += w.dirX * kac
    tyz += w.dirZ * kac
  }

  // Right-handed upward normal: N = normalize(Tz x Tx)
  // Tz = (txz, tyz, tzz), Tx = (txx, tyx, txz)
  const rx = tyz * txz - tzz * tyx
  const ry = tzz * txx - txz * txz // === horizontal Jacobian determinant J > 0!
  const rz = txz * tyx - tyz * txx
  const invLen = 1.0 / (Math.hypot(rx, ry, rz) || 1.0)

  const jac = ry
  const compress = clampJS(1.0 - jac, 0.0, 1.0)
  const crest = Math.max(0.0, dy)
  const crestNorm = clampJS(crest / (GERSTNER_MAX_AMPLITUDE * Math.max(amp, 1e-4)), 0.0, 1.0)
  const foam = smoothstepJS(0.18, 0.62, compress * 0.78 + crestNorm * 0.42) * smoothstepJS(0.02, 0.18, amp)

  return {
    dx,
    dy,
    dz,
    nx: rx * invLen,
    ny: ry * invLen,
    nz: rz * invLen,
    foam,
    crest,
  }
}

/**
 * Exact TSL / WebGPU twin of `evalGerstnerWaveJS`.
 *
 * Ready to drop directly into `waterMeshes` vertex (`positionNode`) and fragment shading.
 * WGSL-safe, zero `pow()`, zero texture fetches, zero NaN.
 *
 * Returns `{ disp, normal, foam, crest }`:
 * - `disp`: `vec3(dx, dy, dz)` 3D trochoidal displacement
 * - `normal`: unit `vec3(nx, ny, nz)` analytical surface normal
 * - `foam`: `float` in `[0, 1]` breaking-wave Jacobian whitecap mask
 * - `crest`: `float` positive crest elevation in meters (`max(0, dy)`)
 */
export function evalGerstnerWaveTSL(wx, wz, timeNode, ampScaleNode = float(1.0)) {
  const x = float(wx)
  const z = float(wz)
  const t = float(timeNode)
  const amp = max(float(0.0), float(ampScaleNode))
  const steepScale = min(amp, float(MAX_STEEPNESS_SCALE))

  let dx = float(0.0)
  let dy = float(0.0)
  let dz = float(0.0)

  let txx = float(1.0)
  let txz = float(0.0)
  let tzz = float(1.0)
  let tyx = float(0.0)
  let tyz = float(0.0)

  for (let i = 0; i < GERSTNER_WAVES.length; i++) {
    const w = GERSTNER_WAVES[i]
    const theta = x
      .mul(w.k * w.dirX)
      .add(z.mul(w.k * w.dirZ))
      .sub(t.mul(w.omega))
      .add(w.phase)
    const c = cos(theta)
    const s = sin(theta)

    const a = amp.mul(w.amplitude)
    const h = steepScale.mul(w.horizAmp)
    const ka = a.mul(w.k)
    const kh = steepScale.mul(w.steepness)

    dx = dx.add(c.mul(h).mul(w.dirX))
    dy = dy.add(s.mul(a))
    dz = dz.add(c.mul(h).mul(w.dirZ))

    const khs = kh.mul(s)
    txx = txx.sub(khs.mul(w.dirX * w.dirX))
    txz = txz.sub(khs.mul(w.dirX * w.dirZ))
    tzz = tzz.sub(khs.mul(w.dirZ * w.dirZ))

    const kac = ka.mul(c)
    tyx = tyx.add(kac.mul(w.dirX))
    tyz = tyz.add(kac.mul(w.dirZ))
  }

  // Right-handed analytical surface normal: N = normalize(Tz x Tx)
  const txVec = vec3(txx, tyx, txz)
  const tzVec = vec3(txz, tyz, tzz)
  const rawN = cross(tzVec, txVec)
  const nLen = sqrt(dot(rawN, rawN).add(1e-6))
  const normal = rawN.div(nLen)

  // Horizontal Jacobian determinant J = txx * tzz - txz * txz (drops on sharp crests)
  const jac = txx.mul(tzz).sub(txz.mul(txz))
  const compress = clamp(float(1.0).sub(jac), 0.0, 1.0)
  const crest = max(float(0.0), dy)
  const crestNorm = clamp(crest.div(max(amp, float(1e-4)).mul(GERSTNER_MAX_AMPLITUDE)), 0.0, 1.0)
  const foam = smoothstep(float(0.18), float(0.62), compress.mul(0.78).add(crestNorm.mul(0.42))).mul(
    smoothstep(float(0.02), float(0.18), amp),
  )

  return {
    disp: vec3(dx, dy, dz),
    normal,
    foam,
    crest,
  }
}

// ── 2. UNDERWATER CAUSTICS & SNELL'S WINDOW UNDERSIDE WATER SHADER HELPERS (TSL) ──

/**
 * Dual-octave animated domain-warped analytic underwater caustic interference network.
 * Zero extra texture binds, WGSL-safe (no `pow()`), shimmering golden-cyan ribbons in shallow
 * sunlit water (`0.3..25 m`), fading naturally with depth (`exp(-waterDepth * 0.055)`) and sun elevation.
 *
 * Returns a `vec3` RGB caustic light contribution ready to add onto seabed/submerged terrain shading.
 */
export function evalUnderwaterCausticsTSL(wx, wz, waterDepth, timeNode, sunDirNode) {
  const x = float(wx)
  const z = float(wz)
  const depth = max(float(0.0), float(waterDepth))
  const t = float(timeNode)
  const sun = normalize(sunDirNode)

  // Project caustics along refracted sun direction onto the seabed
  const projDiv = max(float(0.35), sun.y)
  const projScale = depth.mul(0.55).div(projDiv)
  const px = x.sub(sun.x.mul(projScale))
  const pz = z.sub(sun.z.mul(projScale))

  // Octave 1: primary ~3.2 m domain-warped 3-wave caustic interference network
  const p1 = vec2(px, pz).mul(0.58)
  const w1x = sin(p1.y.mul(1.7).add(t.mul(1.35)))
    .mul(0.65)
    .add(cos(p1.x.mul(1.3).sub(t.mul(0.95))).mul(0.45))
  const w1y = cos(p1.x.mul(1.6).add(t.mul(1.15)))
    .mul(0.65)
    .add(sin(p1.y.mul(1.4).add(t.mul(0.85))).mul(0.45))
  const q1 = p1.add(vec2(w1x, w1y))

  const a1 = sin(q1.x.mul(2.1).add(q1.y.mul(0.9)).add(t.mul(1.1)))
  const b1 = sin(q1.x.mul(-1.2).add(q1.y.mul(2.0)).sub(t.mul(1.4)))
  const c1 = sin(q1.x.mul(0.85).sub(q1.y.mul(1.95)).add(t.mul(0.75)))
  const ridge1 = max(float(0.0), float(1.0).sub(abs(a1.add(b1).add(c1)).mul(0.42)))
  const r1Sq = ridge1.mul(ridge1)
  const caustic1 = r1Sq.mul(r1Sq)

  // Octave 2: finer ~1.4 m caustic shimmer rotated 37 deg to eliminate axis alignment
  const cRot = 0.7986355
  const sRot = 0.601815
  const p2 = vec2(px.mul(cRot).sub(pz.mul(sRot)), px.mul(sRot).add(pz.mul(cRot))).mul(1.28)
  const w2x = sin(p2.y.mul(1.5).sub(t.mul(1.85))).mul(0.55)
  const w2y = cos(p2.x.mul(1.6).add(t.mul(1.65))).mul(0.55)
  const q2 = p2.add(vec2(w2x, w2y))

  const a2 = sin(q2.x.mul(2.3).add(t.mul(1.7)))
  const b2 = sin(q2.y.mul(2.1).sub(q2.x.mul(1.1)).add(t.mul(1.3)))
  const c2 = sin(q2.x.mul(-1.4).sub(q2.y.mul(1.8)).sub(t.mul(2.1)))
  const ridge2 = max(float(0.0), float(1.0).sub(abs(a2.add(b2).add(c2)).mul(0.44)))
  const r2Sq = ridge2.mul(ridge2)
  const caustic2 = r2Sq.mul(r2Sq)

  // Sharp focus ribbons + bright caustic filament intersections
  const pattern = caustic1.mul(0.68).add(caustic2.mul(0.52)).add(caustic1.mul(caustic2).mul(0.85))

  // Depth & sun-elevation attenuation (bright in 0.3..25 m, smooth shoreline & twilight fades)
  const shallowIn = smoothstep(float(0.08), float(0.65), depth)
  const depthAtten = exp(depth.negate().mul(0.055))
  const sunFade = smoothstep(float(0.02), float(0.28), sun.y)

  // Golden shallow sunlight shifting smoothly toward turquoise-cyan with depth
  const causticCol = mix(vec3(1.15, 1.05, 0.82), vec3(0.28, 0.94, 1.08), clamp(depth.div(18.0), 0.0, 1.0))

  return causticCol.mul(pattern).mul(shallowIn).mul(depthAtten).mul(sunFade)
}

/**
 * Physically-based underwater Snell's Window & Total Internal Reflection (TIR) surface shader.
 *
 * Water-to-air index ratio `n = 1.333`, critical angle `sin(theta_c) = 0.75`, `cos(theta_c) = 0.6614`.
 * - Inside Snell's Window (`dot(viewDir, -normalW) > 0.62`): refracted sunlit sky, blazing distorted
 *   solar disc/corona, and bright rippled turquoise critical-angle rim.
 * - Outside Snell's Window (`< 0.62`): deep-ocean teal Total Internal Reflection (TIR) reflecting
 *   abyssal depths below with shimmering specular wave undersides.
 *
 * Expects `viewDir = normalize(camPos - surfacePos)` (pointing downward toward the submerged camera)
 * and `normalW` pointing upward out of the water. Returns a `vec3` shaded RGB color.
 */
export function shadeWaterUndersideTSL({
  viewDir,
  normalW,
  sunDir,
  skyTopCol = vec3(0.24, 0.48, 0.82),
  skyHorCol = vec3(0.68, 0.82, 0.94),
  sunCol = vec3(1.0, 0.95, 0.84),
  sunGlowCol = vec3(1.0, 0.88, 0.68),
  submergeDepth = float(2.0),
} = {}) {
  const vDir = normalize(viewDir)
  const underN = normalize(normalW).negate() // Downward-facing underside normal
  const sun = normalize(sunDir)
  const depthM = max(float(0.0), float(submergeDepth))

  const cosTheta = dot(vDir, underN)
  const cosClamped = clamp(cosTheta, 0.0, 1.0)

  // Snell's Window mask centered at critical angle cos(theta_c) = 0.6614 (n = 1.333)
  const snellWindow = smoothstep(float(0.6), float(0.71), cosTheta)

  // Bright turquoise chromatic critical-angle rim right along the edge of Snell's Window
  const rimDelta = abs(cosTheta.sub(0.655))
  const snellRim = exp(rimDelta.mul(rimDelta).negate().mul(260.0))

  // Exact Snell's law refraction from water (n1 = 1.3333) into air (n2 = 1.0)
  // Incident ray from camera to surface is I = -vDir
  const eta = float(1.3333333)
  const sin2T = eta.mul(eta).mul(max(float(0.0), float(1.0).sub(cosClamped.mul(cosClamped))))
  const cosT = sqrt(max(float(0.0001), float(1.0).sub(sin2T)))
  const rawRefr = vDir.negate().mul(eta).add(underN.mul(eta.mul(cosClamped).sub(cosT)))
  const refrDir = rawRefr.div(sqrt(dot(rawRefr, rawRefr).add(1e-6)))

  // Refracted sky gradient + blazing distorted solar disc & corona
  const skyUp = clamp(refrDir.y, 0.0, 1.0)
  const refrSky = mix(skyHorCol, skyTopCol, sqrt(skyUp))

  const sunVis = smoothstep(float(-0.04), float(0.14), sun.y)
  const dayLight = mix(float(0.16), float(1.0), smoothstep(float(-0.08), float(0.28), sun.y))
  const sunDot = max(float(0.0), dot(refrDir, sun))
  const s2 = sunDot.mul(sunDot)
  const s4 = s2.mul(s2)
  const s8 = s4.mul(s4)
  const s16 = s8.mul(s8)
  const corona = s8.mul(0.52).add(s16.mul(1.25))
  const disc = smoothstep(float(0.985), float(0.9985), sunDot).mul(3.6)
  const sunBurst = sunGlowCol.mul(corona).add(sunCol.mul(disc)).mul(sunVis)

  // Fresnel transmission peaks overhead and tapers gently approaching the critical angle
  const windowFresnel = clamp(cosClamped.sub(0.6).div(0.4), 0.0, 1.0)
  const transmitCol = refrSky.add(sunBurst).mul(mix(float(0.68), float(1.08), windowFresnel))

  // Outside Snell's Window: Total Internal Reflection (TIR) of abyssal ocean depths + wave shimmer
  const incDir = vDir.negate()
  const tirRefl = incDir.sub(underN.mul(dot(incDir, underN).mul(2.0)))
  const abyssalDeep = vec3(0.006, 0.048, 0.088)
  const abyssalMid = vec3(0.024, 0.165, 0.225)
  const tirGrad = clamp(tirRefl.y.negate().mul(0.5).add(0.5), 0.0, 1.0)
  const tirBase = mix(abyssalMid, abyssalDeep, tirGrad).mul(dayLight)

  // Shimmering specular wave undersides catching refracted downward sunlight
  const downSun = normalize(vec3(sun.x, max(float(0.16), sun.y), sun.z))
  const halfVecRaw = vDir.add(downSun)
  const halfVec = halfVecRaw.div(sqrt(dot(halfVecRaw, halfVecRaw).add(1e-6)))
  const ndh = max(float(0.0), dot(underN, halfVec))
  const h2 = ndh.mul(ndh)
  const h4 = h2.mul(h2)
  const h8 = h4.mul(h4)
  const h16 = h8.mul(h8)
  const shimmer = mix(vec3(0.16, 0.72, 0.84), sunGlowCol, 0.42).mul(h16.mul(0.85).add(h4.mul(0.12))).mul(sunVis)
  const tirCol = tirBase.add(shimmer)

  // Rippled turquoise rim along the critical-angle ring
  const rimCol = mix(vec3(0.12, 0.78, 0.88), skyHorCol.mul(vec3(0.68, 1.05, 1.08)), 0.45)
    .mul(dayLight)
    .mul(snellRim)
    .mul(0.92)

  // Beer-Lambert underwater depth absorption (red absorbs fastest, blue-teal penetrates deepest)
  const transmittance = vec3(
    exp(depthM.negate().mul(0.11)),
    exp(depthM.negate().mul(0.038)),
    exp(depthM.negate().mul(0.024)),
  )
  const deepAmbient = vec3(0.01, 0.075, 0.125).mul(dayLight)
  const rawUnderside = mix(tirCol, transmitCol, snellWindow).add(rimCol)
  const depthBlend = clamp(exp(depthM.negate().mul(0.018)), 0.12, 1.0)

  return mix(deepAmbient, rawUnderside.mul(transmittance), depthBlend)
}

// ── 3. UNDERWATER VOLUMETRIC PARTICLES / MARINE SNOW & SUNBEAM GOD-RAYS ──────

export const UNDERWATER_PLANKTON_COUNT = 1200
export const UNDERWATER_SUNBEAM_COUNT = 48
export const UNDERWATER_MAX_DEPTH_M = 60.0

function setVec3FromInput(target, src) {
  if (!src) return
  if (typeof src.x === 'number') {
    target.set(src.x, src.y, src.z)
  } else if (Array.isArray(src) && src.length >= 3) {
    target.set(src[0], src[1], src[2])
  }
}

/**
 * Creates a lightweight GPU-animated underwater atmosphere environment (`THREE.Group`) containing:
 * 1. Drifting translucent sunlit plankton, marine snow & rising micro-bubbles (`InstancedMesh`, toroidal GPU wrap)
 * 2. Soft additive diagonal volumetric underwater sunbeam shafts anchored around the submerged camera (`InstancedMesh`)
 *
 * Whenever the camera is above water (`submergeDepth <= 0.01`), `group.visible` is set to `false` -> **0.00 ms GPU cost above water!**
 */
export function createUnderwaterEnvironment({
  u = null,
  planktonCount = UNDERWATER_PLANKTON_COUNT,
  sunbeamCount = UNDERWATER_SUNBEAM_COUNT,
} = {}) {
  const initCam = u?.camPos?.value ? u.camPos.value.clone() : new T.Vector3(0, 0, 0)
  const initSun = u?.sunDir?.value ? u.sunDir.value.clone().normalize() : new T.Vector3(0.35, 0.85, 0.39).normalize()
  const initTime = u?.time?.value ?? 0

  const uCamPos = uniform(initCam)
  const uSeaLevel = uniform(0.0)
  const uSubmergeDepth = uniform(0.0)
  const uSunDir = uniform(initSun)
  const uTime = uniform(initTime)
  const uBeamFade = uniform(0.0)
  const uPlanktonFade = uniform(0.0)
  const uSunFade = uniform(1.0)

  // ── Mesh A: Toroidal GPU-animated Marine Snow, Sunlit Plankton & Micro-Bubbles ──
  const BOX_X = 32.0
  const BOX_Y = 18.0
  const BOX_Z = 32.0

  const planktonGeo = new T.PlaneGeometry(1, 1)
  const planktonMat = new T.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
  })

  const pIdx = uint(instanceIndex)
  const pr0 = hash(pIdx.mul(uint(2654435761)).add(uint(19)))
  const pr1 = hash(pIdx.mul(uint(2246822519)).add(uint(71)))
  const pr2 = hash(pIdx.mul(uint(3266489917)).add(uint(113)))
  const pr3 = hash(pIdx.mul(uint(668265263)).add(uint(157)))
  const pr4 = hash(pIdx.mul(uint(374761393)).add(uint(211)))

  const isBubble = smoothstep(float(0.76), float(0.82), pr4) // ~21% rising micro-bubbles, ~79% drifting plankton/marine snow
  const phaseP = pr0.mul(TAU).add(pr1.mul(3.7))

  // Gentle submerged drift + rising bubbles
  const driftX = sin(uTime.mul(0.55).add(phaseP)).mul(0.65).add(uTime.mul(0.28))
  const driftZ = cos(uTime.mul(0.48).add(phaseP.mul(1.2))).mul(0.65).sub(uTime.mul(0.18))
  const bubbleRise = uTime.mul(mix(float(-0.12), float(0.72), isBubble)).mul(mix(float(0.75), float(1.35), pr3))
  const bobY = sin(uTime.mul(0.9).add(pr2.mul(TAU))).mul(0.22)

  // Seamless toroidal wrapping centered on submerged camera
  const relX = fract(pr0.add(driftX.sub(uCamPos.x).div(BOX_X))).sub(0.5).mul(BOX_X)
  const relY = fract(pr1.add(bubbleRise.add(bobY).sub(uCamPos.y).div(BOX_Y))).sub(0.5).mul(BOX_Y)
  const relZ = fract(pr2.add(driftZ.sub(uCamPos.z).div(BOX_Z))).sub(0.5).mul(BOX_Z)

  const worldPosP = uCamPos.add(vec3(relX, relY, relZ))
  const belowSurfaceMask = smoothstep(float(0.05), float(0.55), uSeaLevel.sub(worldPosP.y))

  // Distance fade near camera lens and box edges so zero popping occurs
  const toCamP = uCamPos.sub(worldPosP)
  const distP = sqrt(dot(toCamP, toCamP).add(1e-5))
  const nearFadeP = smoothstep(float(0.45), float(1.6), distP)
  const edgeFadeP = float(1.0).sub(smoothstep(float(10.5), float(15.5), distP))

  // Camera-facing billboard basis (WGSL-safe)
  const viewDirP = toCamP.div(distP)
  const rightRawP = cross(vec3(0.0, 1.0, 0.0), viewDirP)
  const rightLenP = sqrt(dot(rightRawP, rightRawP).add(1e-5))
  const rightP = rightRawP.div(rightLenP)
  const upP = cross(viewDirP, rightP)

  const moteSize = mix(float(0.022), float(0.072), pr3).mul(mix(float(1.0), float(0.75), isBubble))
  const quadOffsetP = rightP
    .mul(positionGeometry.x.mul(moteSize))
    .add(upP.mul(positionGeometry.y.mul(moteSize)))

  planktonMat.positionNode = worldPosP.add(quadOffsetP)

  const vPDepthBelow = varying(max(float(0.0), uSeaLevel.sub(worldPosP.y)))
  const vPIsBubble = varying(isBubble)
  const vPAlpha = varying(nearFadeP.mul(edgeFadeP).mul(belowSurfaceMask))
  const vPSeed = varying(pr3)

  const pUv = uv().sub(0.5).mul(2.0)
  const pRadSq = dot(pUv, pUv)
  const pDisc = float(1.0).sub(smoothstep(float(0.25), float(1.0), pRadSq))
  const pRim = smoothstep(float(0.32), float(0.78), pRadSq).mul(pDisc)
  const pDepthAtten = exp(vPDepthBelow.negate().mul(0.032))
  const pDay = mix(float(0.18), float(1.0), uSunFade)

  const planktonTint = mix(vec3(0.52, 0.86, 0.78), vec3(0.92, 0.96, 0.74), vPSeed)
  const bubbleTint = mix(vec3(0.58, 0.92, 1.0), vec3(0.95, 1.0, 1.0), pRim)
  planktonMat.colorNode = mix(planktonTint, bubbleTint, vPIsBubble).mul(pDepthAtten).mul(pDay)
  planktonMat.opacityNode = pDisc
    .mul(mix(float(0.38), float(0.62), vPIsBubble))
    .mul(vPAlpha)
    .mul(uPlanktonFade)

  const planktonMesh = new T.InstancedMesh(planktonGeo, planktonMat, planktonCount)
  planktonMesh.name = 'underwaterPlankton'
  planktonMesh.frustumCulled = false

  // ── Mesh B: Volumetric Diagonal Underwater Sunbeam God-Ray Shafts ──
  const BEAM_SPAN = 42.0
  const sunbeamGeo = new T.PlaneGeometry(1, 1)
  const sunbeamMat = new T.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    fog: false,
  })

  const bIdx = uint(instanceIndex)
  const br0 = hash(bIdx.mul(uint(2654435761)).add(uint(31)))
  const br1 = hash(bIdx.mul(uint(2246822519)).add(uint(89)))
  const br2 = hash(bIdx.mul(uint(3266489917)).add(uint(149)))
  const br3 = hash(bIdx.mul(uint(668265263)).add(uint(223)))

  // Refracted downward sunbeam axis inside water (Snell's law air->water: sin(theta_w) = sin(theta_a) / 1.333)
  const sunHorizX = uSunDir.x.negate().mul(0.75)
  const sunHorizZ = uSunDir.z.negate().mul(0.75)
  const sunDownY = sqrt(max(float(0.18), float(1.0).sub(sunHorizX.mul(sunHorizX).add(sunHorizZ.mul(sunHorizZ))))).negate()
  const beamAxisRaw = vec3(sunHorizX, sunDownY, sunHorizZ)
  const beamAxis = beamAxisRaw.div(sqrt(dot(beamAxisRaw, beamAxisRaw).add(1e-6)))

  // Toroidal horizontal anchor grid centered on submerged camera, with gentle surface-wave sway
  const waveSwayX = sin(uTime.mul(0.62).add(br0.mul(TAU))).mul(0.85)
  const waveSwayZ = cos(uTime.mul(0.54).add(br1.mul(TAU))).mul(0.85)
  const bRelX = fract(br0.add(waveSwayX.sub(uCamPos.x).div(BEAM_SPAN))).sub(0.5).mul(BEAM_SPAN)
  const bRelZ = fract(br1.add(waveSwayZ.sub(uCamPos.z).div(BEAM_SPAN))).sub(0.5).mul(BEAM_SPAN)

  const shaftLength = mix(float(22.0), float(42.0), br2)
  const shaftWidth = mix(float(1.6), float(4.2), br3)

  // Anchor top of each shaft at the water surface (offset slightly along -beamAxis so shafts cover camera depth)
  const surfaceAnchor = vec3(uCamPos.x.add(bRelX), uSeaLevel, uCamPos.z.add(bRelZ))
  const shaftCenter = surfaceAnchor.add(beamAxis.mul(shaftLength.mul(0.5)))

  // Cylindrical billboarding around the refracted shaft axis
  const camToShaft = uCamPos.sub(shaftCenter)
  const beamRightRaw = cross(camToShaft, beamAxis)
  const beamRight = beamRightRaw.div(sqrt(dot(beamRightRaw, beamRightRaw).add(1e-5)))

  // PlaneGeometry y in [-0.5, 0.5] -> map top (+0.5) to surfaceAnchor, bottom (-0.5) to tip
  const alongOffset = beamAxis.mul(float(0.5).sub(positionGeometry.y).mul(shaftLength))
  const acrossOffset = beamRight.mul(positionGeometry.x.mul(shaftWidth))
  const beamWorldPos = surfaceAnchor.add(alongOffset).add(acrossOffset)

  sunbeamMat.positionNode = beamWorldPos

  // Radial distance fade + wave-focusing shimmer modulation
  const horizDistB = sqrt(bRelX.mul(bRelX).add(bRelZ.mul(bRelZ)).add(1e-5))
  const bEdgeFade = float(1.0).sub(smoothstep(float(12.0), float(20.5), horizDistB))
  const bNearFade = smoothstep(float(1.2), float(3.8), horizDistB)
  const shimmerWave = sin(uTime.mul(1.15).add(br0.mul(17.3)).add(br2.mul(6.1)))
    .mul(0.5)
    .add(0.5)
    .mul(cos(uTime.mul(0.77).sub(br1.mul(13.7))).mul(0.35).add(0.65))

  const vBeamDepth = varying(max(float(0.0), uSeaLevel.sub(beamWorldPos.y)))
  const vBeamMod = varying(bEdgeFade.mul(bNearFade).mul(mix(float(0.45), float(1.0), shimmerWave)))

  const bUv = uv()
  // Soft transverse beam profile (zero hard quad edges!)
  const crossDist = abs(bUv.x.sub(0.5)).mul(2.0)
  const crossSoft = float(1.0).sub(smoothstep(float(0.0), float(1.0), crossDist))
  const crossProfile = crossSoft.mul(crossSoft)
  // Vertical fade at surface entry and deep tip
  const topFade = smoothstep(float(1.0), float(0.86), bUv.y)
  const botFade = smoothstep(float(0.0), float(0.42), bUv.y)
  const depthAttenB = exp(vBeamDepth.negate().mul(0.058))

  const beamCol = mix(vec3(0.72, 0.96, 0.92), vec3(0.14, 0.56, 0.72), clamp(vBeamDepth.div(26.0), 0.0, 1.0))
  sunbeamMat.colorNode = beamCol.mul(depthAttenB)
  sunbeamMat.opacityNode = crossProfile
    .mul(topFade)
    .mul(botFade)
    .mul(vBeamMod)
    .mul(uBeamFade)
    .mul(uSunFade)
    .mul(0.24)

  const sunbeamMesh = new T.InstancedMesh(sunbeamGeo, sunbeamMat, sunbeamCount)
  sunbeamMesh.name = 'underwaterSunbeams'
  sunbeamMesh.frustumCulled = false

  const group = new T.Group()
  group.name = 'underwaterEnvironment'
  group.add(sunbeamMesh)
  group.add(planktonMesh)
  // Hidden by default above water -> 0.00 ms GPU cost above water!
  group.visible = false

  /**
   * Updates the underwater environment around the camera.
   * Returns `true` when submerged and active, `false` when above water (hides `group`).
   */
  function update(camPos, seaLevel = 0.0, submergeDepth = 0.0, sunDir = null, time = undefined) {
    const depth = Number.isFinite(submergeDepth) ? submergeDepth : 0.0
    if (depth <= 0.01) {
      group.visible = false
      uSubmergeDepth.value = 0.0
      uBeamFade.value = 0.0
      uPlanktonFade.value = 0.0
      return false
    }

    setVec3FromInput(uCamPos.value, camPos)
    uSeaLevel.value = Number.isFinite(seaLevel) ? seaLevel : 0.0
    uSubmergeDepth.value = depth

    if (sunDir) {
      setVec3FromInput(uSunDir.value, sunDir)
      if (uSunDir.value.lengthSq() > 1e-8) {
        uSunDir.value.normalize()
      } else {
        uSunDir.value.set(0.35, 0.85, 0.39).normalize()
      }
    }

    if (typeof time === 'number' && Number.isFinite(time)) {
      uTime.value = time
    } else if (u?.time) {
      uTime.value = u.time.value
    }

    const enter = smoothstepJS(0.01, 0.35, depth)
    const beamDepthFade = 1.0 - smoothstepJS(12.0, UNDERWATER_MAX_DEPTH_M, depth)
    const planktonDepthFade = 1.0 - smoothstepJS(25.0, UNDERWATER_MAX_DEPTH_M * 1.4, depth)
    const sunElevFade = smoothstepJS(0.02, 0.32, uSunDir.value.y)

    uBeamFade.value = enter * beamDepthFade
    uPlanktonFade.value = enter * (0.28 + 0.72 * planktonDepthFade)
    uSunFade.value = sunElevFade

    sunbeamMesh.visible = uBeamFade.value * uSunFade.value > 0.005
    planktonMesh.visible = uPlanktonFade.value > 0.005
    group.visible = sunbeamMesh.visible || planktonMesh.visible
    return group.visible
  }

  function dispose() {
    planktonGeo.dispose()
    planktonMat.dispose()
    sunbeamGeo.dispose()
    sunbeamMat.dispose()
  }

  return {
    group,
    planktonMesh,
    sunbeamMesh,
    uniforms: {
      camPos: uCamPos,
      seaLevel: uSeaLevel,
      submergeDepth: uSubmergeDepth,
      sunDir: uSunDir,
      time: uTime,
      beamFade: uBeamFade,
      planktonFade: uPlanktonFade,
      sunFade: uSunFade,
    },
    update,
    dispose,
  }
}

// ── 4. UNIFIED NATURAL PLANETARY SOLAR EPHEMERIS & LOCAL SKY PALETTE ─────────

/**
 * Computes ONE physically consistent unit `sunDir` and `moonDir` for the 24-hour rotating planet
 * with real Earth axial tilt (`23.44 deg = 0.4091 rad` default) and slight lunar orbital inclination
 * (`5.145 deg`) + slow lunar synodic phase progression.
 *
 * Conventions (matching the hero tangent frame at `(0, +R, 0)`):
 * - `+Y` = local zenith, `+X` = East, `-X` = West, `+Z` = South
 * - At `orbitAngle = 0`:
 *   - `hour = 6`  -> sunrise on East horizon (`sunDir = (+1, 0, 0)`)
 *   - `hour = 12` -> solar noon (`sunDir = (0, cos(tilt), sin(tilt))`, elevation `66.56 deg`)
 *   - `hour = 18` -> sunset on West horizon (`sunDir = (-1, 0, 0)`)
 *   - `hour = 0`  -> solar midnight (`sunDir = (0, -cos(tilt), -sin(tilt))`)
 * - Varying `orbitAngle` smoothly sweeps day/night continuously around the full 360 deg globe.
 */
export function computeNaturalSolarState(hour, orbitAngle = 0, axialTiltRad = DEFAULT_AXIAL_TILT_RAD) {
  const rawHour = Number.isFinite(hour) ? hour : 12.0
  const h = ((rawHour % 24) + 24) % 24
  const orb = Number.isFinite(orbitAngle) ? orbitAngle : 0.0
  const tilt = Number.isFinite(axialTiltRad) ? axialTiltRad : DEFAULT_AXIAL_TILT_RAD

  // Hour angle measured from solar noon (12:00 = 0, 6:00 = -pi/2, 18:00 = +pi/2, 0:00 = +/-pi)
  const hourAngle = ((h - 12.0) / 24.0) * TAU
  const theta = hourAngle + orb

  const sinTheta = Math.sin(theta)
  const cosTheta = Math.cos(theta)
  const cosTilt = Math.cos(tilt)
  const sinTilt = Math.sin(tilt)

  // Exact unit solar vector in the tilted equatorial diurnal plane
  const sx = -sinTheta
  const sy = cosTheta * cosTilt
  const sz = cosTheta * sinTilt
  const sLen = Math.hypot(sx, sy, sz) || 1.0
  const sunDir = { x: sx / sLen, y: sy / sLen, z: sz / sLen }

  // Physically inclined lunar ephemeris (~5.145 deg orbital inclination + slow 29.53-day phase lag)
  const lunarLagRad = (rawHour / 24.0) * (TAU / LUNAR_SYNODIC_DAYS) + orb * 0.03386
  const moonTheta = theta + Math.PI - lunarLagRad
  const moonTilt = tilt + LUNAR_INCLINATION_RAD * Math.sin(moonTheta * 0.5 + 0.65)

  const mx0 = -Math.sin(moonTheta)
  const my0 = Math.cos(moonTheta) * Math.cos(moonTilt)
  const mz0 = Math.cos(moonTheta) * Math.sin(moonTilt)

  const incCos = Math.cos(LUNAR_INCLINATION_RAD)
  const incSin = Math.sin(LUNAR_INCLINATION_RAD)
  const mx = mx0 * incCos
  const my = my0
  const mz = mz0 * incCos + mx0 * incSin
  const mLen = Math.hypot(mx, my, mz) || 1.0
  const moonDir = { x: mx / mLen, y: my / mLen, z: mz / mLen }

  const sunElev = sunDir.y
  const moonElev = moonDir.y
  const dayFactor = smoothstepJS(-0.06, 0.28, sunElev)
  const goldenFactor = Math.exp(-Math.pow((sunElev - 0.06) / 0.17, 2))
  const nightFactor = 1.0 - smoothstepJS(-0.14, 0.08, sunElev)
  const starVis = smoothstepJS(-0.05, 0.22, -sunElev)
  const sunMoonDot = sunDir.x * moonDir.x + sunDir.y * moonDir.y + sunDir.z * moonDir.z
  const lunarPhase = clampJS(0.5 * (1.0 - sunMoonDot), 0.0, 1.0)

  return {
    sunDir,
    moonDir,
    sunElev,
    moonElev,
    hour: h,
    orbitAngle: orb,
    axialTiltRad: tilt,
    dayFactor,
    goldenFactor,
    nightFactor,
    starVis,
    lunarPhase,
  }
}

function lerpRGB(a, b, t) {
  const k = clampJS(t, 0, 1)
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
}

function scaleRGB(c, s) {
  return [c[0] * s, c[1] * s, c[2] * s]
}

/**
 * Derives coherent local sky, horizon, fog, sun, cloud, and hemisphere lighting directly
 * from `localSunElev = dot(surfaceNormal, sunDir)`, eliminating Ground <-> Orbit mismatches
 * everywhere on the globe.
 */
export function computeLocalSkyPalette(localSunElev, isAlien = false, weatherDim = 1.0) {
  const elev = clampJS(Number.isFinite(localSunElev) ? localSunElev : 0.5, -1.0, 1.0)
  const dim = clampJS(Number.isFinite(weatherDim) ? weatherDim : 1.0, 0.15, 1.0)
  const overcast = clampJS((1.0 - dim) / 0.55, 0.0, 1.0)

  const dayFactor = smoothstepJS(-0.06, 0.28, elev)
  const goldenFactor = Math.exp(-Math.pow((elev - 0.06) / 0.17, 2))
  const nightFactor = 1.0 - smoothstepJS(-0.14, 0.08, elev)
  const starVis = smoothstepJS(-0.05, 0.22, -elev)

  // Base palettes: Earth vs Alien atmosphere
  const dayTop = isAlien ? [0.14, 0.12, 0.32] : [0.22, 0.45, 0.78]
  const sunsetTop = isAlien ? [0.22, 0.1, 0.28] : [0.26, 0.24, 0.46]
  const nightTop = isAlien ? [0.025, 0.018, 0.055] : [0.018, 0.03, 0.07]

  const dayHor = isAlien ? [0.62, 0.34, 0.46] : [0.68, 0.81, 0.92]
  const sunsetHor = isAlien ? [0.88, 0.42, 0.38] : [0.96, 0.54, 0.32]
  const nightHor = isAlien ? [0.06, 0.04, 0.1] : [0.045, 0.075, 0.14]

  const dayFog = isAlien ? [0.5, 0.28, 0.38] : [0.62, 0.75, 0.86]
  const nightFog = isAlien ? [0.045, 0.032, 0.075] : [0.035, 0.06, 0.115]

  const daySun = isAlien ? [1.0, 0.74, 0.56] : [1.0, 0.95, 0.86]
  const sunsetSun = isAlien ? [1.0, 0.46, 0.28] : [1.0, 0.58, 0.26]
  const moonCol = isAlien ? [0.64, 0.72, 0.98] : [0.68, 0.8, 0.98]

  const overcastSky = isAlien ? [0.28, 0.22, 0.3] : [0.42, 0.48, 0.54]
  const overcastFog = isAlien ? [0.32, 0.26, 0.34] : [0.48, 0.54, 0.6]

  // Blend Day -> Golden Hour -> Night
  let skyTop = lerpRGB(lerpRGB(dayTop, sunsetTop, goldenFactor * 0.85), nightTop, nightFactor)
  let skyHorizon = lerpRGB(lerpRGB(dayHor, sunsetHor, goldenFactor * 0.92), nightHor, nightFactor)
  let fog = lerpRGB(lerpRGB(dayFog, sunsetHor, goldenFactor * 0.62), nightFog, nightFactor)
  const sunGlow = lerpRGB(daySun, sunsetSun, goldenFactor * 0.9)
  const sunColor = lerpRGB(sunGlow, moonCol, nightFactor)

  // Overcast weather modulation (dims & cools toward storm slate proportionally to dayFactor)
  const overcastNightScale = 0.2 + 0.8 * dayFactor
  skyTop = scaleRGB(lerpRGB(skyTop, scaleRGB(overcastSky, overcastNightScale), overcast * 0.58), 0.55 + 0.45 * dim)
  skyHorizon = scaleRGB(
    lerpRGB(skyHorizon, scaleRGB(overcastFog, overcastNightScale), overcast * 0.55),
    0.58 + 0.42 * dim,
  )
  fog = scaleRGB(lerpRGB(fog, scaleRGB(overcastFog, overcastNightScale), overcast * 0.62), 0.58 + 0.42 * dim)

  // Cloud top & shadow palette coherent with the same solar geometry
  const cloudDayLit = isAlien ? [0.96, 0.78, 0.76] : [1.0, 0.98, 0.94]
  const cloudSunsetLit = isAlien ? [1.0, 0.52, 0.44] : [1.0, 0.66, 0.42]
  const cloudNightLit = isAlien ? [0.12, 0.11, 0.2] : [0.14, 0.19, 0.28]
  const cloudLit = scaleRGB(
    lerpRGB(lerpRGB(cloudDayLit, cloudSunsetLit, goldenFactor * 0.88), cloudNightLit, nightFactor),
    0.5 + 0.5 * dim,
  )

  const cloudShadow = scaleRGB(
    lerpRGB(skyTop, skyHorizon, 0.42),
    0.55 + 0.25 * dayFactor,
  )

  const ambientSky = lerpRGB(skyHorizon, skyTop, 0.35)
  const ambientGround = scaleRGB(
    isAlien ? [0.28, 0.16, 0.24] : [0.24, 0.28, 0.18],
    (0.15 + 0.85 * dayFactor) * (0.6 + 0.4 * dim),
  )

  const sunIntensity = (0.28 + 0.72 * dayFactor) * (1.0 - nightFactor) * dim
  const moonIntensity = 0.72 * nightFactor * dim

  return {
    skyTop,
    skyHorizon,
    fog,
    sunColor,
    sunGlow,
    cloudLit,
    cloudShadow,
    ambientSky,
    ambientGround,
    sunIntensity,
    moonIntensity,
    dayFactor,
    goldenFactor,
    nightFactor,
    starVis,
  }
}
