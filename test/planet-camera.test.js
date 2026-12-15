import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { R_PLANET, evalPlanetWorldPosJS } from '../examples/million-tree-forest/planetSurface.js'
import {
  PlanetCameraController,
  MIN_ALTITUDE,
  MAX_ALTITUDE,
  WALK_EYE_HEIGHT,
  FLY_MIN_ALTITUDE,
  LOOK_PITCH_MIN,
  LOOK_PITCH_MAX,
  DRAG_GLOBE_ALTITUDE,
  NADIR_PITCH,
  DESCENT_LEVEL_PITCH,
  slerpUnit,
  planetSurfaceDistance,
  getCameraTangentFrame,
} from '../examples/million-tree-forest/planetCamera.js'

function makeCamera(aspect = 16 / 9) {
  const cam = new T.PerspectiveCamera(50, aspect, 0.35, 50000000)
  cam.rotation.order = 'YXZ'
  return cam
}

function stepFrames(ctrl, count, dt, keys = null, navMode = 'fly', elevFn = null, camera = null) {
  for (let i = 0; i < count; i++) {
    ctrl.step(dt, keys, navMode, elevFn, camera)
  }
}

function updateClipPlanes(camera, alt) {
  camera.near = Math.max(0.35, Math.min(50000, 0.35 + alt * 0.0025))
  camera.far = Math.max(85000, Math.min(50000000, alt > 12000 ? alt * 5.0 + R_PLANET * 3.5 : 85000 + alt * 180))
  camera.updateProjectionMatrix()
}

test('Zoom OUT 25 wheel ticks from Canopy (30 m) reaches Orbit (> 8,000 km) with < 1 m drift, then 25 ticks IN returns within < 25 m', () => {
  const camera = makeCamera()
  const forestElev = (n) => 42.0 + Math.sin(n.x * 5000) * 8.0
  // Start in Canopy slightly offset from North Pole (hero forest canopy)
  const startPos = evalPlanetWorldPosJS({ x: 0, y: 1, z: 0 }, 0)
  const startLen = Math.hypot(140, R_PLANET + 42, 120)
  const startN = { x: 140 / startLen, y: (R_PLANET + 42) / startLen, z: 120 / startLen }
  assert.ok(startPos.y === 0)

  const ctrl = new PlanetCameraController({
    surfaceN: startN,
    altitude: 30,
    heading: 0.35,
    pitch: -0.15,
  })
  ctrl.applyToCamera(camera, forestElev)

  // Zoom OUT 25 standard wheel ticks with interleaved frames
  for (let i = 0; i < 25; i++) {
    ctrl.onWheel(100, 0, 0, camera)
    stepFrames(ctrl, 4, 1 / 60, null, 'fly', forestElev, camera)
    updateClipPlanes(camera, ctrl.altitude)
  }
  // Let exponential damping settle
  stepFrames(ctrl, 60, 1 / 60, null, 'fly', forestElev, camera)
  updateClipPlanes(camera, ctrl.altitude)

  const orbitDrift = planetSurfaceDistance(startN, ctrl.surfaceN)
  assert.ok(ctrl.altitude > 8_000_000, `Expected Orbit altitude > 8,000 km, got ${(ctrl.altitude / 1000).toFixed(1)} km`)
  assert.ok(ctrl.altitude <= MAX_ALTITUDE, `Expected altitude <= ${MAX_ALTITUDE}`)
  assert.ok(orbitDrift < 1.0, `Expected < 1 m lateral drift on zoom out, got ${orbitDrift.toFixed(6)} m`)
  assert.ok(
    Math.abs(ctrl.pitch - NADIR_PITCH) < 0.05,
    `Expected pitch eased toward nadir (${NADIR_PITCH}), got ${ctrl.pitch.toFixed(4)}`,
  )

  // Zoom BACK IN 25 wheel ticks with cursor centered (0, 0)
  for (let i = 0; i < 25; i++) {
    ctrl.onWheel(-100, 0, 0, camera)
    stepFrames(ctrl, 4, 1 / 60, null, 'fly', forestElev, camera)
    updateClipPlanes(camera, ctrl.altitude)
  }
  stepFrames(ctrl, 60, 1 / 60, null, 'fly', forestElev, camera)

  const returnDrift = planetSurfaceDistance(startN, ctrl.surfaceN)
  assert.ok(ctrl.altitude < 50, `Expected return altitude < 50 m, got ${ctrl.altitude.toFixed(2)} m`)
  assert.ok(ctrl.altitude >= FLY_MIN_ALTITUDE, `Expected altitude >= ${FLY_MIN_ALTITUDE} m`)
  assert.ok(returnDrift < 25.0, `Expected return within < 25 m of starting forest, got ${returnDrift.toFixed(4)} m`)
  assert.ok(
    ctrl.pitch > -0.35 && ctrl.pitch < -0.1,
    `Expected pitch smoothly leveled near ${DESCENT_LEVEL_PITCH} rad, got ${ctrl.pitch.toFixed(4)}`,
  )
})

