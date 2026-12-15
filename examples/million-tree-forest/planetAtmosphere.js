import * as T from 'three/webgpu'
import {
  Break,
  Fn,
  If,
  Loop,
  clamp,
  context,
  cos,
  cross,
  dot,
  float,
  floor,
  fract,
  highpModelViewMatrix,
  max,
  min,
  mix,
  normalize,
  positionGeometry,
  screenCoordinate,
  select,
  sin,
  sqrt,
  texture3D,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'

export const R_PLANET = 6371000.0
export const CLOUD_BASE_ALT = 1450.0
export const CLOUD_TOP_ALT = 3450.0
export const ATMO_TOP_ALT = 110000.0
export const PLANET_OCCLUDER_ALT = -20.0
export const CLOUD_DEPTH_TEST_MAX_ALT = 1340.0

const CLOUD_LAYER_H = CLOUD_TOP_ALT - CLOUD_BASE_ALT
const R_LIMB_HALO_UNIT = 1.026 // ~165.6 km physical Rayleigh limb glow against deep space
const R_PLANET_HI = 6369280.0 // 1555 * 4096 (11-bit exact hi part for sub-millimeter 11,500 km orbital altitude!)
const R_PLANET_LO = 1720.0 // R_PLANET - R_PLANET_HI

const f32 = Math.fround

const ssJS = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

export const ssTSL = (e0, e1, x) => {
  const t = clamp(float(x).sub(e0).div(e1 - e0), 0.0, 1.0)
  return t.mul(t).mul(float(3.0).sub(t.mul(2.0)))
}

// C2-continuous quintic smootherstep (zero 1st and 2nd derivative seams across 32 km -> 95 km!)
export const quinticTSL = (e0, e1, x) => {
  const t = clamp(float(x).sub(e0).div(e1 - e0), 0.0, 1.0)
  return t.mul(t).mul(t).mul(t.mul(t.mul(6.0).sub(15.0)).add(10.0))
}

const hgPhaseTSL = (c, g) => {
  const g2 = g * g
  const k = float(1.0 + g2).sub(c.mul(2.0 * g))
  return float(1.0 - g2).div(k.mul(sqrt(max(k, float(0.001)))).mul(4.0))
}

const hash2TSL = (p) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453))

const vNoise2TSL = (p) => {
  const i = floor(p)
  const f = fract(p)
  const u2 = f.mul(f).mul(float(3.0).sub(f.mul(2.0)))
  const a = hash2TSL(i)
  const b = hash2TSL(i.add(vec2(1.0, 0.0)))
  const c = hash2TSL(i.add(vec2(0.0, 1.0)))
  const d = hash2TSL(i.add(vec2(1.0, 1.0)))
  return mix(mix(a, b, u2.x), mix(c, d, u2.x), u2.y)
}

const cloudFbm2TSL = (p) => {
  const n1 = vNoise2TSL(p)
  const p2 = vec2(p.x.mul(1.6).sub(p.y.mul(1.2)), p.x.mul(1.2).add(p.y.mul(1.6)))
  const n2 = vNoise2TSL(p2)
  const p3 = vec2(p2.x.mul(1.7).add(p2.y.mul(1.1)), p2.y.mul(1.7).sub(p2.x.mul(1.1)))
  const n3 = vNoise2TSL(p3)
  return n1.mul(0.55).add(n2.mul(0.3)).add(n3.mul(0.15))
}

// C-infinity smooth physical Coriolis factor (zero seam across n.z = 0 / North Pole Hero Valley!)
export function coriolisFactorJS(nz) {
  const scaled = Number(nz) * 3.5
  return scaled / Math.sqrt(1.0 + scaled * scaled)
}

export const coriolisFactorTSL = (nz) => {
  const nzScaled = float(nz).mul(3.5)
  return nzScaled.div(sqrt(float(1.0).add(nzScaled.mul(nzScaled))))
}

// Smooth max raymarch span: 38 km near ground -> 258 km stratosphere -> 950 km LEO/Orbit (never truncates limb clouds!)
export function maxCloudRaySpanJS(hCam) {
  return 38000.0 + 220000.0 * ssJS(2500.0, 28000.0, hCam) + 692000.0 * ssJS(28000.0, 160000.0, hCam)
}

export function maxCloudRaySpanTSL(hCam) {
  return float(38000.0)
    .add(ssTSL(2500.0, 28000.0, hCam).mul(220000.0))
    .add(ssTSL(28000.0, 160000.0, hCam).mul(692000.0))
}

/**
 * Computes exact Float64 planetary camera vectors relative to Earth center C = (0, -R_PLANET, 0),
 * preserving 0.01 m altitude precision at 1.7 m walk height AND full precision at 11,500 km Orbit.
 */
export function computeAtmosphereCameraState(camPos, planetCenter = { x: 0, y: -R_PLANET, z: 0 }) {
  const rx = Number(camPos.x) - Number(planetCenter.x)
  const ry = Number(camPos.y) - Number(planetCenter.y)
  const rz = Number(camPos.z) - Number(planetCenter.z)
  const r64 = Math.hypot(rx, ry, rz)
  const invR = r64 > 1e-9 ? 1.0 / r64 : 0.0
  return {
    camUnitPos: { x: rx / R_PLANET, y: ry / R_PLANET, z: rz / R_PLANET },
    camRadiusUnit: r64 / R_PLANET,
    camUpDir: r64 > 1e-9 ? { x: rx * invR, y: ry * invR, z: rz * invR } : { x: 0, y: 1, z: 0 },
    camAlt: r64 - R_PLANET,
  }
}

/**
 * Cancellation-free Float32 spherical altitude of a camera-relative offset pRelCam:
 * Decomposes P = R_PLANET * uCamUpDir + q where q = uCamAlt * uCamUpDir + pRelCam,
 * then rationalizes |P| - R_PLANET = (2 * R_PLANET * dot(u, q) + dot(q, q)) / (R_PLANET + |P|).
 */
export function sphericalAltitudeJS(uCamUpDir, uCamAlt, pRelCam) {
  const ux0 = f32(uCamUpDir.x)
  const uy0 = f32(uCamUpDir.y)
  const uz0 = f32(uCamUpDir.z)
  const uInv = f32(1.0 / f32(Math.sqrt(f32(f32(f32(ux0 * ux0) + f32(uy0 * uy0)) + f32(uz0 * uz0)))))
  const ux = f32(ux0 * uInv)
  const uy = f32(uy0 * uInv)
  const uz = f32(uz0 * uInv)

  const h = f32(uCamAlt)
  const px = f32(pRelCam.x)
  const py = f32(pRelCam.y)
  const pz = f32(pRelCam.z)

  const qx = f32(f32(h * ux) + px)
  const qy = f32(f32(h * uy) + py)
  const qz = f32(f32(h * uz) + pz)

  // 12-bit 4096-aligned hi/lo split eliminates 4.8e13 f32 square cancellation -> < 0.0002 m error even at 11,500 km!
  const xh = f32(Math.floor(f32(qx / 4096.0)) * 4096.0)
  const xl = f32(qx - xh)
  const yh = f32(Math.floor(f32(qy / 4096.0)) * 4096.0)
  const yl = f32(qy - yh)
  const zh = f32(Math.floor(f32(qz / 4096.0)) * 4096.0)
  const zl = f32(qz - zh)

  const uqh = f32(f32(f32(ux * xh) + f32(uy * yh)) + f32(uz * zh))
  const uql = f32(f32(f32(ux * xl) + f32(uy * yl)) + f32(uz * zl))
  const hiSum = f32(f32(f32(f32(2.0 * R_PLANET_HI) * uqh) + f32(xh * xh)) + f32(f32(yh * yh) + f32(zh * zh)))
  const loQuad = f32(
    f32(f32(xh * f32(2.0 * xl)) + f32(xl * xl)) +
      f32(f32(f32(yh * f32(2.0 * yl)) + f32(yl * yl)) + f32(f32(zh * f32(2.0 * zl)) + f32(zl * zl))),
  )
  const loSum = f32(f32(f32(2.0 * R_PLANET_LO) * uqh + f32(2.0 * R_PLANET) * uql) + loQuad)

  const R = f32(R_PLANET)
  const Px = f32(f32(R * ux) + qx)
  const Py = f32(f32(R * uy) + qy)
  const Pz = f32(f32(R * uz) + qz)
  const lenP = f32(Math.sqrt(f32(f32(f32(Px * Px) + f32(Py * Py)) + f32(Pz * Pz))))
  return f32(f32(hiSum + loSum) / f32(R + lenP))
}

export function sphericalPointAndAltitudeTSL(uCamUpDir, uCamAlt, pRelCam) {
  const uDir = normalize(uCamUpDir)
  const q = uDir.mul(uCamAlt).add(pRelCam)
  const qHi = floor(q.div(4096.0)).mul(4096.0)
  const qLo = q.sub(qHi)
  const uqHi = dot(uDir, qHi)
  const uqLo = dot(uDir, qLo)
  const hiSum = uqHi.mul(2.0 * R_PLANET_HI).add(dot(qHi, qHi))
  const loSum = uqHi
    .mul(2.0 * R_PLANET_LO)
    .add(uqLo.mul(2.0 * R_PLANET))
    .add(dot(qHi, qLo).mul(2.0))
    .add(dot(qLo, qLo))
  const pPlanet = uDir.mul(R_PLANET).add(q)
  const lenP = max(float(1.0), pPlanet.length())
  const alt = hiSum.add(loSum).div(float(R_PLANET).add(lenP))
  const nSample = pPlanet.div(lenP)
  return { alt, nSample, pPlanet }
}

export function sphericalAltitudeTSL(uCamUpDir, uCamAlt, pRelCam) {
  return sphericalPointAndAltitudeTSL(uCamUpDir, uCamAlt, pRelCam).alt
}

/**
 * Exact Float64 reference solver for unit-test verification across all 11 altitude regimes.
 */
export function intersectCloudShellF64(
  uCamUpDir,
  uCamAlt,
  rayDir,
  {
    planetRadius = R_PLANET,
    baseAlt = CLOUD_BASE_ALT,
    topAlt = CLOUD_TOP_ALT,
    occluderAlt = PLANET_OCCLUDER_ALT,
  } = {},
) {
  const uLen = Math.hypot(uCamUpDir.x, uCamUpDir.y, uCamUpDir.z) || 1.0
  const ux = uCamUpDir.x / uLen
  const uy = uCamUpDir.y / uLen
  const uz = uCamUpDir.z / uLen

  const dLen = Math.hypot(rayDir.x, rayDir.y, rayDir.z) || 1.0
  const dx = rayDir.x / dLen
  const dy = rayDir.y / dLen
  const dz = rayDir.z / dLen

  const hCam = Number(uCamAlt)
  const rC = planetRadius + hCam
  const mu = Math.max(-1.0, Math.min(1.0, ux * dx + uy * dy + uz * dz))
  const b = rC * mu

  const discOf = (hT) => b * b + (hT - hCam) * (2.0 * planetRadius + hT + hCam)

  const d0 = discOf(baseAlt)
  const d1 = discOf(topAlt)
  const s0 = d0 > 0.0 ? Math.sqrt(d0) : 0.0
  const s1 = d1 > 0.0 ? Math.sqrt(d1) : 0.0

  let hasPlanetHit = false
  let tPlanet = Infinity
  if (hCam > occluderAlt && b < 0.0) {
    const dP = discOf(occluderAlt)
    if (dP > 0.0) {
      tPlanet = -b - Math.sqrt(dP)
      if (tPlanet > 0.0) hasPlanetHit = true
    }
  }

  let hit = false
  let t0 = 0.0
  let t1 = 0.0

  if (hCam < baseAlt) {
    if (d0 > 0.0 && d1 > 0.0) {
      t0 = Math.max(0.0, -b + s0)
      t1 = Math.max(0.0, -b + s1)
      hit = t1 > t0
    }
  } else if (hCam <= topAlt) {
    t0 = 0.0
    if (b < 0.0 && d0 > 0.0 && hasPlanetHit) {
      t1 = Math.max(0.0, -b - s0)
    } else if (d1 > 0.0) {
      t1 = Math.max(0.0, -b + s1)
    }
    hit = t1 > t0
  } else if (b < 0.0 && d1 > 0.0) {
    t0 = Math.max(0.0, -b - s1)
    t1 = d0 > 0.0 && hasPlanetHit ? Math.max(0.0, -b - s0) : Math.max(0.0, -b + s1)
    hit = t1 > t0
  }

  if (hit && hasPlanetHit) {
    if (tPlanet <= t0) {
      return { hit: false, t0: 0.0, t1: 0.0, span: 0.0, tPlanet, occludedByPlanet: true }
    }
    if (tPlanet < t1) {
      t1 = tPlanet
    }
  }

  const mSpan = maxCloudRaySpanJS(hCam)
  if (hit && t1 - t0 > mSpan) {
    t1 = t0 + mSpan
  }
  const span = hit ? Math.max(0.0, t1 - t0) : 0.0
  if (!(span > 0.0)) {
    return { hit: false, t0: 0.0, t1: 0.0, span: 0.0, tPlanet, occludedByPlanet: hasPlanetHit }
  }
  return { hit: true, t0, t1, span, tPlanet, occludedByPlanet: false }
}

