import * as T from 'three/webgpu'
import {
  R_PLANET,
  SEA_LEVEL,
  worldToNormalJS,
  evalPlanetWorldPosJS,
  evalSphereTangentFrameJS,
} from './planetSurface.js'

export const MIN_ALTITUDE = 1.2
export const MAX_ALTITUDE = 16500000.0
export const WALK_EYE_HEIGHT = 1.7
export const FLY_MIN_ALTITUDE = 1.5
export const PITCH_MIN = -1.54
export const PITCH_MAX = 1.5
export const LOOK_PITCH_MIN = -1.52
export const LOOK_PITCH_MAX = 1.48
export const DRAG_GLOBE_ALTITUDE = 120000.0
export const NADIR_PITCH = -1.46
export const DESCENT_LEVEL_PITCH = -0.22
export const KEY_PITCH_SPEED = 1.15

const WHEEL_ZOOM_SCALE = 0.0052
const WHEEL_MAX_STEP = 0.65
const WHEEL_CENTER_DEADZONE_INNER = 0.015
const WHEEL_CENTER_DEADZONE_OUTER = 0.055
const ZOOM_OUT_PITCH_START_ALT = 1500.0
const ZOOM_OUT_PITCH_END_ALT = 80000.0
const ZOOM_IN_STEER_MIN_ALT = 1200.0
const ZOOM_IN_LEVEL_START_ALT = 3500.0
const ZOOM_IN_LEVEL_END_ALT = 120.0
const LOOK_DRAG_SENS = 0.0032

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v
}

function smoothstep(x, edge0, edge1) {
  if (edge0 === edge1) return x < edge0 ? 0 : 1
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function normalizeUnit(x, y, z) {
  const len = Math.hypot(x, y, z)
  if (!(len > 0)) return { x: 0, y: 1, z: 0 }
  return { x: x / len, y: y / len, z: z / len }
}

function safeElev(getSurfaceElevFn, n) {
  if (typeof getSurfaceElevFn !== 'function') return 0
  const v = getSurfaceElevFn(n)
  return Number.isFinite(v) ? v : 0
}

function hasKey(keys, code) {
  if (!keys) return false
  if (typeof keys.has === 'function') return keys.has(code)
  if (Array.isArray(keys)) return keys.includes(code)
  return Boolean(keys[code])
}

function evalPlanetWorldPosCustom(n, elev, radius) {
  if (radius === R_PLANET) return evalPlanetWorldPosJS(n, elev)
  const rad = radius + elev
  const wx = n.x * rad
  const wz = n.z * rad
  const wy =
    n.y >= 0.0
      ? n.y * elev - (radius * (n.x * n.x + n.z * n.z)) / (1.0 + n.y)
      : n.y * rad - radius
  return { x: wx, y: wy, z: wz }
}

function worldToNormalCustom(wx, wy, wz, radius) {
  if (radius === R_PLANET) return worldToNormalJS(wx, wy, wz)
  const ry = wy + radius
  return normalizeUnit(wx, ry, wz)
}

/**
 * Great-circle spherical linear interpolation between two unit vectors (Float64).
 * Handles both tiny angles (< 1e-4 rad) and antipodal pairs without singularity.
 */
export function slerpUnit(a, b, t) {
  const ct = clamp(t, 0, 1)
  if (ct <= 0) return normalizeUnit(a.x, a.y, a.z)
  if (ct >= 1) return normalizeUnit(b.x, b.y, b.z)

  const ax = a.x,
    ay = a.y,
    az = a.z
  const bx = b.x,
    by = b.y,
    bz = b.z
  const d = clamp(ax * bx + ay * by + az * bz, -1, 1)

  if (d > 0.99999999) {
    return normalizeUnit(ax + (bx - ax) * ct, ay + (by - ay) * ct, az + (bz - az) * ct)
  }

  if (d < -0.999999) {
    // Antipodal fallback: construct any unit vector orthogonal to a
    const rx = Math.abs(ax) < 0.8 ? 1 : 0
    const ry = 0
    const rz = Math.abs(ax) < 0.8 ? 0 : 1
    const px = ay * rz - az * ry
    const py = az * rx - ax * rz
    const pz = ax * ry - ay * rx
    const perp = normalizeUnit(px, py, pz)
    const ang = Math.PI * ct
    const c = Math.cos(ang)
    const s = Math.sin(ang)
    return normalizeUnit(ax * c + perp.x * s, ay * c + perp.y * s, az * c + perp.z * s)
  }

  const theta = Math.acos(d)
  const invSin = 1.0 / Math.sin(theta)
  const w0 = Math.sin((1.0 - ct) * theta) * invSin
  const w1 = Math.sin(ct * theta) * invSin
  return normalizeUnit(ax * w0 + bx * w1, ay * w0 + by * w1, az * w0 + bz * w1)
}

/**
 * Cancellation-free great-circle surface distance in meters between two unit normals.
 */
export function planetSurfaceDistance(nA, nB, radius = R_PLANET) {
  const chord = Math.hypot(nA.x - nB.x, nA.y - nB.y, nA.z - nB.z)
  return 2.0 * radius * Math.asin(Math.min(1.0, chord * 0.5))
}

/**
 * Strictly right-handed orthonormal local tangent frame (east, up, south) at unit normal n.
 * Matches evalSphereTangentFrameJS bit-for-bit everywhere ny > -0.99 and ensures
 * det(east, up, south) = +1 within 8 deg of the South Pole antipode as well.
 */
export function getCameraTangentFrame(n) {
  const fr = evalSphereTangentFrameJS(n)
  const cx = fr.east.y * fr.up.z - fr.east.z * fr.up.y
  const cy = fr.east.z * fr.up.x - fr.east.x * fr.up.z
  const cz = fr.east.x * fr.up.y - fr.east.y * fr.up.x
  const det = cx * fr.south.x + cy * fr.south.y + cz * fr.south.z
  if (det < 0) {
    return {
      east: fr.east,
      up: fr.up,
      south: { x: -fr.south.x, y: -fr.south.y, z: -fr.south.z },
    }
  }
  return fr
}

function wrapAngleDelta(delta) {
  let d = (delta + Math.PI) % (2.0 * Math.PI)
  if (d < 0) d += 2.0 * Math.PI
  return d - Math.PI
}

function rotateAroundAxis(v, axis, angle) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const kDotV = axis.x * v.x + axis.y * v.y + axis.z * v.z
  const cx = axis.y * v.z - axis.z * v.y
  const cy = axis.z * v.x - axis.x * v.z
  const cz = axis.x * v.y - axis.y * v.x
  const omc = 1.0 - c
  return normalizeUnit(
    v.x * c + cx * s + axis.x * kDotV * omc,
    v.y * c + cy * s + axis.y * kDotV * omc,
    v.z * c + cz * s + axis.z * kDotV * omc,
  )
}