test('Burst 25 wheel ticks OUT then 25 ticks IN (Windows deltaY=120) also round-trips cleanly', () => {
  const camera = makeCamera()
  const startN = { x: 0, y: 1, z: 0 }
  const ctrl = new PlanetCameraController({ surfaceN: startN, altitude: 30, heading: 0, pitch: -0.18 })
  ctrl.applyToCamera(camera)

  for (let i = 0; i < 25; i++) ctrl.onWheel(120, 0, 0, camera)
  stepFrames(ctrl, 90, 1 / 60, null, 'fly', null, camera)

  assert.ok(ctrl.altitude > 8_000_000)
  assert.ok(planetSurfaceDistance(startN, ctrl.surfaceN) < 1e-6)

  for (let i = 0; i < 25; i++) ctrl.onWheel(-120, 0, 0, camera)
  stepFrames(ctrl, 90, 1 / 60, null, 'fly', null, camera)

  assert.ok(ctrl.altitude < 50)
  assert.ok(planetSurfaceDistance(startN, ctrl.surfaceN) < 1e-6)
  assert.ok(Math.abs(ctrl.pitch - DESCENT_LEVEL_PITCH) < 0.05)
})

test('Zooming IN toward an off-center continent from Orbit steers surfaceN onto that continent and levels pitch on descent', () => {
  const camera = makeCamera()
  const startN = { x: 0, y: 1, z: 0 }
  const ctrl = new PlanetCameraController({
    surfaceN: startN,
    altitude: 11_000_000,
    heading: 0,
    pitch: NADIR_PITCH,
  })
  updateClipPlanes(camera, ctrl.altitude)
  ctrl.applyToCamera(camera)

  // Raycast off-center continent under cursor (ndcX = 0.24, ndcY = 0.12)
  const ndcX = 0.24
  const ndcY = 0.12
  const initialHit = ctrl.raycastPlanetSphere(ndcX, ndcY, camera)
  assert.ok(initialHit, 'Expected off-center cursor ray to intersect planet sphere')
  const initialDistToContinent = planetSurfaceDistance(startN, initialHit)
  assert.ok(
    initialDistToContinent > 1_500_000,
    `Expected off-center continent > 1,500 km away, got ${(initialDistToContinent / 1000).toFixed(1)} km`,
  )

  // Empty-space raycast near corner should return null
  const miss = ctrl.raycastPlanetSphere(0.95, 0.95, camera)
  assert.equal(miss, null)

  // Scroll IN continuously toward the off-center continent
  for (let i = 0; i < 24; i++) {
    ctrl.onWheel(-100, ndcX, ndcY, camera)
    stepFrames(ctrl, 6, 1 / 60, null, 'fly', null, camera)
    updateClipPlanes(camera, ctrl.altitude)
  }
  stepFrames(ctrl, 60, 1 / 60, null, 'fly', null, camera)

  const finalDistToContinent = planetSurfaceDistance(ctrl.surfaceN, initialHit)
  const movedFromStart = planetSurfaceDistance(startN, ctrl.surfaceN)
  assert.ok(ctrl.altitude < 100, `Expected descent below 100 m, got ${ctrl.altitude.toFixed(1)} m`)
  assert.ok(movedFromStart > 1_000_000, `Expected camera to travel > 1,000 km onto target continent`)
  assert.ok(
    finalDistToContinent < initialDistToContinent * 0.03,
    `Expected surfaceN to steer tightly onto hovered continent (< 3% error: ${(finalDistToContinent / 1000).toFixed(1)} km vs initial ${(initialDistToContinent / 1000).toFixed(1)} km)`,
  )
  assert.ok(
    ctrl.pitch > -0.35 && ctrl.pitch < -0.1,
    `Expected pitch to level up from nadir to scenic valley angle, got ${ctrl.pitch.toFixed(4)}`,
  )
})

test('Multi-quadrant off-center Orbit zoom-in with non-zero heading and default XYZ camera converges within < 2%', () => {
  for (const [nx, ny] of [
    [0.24, 0.12],
    [-0.28, -0.18],
    [0.18, -0.35],
    [-0.2, 0.25],
  ]) {
    // Deliberately use a default Three.js PerspectiveCamera (initial rotation.order === 'XYZ')
    const camera = new T.PerspectiveCamera(50, 16 / 9, 1000, 50000000)
    const startN = { x: 0, y: 1, z: 0 }
    const ctrl = new PlanetCameraController({
      surfaceN: startN,
      altitude: 11_000_000,
      heading: 0.7,
      pitch: NADIR_PITCH,
    })
    ctrl.applyToCamera(camera)

    // Verify applyToCamera did not corrupt camera quaternion when changing rotation.order from XYZ -> YXZ
    const expectedFwd = ctrl.getForwardVector()
    const actualFwd = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize()
    const fwdDot = expectedFwd.x * actualFwd.x + expectedFwd.y * actualFwd.y + expectedFwd.z * actualFwd.z
    assert.ok(fwdDot > 0.999999, `Camera forward must match controller forward exactly, got dot=${fwdDot}`)

    const hit0 = ctrl.raycastPlanetSphere(nx, ny, camera)
    assert.ok(hit0, `Expected raycast hit at (${nx}, ${ny})`)
    const initDist = planetSurfaceDistance(startN, hit0)

    for (let i = 0; i < 24; i++) {
      ctrl.onWheel(-100, nx, ny, camera)
      stepFrames(ctrl, 6, 1 / 60, null, 'fly', null, camera)
      updateClipPlanes(camera, ctrl.altitude)
    }
    stepFrames(ctrl, 60, 1 / 60, null, 'fly', null, camera)

    const finalDist = planetSurfaceDistance(ctrl.surfaceN, hit0)
    assert.ok(
      finalDist < initDist * 0.02,
      `Quadrant (${nx}, ${ny}): expected < 2% error, got ${((finalDist / initDist) * 100).toFixed(2)}%`,
    )
    assert.ok(Math.abs(ctrl.pitch - DESCENT_LEVEL_PITCH) < 0.05)
  }
})