/**
 * Float32-safe rationalized analytic ray-sphere cloud shell solver (using Math.fround throughout
 * to mirror WebGPU WGSL f32 hardware arithmetic bit-for-bit).
 *
 * Eliminates BOTH:
 * 1) 6,371,000 - 6,371,000 cancellation via diff = (hTarget - hCam) * (2*R + hTarget + hCam)
 *    and cross-product discriminant disc = (R * mu^2 / (1 + sinT) + hTarget - hCam * sinT) * (R_t + rC * sinT),
 * 2) Quadratic root cancellation via rationalized conjugates:
 *    rootPlus  = (b > 0) ? diff / (s + b)    : (s - b)
 *    rootMinus = (b < 0) ? (-diff) / (s - b) : -(b + s)
 *    and rationalized shell chord span = ((topAlt - baseAlt)*(2*R + topAlt + baseAlt)) / (s1 + s0).
 */
export function intersectCloudShellJS(
  uCamUpDir,
  uCamAlt,
  rayDir,
  {
    planetRadius = R_PLANET,
    baseAlt = CLOUD_BASE_ALT,
    topAlt = CLOUD_TOP_ALT,
    occluderAlt = PLANET_OCCLUDER_ALT,
  } = {},
) {
  const ux0 = f32(uCamUpDir.x)
  const uy0 = f32(uCamUpDir.y)
  const uz0 = f32(uCamUpDir.z)
  const uNormSq = f32(f32(f32(ux0 * ux0) + f32(uy0 * uy0)) + f32(uz0 * uz0))
  if (!(uNormSq > 0)) return { hit: false, t0: 0, t1: 0, span: 0, tPlanet: Infinity, occludedByPlanet: false }
  const uInv = f32(1.0 / f32(Math.sqrt(uNormSq)))
  const ux = f32(ux0 * uInv)
  const uy = f32(uy0 * uInv)
  const uz = f32(uz0 * uInv)

  const dx0 = f32(rayDir.x)
  const dy0 = f32(rayDir.y)
  const dz0 = f32(rayDir.z)
  const dNormSq = f32(f32(f32(dx0 * dx0) + f32(dy0 * dy0)) + f32(dz0 * dz0))
  if (!(dNormSq > 0)) return { hit: false, t0: 0, t1: 0, span: 0, tPlanet: Infinity, occludedByPlanet: false }
  const dInv = f32(1.0 / f32(Math.sqrt(dNormSq)))
  const dx = f32(dx0 * dInv)
  const dy = f32(dy0 * dInv)
  const dz = f32(dz0 * dInv)

  const hCam = f32(uCamAlt)
  const R = f32(planetRadius)
  const hBase = f32(baseAlt)
  const hTop = f32(topAlt)
  const hOcc = f32(occluderAlt)

  const rawMu = f32(f32(f32(ux * dx) + f32(uy * dy)) + f32(uz * dz))
  const mu = f32(Math.max(-1.0, Math.min(1.0, rawMu)))
  const cx = f32(f32(uy * dz) - f32(uz * dy))
  const cy = f32(f32(uz * dx) - f32(ux * dz))
  const cz = f32(f32(ux * dy) - f32(uy * dx))
  const sinT = f32(Math.sqrt(f32(f32(f32(cx * cx) + f32(cy * cy)) + f32(cz * cz))))

  const rC = f32(R + hCam)
  const b = f32(rC * mu)
  const oneMinusSin = f32(f32(mu * mu) / f32(f32(1.0) + sinT))

  const sphereDisc = (hT) => {
    const A = f32(f32(R * oneMinusSin) + f32(hT - f32(hCam * sinT)))
    const B = f32(f32(R + hT) + f32(rC * sinT))
    return f32(A * B)
  }
  const sphereDiff = (hT) => f32(f32(hT - hCam) * f32(f32(2.0 * planetRadius) + f32(hT + hCam)))
  const rootMinus = (diff, s) => (b < 0.0 ? f32(f32(-diff) / f32(s - b)) : f32(-f32(b + s)))
  const rootPlus = (diff, s) => (b > 0.0 ? f32(diff / f32(s + b)) : f32(s - b))

  const disc0 = sphereDisc(hBase)
  const diff0 = sphereDiff(hBase)
  const s0 = disc0 > 0.0 ? f32(Math.sqrt(disc0)) : f32(0.0)

  const disc1 = sphereDisc(hTop)
  const diff1 = sphereDiff(hTop)
  const s1 = disc1 > 0.0 ? f32(Math.sqrt(disc1)) : f32(0.0)

  let hasPlanetHit = false
  let tPlanet = Infinity
  if (hCam > hOcc && b < 0.0) {
    const discP = sphereDisc(hOcc)
    if (discP > 0.0) {
      const diffP = sphereDiff(hOcc)
      const sP = f32(Math.sqrt(discP))
      tPlanet = rootMinus(diffP, sP)
      if (tPlanet > 0.0) hasPlanetHit = true
    }
  }

  const shellDiff = f32(f32(hTop - hBase) * f32(f32(2.0 * planetRadius) + f32(hTop + hBase)))
  let hit = false
  let t0 = f32(0.0)
  let t1 = f32(0.0)
  let span = f32(0.0)

  if (hCam < hBase) {
    if (disc0 > 0.0 && disc1 > 0.0) {
      const enter = rootPlus(diff0, s0)
      const exit = rootPlus(diff1, s1)
      t0 = enter > 0.0 ? enter : f32(0.0)
      span = enter > 0.0 && s1 + s0 > 0.0 ? f32(shellDiff / f32(s1 + s0)) : f32(exit - t0)
      t1 = f32(t0 + span)
      hit = span > 0.0
    }
  } else if (hCam <= hTop) {
    t0 = f32(0.0)
    if (b < 0.0 && disc0 > 0.0 && hasPlanetHit) {
      const exit = rootMinus(diff0, s0)
      t1 = exit > 0.0 ? exit : f32(0.0)
    } else if (disc1 > 0.0) {
      const exit = rootPlus(diff1, s1)
      t1 = exit > 0.0 ? exit : f32(0.0)
    }
    span = t1
    hit = span > 0.0
  } else if (b < 0.0 && disc1 > 0.0) {
    const enter = rootMinus(diff1, s1)
    t0 = enter > 0.0 ? enter : f32(0.0)
    if (disc0 > 0.0 && hasPlanetHit) {
      span = s1 + s0 > 0.0 ? f32(shellDiff / f32(s1 + s0)) : f32(0.0)
      t1 = f32(t0 + span)
    } else {
      const exit = rootPlus(diff1, s1)
      t1 = exit > 0.0 ? exit : f32(0.0)
      span = enter > 0.0 ? f32(f32(2.0) * s1) : t1
    }
    hit = span > 0.0
  }

  if (hit && hasPlanetHit) {
    if (tPlanet <= t0) {
      return { hit: false, t0: 0.0, t1: 0.0, span: 0.0, tPlanet, occludedByPlanet: true }
    }
    if (tPlanet < t1) {
      t1 = tPlanet
      span = f32(t1 - t0)
    }
  }

  const mSpan = f32(maxCloudRaySpanJS(hCam))
  if (hit && span > mSpan) {
    span = mSpan
    t1 = f32(t0 + span)
  }

  if (!hit || !(span > 0.0)) {
    return { hit: false, t0: 0.0, t1: 0.0, span: 0.0, tPlanet, occludedByPlanet: hasPlanetHit }
  }
  return { hit: true, t0, t1, span, tPlanet, occludedByPlanet: false }
}

/**
 * Exact WebGPU TSL twin of intersectCloudShellJS.
 * Pure branchless select() formulation so it works both inside and outside Fn() stacks with zero GPU warp divergence!
 */