/**
 * Parallel-transport a camera heading angle along the great-circle step from nOld to nNew
 * so globe panning and cross-polar flight experience zero sudden horizon twist or 2*pi wraps.
 */
function parallelTransportHeading(heading, nOld, nNew) {
  const frOld = getCameraTangentFrame(nOld)
  const sinH = Math.sin(heading)
  const cosH = Math.cos(heading)
  // Tangent "camera north" vector (direction of heading=0, pitch=0) in frOld
  const vx = -sinH * frOld.east.x - cosH * frOld.south.x
  const vy = -sinH * frOld.east.y - cosH * frOld.south.y
  const vz = -sinH * frOld.east.z - cosH * frOld.south.z

  const d = clamp(nOld.x * nNew.x + nOld.y * nNew.y + nOld.z * nNew.z, -1, 1)
  let tVx = vx,
    tVy = vy,
    tVz = vz

  if (d < 1.0 - 1e-14 && d > -0.999999) {
    // Project nNew onto tangent plane at nOld to find great-circle direction tHat
    let tx = nNew.x - nOld.x * d
    let ty = nNew.y - nOld.y * d
    let tz = nNew.z - nOld.z * d
    const tLen = Math.hypot(tx, ty, tz)
    if (tLen > 1e-14) {
      tx /= tLen
      ty /= tLen
      tz /= tLen
      const cosT = d
      const sinT = Math.sqrt(Math.max(0, 1.0 - d * d))
      const vt = vx * tx + vy * ty + vz * tz
      tVx = vx + tx * (vt * (cosT - 1.0)) - nOld.x * (vt * sinT)
      tVy = vy + ty * (vt * (cosT - 1.0)) - nOld.y * (vt * sinT)
      tVz = vz + tz * (vt * (cosT - 1.0)) - nOld.z * (vt * sinT)
    }
  }

  const frNew = getCameraTangentFrame(nNew)
  const pe = tVx * frNew.east.x + tVy * frNew.east.y + tVz * frNew.east.z
  const ps = tVx * frNew.south.x + tVy * frNew.south.y + tVz * frNew.south.z
  if (Math.hypot(pe, ps) < 1e-9) return heading
  const rawNew = Math.atan2(-pe, -ps)
  return heading + wrapAngleDelta(rawNew - heading)
}

/**
 * Unified geodetic spherical camera controller spanning 1.7 m Walk to 16,500 km Orbit.
 */
export class PlanetCameraController {
  constructor(options = {}) {
    this.radius = options.radius ?? R_PLANET
    this.seaLevel = options.seaLevel ?? SEA_LEVEL
    this.zoomDamping = options.zoomDamping ?? 14.0
    this.rotationDamping = options.rotationDamping ?? 20.0

    const initN = options.surfaceN
      ? normalizeUnit(options.surfaceN.x, options.surfaceN.y, options.surfaceN.z)
      : { x: 0, y: 1, z: 0 }
    this.surfaceN = initN
    this.targetSurfaceN = { x: initN.x, y: initN.y, z: initN.z }

    const initAlt = clamp(options.altitude ?? 30.0, MIN_ALTITUDE, MAX_ALTITUDE)
    this.altitude = initAlt
    this.targetAltitude = initAlt

    this.heading = options.heading ?? 0.0
    this.targetHeading = this.heading

    const initPitch = clamp(options.pitch ?? -0.15, PITCH_MIN, PITCH_MAX)
    this.pitch = initPitch
    this.targetPitch = initPitch

    const initSubmerge = Math.max(0, Number.isFinite(options.submergeDepth) ? options.submergeDepth : 0)
    this.submergeDepth = initSubmerge
    this.targetSubmergeDepth = initSubmerge

    this.zoomVel = 0.0
    this.flight = null
    this.walkPhase = 0.0
    this.walkBob = 0.0

    // Reusable scratch objects (zero per-frame allocations)
    this._raycaster = new T.Raycaster()
    this._ndc = new T.Vector2()
    this._rightV = new T.Vector3()
    this._upV = new T.Vector3()
    this._backV = new T.Vector3()
    this._tmpV = new T.Vector3()
    this._tmpRightV = new T.Vector3()
    this._mat4 = new T.Matrix4()
  }

  setSeaLevel(seaLevel) {
    this.seaLevel = Number.isFinite(seaLevel) ? seaLevel : SEA_LEVEL
  }

  cancelFlight() {
    this.flight = null
  }

  getTangentFrame() {
    return getCameraTangentFrame(this.surfaceN)
  }