test('Seamless Walk (1.7 m) to Orbit zoom-out and heading wrap continuity across +-pi', () => {
  const camera = makeCamera()
  const ctrl = new PlanetCameraController({
    surfaceN: { x: 0, y: 1, z: 0 },
    altitude: WALK_EYE_HEIGHT,
    heading: Math.PI - 0.02,
    pitch: -0.1,
  })
  ctrl.applyToCamera(camera)

  // Scrolling out directly from Walk mode lifts smoothly off the ground to Orbit
  for (let i = 0; i < 30; i++) {
    ctrl.onWheel(100, 0, 0, camera)
    stepFrames(ctrl, 4, 1 / 60, null, 'walk', null, camera)
  }
  stepFrames(ctrl, 60, 1 / 60, null, 'walk', null, camera)
  assert.ok(ctrl.altitude > 8_000_000, `Expected zoom-out from Walk to reach Orbit, got ${ctrl.altitude}`)

  // Panning across the globe near heading ~ pi must never cause a 2*pi spin jump
  const hBefore = ctrl.heading
  ctrl.onDrag(120, 60, 1280, 720)
  ctrl.step(1 / 60, null, 'fly', null, camera)
  assert.ok(Math.abs(ctrl.heading - hBefore) < 0.5, `Expected continuous heading across +-pi, jumped ${ctrl.heading - hBefore}`)
})

test('Dragging at 11,000 km grabs and rotates the globe without losing Earth; dragging at 50 m rotates heading/pitch', () => {
  const camera = makeCamera()
  const ctrl = new PlanetCameraController({
    surfaceN: { x: 0, y: 1, z: 0 },
    altitude: 11_000_000,
    heading: 0,
    pitch: NADIR_PITCH,
  })
  updateClipPlanes(camera, ctrl.altitude)
  ctrl.applyToCamera(camera)

  const nBefore = { ...ctrl.surfaceN }
  // Drag right (+dx): globe rotates right under cursor -> camera moves left (-east = -X at North Pole)
  ctrl.onDrag(180, 0, 1280, 720)
  ctrl.step(1 / 60, null, 'fly', null, camera)

  assert.ok(ctrl.surfaceN.x < -0.1, `Expected dragging right at North Pole to move surfaceN toward -X, got x=${ctrl.surfaceN.x}`)
  const unitLen = Math.hypot(ctrl.surfaceN.x, ctrl.surfaceN.y, ctrl.surfaceN.z)
  assert.ok(Math.abs(unitLen - 1.0) < 1e-12, 'surfaceN must remain unit length')

  // Drag vertically across North Pole and all the way toward Equator / Southern Hemisphere (no pole lock!)
  for (let i = 0; i < 8; i++) {
    ctrl.onDrag(0, 140, 1280, 720)
    ctrl.step(1 / 60, null, 'fly', null, camera)
  }
  const rotatedDist = planetSurfaceDistance(nBefore, ctrl.surfaceN)
  assert.ok(rotatedDist > 3_000_000, `Expected substantial globe orbit pan, got ${(rotatedDist / 1000).toFixed(1)} km`)

  // Verify planet center stays right in front of the camera (never loses Earth!)
  const toCenter = new T.Vector3(0 - camera.position.x, -R_PLANET - camera.position.y, 0 - camera.position.z).normalize()
  const camFwd = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize()
  const cosAngle = toCenter.dot(camFwd)
  assert.ok(cosAngle > 0.98, `Expected Earth centered in camera view (dot > 0.98), got ${cosAngle.toFixed(4)}`)

  // Low-altitude FPS free-look (altitude = 50 m <= 20,000 m)
  const lowCtrl = new PlanetCameraController({
    surfaceN: { x: 0, y: 1, z: 0 },
    altitude: 50,
    heading: 0,
    pitch: 0,
  })
  const lowStartN = { ...lowCtrl.surfaceN }
  lowCtrl.onDrag(100, -50, 1280, 720)
  assert.ok(Math.abs(lowCtrl.targetHeading - -100 * 0.0032) < 1e-12)
  assert.ok(Math.abs(lowCtrl.targetPitch - 50 * 0.0032) < 1e-12)
  assert.equal(planetSurfaceDistance(lowStartN, lowCtrl.surfaceN), 0, 'Low-altitude drag must not drift surfaceN')

  stepFrames(lowCtrl, 40, 1 / 60, null, 'fly', null, camera)
  assert.ok(Math.abs(lowCtrl.heading - lowCtrl.targetHeading) < 0.01)
  assert.ok(Math.abs(lowCtrl.pitch - lowCtrl.targetPitch) < 0.01)

  // Extreme vertical drag clamps safely to [LOOK_PITCH_MIN, LOOK_PITCH_MAX] (no gimbal lock)
  lowCtrl.onDrag(0, 5000, 1280, 720)
  assert.equal(lowCtrl.targetPitch, LOOK_PITCH_MIN)
  lowCtrl.onDrag(0, -10000, 1280, 720)
  assert.equal(lowCtrl.targetPitch, LOOK_PITCH_MAX)
})