export function intersectCloudShellTSL(uCamUpDir, uCamAlt, rayDir) {
  const uDir = normalize(uCamUpDir)
  const dDir = normalize(rayDir)
  const hCam = float(uCamAlt)
  const R = float(R_PLANET)
  const hBase = float(CLOUD_BASE_ALT)
  const hTop = float(CLOUD_TOP_ALT)
  const hOcc = float(PLANET_OCCLUDER_ALT)

  const mu = clamp(dot(uDir, dDir), -1.0, 1.0)
  const sinT = cross(uDir, dDir).length()
  const rC = R.add(hCam)
  const b = rC.mul(mu)
  const oneMinusSin = mu.mul(mu).div(float(1.0).add(sinT))

  const sphereDisc = (hT) => {
    const A = R.mul(oneMinusSin).add(hT.sub(hCam.mul(sinT)))
    const B = R.add(hT).add(rC.mul(sinT))
    return A.mul(B)
  }
  const sphereDiff = (hT) => hT.sub(hCam).mul(float(2.0 * R_PLANET).add(hT).add(hCam))
  const rootMinus = (diff, s) =>
    select(b.lessThan(0.0), diff.negate().div(max(s.sub(b), float(1e-5))), b.add(s).negate())
  const rootPlus = (diff, s) => select(b.greaterThan(0.0), diff.div(max(s.add(b), float(1e-5))), s.sub(b))

  const disc0 = sphereDisc(hBase)
  const diff0 = sphereDiff(hBase)
  const s0 = sqrt(max(disc0, float(0.0)))

  const disc1 = sphereDisc(hTop)
  const diff1 = sphereDiff(hTop)
  const s1 = sqrt(max(disc1, float(0.0)))

  const discP = sphereDisc(hOcc)
  const diffP = sphereDiff(hOcc)
  const sP = sqrt(max(discP, float(0.0)))
  const rawTp = rootMinus(diffP, sP)
  const hasPlanetHit = hCam.greaterThan(hOcc).and(b.lessThan(0.0)).and(discP.greaterThan(0.0)).and(rawTp.greaterThan(0.0))
  const tPlanet = select(hasPlanetHit, rawTp, float(1e20))

  const shellDiff = float((CLOUD_TOP_ALT - CLOUD_BASE_ALT) * (2.0 * R_PLANET + CLOUD_TOP_ALT + CLOUD_BASE_ALT))
  const shellChord = shellDiff.div(max(s1.add(s0), float(1e-4)))

  // Regime 1: hCam < CLOUD_BASE_ALT
  const r1Valid = disc0.greaterThan(0.0).and(disc1.greaterThan(0.0))
  const r1EnterRaw = rootPlus(diff0, s0)
  const r1ExitRaw = rootPlus(diff1, s1)
  const r1T0 = select(r1Valid, max(float(0.0), r1EnterRaw), float(0.0))
  const r1Span = select(
    r1Valid,
    select(r1EnterRaw.greaterThan(0.0), shellChord, max(float(0.0), r1ExitRaw.sub(r1T0))),
    float(0.0),
  )

  // Regime 2: CLOUD_BASE_ALT <= hCam <= CLOUD_TOP_ALT
  const r2Exit = select(
    b.lessThan(0.0).and(disc0.greaterThan(0.0)).and(hasPlanetHit),
    max(float(0.0), rootMinus(diff0, s0)),
    select(disc1.greaterThan(0.0), max(float(0.0), rootPlus(diff1, s1)), float(0.0)),
  )

  // Regime 3: hCam > CLOUD_TOP_ALT
  const r3Valid = b.lessThan(0.0).and(disc1.greaterThan(0.0))
  const r3EnterRaw = rootMinus(diff1, s1)
  const r3T0 = select(r3Valid, max(float(0.0), r3EnterRaw), float(0.0))
  const r3LimbSpan = select(r3EnterRaw.greaterThan(0.0), s1.mul(2.0), max(float(0.0), rootPlus(diff1, s1)))
  const r3Span = select(r3Valid, select(disc0.greaterThan(0.0).and(hasPlanetHit), shellChord, r3LimbSpan), float(0.0))

  const isBelow = hCam.lessThan(hBase)
  const isInside = hCam.greaterThanEqual(hBase).and(hCam.lessThanEqual(hTop))
  const rawT0 = select(isBelow, r1T0, select(isInside, float(0.0), r3T0))
  const rawSpan = select(isBelow, r1Span, select(isInside, r2Exit, r3Span))

  // Clip against solid planet occluder + smooth altitude-scaled maxSpan
  const blockedBeforeStart = hasPlanetHit.and(tPlanet.lessThanEqual(rawT0))
  const planetCapSpan = select(hasPlanetHit, max(float(0.0), tPlanet.sub(rawT0)), rawSpan)
  const mSpan = maxCloudRaySpanTSL(hCam)
  const finalSpan = select(blockedBeforeStart, float(0.0), min(min(rawSpan, planetCapSpan), mSpan))
  const hit = select(finalSpan.greaterThan(0.05), float(1.0), float(0.0))
  const t0 = select(hit.greaterThan(0.5), rawT0, float(0.0))
  const t1 = select(hit.greaterThan(0.5), rawT0.add(finalSpan), float(0.0))

  return { hit, t0, t1, span: finalSpan, tPlanet }
}

// Active context registered by createAtmosphereSkyAndHalo so 3-arg / 4-arg callers work seamlessly
let activeAtmoContext = null

function resolveAtmoCtx(argA, argB, argC, argD) {
  if (argA && typeof argA === 'object' && ('u' in argA || 'uCamUpDir' in argA || 'cloudNoiseTex' in argA)) {
    const uObj = argA.u || activeAtmoContext?.u
    return {
      u: uObj,
      uCamUpDir: argA.uCamUpDir || uObj?.camUpDir || activeAtmoContext?.uCamUpDir,
      uCamAlt: argA.uCamAlt || uObj?.camAlt || activeAtmoContext?.uCamAlt,
      uCamUnitPos: argA.uCamUnitPos || uObj?.camUnitPos || activeAtmoContext?.uCamUnitPos,
      uCamRadiusUnit: argA.uCamRadiusUnit || uObj?.camRadiusUnit || activeAtmoContext?.uCamRadiusUnit,
      cloudWeatherTex: argA.cloudWeatherTex || activeAtmoContext?.cloudWeatherTex,
      cloudNoiseTex: argA.cloudNoiseTex || activeAtmoContext?.cloudNoiseTex,
      isAlien: argA.isAlien ?? activeAtmoContext?.isAlien ?? false,
      elev: argA.elev ?? null,
    }
  }
  if (argA && typeof argA === 'object' && 'sunDir' in argA) {
    // Caller passed `u` directly
    return {
      u: argA,
      uCamUpDir: argA.camUpDir || activeAtmoContext?.uCamUpDir,
      uCamAlt: argA.camAlt || activeAtmoContext?.uCamAlt,
      uCamUnitPos: argA.camUnitPos || activeAtmoContext?.uCamUnitPos,
      uCamRadiusUnit: argA.camRadiusUnit || activeAtmoContext?.uCamRadiusUnit,
      cloudWeatherTex: argB || activeAtmoContext?.cloudWeatherTex,
      cloudNoiseTex: argC || activeAtmoContext?.cloudNoiseTex,
      isAlien: Boolean(argD ?? activeAtmoContext?.isAlien),
      elev: null,
    }
  }
  if (argA && argB && argC) {
    // Positional (uCamUpDir, uCamAlt, u, isAlien)
    return {
      u: argC,
      uCamUpDir: argA,
      uCamAlt: argB,
      uCamUnitPos: argC?.camUnitPos || activeAtmoContext?.uCamUnitPos,
      uCamRadiusUnit: argC?.camRadiusUnit || activeAtmoContext?.uCamRadiusUnit,
      cloudWeatherTex: activeAtmoContext?.cloudWeatherTex,
      cloudNoiseTex: activeAtmoContext?.cloudNoiseTex,
      isAlien: Boolean(argD ?? activeAtmoContext?.isAlien),
      elev: null,
    }
  }
  if (activeAtmoContext) return activeAtmoContext
  throw new Error('Atmosphere context not provided; pass { u, uCamUpDir, uCamAlt } or call createAtmosphereSkyAndHalo first.')
}

const expLayerAvgTSL = (h0, h1, scaleH) => {
  const hMin = min(h0, h1)
  const dyH = max(h0, h1).sub(hMin).div(scaleH)
  const integ = select(
    dyH.greaterThan(0.002),
    float(1.0).sub(dyH.negate().exp()).div(max(dyH, float(0.002))),
    float(1.0).sub(dyH.mul(0.5)),
  )
  return hMin.div(-scaleH).exp().mul(integ)
}

/**
 * Physically-based Underwater Optics (Beer-Lambert Spectral Absorption + Depth Fog + Forward Sun Scatter):
 * - Red attenuates fast (sigmaR = 0.22 /m), green medium (sigmaG = 0.068 /m), blue slowest (sigmaB = 0.028 /m).
 * - Exponential turquoise-to-abyssal depth fog darkened naturally with camSubmergeDepth.
 * - Sunlit forward-scattered cyan water glow looking toward u.sunDir.
 * - Smoothly blended by u.camSubmerged (0 above water -> litCol completely untouched, 1 underwater -> full optics).
 */
export function applyUnderwaterOpticsTSL(litCol, dist, camSubmergeDepth, fragDepth, viewDir, u) {
  return Fn(() => {
    const d = max(float(0.0), float(dist))
    const camD = max(float(0.0), float(camSubmergeDepth))
    const fragD = max(float(0.0), float(fragDepth))
    const vDir = normalize(viewDir)
    const sunDirN = normalize(u.sunDir)
    const upVec = u && u.camUpDir ? normalize(u.camUpDir) : vec3(0.0, 1.0, 0.0)

    // Beer-Lambert spectral absorption coefficients (m^-1): red fast, green medium, blue slowest
    const sigmaR = 0.22
    const sigmaG = 0.068
    const sigmaB = 0.028
    const viewTrans = vec3(d.mul(-sigmaR).exp(), d.mul(-sigmaG).exp(), d.mul(-sigmaB).exp())
    const depthTint = vec3(fragD.mul(-0.045).exp(), fragD.mul(-0.015).exp(), fragD.mul(-0.006).exp())

    // Above-water solar elevation drives underwater daylight vs dark moonlit ocean
    const sunUp = ssTSL(-0.12, 0.28, dot(upVec, sunDirN))
    const lightAvail = mix(float(0.08), float(1.0), sunUp)

    // Exponential turquoise-to-abyssal depth fog darkened naturally with camSubmergeDepth
    const avgD = camD.add(fragD).mul(0.5)
    const shallowTurquoise = vec3(0.032, 0.26, 0.34)
    const midOceanBlue = vec3(0.010, 0.095, 0.19)
    const abyssalBlue = vec3(0.0025, 0.016, 0.042)
    const baseWaterCol = mix(
      mix(shallowTurquoise, midOceanBlue, ssTSL(2.0, 22.0, avgD)),
      abyssalBlue,
      ssTSL(18.0, 68.0, avgD),
    )
    const depthDarken = camD.mul(-0.032).exp()
    const lookUp = clamp(dot(vDir, upVec).mul(0.5).add(0.5), 0.0, 1.0)
    const depthGrad = mix(float(0.45), float(1.38), lookUp)
    const inscatterBase = baseWaterCol.mul(depthGrad).mul(depthDarken.mul(0.85).add(0.15)).mul(lightAvail)

    // Sunlit forward-scattered cyan water glow looking toward u.sunDir
    const sDot = max(float(0.0), dot(vDir, sunDirN))
    const fwdPhase = hgPhaseTSL(sDot, 0.72).mul(0.32).add(sDot.pow(6.0).mul(0.28))
    const sunPenetration = camD.mul(-0.045).exp().mul(sunUp)
    const sunGlow = vec3(0.10, 0.56, 0.68).mul(fwdPhase).mul(sunPenetration)
    const waterFogCol = inscatterBase.add(sunGlow)

    const scatterMix = vec3(1.0).sub(viewTrans)
    const distExtinct = clamp(float(1.0).sub(d.mul(-0.032).exp()), 0.0, 0.98)
    const beerCol = litCol.mul(depthTint).mul(viewTrans).add(waterFogCol.mul(scatterMix))
    const underwaterCol = mix(beerCol, waterFogCol, distExtinct.mul(0.45))

    const subMask =
      u && u.camSubmerged != null ? clamp(float(u.camSubmerged), 0.0, 1.0) : ssTSL(0.0, 0.12, camD)
    return mix(litCol, underwaterCol, subMask)
  })()
}

/**
 * Unified Spherical Aerial Perspective & Orbital Rayleigh Limb Scattering:
 * Works continuously from 1.7 m walk -> 3.8 km Sky -> 25 km Stratosphere -> 420 km LEO -> 11,500 km Orbit.
 * - Integrates exponential airmass for Rayleigh (H = 8,000 m), Aerosol (H = 1,100 m), and local valley mist (H = 65 m).
 * - Evaluates local solar elevation at the fragment ndlFrag = dot(unitDir, u.sunDir):
 *   * Day hemisphere: continuous physical blue Rayleigh aerial perspective thickening naturally toward the curved limb.
 *   * Terminator band: subtle warm golden-amber Rayleigh-Ozone scattering restricted strictly to grazing angles (twiMix <= 0.34).
 *   * Night hemisphere: dark clear space-lit night.
 * - Automatically skips above-water sky haze when u.camSubmerged > 0 and blends smoothly into applyUnderwaterOpticsTSL.
 */