  getForwardVector() {
    const fr = getCameraTangentFrame(this.surfaceN)
    const sinY = Math.sin(this.heading)
    const cosY = Math.cos(this.heading)
    const cosP = Math.cos(this.pitch)
    const sinP = Math.sin(this.pitch)
    return normalizeUnit(
      -sinY * cosP * fr.east.x + sinP * fr.up.x - cosY * cosP * fr.south.x,
      -sinY * cosP * fr.east.y + sinP * fr.up.y - cosY * cosP * fr.south.y,
      -sinY * cosP * fr.east.z + sinP * fr.up.z - cosY * cosP * fr.south.z,
    )
  }

  getWaterState(getSurfaceElevFn = null) {
    const groundElev = safeElev(getSurfaceElevFn, this.surfaceN)
    const waterColumnDepth = Math.max(0, this.seaLevel - groundElev)
    const maxSubmerge = Math.max(0, waterColumnDepth - FLY_MIN_ALTITUDE)
    const depth = clamp(this.submergeDepth, 0, maxSubmerge)
    const submerged = depth > 0
    const camElev = submerged
      ? this.seaLevel - depth
      : Math.max(this.seaLevel, groundElev) + this.altitude + this.walkBob
    return {
      submerged,
      depth,
      waterColumnDepth,
      altitudeAboveSea: camElev - this.seaLevel,
    }
  }

  getWorldPosition(getSurfaceElevFn = null) {
    const groundElev = safeElev(getSurfaceElevFn, this.surfaceN)
    const maxSubmerge = Math.max(0, this.seaLevel - groundElev - FLY_MIN_ALTITUDE)
    const depth = clamp(this.submergeDepth, 0, maxSubmerge)
    const camElev =
      depth > 0
        ? this.seaLevel - depth
        : Math.max(this.seaLevel, groundElev) + this.altitude + this.walkBob
    return evalPlanetWorldPosCustom(this.surfaceN, camElev, this.radius)
  }

  /**
   * Write the current spherical camera state into a Three.js PerspectiveCamera.
   */
  applyToCamera(camera, getSurfaceElevFn = null) {
    if (!camera) return null
    const groundElev = safeElev(getSurfaceElevFn, this.surfaceN)
    const maxSubmerge = Math.max(0, this.seaLevel - groundElev - FLY_MIN_ALTITUDE)
    this.submergeDepth = clamp(this.submergeDepth, 0, maxSubmerge)
    this.targetSubmergeDepth = clamp(this.targetSubmergeDepth, 0, maxSubmerge)
    const camElev =
      this.submergeDepth > 0
        ? this.seaLevel - this.submergeDepth
        : Math.max(this.seaLevel, groundElev) + this.altitude + this.walkBob
    const pos = evalPlanetWorldPosCustom(this.surfaceN, camElev, this.radius)
    camera.position.set(pos.x, pos.y, pos.z)

    const fr = getCameraTangentFrame(this.surfaceN)
    const sinY = Math.sin(this.heading)
    const cosY = Math.cos(this.heading)
    const cosP = Math.cos(this.pitch)
    const sinP = Math.sin(this.pitch)
    const fx = -sinY * cosP * fr.east.x + sinP * fr.up.x - cosY * cosP * fr.south.x
    const fy = -sinY * cosP * fr.east.y + sinP * fr.up.y - cosY * cosP * fr.south.y
    const fz = -sinY * cosP * fr.east.z + sinP * fr.up.z - cosY * cosP * fr.south.z
    const rx = cosY * fr.east.x - sinY * fr.south.x
    const ry = cosY * fr.east.y - sinY * fr.south.y
    const rz = cosY * fr.east.z - sinY * fr.south.z

    this._rightV.set(rx, ry, rz).normalize()
    this._backV.set(-fx, -fy, -fz).normalize()
    this._upV.crossVectors(this._backV, this._rightV).normalize()
    this._mat4.makeBasis(this._rightV, this._upV, this._backV)
    if (camera.rotation && camera.rotation.order !== 'YXZ') {
      camera.rotation.order = 'YXZ'
    }
    camera.quaternion.setFromRotationMatrix(this._mat4)
    if (typeof camera.updateMatrixWorld === 'function') {
      camera.updateMatrixWorld(true)
    }
    return fr
  }

  /**
   * Synchronize controller state from an externally positioned/oriented Three.js camera
   * (e.g. view presets or showcase hooks).
   */
  syncFromCamera(camera, getSurfaceElevFn = null) {
    if (!camera) return
    if (typeof camera.updateMatrixWorld === 'function') {
      camera.updateMatrixWorld(true)
    }
    const px = camera.position.x
    const py = camera.position.y
    const pz = camera.position.z
    const R = this.radius
    const n = worldToNormalCustom(px, py, pz, R)
    const rCam = Math.hypot(px, py + R, pz)
    // Cancellation-free radialElev = rCam - R
    const radialElev = (px * px + pz * pz + py * py + 2.0 * R * py) / (rCam + R)
    const groundElev = safeElev(getSurfaceElevFn, n)
    const maxSubmerge = Math.max(0, this.seaLevel - groundElev - FLY_MIN_ALTITUDE)

    this.surfaceN = n
    this.targetSurfaceN = { x: n.x, y: n.y, z: n.z }
    if (radialElev < this.seaLevel && maxSubmerge > 0) {
      this.submergeDepth = this.targetSubmergeDepth = clamp(this.seaLevel - radialElev, 0, maxSubmerge)
      this.altitude = this.targetAltitude = FLY_MIN_ALTITUDE
    } else {
      this.submergeDepth = this.targetSubmergeDepth = 0.0
      const baseElev = Math.max(this.seaLevel, groundElev)
      this.altitude = this.targetAltitude = clamp(radialElev - baseElev, MIN_ALTITUDE, MAX_ALTITUDE)
    }

    const fwd = this._tmpV.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize()
    const fr = getCameraTangentFrame(n)
    const le = fwd.x * fr.east.x + fwd.y * fr.east.y + fwd.z * fr.east.z
    const lu = fwd.x * fr.up.x + fwd.y * fr.up.y + fwd.z * fr.up.z
    const ls = fwd.x * fr.south.x + fwd.y * fr.south.y + fwd.z * fr.south.z

    this.pitch = this.targetPitch = clamp(Math.asin(clamp(lu, -1, 1)), PITCH_MIN, PITCH_MAX)
    if (Math.hypot(le, ls) < 1e-4) {
      const right = this._tmpRightV.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize()
      const re = right.x * fr.east.x + right.y * fr.east.y + right.z * fr.east.z
      const rs = right.x * fr.south.x + right.y * fr.south.y + right.z * fr.south.z
      this.heading = this.targetHeading = Math.atan2(-rs, re)
    } else {
      this.heading = this.targetHeading = Math.atan2(-le, -ls)
    }

    this.zoomVel = 0.0
    this.flight = null
    this.walkBob = 0.0
  }