test('Full-globe WASD / Arrow / Q / E movement works identically at North Pole, Equator, and South Pole', () => {
  const camera = makeCamera()
  const locations = [
    { name: 'North Pole', n: { x: 0, y: 1, z: 0 } },
    { name: 'Equator (+X)', n: { x: 1, y: 0, z: 0 } },
    { name: 'South Pole', n: { x: 0, y: -1, z: 0 } },
  ]

  for (const loc of locations) {
    // 1. Check tangent frame is strictly right-handed orthonormal everywhere
    const fr = getCameraTangentFrame(loc.n)
    const cx = fr.east.y * fr.up.z - fr.east.z * fr.up.y
    const cy = fr.east.z * fr.up.x - fr.east.x * fr.up.z
    const cz = fr.east.x * fr.up.y - fr.east.y * fr.up.x
    const det = cx * fr.south.x + cy * fr.south.y + cz * fr.south.z
    assert.ok(Math.abs(det - 1.0) < 1e-12, `${loc.name}: tangent frame must be right-handed (+1), got ${det}`)

    // 2. Fly mode: W moves forward along -south, D moves right along +east, E raises altitude, Q lowers with clearance floor
    const ctrl = new PlanetCameraController({ surfaceN: loc.n, altitude: 25, heading: 0, pitch: 0 })
    const elevFn = () => 120.0
    ctrl.applyToCamera(camera, elevFn)

    // Verify camera up vector points outward along local up (never upside down at South Pole!)
    const camUp = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).normalize()
    const upAlign = camUp.x * loc.n.x + camUp.y * loc.n.y + camUp.z * loc.n.z
    assert.ok(upAlign > 0.999, `${loc.name}: camera up must align with surfaceN, got ${upAlign}`)

    // Move forward (W) for 1 second
    stepFrames(ctrl, 60, 1 / 60, new Set(['KeyW']), 'fly', elevFn, camera)
    const movedW = planetSurfaceDistance(loc.n, ctrl.surfaceN)
    assert.ok(movedW > 20 && movedW < 60, `${loc.name}: expected ~32 m forward fly movement, got ${movedW.toFixed(2)} m`)

    // Move upward (E)
    const altBeforeE = ctrl.altitude
    stepFrames(ctrl, 30, 1 / 60, new Set(['KeyE']), 'fly', elevFn, camera)
    assert.ok(ctrl.altitude > altBeforeE + 8, `${loc.name}: KeyE should increase altitude`)

    // Dive downward (Q) hard — must clamp cleanly at FLY_MIN_ALTITUDE (1.5 m) above elevFn
    stepFrames(ctrl, 180, 1 / 60, new Set(['KeyQ']), 'fly', elevFn, camera)
    assert.ok(ctrl.altitude >= FLY_MIN_ALTITUDE, `${loc.name}: fly altitude must stay >= ${FLY_MIN_ALTITUDE} m`)
    const rCamFly = Math.hypot(camera.position.x, camera.position.y + R_PLANET, camera.position.z)
    assert.ok(
      rCamFly >= R_PLANET + 120.0 + FLY_MIN_ALTITUDE - 1e-4,
      `${loc.name}: world radius must stay above surfElev + 1.5 m`,
    )

    // 3. Walk mode over undulating terrain + ocean trench (< seaLevel): always >= max(seaLevel, surfElev) + 1.7 m
    const walkCtrl = new PlanetCameraController({ surfaceN: loc.n, altitude: 1.7, heading: 0, pitch: 0 })
    const mixedElev = (n) => (n.z > 0 ? -500.0 : 85.0)
    stepFrames(walkCtrl, 60, 1 / 60, new Set(['ArrowUp', 'ArrowRight']), 'walk', mixedElev, camera)
    const walkedDist = planetSurfaceDistance(loc.n, walkCtrl.surfaceN)
    assert.ok(walkedDist > 4.0 && walkedDist < 12.0, `${loc.name}: expected smooth walk displacement, got ${walkedDist.toFixed(2)} m`)
    assert.equal(walkCtrl.altitude, WALK_EYE_HEIGHT)
    const expectedFloor = Math.max(walkCtrl.seaLevel, mixedElev(walkCtrl.surfaceN)) + WALK_EYE_HEIGHT
    const rCamWalk = Math.hypot(camera.position.x, camera.position.y + R_PLANET, camera.position.z)
    assert.ok(
      rCamWalk >= R_PLANET + expectedFloor - 1e-4,
      `${loc.name}: walk radius must stay >= max(seaLevel, surfElev) + 1.7 m`,
    )
  }
})