export function applySphericalAtmosphereTSL(litCol, relToCam, unitDir, dist, argA, argB, argC, argD) {
  const ctx = resolveAtmoCtx(argA, argB, argC, argD)
  const { u, uCamUpDir, uCamAlt, isAlien, elev } = ctx

  return Fn(() => {
    const viewDir = normalize(relToCam)
    const nFrag = normalize(unitDir)
    const dMeters = max(float(0.0), float(dist))

    const h0 = max(float(0.0), float(uCamAlt))
    const fragAlt = elev != null ? float(elev) : sphericalAltitudeTSL(uCamUpDir, uCamAlt, relToCam)
    const h1 = max(float(0.0), fragAlt)

    // Local intra-atmosphere airmass path vs high-altitude/orbital Chapman spherical column airmass
    const ndvFrag = clamp(dot(nFrag, viewDir.negate()), 0.0, 1.0)
    const limbRim = float(1.0).sub(ndvFrag)
    const chapman = float(1.0).div(ndvFrag.add(0.115))
    const orbMix = quinticTSL(18000.0, 85000.0, h0)

    // 1) Rayleigh molecular airmass (H_Rayleigh = 8,000 m)
    const rayleighLocal = dMeters.mul(expLayerAvgTSL(h0, h1, 8000.0))
    const rayleighOrbital = float(8000.0).mul(h1.div(-8000.0).exp()).mul(chapman)
    const rayleighPath = mix(rayleighLocal, rayleighOrbital, orbMix)
    const fRayleigh = clamp(float(1.0).sub(rayleighPath.mul(-0.0000165).exp()), 0.0, 0.85)

    // 2) Tropospheric aerosol / Mie haze airmass (H_Aerosol = 1,100 m)
    const aerosolLocal = dMeters.mul(expLayerAvgTSL(h0, h1, 1100.0))
    const aerosolOrbital = float(1100.0).mul(h1.div(-1100.0).exp()).mul(chapman)
    const aerosolPath = mix(aerosolLocal, aerosolOrbital, orbMix)
    const altClear = float(1.0).sub(ssTSL(1400.0, 9000.0, h0).mul(0.45))
    const fAerosol = clamp(
      float(1.0).sub(aerosolPath.mul(u.fogDensity).mul(0.42).mul(altClear).negate().exp()),
      0.0,
      0.76,
    )

    // 3) Low-lying North-Pole valley mist (H_Mist = 65 m), faded smoothly with altitude & away from North Pole valley
    const m0 = max(float(0.0), float(uCamAlt).sub(12.0))
    const m1 = max(float(0.0), fragAlt.sub(12.0))
    const mistPath = dMeters.mul(expLayerAvgTSL(m0, m1, 65.0))
    const mistAltFade = float(1.0).sub(ssTSL(220.0, 1400.0, h0))
    const nearNorthPole = ssTSL(0.9991, 0.99985, nFrag.y)
    const fMist = clamp(float(1.0).sub(mistPath.mul(-0.00032).exp()), 0.0, 0.42)
      .mul(mistAltFade)
      .mul(nearNorthPole)

    const combinedAir = fRayleigh.add(fAerosol.mul(float(1.0).sub(fRayleigh)))
    const baseFog = clamp(max(combinedAir, fMist.mul(0.75)), 0.0, 0.86)

    // Local spherical solar elevation at the fragment (NOT hardcoded u.sunDir.y!)
    const sunDirN = normalize(u.sunDir)
    const ndlFrag = dot(nFrag, sunDirN)
    const dayMask = ssTSL(-0.12, 0.24, ndlFrag)
    // Thin physical twilight terminator band near ndlFrag ~ 0
    const twiNorm = ndlFrag.sub(0.01).div(0.13)
    const twiBand = clamp(float(1.0).sub(twiNorm.abs()), 0.0, 1.0).pow(2.2)
    const limbGraze = ssTSL(0.18, 0.82, limbRim)

    // Near ground at night keep subtle moonlit haze; in LEO/Orbit night hemisphere stays naturally dark & crisp
    const altOrbMix = quinticTSL(4500.0, 48000.0, h0)
    const localVis = mix(float(0.28), float(1.0), max(dayMask, twiBand.mul(0.55)))
    const orbitalVis = clamp(dayMask.add(twiBand.mul(0.22).mul(limbGraze.mul(0.75).add(0.25))), 0.0, 1.0)
    const visMask = mix(localVis, orbitalVis, altOrbMix)

    // Unified continuous Rayleigh scattering color across ground -> sky -> stratosphere -> LEO -> Orbit
    const highRayleigh = ssTSL(400.0, 9500.0, h0)
    const localBase = mix(
      mix(u.fogCol, u.skyHorCol, clamp(dMeters.div(11500.0), 0.0, 0.66)),
      u.skyTopCol.mul(0.95),
      highRayleigh.mul(0.62),
    )
    const physZenith = isAlien ? vec3(0.20, 0.14, 0.60) : vec3(0.08, 0.27, 0.72)
    const physLimb = isAlien ? vec3(0.36, 0.24, 0.96) : vec3(0.18, 0.48, 1.02)
    const orbLimbBlue = mix(physZenith, physLimb, limbRim.pow(1.45))
    const rayBase = mix(localBase, orbLimbBlue, altOrbMix)

    // Subtle warm golden-amber Rayleigh-Ozone scattering strictly at grazing limb & thin terminator (twiMix <= 0.34!)
    const twiCol = isAlien ? vec3(0.96, 0.34, 0.58) : vec3(1.08, 0.48, 0.20)
    const lowSunsetW = float(1.0).sub(ssTSL(6000.0, 32000.0, h0)).mul(0.22)
    const twiMix = twiBand.mul(clamp(lowSunsetW.add(limbGraze.mul(0.32)), 0.0, 0.34))
    const tintedScatter = mix(rayBase, twiCol, twiMix)

    const mieFwd = max(float(0.0), dot(viewDir, sunDirN))
      .pow(7.0)
      .mul(0.25)
      .mul(dayMask)
      .mul(float(1.0).sub(orbMix.mul(0.55)))
    const scatterCol = tintedScatter.add(u.sunGlowCol.mul(mieFwd))

    // Gentle curved planetary limb Rayleigh brightening in Stratosphere / LEO / Orbit
    const limbBoost = limbRim.pow(3.5).mul(0.46).mul(quinticTSL(6500.0, 48000.0, h0))
    const finalFactor = clamp(baseFog.add(limbBoost), 0.0, 0.84).mul(visMask)

    if (u && u.camSubmerged != null) {
      const subMask = clamp(float(u.camSubmerged), 0.0, 1.0)
      const airCol = mix(litCol, scatterCol, finalFactor.mul(float(1.0).sub(subMask)))
      const waterLevelNode = u.waterLevel != null ? float(u.waterLevel) : float(0.0)
      const camSubDepth =
        u.camSubmergeDepth != null
          ? max(float(0.0), float(u.camSubmergeDepth))
          : max(float(0.0), waterLevelNode.sub(float(uCamAlt)))
      const fragSubDepth = max(float(0.0), waterLevelNode.sub(fragAlt))
      return applyUnderwaterOpticsTSL(airCol, dMeters, camSubDepth, fragSubDepth, viewDir, u)
    }

    return mix(litCol, scatterCol, finalFactor)
  })()
}

/**
 * Macro Planetary Synoptic Weather Generator on unit sphere direction nSample:
 * Produces C-infinity smooth Coriolis-curled cyclone spirals, Hadley/Ferrel/Polar circulation belts
 * (ITCZ convergence, dry subtropical anticyclones, mid-latitude storm tracks), and trade-wind cloud streets.
 */
export function evalSynopticWeatherTSL(unitDir, argA, argB, argC) {
  const ctx = resolveAtmoCtx(argA, argB, argC)
  const { u, cloudNoiseTex } = ctx
  const n = normalize(unitDir)

  // Gentle planetary jet-stream drift (consistent across ground -> orbit, never supersonic at ground level!)
  const drift = vec3(u.time.mul(0.000018), float(0.0), u.time.mul(0.000008))
  const bandShear = sin(n.z.mul(5.2)).mul(0.115)
  const pSwirl0 = vec3(n.x.add(bandShear), n.y.add(cos(n.z.mul(4.0)).mul(0.06)), n.z).add(drift)

  // 3D Coriolis curl-warped cyclone vortex field (C-infinity smooth across n.z = 0 -> ZERO meridian seam!)
  const seedOff = u.planetSeedOff || vec3(0.13, 0.29, 0.47)
  const eddy = texture3D(cloudNoiseTex, pSwirl0.mul(1.08).add(seedOff.mul(0.5))).level(0)
  const nzScaled = n.z.mul(3.5)
  const hemiSign = nzScaled.div(sqrt(float(1.0).add(nzScaled.mul(nzScaled))))
  const curlAng = eddy.a.sub(0.5).mul(0.66).mul(hemiSign)
  const csE = cos(curlAng)
  const snE = sin(curlAng)
  const pCyc = vec3(
    pSwirl0.x.mul(csE).sub(pSwirl0.y.mul(snE)),
    pSwirl0.x.mul(snE).add(pSwirl0.y.mul(csE)),
    pSwirl0.z.add(eddy.r.sub(0.5).mul(0.095)),
  )

  const c1 = texture3D(cloudNoiseTex, pCyc.mul(1.35)).level(0)
  const c2 = texture3D(cloudNoiseTex, pCyc.mul(3.45).sub(drift.mul(1.3))).level(0)
  const c3 = texture3D(cloudNoiseTex, pCyc.mul(9.2).add(drift.mul(2.0))).level(0)

  // C-infinity smooth latitude (zero abs() kink across n.z = 0) & global Hadley/Ferrel/Polar circulation belts
  const lat = sqrt(n.z.mul(n.z).add(0.0009))
  const itczBelt = n.z.mul(n.z).mul(-38.0).exp()
  const subTropDry = ssTSL(0.16, 0.30, lat).mul(float(1.0).sub(ssTSL(0.42, 0.58, lat)))
  const stormTrack = ssTSL(0.42, 0.58, lat).mul(float(1.0).sub(ssTSL(0.78, 0.92, lat)))
  const polarDry = ssTSL(0.84, 0.96, lat)
  const climateBias = itczBelt
    .mul(0.075)
    .sub(subTropDry.mul(0.135))
    .add(stormTrack.mul(0.125))
    .sub(polarDry.mul(0.065))

  // Trade-wind cloud streets in tropics/subtropics + sweeping mid-latitude frontal bands
  const tradeZone = ssTSL(0.04, 0.22, lat).mul(float(1.0).sub(ssTSL(0.36, 0.56, lat)))
  const streetPhase = sin(n.z.mul(68.0).add(n.x.mul(22.0)).add(c2.r.mul(4.8))).mul(0.5).add(0.5)
  const streets = streetPhase.mul(c3.g).mul(tradeZone).mul(0.14)

  const raw0 = c1.g.mul(0.48).add(c2.b.mul(0.32)).add(c3.b.mul(0.16)).add(streets).add(climateBias)
  // Smooth regional fair-weather/broken-cumulus cell over Hero Valley (0,1,0) — part of the global synoptic field itself
  // so ground view AND orbital view show the EXACT same dramatic broken weather pattern!
  const heroCell = ssTSL(0.9965, 0.9994, n.y)
  const raw = mix(raw0, mix(raw0, float(0.55), 0.55), heroCell)

  const thresh = float(0.70).sub(u.cloudCover.mul(0.42))
  const coverGate = ssTSL(0.0, 0.06, u.cloudCover)
  const cov = clamp(raw.sub(thresh).mul(2.55), 0.0, 1.0).mul(coverGate)
  const maxH = clamp(float(0.32).add(c1.g.mul(0.44)).add(stormTrack.mul(0.14)).add(cov.mul(0.22)), 0.30, 1.0)
  return { cov, maxH, detail: c3, raw }
}