  /**
   * Intersect a normalized device coordinate pointer ray with the R_PLANET sphere.
   * Returns a Float64 unit normal `{ x, y, z, distance, point }` or `null` on miss.
   */
  raycastPlanetSphere(ndcX, ndcY, camera) {
    if (!camera) return null
    if (typeof camera.updateMatrixWorld === 'function') {
      camera.updateMatrixWorld(true)
    }
    this._ndc.set(ndcX, ndcY)
    this._raycaster.setFromCamera(this._ndc, camera)
    const ro = this._raycaster.ray.origin
    const rd = this._raycaster.ray.direction
    const R = this.radius

    const ocx = ro.x
    const ocy = ro.y + R
    const ocz = ro.z
    const b = ocx * rd.x + ocy * rd.y + ocz * rd.z
    // Cancellation-free c = |O - C|^2 - R^2
    const c = ro.x * ro.x + ro.z * ro.z + ro.y * ro.y + 2.0 * R * ro.y
    const disc = b * b - c
    if (disc < 0) return null

    const tHit = -b - Math.sqrt(disc)
    if (!(tHit > 0)) return null

    const hx = ro.x + rd.x * tHit
    const hy = ro.y + rd.y * tHit
    const hz = ro.z + rd.z * tHit
    const n = worldToNormalCustom(hx, hy, hz, R)
    return {
      x: n.x,
      y: n.y,
      z: n.z,
      distance: tHit,
      point: { x: hx, y: hy, z: hz },
    }
  }

  /**
   * Bidirectional Google-Earth exponential wheel zoom.
   * - deltaY > 0 (Zoom OUT): Pure radial ascent (0.00 m lateral drift) + nadir pitch easing (1.5 km -> 80 km).
   * - deltaY < 0 (Zoom IN): Exponential descent + off-center cursor steering (> 1.2 km) + scenic pitch leveling (< 3.5 km).
   */
  onWheel(deltaY, ndcX = 0, ndcY = 0, camera = null) {
    if (!Number.isFinite(deltaY) || deltaY === 0) return
    this.flight = null

    const step = clamp(Math.abs(deltaY) * WHEEL_ZOOM_SCALE, 0, WHEEL_MAX_STEP)
    const prevTargetAlt = this.targetAltitude

    if (deltaY > 0) {
      // Zoom OUT: purely radial along surfaceN (zero lateral drift!)
      if (this.submergeDepth > 0) {
        this.targetSubmergeDepth = 0.0
      }
      this.targetAltitude = clamp(this.targetAltitude * Math.exp(step), MIN_ALTITUDE, MAX_ALTITUDE)
      this.targetSurfaceN = { x: this.surfaceN.x, y: this.surfaceN.y, z: this.surfaceN.z }
      this.zoomVel = step * this.zoomDamping

      if (this.targetAltitude > ZOOM_OUT_PITCH_START_ALT) {
        const tNadir = smoothstep(
          Math.log(this.targetAltitude),
          Math.log(ZOOM_OUT_PITCH_START_ALT),
          Math.log(ZOOM_OUT_PITCH_END_ALT),
        )
        const desiredPitch = DESCENT_LEVEL_PITCH + (NADIR_PITCH - DESCENT_LEVEL_PITCH) * tNadir
        if (this.targetPitch > desiredPitch) {
          const pitchAlpha = 1.0 - Math.exp(-step * (0.65 + 1.55 * tNadir))
          this.targetPitch = clamp(
            this.targetPitch + (desiredPitch - this.targetPitch) * pitchAlpha,
            PITCH_MIN,
            PITCH_MAX,
          )
        }
      }
    } else {
      // Zoom IN: exponential descent with off-center Google-Earth zoom-to-cursor steering
      this.targetAltitude = clamp(this.targetAltitude * Math.exp(-step), MIN_ALTITUDE, MAX_ALTITUDE)
      this.zoomVel = -step * this.zoomDamping

      const effectiveAlt = Math.min(this.altitude, prevTargetAlt)
      if (effectiveAlt > ZOOM_IN_STEER_MIN_ALT && camera) {
        const ndcDist = Math.hypot(ndcX, ndcY)
        const offCenter = smoothstep(ndcDist, WHEEL_CENTER_DEADZONE_INNER, WHEEL_CENTER_DEADZONE_OUTER)
        if (offCenter > 0) {
          const hit = this.raycastPlanetSphere(ndcX, ndcY, camera)
          if (hit) {
            const altFade = smoothstep(effectiveAlt, ZOOM_IN_STEER_MIN_ALT, ZOOM_IN_LEVEL_START_ALT)
            // Exact spherical zoom-to-cursor slerp weight from current camera (surfaceN, altitude)
            // to targetAltitude so the hovered point stays pinned under (ndcX, ndcY) at any scroll cadence!
            const R = this.radius
            const curN = this.surfaceN
            const curAlt = Math.max(MIN_ALTITUDE, this.altitude)
            const tgtAlt = Math.max(MIN_ALTITUDE, this.targetAltitude)
            const dotSH = clamp(curN.x * hit.x + curN.y * hit.y + curN.z * hit.z, -1, 1)
            let baseW = clamp(1.0 - tgtAlt / curAlt, 0, 0.999)
            if (dotSH < 1.0 - 1e-8 && dotSH > -0.999 && tgtAlt < curAlt) {
              const phi = Math.acos(dotSH)
              const tanRay = (R * Math.sin(phi)) / (curAlt + R * (1.0 - dotSH))
              let phiNew = phi * (tgtAlt / curAlt)
              for (let iter = 0; iter < 4; iter++) {
                const sinTarget = clamp(
                  (tanRay * (tgtAlt + R * (1.0 - Math.cos(phiNew)))) / R,
                  0,
                  0.999999,
                )
                phiNew = Math.asin(sinTarget)
              }
              baseW = clamp(1.0 - phiNew / phi, 0, 0.9995)
            }
            const slerpW = clamp(baseW * offCenter * altFade, 0, 0.9995)
            if (slerpW > 0) {
              const nextN = slerpUnit(curN, hit, slerpW)
              this.targetHeading = parallelTransportHeading(this.heading, curN, nextN)
              this.targetSurfaceN = nextN
            }
          }
        }
      }

      if (this.targetAltitude < ZOOM_IN_LEVEL_START_ALT) {
        const tLevel = smoothstep(
          Math.log(ZOOM_IN_LEVEL_START_ALT),
          Math.log(ZOOM_IN_LEVEL_END_ALT),
          Math.log(Math.max(MIN_ALTITUDE, this.targetAltitude)),
        )
        const desiredMaxSteep = NADIR_PITCH + (DESCENT_LEVEL_PITCH - NADIR_PITCH) * tLevel
        if (this.targetPitch < desiredMaxSteep) {
          const levelAlpha = 1.0 - Math.exp(-step * (1.2 + 2.0 * tLevel))
          this.targetPitch = clamp(
            this.targetPitch + (desiredMaxSteep - this.targetPitch) * levelAlpha,
            PITCH_MIN,
            PITCH_MAX,
          )
        }
      }
    }
  }