test('startLandingFlight smoothly interpolates from 11,000 km Orbit to 50 m above any target (including antipode)', () => {
  const camera = makeCamera()
  const targets = [
    { name: 'Equatorial Continent', n: { x: 0.6, y: 0.2, z: -0.7745966692 } },
    { name: 'Antipodal South Pole', n: { x: 0, y: -1, z: 0 } },
  ]

  for (const tgt of targets) {
    const tLen = Math.hypot(tgt.n.x, tgt.n.y, tgt.n.z)
    const targetN = { x: tgt.n.x / tLen, y: tgt.n.y / tLen, z: tgt.n.z / tLen }

    const ctrl = new PlanetCameraController({
      surfaceN: { x: 0, y: 1, z: 0 },
      altitude: 11_000_000,
      heading: 0.2,
      pitch: NADIR_PITCH,
    })

    const flight = ctrl.startLandingFlight(targetN, 50, 2.5)
    assert.ok(flight, `${tgt.name}: startLandingFlight should return active flight state`)

    let prevAlt = ctrl.altitude
    let prevDist = planetSurfaceDistance(ctrl.surfaceN, targetN)
    const steps = 150
    const dt = 2.5 / steps

    for (let i = 0; i < steps; i++) {
      ctrl.step(dt, null, 'fly', null, camera)
      assert.ok(ctrl.altitude <= prevAlt + 1e-6, `${tgt.name}: altitude must decrease monotonically`)
      const dist = planetSurfaceDistance(ctrl.surfaceN, targetN)
      assert.ok(dist <= prevDist + 1e-3, `${tgt.name}: great-circle distance must decrease monotonically`)
      prevAlt = ctrl.altitude
      prevDist = dist
    }

    assert.equal(ctrl.flight, null, `${tgt.name}: flight should finish cleanly`)
    assert.ok(Math.abs(ctrl.altitude - 50) < 0.01, `${tgt.name}: expected final altitude 50 m, got ${ctrl.altitude}`)
    assert.ok(
      planetSurfaceDistance(ctrl.surfaceN, targetN) < 1.0,
      `${tgt.name}: expected landing within < 1 m of targetN`,
    )
    assert.ok(Math.abs(ctrl.pitch - -0.24) < 0.01, `${tgt.name}: expected final pitch -0.24 rad, got ${ctrl.pitch}`)
  }

  // Verify WASD / wheel / drag cancels active flight immediately
  const cancelCtrl = new PlanetCameraController({ surfaceN: { x: 0, y: 1, z: 0 }, altitude: 5_000_000 })
  cancelCtrl.startLandingFlight({ x: 1, y: 0, z: 0 }, 50, 3.0)
  assert.ok(cancelCtrl.flight !== null)
  cancelCtrl.step(1 / 60, new Set(['KeyW']), 'fly', null, camera)
  assert.equal(cancelCtrl.flight, null, 'WASD should cancel active landing flight')
})