/**
 * Unified Multi-Scale 3D Spherical Global Weather Evaluator (1.7 m Walk -> 2 km Cumulus -> 40 km -> 420 km LEO -> 11,500 km Orbit):
 * ONE single continuous spherical weather system (ZERO 2D flat tile swap, ZERO synMix split!):
 * - Macro Planetary Synoptic Layer: cyclones, frontal bands, ITCZ, subtropical dry highs, trade-wind streets.
 * - Regional Mesoscale Cascade (~94 km clusters on 3D nSample, attenuating cleanly above 240..950 km).
 * - Cumulus-Scale Spherical Cascade (~13.3 km cumulus groups on 3D nSample, attenuating cleanly above 55..220 km)
 *   modulated directly by the synoptic envelope so storm fronts stay towering overcast, fair-weather zones sculpt
 *   into sunlit cumulus puffs & blue sky breaks, and dry anticyclones stay crisp clear from Ground to Orbit!
 */
export function evalUnifiedGlobalWeatherTSL(unitDir, tDist, argA, argB, argC) {
  const ctx = resolveAtmoCtx(argA, argB, argC)
  const { u, cloudNoiseTex } = ctx

  const packed = Fn(() => {
    const n = normalize(unitDir)
    const tA = max(float(0.0), float(tDist))
    const seedOff = u.planetSeedOff || vec3(0.13, 0.29, 0.47)

    const syn = evalSynopticWeatherTSL(n, ctx)

    const mesoW = float(1.0).sub(ssTSL(240000.0, 950000.0, tA))
    const cumW = float(1.0).sub(ssTSL(55000.0, 220000.0, tA))

    const driftMeso = vec3(u.time.mul(0.00051), float(0.0), u.time.mul(0.00022))
    const mesoVal = float(0.5).toVar()
    If(mesoW.greaterThan(0.005).and(syn.cov.greaterThan(0.01)), () => {
      const mTap = texture3D(cloudNoiseTex, n.mul(68.0).add(driftMeso).add(seedOff.mul(1.7))).level(0)
      mesoVal.assign(mTap.r.mul(0.55).add(mTap.g.mul(0.45)))
    })

    const driftCum = vec3(u.time.mul(0.0036), float(0.0), u.time.mul(0.0015))
    const cumVal = float(0.5).toVar()
    const cumTopMod = float(0.5).toVar()
    If(cumW.greaterThan(0.005).and(syn.cov.greaterThan(0.01)), () => {
      const cTap = texture3D(cloudNoiseTex, n.mul(480.0).add(driftCum).add(seedOff.mul(3.1))).level(0)
      const cTap2 = texture3D(
        cloudNoiseTex,
        n
          .mul(195.0)
          .sub(driftCum.mul(0.41))
          .add(vec3(cTap.a.sub(0.5).mul(0.18), float(0.0), cTap.b.sub(0.5).mul(0.18))),
      ).level(0)
      cumVal.assign(cTap.r.mul(0.58).add(cTap2.g.mul(0.42)))
      cumTopMod.assign(cTap.g.mul(0.60).add(cTap2.r.mul(0.40)))
    })

    // Mean-preserving multi-scale modulation: dense synoptic cyclones stay overcast, clear highs stay clear,
    // and broken/partial synoptic zones sculpt into sunlit cumulus puffs & blue sky gaps at ground level!
    const mesoDev = mesoVal.sub(0.5).mul(mesoW)
    const cumDev = cumVal.sub(0.5).mul(cumW)
    const activeSyn = ssTSL(0.02, 0.22, syn.cov)
    const brokenEnv = clamp(float(0.32).add(syn.cov.mul(float(1.0).sub(syn.cov)).mul(2.72)), 0.0, 1.0)
    const detailOffset = mesoDev.mul(0.52).add(cumDev.mul(0.92)).mul(brokenEnv).mul(activeSyn)
    const rawUnified = syn.cov.add(detailOffset)
    const sharpK = mix(float(1.0), float(1.42), cumW.mul(brokenEnv))
    const cov = clamp(rawUnified.sub(0.5).mul(sharpK).add(0.5), 0.0, 1.0).mul(ssTSL(0.01, 0.09, syn.cov))
    const maxH = clamp(syn.maxH.add(cumTopMod.sub(0.5).mul(0.28).mul(cumW)).add(cov.mul(0.14)), 0.28, 1.0)

    return vec3(cov, maxH, syn.cov)
  })()

  return { cov: packed.x, maxH: packed.y, synCov: packed.z }
}

/**
 * Unified Global Cloud Shadow Evaluator:
 * Evaluates the EXACT SAME evalUnifiedGlobalWeatherTSL projected along u.sunDir at every spot on the 6,371 km sphere,
 * locking ground cloud shadows 1:1 to both overhead cumulus puffs AND planetary cyclones in Orbit!
 */
export function globalCloudShadowAtTSL(unitDir, tx = null, tz = null, argA, argB, argC) {
  const ctx = resolveAtmoCtx(argA, argB, argC)
  const { u, uCamUpDir, uCamAlt } = ctx

  return Fn(() => {
    const n = normalize(unitDir)
    const sunDirN = normalize(u.sunDir)
    const ndl = dot(n, sunDirN)
    const sunTang = sunDirN.sub(n.mul(ndl))
    const projScale = float(2100.0 / R_PLANET).div(max(ndl, float(0.24)))
    const nSh = normalize(n.add(sunTang.mul(projScale)))

    // Distance-matched weather cascade so shadows mirror exact overhead cumulus puffs AND orbital fronts
    const camUpN = uCamUpDir ? normalize(uCamUpDir) : vec3(0.0, 1.0, 0.0)
    const angChord = n.sub(camUpN).length().mul(R_PLANET)
    const approxDist = max(max(float(0.0), float(uCamAlt || 0.0)), angChord)
    const weather = evalUnifiedGlobalWeatherTSL(nSh, approxDist, ctx)

    return mix(float(1.0), float(0.36), weather.cov.mul(u.cloudsEnabled))
  })()
}

/**
 * Unified 3D Volumetric Cloud Density Sampler (1.7 m Walk -> 2,000 m Inside Clouds -> 11,500 km Blue Marble Orbit):
 * - Uses cancellation-free rationalized spherical altitude alt & unit normal nSample.
 * - Driven 100% by ONE unified global spherical weather cascade (evalUnifiedGlobalWeatherTSL) — ZERO synMix split!
 * - Erodes with 3D spherical Perlin-Worley cauliflower octaves while smoothly attenuating fine 780 m
 *   Worley erosion above tA > 75..145 km for shimmer-free LEO & Orbit!
 */
export function sampleGlobalCloudTSL(pRelCam, tDist, argA, argB, argC) {
  const ctx = resolveAtmoCtx(argA, argB, argC)
  const { u, uCamUpDir, uCamAlt, cloudNoiseTex } = ctx

  const { alt, nSample } = sphericalPointAndAltitudeTSL(uCamUpDir, uCamAlt, pRelCam)
  const h = clamp(alt.sub(CLOUD_BASE_ALT).div(CLOUD_LAYER_H), 0.0, 1.0)

  const dens = Fn(() => {
    const inShell = alt.greaterThanEqual(CLOUD_BASE_ALT).and(alt.lessThanEqual(CLOUD_TOP_ALT))
    const outDens = float(0.0).toVar()

    If(inShell, () => {
      const tA = max(float(0.0), float(tDist))

      // Spherical wind-shear lean (works isotropically at every latitude & longitude on the 6,371 km sphere!)
      const windRef = vec3(1.0, 0.0, 0.45)
      const windTang = windRef.sub(nSample.mul(dot(nSample, windRef)))
      const nLean = normalize(nSample.sub(windTang.mul(h.mul(u.cloudLean).mul(260.0 / R_PLANET))))

      const weather = evalUnifiedGlobalWeatherTSL(nLean, tA, ctx)
      const cov = weather.cov
      const maxH = weather.maxH

      If(cov.greaterThan(0.008).and(h.lessThan(maxH.add(0.03))), () => {
        const hNorm = clamp(h.div(max(maxH, float(0.2))), 0.0, 1.0)
        const hProf = clamp(hNorm.div(0.14), 0.0, 1.0).mul(clamp(float(1.0).sub(hNorm).div(0.38), 0.0, 1.0))
        const baseShape = cov.mul(hProf)

        If(baseShape.greaterThan(0.008), () => {
          // Unified spherical broad 3D cumulus billow (~2.65 km) transitioning smoothly to mesoscale (~115 km) at orbital range
          const mesoMix = ssTSL(65000.0, 240000.0, tA)
          const driftBroad = vec3(u.time.mul(0.018), u.time.mul(-0.0055), u.time.mul(0.0076))
          const driftMeso = vec3(u.time.mul(0.00042), u.time.mul(-0.0015), u.time.mul(0.00018))

          const nbBroad = vec4(0.5).toVar()
          If(mesoMix.lessThan(0.995), () => {
            const uvwBroad = nLean.mul(2400.0).add(vec3(0.0, alt.mul(1.0 / 1900.0), 0.0)).add(driftBroad)
            nbBroad.assign(texture3D(cloudNoiseTex, uvwBroad).level(0))
          })
          const nbMeso = vec4(0.5).toVar()
          If(mesoMix.greaterThan(0.005), () => {
            nbMeso.assign(
              texture3D(
                cloudNoiseTex,
                nLean.mul(56.0).add(vec3(0.0, h.mul(0.85), 0.0)).add(driftMeso),
              ).level(0),
            )
          })
          const nb = mix(nbBroad, nbMeso, mesoMix)
          const billow = nb.g.mul(0.68).add(nb.r.mul(0.32))

          // Crisp ~780 m spherical Worley cauliflower erosion out to 75 km, fading smoothly by 145 km for shimmer-free Orbit!
          const fineWeight = float(1.0).sub(ssTSL(75000.0, 145000.0, tA))
          const erodeTerm = float(0.0).toVar()
          If(fineWeight.greaterThan(0.005), () => {
            const driftFine = vec3(u.time.mul(0.0615), u.time.mul(-0.014), u.time.mul(0.026))
            const uvwFine = nLean
              .mul(8200.0)
              .add(vec3(0.0, alt.mul(1.0 / 690.0), 0.0))
              .add(vec3(nb.a, nb.r, nb.g).sub(0.5).mul(0.28))
              .add(driftFine)
            const nFine = texture3D(cloudNoiseTex, uvwFine).level(0)
            const erode = nFine.b.mul(0.65).add(nFine.g.mul(0.35))
            erodeTerm.assign(
              float(1.0)
                .sub(erode)
                .mul(0.48)
                .mul(float(1.0).sub(baseShape.mul(0.42)))
                .mul(fineWeight),
            )
          })

          // Gentle mesoscale cellular carving when fine Worley octave attenuates in LEO/Orbit
          const mesoCarve = float(1.0).sub(nbMeso.b).mul(0.18).mul(float(1.0).sub(fineWeight))
          const carved = baseShape.mul(billow.mul(0.95).add(0.42)).sub(erodeTerm).sub(mesoCarve)
          outDens.assign(max(float(0.0), carved).mul(1.85))
        })
      })
    })

    return outDens
  })()

  return { dens, h, nSample, alt }
}

/**
 * Fast 1-tap analytic sky + unified spherical cloud reflection evaluator for planar mirror pass & water surfaces.
 */