  /**
   * Dual-regime drag with optional explicit mode override:
   * - mode === 'look': ALWAYS adjusts targetHeading/targetPitch (clamped [LOOK_PITCH_MIN, LOOK_PITCH_MAX]) at any altitude.
   * - mode === 'globe': ALWAYS performs Google-Earth grab-the-globe spherical pan around planet center.
   * - mode === 'auto' (default): uses 'globe' when altitude > DRAG_GLOBE_ALTITUDE (120 km), else 'look'.
   */
  onDrag(dx, dy, viewportW = 1280, viewportH = 720, fovDeg = 50, mode = 'auto') {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return
    if (dx === 0 && dy === 0) return
    this.flight = null

    const useGlobe = mode === 'globe' || (mode !== 'look' && this.altitude > DRAG_GLOBE_ALTITUDE)

    if (useGlobe) {
      const vpH = Math.max(1, Number.isFinite(viewportH) && viewportH > 0 ? viewportH : 720)
      const fovRad = ((Number.isFinite(fovDeg) && fovDeg > 0 ? fovDeg : 50) * Math.PI) / 180
      const angSpan = clamp(2.0 * (this.altitude / this.radius) * Math.tan(fovRad * 0.5), 0.001, 2.4)
      const radPerPx = angSpan / vpH

      const thetaX = dx * radPerPx
      const thetaY = dy * radPerPx
      const theta = Math.hypot(thetaX, thetaY)
      if (theta < 1e-12) return

      const nOld = this.surfaceN
      const fr = getCameraTangentFrame(nOld)
      const sinH = Math.sin(this.heading)
      const cosH = Math.cos(this.heading)

      // Screen-aligned local tangent axes
      const rx = cosH * fr.east.x - sinH * fr.south.x
      const ry = cosH * fr.east.y - sinH * fr.south.y
      const rz = cosH * fr.east.z - sinH * fr.south.z
      const nx = -sinH * fr.east.x - cosH * fr.south.x
      const ny = -sinH * fr.east.y - cosH * fr.south.y
      const nz = -sinH * fr.east.z - cosH * fr.south.z

      // Dragging right (dx > 0) shifts globe right -> camera moves left (-right).
      // Dragging down (dy > 0) shifts globe down -> camera moves up (+north).
      const mx = (-thetaX * rx + thetaY * nx) / theta
      const my = (-thetaX * ry + thetaY * ny) / theta
      const mz = (-thetaX * rz + thetaY * nz) / theta

      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)
      const nNew = normalizeUnit(nOld.x * cosT + mx * sinT, nOld.y * cosT + my * sinT, nOld.z * cosT + mz * sinT)

      const hNew = parallelTransportHeading(this.heading, nOld, nNew)
      this.surfaceN = nNew
      this.targetSurfaceN = { x: nNew.x, y: nNew.y, z: nNew.z }
      this.heading = this.targetHeading = hNew
      return
    }