test('syncFromCamera accurately round-trips external presets and nadir lookAt without NaN', () => {
  const camera = makeCamera()
  const elevFn = () => 35.0
  const ctrl = new PlanetCameraController()

  // 1. Low-altitude forest preset via position + lookAt
  camera.position.set(140, 35 + 30, 120)
  camera.lookAt(0, 35 + 10, -40)
  camera.updateMatrixWorld(true)
  const expectedPos = camera.position.clone()
  const expectedFwd = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize()

  ctrl.syncFromCamera(camera, elevFn)
  assert.ok(Math.abs(ctrl.altitude - 30) < 0.05, `Expected synced altitude ~30 m, got ${ctrl.altitude}`)
  assert.ok(Number.isFinite(ctrl.heading) && Number.isFinite(ctrl.pitch))

  ctrl.applyToCamera(camera, elevFn)
  assert.ok(camera.position.distanceTo(expectedPos) < 1e-3, 'syncFromCamera -> applyToCamera must preserve position')
  const roundTripFwd = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize()
  assert.ok(roundTripFwd.dot(expectedFwd) > 0.99999, 'syncFromCamera -> applyToCamera must preserve gaze direction')

  // 2. High-altitude Orbit preset looking straight down at planet center (nadir singularity edge case!)
  const orbR = R_PLANET + 11_500_000
  camera.position.set(0, orbR - R_PLANET, 0)
  camera.lookAt(0, -R_PLANET, 0)
  camera.updateMatrixWorld(true)
  ctrl.syncFromCamera(camera, () => 0)
  assert.ok(Number.isFinite(ctrl.heading), 'Nadir lookAt must not produce NaN heading')
  assert.ok(Number.isFinite(ctrl.pitch) && ctrl.pitch <= -1.49)
  assert.ok(Math.abs(ctrl.altitude - 11_500_000) < 1.0)

  // 3. slerpUnit antipodal & micro-angle safety
  const mid = slerpUnit({ x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, 0.5)
  assert.ok(Math.abs(Math.hypot(mid.x, mid.y, mid.z) - 1.0) < 1e-12)
  assert.ok(Math.abs(mid.y) < 1e-12, 'Midpoint of antipodal slerp should lie on equator')
})

test('onDrag look/globe/auto modes allow tilting down (-1.45 rad) and up at 50 km, 420 km LEO, and 11,000 km Orbit', () => {
  const camera = makeCamera()
  assert.equal(DRAG_GLOBE_ALTITUDE, 120000.0)
  assert.equal(LOOK_PITCH_MIN, -1.52)
  assert.equal(LOOK_PITCH_MAX, 1.48)

  // 1. Explicit 'look' mode tilts straight down (<= -1.45 rad) and up at every altitude without drifting surfaceN
  for (const alt of [50_000, 420_000, 11_000_000]) {
    const startN = { x: 0, y: 1, z: 0 }
    const ctrl = new PlanetCameraController({
      surfaceN: startN,
      altitude: alt,
      heading: 0,
      pitch: 0,
    })

    // Drag down enough to exceed -1.45 rad (dy = +460 -> -1.472 rad)
    ctrl.onDrag(60, 460, 1280, 720, 50, 'look')
    assert.ok(
      ctrl.targetPitch <= -1.45 && ctrl.targetPitch >= LOOK_PITCH_MIN,
      `alt=${alt}: expected targetPitch <= -1.45 rad, got ${ctrl.targetPitch}`,
    )
    assert.equal(planetSurfaceDistance(startN, ctrl.surfaceN), 0, `alt=${alt}: look mode must not drift surfaceN`)

    stepFrames(ctrl, 60, 1 / 60, null, 'fly', null, camera)
    assert.ok(ctrl.pitch <= -1.45, `alt=${alt}: expected settled pitch <= -1.45 rad, got ${ctrl.pitch}`)

    // Drag up past horizon (+dy negative -> pitch increases)
    ctrl.onDrag(0, -800, 1280, 720, 50, 'look')
    stepFrames(ctrl, 60, 1 / 60, null, 'fly', null, camera)
    assert.ok(ctrl.pitch > 0.8, `alt=${alt}: expected upward tilt > 0.8 rad, got ${ctrl.pitch}`)
    assert.equal(planetSurfaceDistance(startN, ctrl.surfaceN), 0, `alt=${alt}: upward look must not drift surfaceN`)
  }

  // 2. Default 'auto' mode: free-look at 50 km (< 120 km), globe-spin at 11,000 km (> 120 km)
  const skyStartN = { x: 0, y: 1, z: 0 }
  const skyCtrl = new PlanetCameraController({ surfaceN: skyStartN, altitude: 50_000, heading: 0, pitch: -0.2 })
  skyCtrl.onDrag(80, 300, 1280, 720, 50, 'auto')
  assert.equal(planetSurfaceDistance(skyStartN, skyCtrl.surfaceN), 0, '50 km auto drag should free-look, not globe pan')
  assert.ok(skyCtrl.targetPitch < -1.1, `50 km auto drag should tilt down, got ${skyCtrl.targetPitch}`)

  // Explicit 'globe' override still globe-pans at 50 km
  skyCtrl.onDrag(200, 0, 1280, 720, 50, 'globe')
  assert.ok(planetSurfaceDistance(skyStartN, skyCtrl.surfaceN) > 5_000, 'Explicit globe mode should pan even at 50 km')

  const orbitStartN = { x: 0, y: 1, z: 0 }
  const orbitCtrl = new PlanetCameraController({
    surfaceN: orbitStartN,
    altitude: 11_000_000,
    heading: 0,
    pitch: NADIR_PITCH,
  })
  const pitchBefore = orbitCtrl.targetPitch
  orbitCtrl.onDrag(180, 0, 1280, 720, 50, 'auto')
  assert.ok(
    planetSurfaceDistance(orbitStartN, orbitCtrl.surfaceN) > 500_000,
    '11,000 km auto drag should spin the globe',
  )
  assert.equal(orbitCtrl.targetPitch, pitchBefore, 'Globe spin must not modify pitch')
})

test('KeyR / KeyF smoothly tilt camera up and down at any altitude and clamp within [LOOK_PITCH_MIN, LOOK_PITCH_MAX]', () => {
  const camera = makeCamera()
  const ctrl = new PlanetCameraController({
    surfaceN: { x: 0, y: 1, z: 0 },
    altitude: 420_000,
    heading: 0,
    pitch: 0,
  })

  // Hold KeyF (tilt down) for 1 second (~ -1.15 rad/s)
  stepFrames(ctrl, 60, 1 / 60, new Set(['KeyF']), 'fly', null, camera)
  assert.ok(ctrl.targetPitch < -1.1 && ctrl.targetPitch > -1.2, `Expected ~ -1.15 rad targetPitch, got ${ctrl.targetPitch}`)
  assert.ok(ctrl.pitch < -1.0, `Expected damped pitch to tilt down below -1.0 rad, got ${ctrl.pitch}`)

  // Hold KeyF longer to verify clamp at LOOK_PITCH_MIN
  stepFrames(ctrl, 60, 1 / 60, new Set(['KeyF']), 'fly', null, camera)
  assert.equal(ctrl.targetPitch, LOOK_PITCH_MIN)

  // Hold KeyR (tilt up) for 3 seconds to reach LOOK_PITCH_MAX
  stepFrames(ctrl, 180, 1 / 60, new Set(['KeyR']), 'fly', null, camera)
  assert.equal(ctrl.targetPitch, LOOK_PITCH_MAX)
  stepFrames(ctrl, 60, 1 / 60, null, 'fly', null, camera)
  assert.ok(Math.abs(ctrl.pitch - LOOK_PITCH_MAX) < 0.01)
})

test('Seamless underwater diving: Q and pitch-down W submerge below seaLevel, clamp above seabed, swim laterally, and resurface via Space and onWheel(+)', () => {
  const camera = makeCamera()
  const seabedElev = -80.0
  const oceanElev = () => seabedElev
  const ctrl = new PlanetCameraController({
    surfaceN: { x: 0, y: 1, z: 0 },
    altitude: 5.0,
    heading: 0,
    pitch: 0,
  })
  ctrl.applyToCamera(camera, oceanElev)

  const initWater = ctrl.getWaterState(oceanElev)
  assert.equal(initWater.submerged, false)
  assert.equal(initWater.depth, 0)
  assert.equal(initWater.waterColumnDepth, 80.0)
  assert.ok(Math.abs(initWater.altitudeAboveSea - 5.0) < 1e-6)

  // 1. Dive down via KeyQ straight through the ocean surface
  stepFrames(ctrl, 120, 1 / 60, new Set(['KeyQ']), 'fly', oceanElev, camera)
  const midWater = ctrl.getWaterState(oceanElev)
  assert.equal(midWater.submerged, true, 'Expected camera to submerge below seaLevel via KeyQ')
  assert.ok(midWater.depth > 10.0, `Expected depth > 10 m after diving, got ${midWater.depth.toFixed(2)} m`)
  assert.ok(Math.abs(midWater.altitudeAboveSea + midWater.depth) < 1e-6)
  const rMid = Math.hypot(camera.position.x, camera.position.y + R_PLANET, camera.position.z)
  assert.ok(rMid < R_PLANET + ctrl.seaLevel - 10.0, 'World camera position must be physically below seaLevel')

  // 2. Swim laterally underwater (KeyW + KeyD) while remaining submerged
  const nBeforeSwim = { ...ctrl.surfaceN }
  const depthBeforeSwim = ctrl.submergeDepth
  stepFrames(ctrl, 60, 1 / 60, new Set(['KeyW', 'KeyD']), 'fly', oceanElev, camera)
  const swimDist = planetSurfaceDistance(nBeforeSwim, ctrl.surfaceN)
  assert.ok(swimDist > 10.0, `Expected lateral underwater swimming > 10 m, got ${swimDist.toFixed(2)} m`)
  assert.ok(Math.abs(ctrl.submergeDepth - depthBeforeSwim) < 0.5, 'Horizontal underwater swim should hold depth')

  // 3. Dive all the way to the seabed — must clamp strictly at seabed + FLY_MIN_ALTITUDE
  stepFrames(ctrl, 360, 1 / 60, new Set(['KeyC']), 'fly', oceanElev, camera)
  const maxAllowedDepth = ctrl.seaLevel - seabedElev - FLY_MIN_ALTITUDE
  assert.ok(
    Math.abs(ctrl.submergeDepth - maxAllowedDepth) < 1e-6,
    `Expected seabed clamp at ${maxAllowedDepth} m, got ${ctrl.submergeDepth}`,
  )
  const rSeabed = Math.hypot(camera.position.x, camera.position.y + R_PLANET, camera.position.z)
  assert.ok(
    rSeabed >= R_PLANET + seabedElev + FLY_MIN_ALTITUDE - 1e-4,
    'Underwater camera must never clip below seabed + FLY_MIN_ALTITUDE',
  )

  // 4. syncFromCamera round-trips an underwater camera accurately
  const syncedCtrl = new PlanetCameraController()
  syncedCtrl.syncFromCamera(camera, oceanElev)
  assert.ok(
    Math.abs(syncedCtrl.submergeDepth - ctrl.submergeDepth) < 1e-3,
    `syncFromCamera should preserve underwater depth (${ctrl.submergeDepth}), got ${syncedCtrl.submergeDepth}`,
  )
  assert.equal(syncedCtrl.altitude, FLY_MIN_ALTITUDE)

  // 5. Resurface smoothly via Space back into the sky
  stepFrames(ctrl, 360, 1 / 60, new Set(['Space']), 'fly', oceanElev, camera)
  assert.equal(ctrl.submergeDepth, 0, 'Holding Space should breach back out of the water')
  assert.ok(ctrl.altitude > 10.0, `Expected camera to rise above waves after breaching, got ${ctrl.altitude.toFixed(2)} m`)
  assert.equal(ctrl.getWaterState(oceanElev).submerged, false)

  // 6. Dive via looking down (pitch = -0.95) + KeyW (no Q/C pressed!)
  ctrl.altitude = ctrl.targetAltitude = 2.0
  ctrl.pitch = ctrl.targetPitch = -0.95
  stepFrames(ctrl, 90, 1 / 60, new Set(['KeyW']), 'fly', oceanElev, camera)
  assert.ok(ctrl.submergeDepth > 8.0, `Expected pitch-down KeyW to plunge underwater, got depth=${ctrl.submergeDepth}`)

  // 7. Resurface via onWheel(+) smoothly without huge elevation jumps
  for (let i = 0; i < 4; i++) ctrl.onWheel(100, 0, 0, camera)
  assert.equal(ctrl.targetSubmergeDepth, 0, 'Wheel zoom-out while submerged must target resurfacing')
  stepFrames(ctrl, 60, 1 / 60, null, 'fly', oceanElev, camera)
  assert.equal(ctrl.submergeDepth, 0, 'Wheel zoom-out should smoothly resurface to submergeDepth === 0')
  assert.ok(ctrl.altitude > 5.0, `Expected wheel zoom-out to lift into the sky, got ${ctrl.altitude.toFixed(2)} m`)
})

test('stepOrbitalRotation preserves unit length and continuous heading across a full 2*pi rotation', () => {
  const startN = { x: 0, y: 0.8, z: 0.6 } // non-equatorial point relative to Z axis
  const ctrl = new PlanetCameraController({
    surfaceN: startN,
    altitude: 11_000_000,
    heading: 0.45,
    pitch: NADIR_PITCH,
  })

  // 1. Full 2*pi orbit around default (0, 0, 1) spin axis in 360 small steps
  const steps = 360
  const speed = 2 * Math.PI // 1 full revolution per second
  const dt = 1 / steps
  let maxHeadingStep = 0
  let prevHeading = ctrl.heading

  for (let i = 0; i < steps; i++) {
    ctrl.stepOrbitalRotation(dt, speed)
    const lenN = Math.hypot(ctrl.surfaceN.x, ctrl.surfaceN.y, ctrl.surfaceN.z)
    const lenTgt = Math.hypot(ctrl.targetSurfaceN.x, ctrl.targetSurfaceN.y, ctrl.targetSurfaceN.z)
    assert.ok(Math.abs(lenN - 1.0) < 1e-12, `surfaceN drifted from unit length: ${lenN}`)
    assert.ok(Math.abs(lenTgt - 1.0) < 1e-12, `targetSurfaceN drifted from unit length: ${lenTgt}`)
    assert.ok(Number.isFinite(ctrl.heading) && Number.isFinite(ctrl.targetHeading))
    maxHeadingStep = Math.max(maxHeadingStep, Math.abs(ctrl.heading - prevHeading))
    prevHeading = ctrl.heading
  }

  assert.ok(maxHeadingStep < 0.1, `Heading jumped discontinuously during orbital rotation: max step ${maxHeadingStep}`)
  assert.ok(
    planetSurfaceDistance(startN, ctrl.surfaceN) < 1.0,
    `Full 2*pi rotation should return to startN within 1 m, got ${planetSurfaceDistance(startN, ctrl.surfaceN)} m`,
  )

  // 2. Custom tilted spin axis (unnormalized input) works cleanly and preserves axial projection
  const tiltedAxis = { x: 0, y: -0.44, z: 0.898 }
  const axisLen = Math.hypot(tiltedAxis.x, tiltedAxis.y, tiltedAxis.z)
  const k = { x: tiltedAxis.x / axisLen, y: tiltedAxis.y / axisLen, z: tiltedAxis.z / axisLen }
  const dotBefore = ctrl.surfaceN.x * k.x + ctrl.surfaceN.y * k.y + ctrl.surfaceN.z * k.z
  for (let i = 0; i < 120; i++) {
    ctrl.stepOrbitalRotation(1 / 60, 0.25, tiltedAxis)
  }
  const dotAfter = ctrl.surfaceN.x * k.x + ctrl.surfaceN.y * k.y + ctrl.surfaceN.z * k.z
  assert.ok(
    Math.abs(dotAfter - dotBefore) < 1e-12,
    `Rotation around custom axis must preserve dot(surfaceN, axis): ${dotBefore} vs ${dotAfter}`,
  )
})