export function evalSkyReflectTSL(rDir, wx, wz, argA, argB, argC) {
  const ctx = resolveAtmoCtx(argA, argB, argC)
  const { u, uCamUpDir, uCamAlt } = ctx

  return Fn(() => {
    const upVec = uCamUpDir ? normalize(uCamUpDir) : vec3(0.0, 1.0, 0.0)
    const rdRaw = normalize(rDir)
    const upComp = dot(rdRaw, upVec)
    const rd = normalize(rdRaw.add(upVec.mul(max(float(0.015), upComp).sub(upComp))))
    const rdUp = max(dot(rd, upVec), float(0.015))

    const airmass = float(1.0).div(rdUp.add(0.14))
    const rayleighT = clamp(float(1.0).sub(airmass.mul(-0.26).exp()), 0.0, 1.0)
    const rSky = mix(u.skyTopCol, u.skyHorCol, rayleighT).toVar()
    const sunDirN = normalize(u.sunDir)
    const sDot = max(float(0.0), dot(rd, sunDirN))
    const sunUp = clamp(dot(upVec, sunDirN).add(0.08).div(0.22), 0.0, 1.0)
    rSky.addAssign(u.sunGlowCol.mul(sDot.pow(8.0).mul(0.32).add(sDot.pow(90.0).mul(0.55))).mul(sunUp))

    // Project reflected ray onto the 2,100 m spherical cloud shell & sample the exact same unified weather field!
    const cloudT = min(float(2100.0).div(max(rdUp, float(0.08))), float(24000.0))
    const pCloudRefl = vec3(float(wx), float(0.0), float(wz))
      .sub(vec3(u.camPos.x, float(0.0), u.camPos.z))
      .add(rd.mul(cloudT))
    const { nSample } = sphericalPointAndAltitudeTSL(upVec, uCamAlt || float(0.0), pCloudRefl)
    const wRefl = evalUnifiedGlobalWeatherTSL(nSample, cloudT, ctx)

    const rCloudCol = mix(u.cloudDarkCol, u.cloudLitCol, float(0.74))
    const cFade = clamp(rdUp.mul(3.5), 0.0, 1.0).mul(u.cloudsEnabled)
    return mix(rSky, rCloudCol, wRefl.cov.mul(0.85).mul(cFade))
  })()
}

/**
 * Builds the unified all-altitude spherical atmosphere & volumetric cloud system:
 * 1) skyDome: Rayleigh/space sky + blazing sun/corona + moon + 2-layer Planck stars & Milky Way + fast reflect pass.
 * 2) cloudShellMesh: Continuous R_PLANET + 1,450..3,450 m 3D volumetric cloud shell from 1.7 m walk -> 11,500 km Orbit
 *    (depthTest = camAlt < 1340, zero disappearance at 4.5-8.5 km, zero +18 km 2D cloud sphere!).
 * 3) limbHaloMesh: BackSide additive Rayleigh atmospheric limb halo sphere (R_PLANET * 1.026, smooth 2.5 -> 22 km ramp).
 */