    this.targetHeading -= dx * LOOK_DRAG_SENS
    this.targetPitch = clamp(this.targetPitch - dy * LOOK_DRAG_SENS, LOOK_PITCH_MIN, LOOK_PITCH_MAX)
  }

  /**
   * Launch a smooth great-circle + log-altitude Click-to-Land flight to any point on the sphere.
   */
  startLandingFlight(hitN, endAlt = 50, dur = 2.85, endPitch = -0.24) {
    if (!hitN) return null
    const len = Math.hypot(hitN.x, hitN.y, hitN.z)
    if (!(len > 0)) return null

    const endN = { x: hitN.x / len, y: hitN.y / len, z: hitN.z / len }
    const startN = { x: this.surfaceN.x, y: this.surfaceN.y, z: this.surfaceN.z }
    this.submergeDepth = 0.0
    this.targetSubmergeDepth = 0.0
    this.zoomVel = 0.0
    this.walkBob = 0.0
    this.flight = {
      t: 0,
      dur: Math.max(0.05, Number.isFinite(dur) ? dur : 2.85),
      startN,
      endN,
      startAlt: clamp(this.altitude, MIN_ALTITUDE, MAX_ALTITUDE),
      endAlt: clamp(Number.isFinite(endAlt) ? endAlt : 50, MIN_ALTITUDE, MAX_ALTITUDE),
      startPitch: this.pitch,
      endPitch: clamp(Number.isFinite(endPitch) ? endPitch : -0.24, PITCH_MIN, PITCH_MAX),
    }
    return this.flight
  }

  /**
   * Smoothly rotate surfaceN & targetSurfaceN around an arbitrary planetary spin axis
   * using Rodrigues rotation and parallel-transport heading & targetHeading with zero drift.
   */
  stepOrbitalRotation(dt, angularSpeedRadPerSec = 0.018, axis = { x: 0, y: 0, z: 1 }) {
    if (this.flight) return
    if (!Number.isFinite(dt) || !Number.isFinite(angularSpeedRadPerSec)) return
    const angle = dt * angularSpeedRadPerSec
    if (angle === 0) return

    const ax = axis && Number.isFinite(axis.x) ? axis.x : 0
    const ay = axis && Number.isFinite(axis.y) ? axis.y : 0
    const az = axis && Number.isFinite(axis.z) ? axis.z : 1
    const axLen = Math.hypot(ax, ay, az)
    const k = axLen > 0 ? { x: ax / axLen, y: ay / axLen, z: az / axLen } : { x: 0, y: 0, z: 1 }

    const prevN = this.surfaceN
    const nextN = rotateAroundAxis(prevN, k, angle)
    const nextTargetN = rotateAroundAxis(this.targetSurfaceN, k, angle)

    this.heading = parallelTransportHeading(this.heading, prevN, nextN)
    this.targetHeading = parallelTransportHeading(this.targetHeading, prevN, nextN)
    this.surfaceN = nextN
    this.targetSurfaceN = nextTargetN
  }

  /**
   * Advance camera simulation by dt seconds, handling landing flights, damped wheel zoom,
   * damped head rotation, keyboard tilt (KeyR/KeyF), seamless underwater diving,
   * and full-globe spherical WASD / Arrow / Q / E movement.
   */
  step(dt, keys = null, navMode = 'fly', getSurfaceElevFn = null, camera = null) {
    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0
    const isWalk = navMode === 'walk'
    const minClearance = isWalk ? WALK_EYE_HEIGHT : FLY_MIN_ALTITUDE

    // Cancel active landing flight if the user presses any movement or pitch key
    const fwdInput = (hasKey(keys, 'KeyW') || hasKey(keys, 'ArrowUp') ? 1 : 0) -
      (hasKey(keys, 'KeyS') || hasKey(keys, 'ArrowDown') ? 1 : 0)
    const rightInput = (hasKey(keys, 'KeyD') || hasKey(keys, 'ArrowRight') ? 1 : 0) -
      (hasKey(keys, 'KeyA') || hasKey(keys, 'ArrowLeft') ? 1 : 0)
    const vertInput = isWalk
      ? 0
      : (hasKey(keys, 'KeyE') || hasKey(keys, 'Space') ? 1 : 0) -
        (hasKey(keys, 'KeyQ') || hasKey(keys, 'KeyC') ? 1 : 0)
    const pitchInput = (hasKey(keys, 'KeyR') ? 1 : 0) - (hasKey(keys, 'KeyF') ? 1 : 0)
    const hasMoveInput = fwdInput !== 0 || rightInput !== 0 || vertInput !== 0

    if ((hasMoveInput || pitchInput !== 0) && this.flight) {
      this.flight = null
    }

    if (this.flight) {
      const f = this.flight
      f.t = Math.min(1, f.t + safeDt / f.dur)
      const k = f.t
      const ease = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2

      const prevN = this.surfaceN
      const curN = slerpUnit(f.startN, f.endN, ease)
      this.heading = this.targetHeading = parallelTransportHeading(this.heading, prevN, curN)
      this.surfaceN = curN
      this.targetSurfaceN = { x: curN.x, y: curN.y, z: curN.z }

      const logAlt = Math.log(f.startAlt) * (1 - ease) + Math.log(f.endAlt) * ease
      this.altitude = this.targetAltitude = clamp(Math.exp(logAlt), minClearance, MAX_ALTITUDE)
      this.pitch = this.targetPitch = clamp(f.startPitch + (f.endPitch - f.startPitch) * ease, PITCH_MIN, PITCH_MAX)
      this.submergeDepth = 0.0
      this.targetSubmergeDepth = 0.0
      this.zoomVel = 0.0
      this.walkBob = 0.0

      if (f.t >= 1) {
        this.flight = null
      }
      if (camera) this.applyToCamera(camera, getSurfaceElevFn)
      return { walkingActive: false }
    }

    // 1. Keyboard tilt (KeyR = up, KeyF = down) + damped heading & pitch
    if (safeDt > 0) {
      if (pitchInput !== 0) {
        this.targetPitch = clamp(
          this.targetPitch + pitchInput * KEY_PITCH_SPEED * safeDt,
          LOOK_PITCH_MIN,
          LOOK_PITCH_MAX,
        )
      }

      const rotLerp = 1.0 - Math.exp(-this.rotationDamping * safeDt)
      this.heading += (this.targetHeading - this.heading) * rotLerp
      this.pitch = clamp(this.pitch + (this.targetPitch - this.pitch) * rotLerp, PITCH_MIN, PITCH_MAX)

      // 2. Scale-invariant log-space altitude damping + lockstep surfaceN slerp + underwater resurfacing
      const zoomLerp = 1.0 - Math.exp(-this.zoomDamping * safeDt)
      const prevAlt = this.altitude

      if (!isWalk && this.submergeDepth > 0 && this.targetSubmergeDepth === 0) {
        const curElev = -this.submergeDepth
        const tgtElev = clamp(this.targetAltitude, MIN_ALTITUDE, 25.0)
        const nextElev = curElev + (tgtElev - curElev) * zoomLerp
        if (nextElev < 0) {
          this.submergeDepth = -nextElev
          this.altitude = FLY_MIN_ALTITUDE
          this.zoomVel = this.zoomDamping
        } else {
          this.submergeDepth = 0.0
          this.altitude = clamp(Math.max(FLY_MIN_ALTITUDE, nextElev), MIN_ALTITUDE, MAX_ALTITUDE)
          const logDiff =
            Math.log(Math.max(MIN_ALTITUDE, this.targetAltitude)) -
            Math.log(Math.max(MIN_ALTITUDE, this.altitude))
          this.zoomVel = Math.abs(logDiff) > 1e-9 ? logDiff * this.zoomDamping : 0.0
        }
      } else {
        if (!isWalk && Math.abs(this.targetSubmergeDepth - this.submergeDepth) > 1e-6) {
          this.submergeDepth += (this.targetSubmergeDepth - this.submergeDepth) * zoomLerp
          if (this.targetSubmergeDepth === 0 && this.submergeDepth < 1e-4) {
            this.submergeDepth = 0.0
          }
        } else if (!isWalk) {
          this.submergeDepth = this.targetSubmergeDepth
        }

        const logCur = Math.log(Math.max(MIN_ALTITUDE, prevAlt))
        const logTgt = Math.log(Math.max(MIN_ALTITUDE, this.targetAltitude))
        const logDiff = logTgt - logCur
        if (Math.abs(logDiff) > 1e-9) {
          this.altitude = clamp(Math.exp(logCur + logDiff * zoomLerp), MIN_ALTITUDE, MAX_ALTITUDE)
          this.zoomVel = logDiff * this.zoomDamping
        } else {
          this.altitude = clamp(this.targetAltitude, MIN_ALTITUDE, MAX_ALTITUDE)
          this.zoomVel = 0.0
        }
      }

      const nDot = clamp(
        this.surfaceN.x * this.targetSurfaceN.x +
          this.surfaceN.y * this.targetSurfaceN.y +
          this.surfaceN.z * this.targetSurfaceN.z,
        -1,
        1,
      )
      if (nDot < 1.0 - 1e-14) {
        const prevN = this.surfaceN
        // Match linear altitude progress so hovered ground stays pinned under the cursor mid-zoom
        const altSpan = prevAlt - this.targetAltitude
        const surfLerp =
          Math.abs(altSpan) > 1e-6 ? clamp((prevAlt - this.altitude) / altSpan, 0, 1) : zoomLerp
        const nextN = slerpUnit(prevN, this.targetSurfaceN, surfLerp)
        this.heading = parallelTransportHeading(this.heading, prevN, nextN)
        this.surfaceN = nextN
      }
    }

    // 3. Full-globe WASD / Arrow / Q / E movement along local spherical tangent frame (with underwater diving)
    let walkingActive = false
    if (hasMoveInput && safeDt > 0) {
      const nOld = this.surfaceN
      const fr = getCameraTangentFrame(nOld)
      const sinY = Math.sin(this.heading)
      const cosY = Math.cos(this.heading)
      const cosP = Math.cos(this.pitch)
      const sinP = Math.sin(this.pitch)

      let fvx, fvy, fvz
      if (isWalk) {
        fvx = -sinY * fr.east.x - cosY * fr.south.x
        fvy = -sinY * fr.east.y - cosY * fr.south.y
        fvz = -sinY * fr.east.z - cosY * fr.south.z
      } else {
        fvx = -sinY * cosP * fr.east.x + sinP * fr.up.x - cosY * cosP * fr.south.x
        fvy = -sinY * cosP * fr.east.y + sinP * fr.up.y - cosY * cosP * fr.south.y
        fvz = -sinY * cosP * fr.east.z + sinP * fr.up.z - cosY * cosP * fr.south.z
      }
      const rvx = cosY * fr.east.x - sinY * fr.south.x
      const rvy = cosY * fr.east.y - sinY * fr.south.y
      const rvz = cosY * fr.east.z - sinY * fr.south.z

      const sprint = hasKey(keys, 'ShiftLeft') || hasKey(keys, 'ShiftRight')
      const isSubmerged = !isWalk && this.submergeDepth > 0
      const baseFlySpd = isSubmerged
        ? clamp(10.0 + this.submergeDepth * 0.28, 10.0, 65.0)
        : clamp(16.0 + this.altitude * 0.65, 16.0, 4500000.0)
      const spd = (isWalk ? (sprint ? 11.0 : 5.2) : baseFlySpd * (sprint ? 3.0 : 1.0)) * safeDt

      const mx = (fvx * fwdInput + rvx * rightInput + fr.up.x * vertInput * 0.85) * spd
      const my = (fvy * fwdInput + rvy * rightInput + fr.up.y * vertInput * 0.85) * spd
      const mz = (fvz * fwdInput + rvz * rightInput + fr.up.z * vertInput * 0.85) * spd

      const moveDist = Math.hypot(mx, my, mz)
      if (moveDist > 0) {
        const groundElevOld = safeElev(getSurfaceElevFn, nOld)
        const baseElevOld = Math.max(this.seaLevel, groundElevOld)
        const oldAlt = this.altitude
        const camElevOld = isSubmerged ? this.seaLevel - this.submergeDepth : baseElevOld + oldAlt
        const rOld = this.radius + camElevOld

        const px = nOld.x * rOld + mx
        const py = nOld.y * rOld + my
        const pz = nOld.z * rOld + mz
        const rNew = Math.hypot(px, py, pz)
        const nNew = normalizeUnit(px, py, pz)

        // Cancellation-free radial delta: (|P + m|^2 - |P|^2) / (rNew + rOld)
        const dotPm = (nOld.x * mx + nOld.y * my + nOld.z * mz) * rOld
        const deltaR = (2.0 * dotPm + mx * mx + my * my + mz * mz) / (rNew + rOld)

        const groundElevNew = safeElev(getSurfaceElevFn, nNew)
        const baseElevNew = Math.max(this.seaLevel, groundElevNew)
        const maxSubmergeNew = Math.max(0, this.seaLevel - groundElevNew - FLY_MIN_ALTITUDE)

        let newAlt
        let newSubmerge = 0.0
        if (isWalk) {
          walkingActive = true
          this.walkPhase += moveDist * 1.9
          this.walkBob = (0.5 + 0.5 * Math.sin(this.walkPhase)) * 0.045
          newAlt = WALK_EYE_HEIGHT
          newSubmerge = 0.0
        } else {
          this.walkBob = 0.0
          const proposedElev = camElevOld + deltaR

          if (isSubmerged) {
            if (proposedElev < this.seaLevel && maxSubmergeNew > 0) {
              newSubmerge = clamp(this.seaLevel - proposedElev, 0, maxSubmergeNew)
              newAlt = FLY_MIN_ALTITUDE
            } else {
              // Breached back out into the air (or swam onto rising dry land)
              newSubmerge = 0.0
              newAlt = clamp(proposedElev - baseElevNew, FLY_MIN_ALTITUDE, MAX_ALTITUDE)
            }
          } else if (
            maxSubmergeNew > 0 &&
            deltaR < 0 &&
            (oldAlt <= FLY_MIN_ALTITUDE + 0.25 || proposedElev < this.seaLevel)
          ) {
            // Plunge smoothly right through the ocean surface into underwater diving
            const plungeDepth = proposedElev < this.seaLevel ? this.seaLevel - proposedElev : -deltaR
            newSubmerge = clamp(plungeDepth, 0, maxSubmergeNew)
            newAlt = FLY_MIN_ALTITUDE
          } else {
            newSubmerge = 0.0
            newAlt = clamp(proposedElev - baseElevNew, FLY_MIN_ALTITUDE, MAX_ALTITUDE)
          }
        }

        const newH = parallelTransportHeading(this.heading, nOld, nNew)
        const newTargetH = parallelTransportHeading(this.targetHeading, nOld, nNew)
        this.heading = newH
        this.targetHeading = newTargetH
        this.surfaceN = nNew
        this.targetSurfaceN = { x: nNew.x, y: nNew.y, z: nNew.z }
        this.submergeDepth = newSubmerge
        this.targetSubmergeDepth = newSubmerge
        this.altitude = newAlt
        if (
          isWalk ||
          newSubmerge > 0 ||
          Math.abs(Math.log(Math.max(MIN_ALTITUDE, this.targetAltitude) / Math.max(MIN_ALTITUDE, oldAlt))) < 1e-3
        ) {
          this.targetAltitude = newAlt
        } else {
          this.targetAltitude = clamp(
            this.targetAltitude * (newAlt / Math.max(MIN_ALTITUDE, oldAlt)),
            minClearance,
            MAX_ALTITUDE,
          )
        }
      }
    } else {
      this.walkBob = 0.0
    }

    // 4. Enforce surface clearance floor & underwater depth bounds
    const groundElevCur = safeElev(getSurfaceElevFn, this.surfaceN)
    const maxSubmergeCur = Math.max(0, this.seaLevel - groundElevCur - FLY_MIN_ALTITUDE)
    if (isWalk) {
      this.submergeDepth = 0.0
      this.targetSubmergeDepth = 0.0
    } else {
      this.submergeDepth = clamp(this.submergeDepth, 0, maxSubmergeCur)
      this.targetSubmergeDepth = clamp(this.targetSubmergeDepth, 0, maxSubmergeCur)
    }

    if (isWalk && this.targetAltitude <= WALK_EYE_HEIGHT + 0.05) {
      this.altitude = WALK_EYE_HEIGHT
      this.targetAltitude = WALK_EYE_HEIGHT
    } else {
      if (this.altitude < minClearance) this.altitude = minClearance
      if (this.targetAltitude < minClearance) this.targetAltitude = minClearance
    }

    if (camera) {
      this.applyToCamera(camera, getSurfaceElevFn)
    }

    return { walkingActive }
  }
}

export default PlanetCameraController