export function createAtmosphereSkyAndHalo({ u, cloudWeatherTex, cloudNoiseTex, isAlien = false }) {
  const uCamUnitPos = u.camUnitPos || uniform(new T.Vector3(0, 1, 0))
  const uCamRadiusUnit = u.camRadiusUnit || uniform(1.0)
  const uCamUpDir = u.camUpDir || uniform(new T.Vector3(0, 1, 0))
  const uCamAlt = u.camAlt || uniform(1.7)

  u.camUnitPos = uCamUnitPos
  u.camRadiusUnit = uCamRadiusUnit
  u.camUpDir = uCamUpDir
  u.camAlt = uCamAlt

  const ctx = {
    u,
    uCamUnitPos,
    uCamRadiusUnit,
    uCamUpDir,
    uCamAlt,
    cloudWeatherTex,
    cloudNoiseTex,
    isAlien: Boolean(isAlien),
  }
  activeAtmoContext = ctx

  // ── 1) Pure Space / Rayleigh Sky Dome + Sun/Corona + Moon + Planck Stars & Milky Way ─
  const skyGeo = new T.SphereGeometry(1, 64, 36)
  const skyMat = new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, fog: false })
  skyMat.contextNode = context({ modelViewMatrix: highpModelViewMatrix })
  const vSkyDir = varying(normalize(positionGeometry))

  skyMat.colorNode = Fn(() => {
    const d = normalize(vSkyDir)
    const upVec = normalize(uCamUpDir)
    const dy = max(dot(d, upVec), float(0.0))

    const spaceT = max(u.spaceFactor || float(0.0), ssTSL(12000.0, 72000.0, uCamAlt))
    const atmoW = float(1.0).sub(spaceT)

    const airmass = float(1.0).div(dy.add(0.14))
    const rayleighT = clamp(float(1.0).sub(airmass.mul(-0.26).exp()), 0.0, 1.0)
    const atmoSky = mix(u.skyTopCol, u.skyHorCol, rayleighT)
    const spaceBlack = vec3(0.0008, 0.0014, 0.0035)
    const sky = mix(atmoSky, spaceBlack, spaceT).toVar()

    // Blazing Sun photosphere disc + golden inner corona + atmospheric Mie halo / vacuum solar corona flare
    const sunDirN = normalize(u.sunDir)
    const sDot = max(float(0.0), dot(d, sunDirN))
    const localSunElev = dot(upVec, sunDirN)
    const sunUp = max(clamp(localSunElev.add(0.10).div(0.22), 0.0, 1.0), spaceT)
    const sunDisc = ssTSL(0.9994, 0.99982, sDot).mul(11.5).add(sDot.pow(2800.0).mul(5.5))
    const innerCorona = sDot.pow(320.0).mul(2.4).add(sDot.pow(36.0).mul(0.32))
    const mieHalo = hgPhaseTSL(sDot, 0.80).mul(0.28).add(sDot.pow(8.0).mul(0.24)).mul(atmoW)
    const horizWarm = float(1.0).sub(clamp(dy.mul(3.0), 0.0, 1.0)).pow(2.0).mul(sDot.pow(2.5)).mul(0.42).mul(atmoW)

    // Subtle clean anisotropic solar corona flare in vacuum space
    const sunRef = select(sunDirN.y.abs().lessThan(0.9), vec3(0.0, 1.0, 0.0), vec3(1.0, 0.0, 0.0))
    const sunTan1 = normalize(cross(sunRef, sunDirN))
    const sunTan2 = cross(sunDirN, sunTan1)
    const sunOff = d.sub(sunDirN.mul(dot(d, sunDirN)))
    const sx = dot(sunOff, sunTan1).abs()
    const sy = dot(sunOff, sunTan2).abs()
    const spike1 = sx.mul(-55.0).exp().mul(sy.mul(-6.5).exp())
    const spike2 = sy.mul(-55.0).exp().mul(sx.mul(-6.5).exp())
    const spaceFlare = spike1
      .add(spike2)
      .mul(0.42)
      .add(sDot.pow(12.0).mul(0.09))
      .mul(spaceT)
      .mul(ssTSL(0.82, 0.995, sDot))

    const coreCol = vec3(1.0, 0.98, 0.92)
    const coronaCol = mix(u.sunGlowCol, vec3(1.0, 0.88, 0.62), spaceT.mul(0.55).add(0.25))
    const sunTotal = coreCol
      .mul(sunDisc)
      .add(coronaCol.mul(innerCorona.add(mieHalo).add(horizWarm).add(spaceFlare)))
    sky.addAssign(min(sunTotal, vec3(14.0)).mul(sunUp))

    // Crisp visible silver Moon with procedural dark mare shading, lunar phase & soft lunar halo
    const moonDirN = normalize(u.moonDir)
    const mDot = max(float(0.0), dot(d, moonDirN))
    const localMoonElev = dot(upVec, moonDirN)
    const moonUp = max(clamp(localMoonElev.add(0.06).div(0.22), 0.0, 1.0), spaceT)
    const moonDisc = ssTSL(0.99942, 0.99962, mDot)
    const mareSample = texture3D(cloudNoiseTex, d.mul(18.0)).level(0)
    const mareMask = ssTSL(0.32, 0.66, mareSample.r.mul(0.65).add(mareSample.g.mul(0.35)))
    const mareAlbedo = mix(vec3(0.46, 0.49, 0.54), vec3(0.92, 0.95, 1.0), mareMask)
    const mOff = d.sub(moonDirN.mul(dot(d, moonDirN)))
    const mDiscCoord = mOff.div(0.034)
    const mR2 = clamp(dot(mDiscCoord, mDiscCoord), 0.0, 1.0)
    const mSurfN = normalize(moonDirN.negate().mul(sqrt(max(float(0.001), float(1.0).sub(mR2)))).add(mDiscCoord))
    const moonPhaseLit = clamp(dot(mSurfN, sunDirN).mul(0.85).add(0.45), 0.14, 1.0)
    const moonHalo = mDot.pow(52.0).mul(0.18).add(mDot.pow(360.0).mul(0.28))
    const moonSkyVis = max(u.starVis, spaceT)
    const moonDiscVis = max(moonSkyVis, float(0.22))
    const moonDiscCol = mareAlbedo.mul(moonPhaseLit).mul(moonDisc).mul(2.85).mul(moonDiscVis)
    const moonHaloCol = vec3(0.74, 0.84, 1.0).mul(moonHalo).mul(moonSkyVis)
    sky.addAssign(moonDiscCol.add(moonHaloCol).mul(moonUp))

    // 2-Layer Planck-Colored Twinkling Stars + Tilted Milky Way Galactic Dust Band
    const starPower = max(u.starVis, spaceT)
    If(starPower.greaterThan(0.01).and(dy.greaterThan(0.01).or(spaceT.greaterThan(0.12))), () => {
      const starFade = max(ssTSL(0.01, 0.28, dy), spaceT)

      const galY = d.y.mul(0.52).add(d.x.mul(0.68)).sub(d.z.mul(0.51))
      const galBand = galY.mul(galY).mul(-15.0).exp()
      const mw1 = texture3D(cloudNoiseTex, d.mul(1.85).add(vec3(0.12, 0.37, 0.61))).level(0)
      const mw2 = texture3D(cloudNoiseTex, d.mul(5.2).sub(vec3(0.41, 0.19, 0.27))).level(0)
      const mwDens = mw1.r.mul(0.58).add(mw2.r.mul(0.42))
      const dustLane = float(1.0).sub(
        galY.mul(galY).mul(-85.0).exp().mul(ssTSL(0.38, 0.68, mw1.a.mul(0.62).add(mw2.g.mul(0.38)))).mul(0.82),
      )
      const galCore = max(float(0.0), dot(d, normalize(vec3(0.42, -0.35, -0.84)))).pow(3.0)
      const mwCol = mix(vec3(0.035, 0.06, 0.14), vec3(0.18, 0.14, 0.11), galCore.mul(0.75).add(mw2.r.mul(0.25)))
      sky.addAssign(mwCol.mul(galBand).mul(mwDens).mul(dustLane).mul(starPower).mul(starFade).mul(0.95))

      const planckCol = (t) =>
        mix(
          mix(vec3(1.0, 0.66, 0.38), vec3(1.0, 0.96, 0.88), ssTSL(0.0, 0.55, t)),
          vec3(0.66, 0.82, 1.0),
          ssTSL(0.45, 1.0, t),
        )

      const sp1 = d.mul(275.0)
      const sc1 = floor(sp1)
      const sf1 = fract(sp1).sub(0.5)
      const h1a = hash2TSL(sc1.xy.add(sc1.z.mul(vec2(17.3, 31.7))))
      const h1b = hash2TSL(sc1.yz.add(sc1.x.mul(vec2(43.1, 19.7))))
      const h1c = hash2TSL(sc1.zx.add(sc1.y.mul(vec2(29.3, 53.9))))
      const r1 = sf1.sub(vec3(h1a, h1b, h1c).sub(0.5).mul(0.52)).length()
      const thresh1 = float(0.976).sub(galBand.mul(0.022))
      const tw1 = sin(u.time.mul(2.8).add(h1a.mul(62.0))).mul(mix(float(0.28), float(0.08), spaceT)).add(0.82)
      const mag1 = h1b.pow(2.5).mul(1.8).add(0.32)
      const st1 = select(h1a.greaterThan(thresh1), ssTSL(0.22, 0.02, r1), float(0.0))
      sky.addAssign(planckCol(h1c).mul(st1).mul(mag1).mul(tw1).mul(starPower).mul(starFade))

      const sp2 = d.mul(96.0)
      const sc2 = floor(sp2)
      const sf2 = fract(sp2).sub(0.5)
      const h2a = hash2TSL(sc2.xy.add(sc2.z.mul(vec2(61.7, 23.3))))
      const h2b = hash2TSL(sc2.yz.add(sc2.x.mul(vec2(13.9, 71.1))))
      const h2c = hash2TSL(sc2.zx.add(sc2.y.mul(vec2(37.1, 41.9))))
      const r2 = sf2.sub(vec3(h2a, h2b, h2c).sub(0.5).mul(0.55)).length()
      const tw2 = sin(u.time.mul(2.1).add(h2b.mul(48.0))).mul(mix(float(0.25), float(0.06), spaceT)).add(0.86)
      const core2 = ssTSL(0.18, 0.015, r2).mul(2.8).add(r2.mul(-10.5).exp().mul(0.45))
      const st2 = select(h2a.greaterThan(0.988), core2, float(0.0))
      sky.addAssign(planckCol(h2c).mul(st2).mul(tw2).mul(starPower).mul(starFade))
    })

    // Fast 1-tap analytic cloud reflection during planar water mirror pass (saves 12 ms GPU!)
    If(u.isReflectPass.greaterThan(0.5).and(u.cloudsEnabled.greaterThan(0.5)), () => {
      const reflVis = float(1.0).sub(ssTSL(3500.0, 9000.0, uCamAlt))
      const rCloud = evalSkyReflectTSL(d, u.camPos.x, u.camPos.z, ctx)
      sky.assign(mix(sky, rCloud, ssTSL(-0.02, 0.12, d.y).mul(reflVis)))
    })

    // Deep oceanic Beer-Lambert underwater background when camera is submerged below sea level
    if (u && u.camSubmerged != null) {
      const subMask = clamp(float(u.camSubmerged), 0.0, 1.0)
      const subD = u.camSubmergeDepth != null ? max(float(0.0), float(u.camSubmergeDepth)) : float(4.0)
      const sunUpU = ssTSL(-0.12, 0.28, dot(upVec, normalize(u.sunDir)))
      const lightU = mix(float(0.08), float(1.0), sunUpU)
      const lookUpU = clamp(dot(d, upVec).mul(0.5).add(0.5), 0.0, 1.0)
      const shallowU = vec3(0.012, 0.115, 0.185)
      const deepU = vec3(0.004, 0.036, 0.072)
      const depthDarkU = subD.mul(-0.032).exp()
      const uwSky = mix(deepU, shallowU, lookUpU.pow(1.6).mul(depthDarkU)).mul(lightU)
      const sDotU = max(float(0.0), dot(d, normalize(u.sunDir)))
      const uwGlow = vec3(0.08, 0.52, 0.66).mul(sDotU.pow(5.0).mul(0.32)).mul(depthDarkU).mul(sunUpU)
      sky.assign(mix(sky, uwSky.add(uwGlow), subMask))
    }

    return vec4(sky, 1.0)
  })()

  const skyDome = new T.Mesh(skyGeo, skyMat)
  skyDome.frustumCulled = false
  skyDome.renderOrder = 100

  // ── 2) Unified All-Altitude 3D Volumetric Cloud Shell (1,450 m .. 3,450 m, 1.7 m -> 11,500 km!) ─
  const cloudGeo = new T.SphereGeometry(1, 64, 40)
  const cloudMat = new T.MeshBasicNodeMaterial({
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
  })
  cloudMat.contextNode = context({ modelViewMatrix: highpModelViewMatrix })
  const vCloudDir = varying(normalize(positionGeometry))

  cloudMat.colorNode = Fn(() => {
    const outCol = vec4(0.0, 0.0, 0.0, 0.0).toVar()

    // Skip 3D volumetric raymarch in planar mirror pass (skyDome already renders fast analytic cloud reflection!)
    If(u.cloudsEnabled.greaterThan(0.5).and(u.isReflectPass.lessThan(0.5)), () => {
      const d = normalize(vCloudDir)
      const upVec = normalize(uCamUpDir)
      const upDot = dot(d, upVec)
      const sunDirN = normalize(u.sunDir)
      const moonDirN = normalize(u.moonDir)
      const orbAltMix = quinticTSL(12000.0, 62000.0, uCamAlt)
      const camAir = max(float(0.0), uCamAlt).div(-8000.0).exp()
      const atmoW = float(1.0).sub(max(u.spaceFactor || float(0.0), ssTSL(14000.0, 75000.0, uCamAlt)))

      const { hit, t0, span } = intersectCloudShellTSL(uCamUpDir, uCamAlt, d)

      const sumCol = vec3(0.0).toVar()
      const trans = float(1.0).toVar()

      If(hit.greaterThan(0.5), () => {
        // Adaptive step count: 12 near/inside clouds, 10 mid-atmosphere, 8 LEO/Orbit (2x faster GPU, smooth with IGN jitter!)
        const maxSteps = select(
          uCamAlt.greaterThan(45000.0),
          float(8.0),
          select(uCamAlt.greaterThan(8000.0), float(10.0), float(12.0)),
        )
        const invSteps = float(1.0).div(maxSteps)

        // Always evaluate cloud sun lighting using u.sunDir for 100% continuous ground -> orbit lighting!
        const cosL = dot(d, sunDirN)
        const cosM = max(float(0.0), dot(d, moonDirN))
        const ph0 = mix(hgPhaseTSL(cosL, 0.82), hgPhaseTSL(cosL, -0.25), 0.34)
        const ph1 = mix(hgPhaseTSL(cosL, 0.42), hgPhaseTSL(cosL, -0.12), 0.44)
        const ph2 = mix(hgPhaseTSL(cosL, 0.16), hgPhaseTSL(cosL, -0.04), 0.46)
        const ph3 = float(0.34)

        const jitRaw = fract(
          float(52.9829189).mul(fract(dot(floor(screenCoordinate.xy), vec2(0.06711056, 0.00583715)))),
        )
        const jitDamp = mix(float(0.75), float(0.22), clamp(span.div(22000.0), 0.0, 1.0))
        const curU = jitRaw.mul(jitDamp).mul(invSteps).toVar()
        const twiWarmCol = isAlien ? vec3(1.12, 0.36, 0.58) : vec3(1.16, 0.52, 0.22)
        const localTintBase = float(1.0).sub(quinticTSL(3500.0, 46000.0, uCamAlt)).mul(0.42)

        Loop(12, ({ i }) => {
          If(float(i).greaterThanEqual(maxSteps).or(trans.lessThanEqual(0.025)), () => {
            Break()
          })

          const u0 = curU
          const u1 = min(curU.add(invSteps), float(1.0))
          const quadMix = float(1.0).sub(orbAltMix)
          const c0 = mix(u0, u0.mul(0.55).add(u0.mul(u0).mul(0.45)), quadMix)
          const c1 = mix(u1, u1.mul(0.55).add(u1.mul(u1).mul(0.45)), quadMix)
          const tA = t0.add(span.mul(c0))
          const dtS = max(span.mul(c1.sub(c0)), float(12.0))
          const tMid = tA.add(dtS.mul(0.5))
          const pRel = d.mul(tMid)

          const sMain = sampleGlobalCloudTSL(pRel, tMid, ctx)
          const dens = sMain.dens

          If(dens.greaterThan(0.004), () => {
            // Fast Nubis 1-tap directional sun shadow + vertical Beer self-shadow across all altitudes
            const sunStep = mix(float(230.0), float(340.0), orbAltMix)
            const d1 = sampleGlobalCloudTSL(pRel.add(sunDirN.mul(sunStep)), tMid, ctx).dens
            const vertSelf = float(1.0).sub(sMain.h).mul(dens).mul(1.22)
            const tau = d1.mul(2.55).add(vertSelf)

            // Unified spherical sunlit / soft twilight / cool moonlit cloud illumination across ALL altitudes
            const ndlSample = dot(sMain.nSample, sunDirN)
            const ndlMoon = max(float(0.0), dot(sMain.nSample, moonDirN))
            const dayCloud = ssTSL(-0.10, 0.26, ndlSample)
            const twiCloud = clamp(float(1.0).sub(ndlSample.sub(0.01).abs().div(0.16)), 0.0, 1.0).pow(2.0)
            const sunVis = max(dayCloud, twiCloud.mul(0.52))
            const nightCloud = float(1.0).sub(clamp(dayCloud.add(twiCloud.mul(0.55)), 0.0, 1.0))

            const moonLift = ndlMoon.mul(0.72).add(0.28).mul(nightCloud)
            const moonSilver = cosM.pow(8.0).mul(0.045).mul(nightCloud)
            const moonLit = vec3(0.042, 0.064, 0.112)
              .mul(moonLift)
              .add(vec3(0.008, 0.013, 0.024))
              .add(vec3(0.65, 0.78, 1.0).mul(moonSilver))
            const moonDark = vec3(0.016, 0.026, 0.048).mul(moonLift).add(vec3(0.004, 0.007, 0.014))

            const physDayLit = mix(vec3(1.02, 1.00, 0.96), twiWarmCol, twiCloud.mul(0.46))
            const physDayDark = mix(vec3(0.34, 0.45, 0.62), twiWarmCol.mul(0.48), twiCloud.mul(0.48))
            const sphereLit = mix(moonLit, physDayLit, sunVis)
            const sphereDark = mix(moonDark, physDayDark, max(dayCloud, twiCloud.mul(0.38)))

            // Smoothly harmonize u.cloudLitCol / u.cloudDarkCol with the spherical sunlit/moonlit palette
            const localTintMix = localTintBase.mul(dayCloud)
            const litColHere = mix(sphereLit, u.cloudLitCol, localTintMix)
            const darkColHere = mix(sphereDark, u.cloudDarkCol, localTintMix)
            const deepTint = mix(litColHere, darkColHere, float(0.62))

            // Oz 4-order multi-scattering + Beer-Powder rim silver-lining
            const ms0 = litColHere.mul(ph0.mul(tau.mul(-1.0).exp()))
            const ms1 = mix(litColHere, deepTint, 0.30).mul(ph1.mul(0.55).mul(tau.mul(-0.30).exp()))
            const ms2 = mix(litColHere, deepTint, 0.62).mul(ph2.mul(0.30).mul(tau.mul(-0.10).exp()))
            const ms3 = deepTint.mul(ph3.mul(0.22).mul(tau.mul(-0.03).exp()))
            const sunScat = ms0.add(ms1).add(ms2).add(ms3).mul(1.55)

            const powder = float(1.0).sub(dens.mul(-3.0).exp().mul(0.35).mul(float(0.5).sub(cosL.mul(0.5))))
            const amb = mix(darkColHere.mul(0.92), litColHere.mul(0.88), ssTSL(0.06, 0.82, sMain.h))
            const stepCol = sunScat.add(amb).mul(powder)

            // Physical atmospheric aerial perspective on distant clouds (fades naturally to 0 in vacuum & dark on night side!)
            const cloudAerial = clamp(float(1.0).sub(tA.mul(camAir).mul(-0.000017).exp()), 0.0, 0.64).mul(atmoW)
            const aerialCol = mix(vec3(0.012, 0.020, 0.042), u.skyHorCol, max(dayCloud, twiCloud.mul(0.45)))
            const finalStepCol = mix(stepCol, aerialCol, cloudAerial)

            // At extreme orbital limb grazing spans, prevent artificial blackening while keeping rich 3D volume
            const extinctionRate = mix(float(-0.0025), float(-0.00175), orbAltMix)
            const stepTrans = dens.mul(dtS).mul(extinctionRate).exp()
            sumCol.addAssign(finalStepCol.mul(float(1.0).sub(stepTrans)).mul(trans))
            trans.mulAssign(stepTrans)
          })

          curU.addAssign(invSteps)
        })
      })

      // High-altitude streaked cirrus wisps at 8,500 m overhead when below 8,200 m
      If(upDot.greaterThan(0.025).and(uCamAlt.lessThan(8200.0)), () => {
        const drift = u.time.mul(0.0085)
        const tC = min(float(8500.0).sub(uCamAlt).div(max(upDot, float(0.06))), float(58000.0))
        const cPos = u.camPos.xz.add(d.xz.mul(tC))
        const cUv = vec2(cPos.x.mul(0.00008).add(drift.mul(4.0)), cPos.y.mul(0.00028).add(drift.mul(0.7)))
        const cirFade = float(1.0).sub(ssTSL(6200.0, 8200.0, uCamAlt)).mul(ssTSL(0.025, 0.14, upDot))
        const cirrus = clamp(cloudFbm2TSL(cUv).sub(0.62).mul(2.6), 0.0, 1.0).mul(0.24).mul(cirFade).mul(trans)
        const cirSun = ssTSL(-0.10, 0.22, dot(upVec, sunDirN))
        const cirCol = mix(vec3(0.032, 0.048, 0.088), u.cloudLitCol.mul(1.12), cirSun)
        sumCol.addAssign(cirCol.mul(cirrus))
        trans.mulAssign(float(1.0).sub(cirrus))
      })

      // Subtle crepuscular sun-shafts breaking through cumulus gaps in lower atmosphere
      If(hit.greaterThan(0.5).and(atmoW.greaterThan(0.02)), () => {
        const localSunUp = clamp(dot(upVec, u.sunDir).add(0.08).div(0.22), 0.0, 1.0)
        const shaft = max(float(0.0), dot(d, u.sunDir))
          .pow(6.0)
          .mul(localSunUp)
          .mul(float(1.0).sub(trans))
          .mul(trans)
          .mul(0.45)
          .mul(atmoW)
        sumCol.addAssign(u.sunGlowCol.mul(shaft))
      })

      const rawAlpha = float(1.0).sub(trans)
      // Continuous distance-based horizon extinction (ZERO d.y sign flip at 1,450 m & 100% crisp in Orbit!)
      const distHorizonFade = float(1.0).sub(ssTSL(58000.0, 138000.0, t0).mul(camAir))
      const finalAlpha = clamp(rawAlpha.mul(distHorizonFade), 0.0, 1.0)
      const finalRgb = sumCol.div(max(rawAlpha, float(0.0008)))
      outCol.assign(vec4(finalRgb, finalAlpha))
    })

    return outCol
  })()

  const cloudShellMesh = new T.Mesh(cloudGeo, cloudMat)
  cloudShellMesh.frustumCulled = false
  cloudShellMesh.renderOrder = 18

  // ── 3) BackSide Additive Rayleigh Atmospheric Limb Halo Sphere (R_PLANET * 1.026, smooth 2.5 -> 22 km ramp!) ─
  const haloGeo = new T.SphereGeometry(1, 128, 96)
  const haloMat = new T.MeshBasicNodeMaterial({
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
  })
  haloMat.contextNode = context({ modelViewMatrix: highpModelViewMatrix })
  const vHaloUnit = varying(positionGeometry.mul(R_LIMB_HALO_UNIT))

  haloMat.colorNode = Fn(() => {
    // Dimensionless Earth-radius units from Float64 CPU uCamUnitPos -> full 24-bit fp32 precision at 11,500 km!
    const relCamU = uCamUnitPos
    const rayDir = normalize(vHaloUnit.sub(relCamU))
    const tClose = max(float(0.0), dot(relCamU.negate(), rayDir))
    const closePt = relCamU.add(rayDir.mul(tClose))
    const rMin = closePt.length()
    const hNorm = clamp(rMin.sub(0.9996).div(R_LIMB_HALO_UNIT - 0.9996), 0.0, 1.0)
    const limbGuard = ssTSL(0.9984, 0.9996, rMin)
    const shellDens = hNorm.mul(-5.3).exp().mul(float(1.0).sub(hNorm)).mul(limbGuard)

    const limbDir = normalize(closePt)
    const sunDirN = normalize(u.sunDir)
    const ndl = dot(limbDir, sunDirN)
    const sunMask = ssTSL(-0.22, 0.24, ndl)
    const sunset = float(1.0).sub(clamp(ndl.sub(0.01).abs().div(0.20), 0.0, 1.0)).pow(2.2)
    const mieSun = max(float(0.0), dot(rayDir, sunDirN)).pow(6.0).mul(0.46)

    const innerCol = isAlien ? vec3(0.52, 0.38, 1.24) : vec3(0.36, 0.72, 1.38)
    const outerCol = isAlien ? vec3(0.24, 0.14, 0.90) : vec3(0.08, 0.34, 1.15)
    const rayCol = mix(innerCol, outerCol, ssTSL(0.0, 0.55, hNorm))
    const twiCol = isAlien ? vec3(1.16, 0.34, 0.58) : vec3(1.22, 0.48, 0.18)
    const haloCol = mix(rayCol, twiCol, sunset.mul(0.54)).add(u.sunGlowCol.mul(mieSun))

    // Smoothly ramps in from camAlt = 2,500 m -> 22,000 m so there is ZERO hard pop at 18 km!
    const altRamp = ssTSL(2500.0, 22000.0, uCamAlt)
    const reflMask = float(1.0).sub(clamp(u.isReflectPass, 0.0, 1.0))
    const intensity = shellDens.mul(sunMask).mul(altRamp).mul(reflMask).mul(1.75)

    // Natural high-latitude Aurora Borealis / Australis emerald-green & violet-cyan shimmer on night polar limb (ndl < 0.05)
    const polarLat = limbDir.z.abs()
    const auroraOval = ssTSL(0.58, 0.78, polarLat).mul(float(1.0).sub(ssTSL(0.92, 0.995, polarLat)))
    const auroraNight = float(1.0).sub(ssTSL(-0.18, 0.05, ndl))
    const auroraAlt = ssTSL(0.05, 0.24, hNorm).mul(float(1.0).sub(ssTSL(0.45, 0.92, hNorm))).mul(limbGuard)
    const aurCoord1 = limbDir.mul(6.5).add(vec3(u.time.mul(0.022), u.time.mul(-0.014), u.time.mul(0.011)))
    const aurCoord2 = limbDir.mul(14.0).add(vec3(u.time.mul(-0.035), u.time.mul(0.028), float(0.0)))
    const aurN1 = texture3D(cloudNoiseTex, aurCoord1).level(0)
    const aurN2 = texture3D(cloudNoiseTex, aurCoord2).level(0)
    const ribbonWave = sin(
      limbDir.x.mul(18.0).add(limbDir.y.mul(15.0)).add(aurN1.r.mul(6.0)).add(u.time.mul(0.45)),
    )
      .mul(0.5)
      .add(0.5)
    const auroraCurtain = ssTSL(0.32, 0.82, aurN1.g.mul(0.55).add(aurN2.r.mul(0.45))).mul(
      ribbonWave.mul(0.65).add(0.35),
    )
    const auroraEmerald = isAlien ? vec3(0.18, 0.95, 0.78) : vec3(0.12, 0.92, 0.44)
    const auroraVioletCyan = isAlien ? vec3(0.72, 0.24, 1.05) : vec3(0.28, 0.48, 0.98)
    const auroraCol = mix(auroraEmerald, auroraVioletCyan, ssTSL(0.18, 0.62, hNorm).mul(0.75).add(aurN2.b.mul(0.25)))
    const auroraIntensity = auroraAlt
      .mul(auroraOval)
      .mul(auroraNight)
      .mul(auroraCurtain)
      .mul(altRamp)
      .mul(reflMask)
      .mul(0.95)

    return vec4(haloCol.mul(intensity).add(auroraCol.mul(auroraIntensity)), clamp(intensity.add(auroraIntensity), 0.0, 1.0))
  })()

  const limbHaloMesh = new T.Mesh(haloGeo, haloMat)
  limbHaloMesh.position.set(0, -R_PLANET, 0)
  limbHaloMesh.scale.setScalar(R_PLANET * R_LIMB_HALO_UNIT)
  limbHaloMesh.frustumCulled = false
  limbHaloMesh.visible = false
  limbHaloMesh.renderOrder = 20

  function update(camera, camAlt) {
    const camPos = camera?.position || camera
    const state64 = computeAtmosphereCameraState(camPos)
    uCamUnitPos.value.set(state64.camUnitPos.x, state64.camUnitPos.y, state64.camUnitPos.z)
    uCamRadiusUnit.value = state64.camRadiusUnit
    uCamUpDir.value.set(state64.camUpDir.x, state64.camUpDir.y, state64.camUpDir.z)
    uCamAlt.value = state64.camAlt

    const far = camera?.far || 65000.0
    skyDome.position.set(camPos.x, camPos.y, camPos.z)
    skyDome.scale.setScalar(far * 0.82)

    cloudShellMesh.position.set(camPos.x, camPos.y, camPos.z)
    cloudShellMesh.scale.setScalar(far * 0.65)

    const effectiveAlt = typeof camAlt === 'number' && Number.isFinite(camAlt) ? camAlt : state64.camAlt
    const wantDepthTest = effectiveAlt < CLOUD_DEPTH_TEST_MAX_ALT
    if (cloudMat.depthTest !== wantDepthTest) {
      cloudMat.depthTest = wantDepthTest
      cloudMat.needsUpdate = true
    }

    const cloudsOn = u.cloudsEnabled ? u.cloudsEnabled.value > 0.5 : true
    const inReflect = u.isReflectPass ? u.isReflectPass.value > 0.5 : false
    const isSubmerged = u.camSubmerged ? u.camSubmerged.value > 0.5 : false
    cloudShellMesh.visible = cloudsOn && !inReflect && !isSubmerged
    limbHaloMesh.visible = effectiveAlt > 2400.0 && !inReflect && !isSubmerged

    return state64
  }

  function dispose() {
    if (activeAtmoContext === ctx) activeAtmoContext = null
    skyGeo.dispose()
    skyMat.dispose()
    cloudGeo.dispose()
    cloudMat.dispose()
    haloGeo.dispose()
    haloMat.dispose()
  }

  return {
    skyDome,
    cloudShellMesh,
    limbHaloMesh,
    uCamUnitPos,
    uCamRadiusUnit,
    uCamUpDir,
    uCamAlt,
    applySphericalAtmosphere: (litCol, relToCam, unitDir, dist, extra) =>
      applySphericalAtmosphereTSL(litCol, relToCam, unitDir, dist, extra ? { ...ctx, ...extra } : ctx),
    applyUnderwaterOptics: (litCol, dist, camSubmergeDepth, fragDepth, viewDir) =>
      applyUnderwaterOpticsTSL(litCol, dist, camSubmergeDepth, fragDepth, viewDir, u),
    globalCloudShadowAt: (unitDir, tx, tz) => globalCloudShadowAtTSL(unitDir, tx, tz, ctx),
    evalUnifiedGlobalWeather: (unitDir, tDist) => evalUnifiedGlobalWeatherTSL(unitDir, tDist, ctx),
    sampleGlobalCloud: (pRelCam, tDist) => sampleGlobalCloudTSL(pRelCam, tDist, ctx),
    evalSkyReflect: (rDir, wx, wz) => evalSkyReflectTSL(rDir, wx, wz, ctx),
    update,
    dispose,
  }
}
