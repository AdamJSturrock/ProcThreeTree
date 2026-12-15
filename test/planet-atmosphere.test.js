import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as T from 'three/webgpu'
import { context, float, uniform, vec3 } from 'three/tsl'

import {
  R_PLANET,
  CLOUD_BASE_ALT,
  CLOUD_TOP_ALT,
  ATMO_TOP_ALT,
  CLOUD_DEPTH_TEST_MAX_ALT,
  coriolisFactorJS,
  coriolisFactorTSL,
  computeAtmosphereCameraState,
  sphericalAltitudeJS,
  intersectCloudShellJS,
  intersectCloudShellF64,
  intersectCloudShellTSL,
  applyUnderwaterOpticsTSL,
  applySphericalAtmosphereTSL,
  evalSynopticWeatherTSL,
  evalUnifiedGlobalWeatherTSL,
  globalCloudShadowAtTSL,
  sampleGlobalCloudTSL,
  evalSkyReflectTSL,
  createAtmosphereSkyAndHalo,
} from '../examples/million-tree-forest/planetAtmosphere.js'

import {
  buildHorizonTableJS,
  isHorizonVisibleJS,
  isHorizonVisibleTSL,
  createTerrainHorizon,
  horizonStepRadiusJS,
} from '../examples/million-tree-forest/terrainHorizon.js'

const f32 = Math.fround

function makeOrthonormalBasis(up) {
  const len = Math.hypot(up.x, up.y, up.z)
  const u = { x: up.x / len, y: up.y / len, z: up.z / len }
  const ref = Math.abs(u.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }
  let tx = ref.y * u.z - ref.z * u.y
  let ty = ref.z * u.x - ref.x * u.z
  let tz = ref.x * u.y - ref.y * u.x
  const tLen = Math.hypot(tx, ty, tz)
  tx /= tLen
  ty /= tLen
  tz /= tLen
  const bx = u.y * tz - u.z * ty
  const by = u.z * tx - u.x * tz
  const bz = u.x * ty - u.y * tx
  return { u, t: { x: tx, y: ty, z: tz }, b: { x: bx, y: by, z: bz } }
}

function makeQuantizedF32Ray(basis, mu, azRad = 0.37) {
  const sinT = Math.sqrt(Math.max(0.0, 1.0 - mu * mu))
  const ca = Math.cos(azRad)
  const sa = Math.sin(azRad)
  const rx = f32(basis.u.x * mu + (basis.t.x * ca + basis.b.x * sa) * sinT)
  const ry = f32(basis.u.y * mu + (basis.t.y * ca + basis.b.y * sa) * sinT)
  const rz = f32(basis.u.z * mu + (basis.t.z * ca + basis.b.z * sa) * sinT)
  const inv = f32(1.0 / f32(Math.sqrt(f32(f32(f32(rx * rx) + f32(ry * ry)) + f32(rz * rz)))))
  return { x: f32(rx * inv), y: f32(ry * inv), z: f32(rz * inv) }
}

test('constants match full-scale 6,371 km Earth atmosphere and 1,450..3,450 m cloud shell', () => {
  assert.equal(R_PLANET, 6371000.0)
  assert.equal(CLOUD_BASE_ALT, 1450.0)
  assert.equal(CLOUD_TOP_ALT, 3450.0)
  assert.equal(ATMO_TOP_ALT, 110000.0)
  assert.equal(CLOUD_DEPTH_TEST_MAX_ALT, 1340.0)
})

test('computeAtmosphereCameraState & sphericalAltitudeJS preserve < 0.05 m precision from 1.7 m to 11,500 km', () => {
  const walk = computeAtmosphereCameraState({ x: 18.5, y: 1.7, z: -24.0 })
  assert.ok(Math.abs(walk.camAlt - (Math.hypot(18.5, R_PLANET + 1.7, -24.0) - R_PLANET)) < 1e-6)
  assert.ok(Math.abs(f32(walk.camAlt) - 1.7) < 0.001)

  const orbit = computeAtmosphereCameraState({ x: 0, y: 11500000.0, z: 0 })
  assert.ok(Math.abs(orbit.camAlt - 11500000.0) < 1e-3)
  assert.ok(Math.abs(orbit.camRadiusUnit - (R_PLANET + 11500000.0) / R_PLANET) < 1e-9)

  for (const [hCam, angDeg, targetAlt] of [
    [1.7, 0.0, 2150.0],
    [1.7, 0.75, 2900.0],
    [2200.0, 0.25, 2450.0],
    [85000.0, 4.0, 2000.0],
    [420000.0, 14.0, 2600.0],
    [11500000.0, 0.0, 2450.0],
    [11500000.0, 48.0, 2450.0],
    [11500000.0, 68.0, 2450.0],
  ]) {
    const th = (angDeg * Math.PI) / 180.0
    const rSample = R_PLANET + targetAlt
    const camY64 = R_PLANET + f32(hCam)
    const pRel = {
      x: f32(Math.sin(th) * rSample),
      y: f32(Math.cos(th) * rSample - camY64),
      z: f32(0.0),
    }
    const exactAlt = Math.hypot(pRel.x, camY64 + pRel.y, pRel.z) - R_PLANET
    const alt32 = sphericalAltitudeJS({ x: 0, y: 1, z: 0 }, f32(hCam), pRel)
    assert.ok(!Number.isNaN(alt32), `NaN altitude at hCam=${hCam}`)
    assert.ok(
      Math.abs(alt32 - exactAlt) < 0.05,
      `Expected < 0.05 m sphericalAltitudeJS error at hCam=${hCam}, ang=${angDeg}, got ${Math.abs(alt32 - exactAlt)}`,
    )
  }
})

test('rationalized Float32 intersectCloudShellJS matches Float64 (< 0.05 m error) with zero NaNs across all 11 altitudes', () => {
  const altitudes = [1.7, 500, 1449.9, 1450.1, 2200, 3449.9, 3450.1, 3800, 85000, 420000, 11500000]
  const upVectors = [
    { x: 0, y: 1, z: 0 },
    { x: 0.6, y: 0.8, z: 0 },
  ]
  const muSamples = [-1.0, -0.985, -0.96, -0.9, -0.75, -0.5, -0.25, -0.08, 0.0, 0.06, 0.2, 0.45, 0.75, 1.0]

  for (const rawUp of upVectors) {
    const basis = makeOrthonormalBasis(rawUp)
    const upF32 = {
      x: f32(basis.u.x),
      y: f32(basis.u.y),
      z: f32(basis.u.z),
    }
    const uInv = f32(1.0 / f32(Math.sqrt(f32(f32(f32(upF32.x * upF32.x) + f32(upF32.y * upF32.y)) + f32(upF32.z * upF32.z)))))
    const up = { x: f32(upF32.x * uInv), y: f32(upF32.y * uInv), z: f32(upF32.z * uInv) }

    for (const alt of altitudes) {
      const h32 = f32(alt)
      for (const mu of muSamples) {
        const ray = makeQuantizedF32Ray(basis, mu)
        const res32 = intersectCloudShellJS(up, h32, ray)
        const res64 = intersectCloudShellF64(up, h32, ray)

        assert.equal(Number.isNaN(res32.t0), false, `NaN t0 at alt=${alt}, mu=${mu}`)
        assert.equal(Number.isNaN(res32.t1), false, `NaN t1 at alt=${alt}, mu=${mu}`)
        assert.equal(Number.isNaN(res32.span), false, `NaN span at alt=${alt}, mu=${mu}`)
        assert.equal(res32.hit, res64.hit, `Hit mismatch at alt=${alt}, mu=${mu}`)

        if (res32.hit) {
          assert.ok(res32.t1 > res32.t0, `Expected t1 > t0 at alt=${alt}, mu=${mu}`)
          const spanErr = Math.abs(res32.span - res64.span)
          assert.ok(
            spanErr < 0.05,
            `Expected span error < 0.05 m at alt=${alt}, mu=${mu}, got ${spanErr}`,
          )

          if (alt <= 85000 || Math.abs(mu) === 1.0) {
            const t0Err = Math.abs(res32.t0 - res64.t0)
            const t1Err = Math.abs(res32.t1 - res64.t1)
            assert.ok(
              t0Err < 0.05,
              `Expected t0 error < 0.05 m at alt=${alt}, mu=${mu}, got ${t0Err}`,
            )
            assert.ok(
              t1Err < 0.05,
              `Expected t1 error < 0.05 m at alt=${alt}, mu=${mu}, got ${t1Err}`,
            )
          } else {
            // At 420 km - 11,500 km slant ranges (~1.67e7 m), 1 single IEEE-754 Float32 ULP is 1.0-2.0 m;
            // verify t0 matches the nearest Float32 representable value within 0.05 m + 1 ULP!
            const t0NearestF32Err = Math.abs(res32.t0 - f32(res64.t0))
            const ulpAtT0 = Math.abs(f32(res64.t0 * (1 + 1.2e-7)) - f32(res64.t0)) || 0.05
            assert.ok(
              t0NearestF32Err <= Math.max(0.05, ulpAtT0),
              `Expected orbital t0 within 1 Float32 ULP at alt=${alt}, mu=${mu}, got ${t0NearestF32Err}`,
            )
          }
        }
      }
    }
  }
})

test('cloud shell boundary crossings at 1,450 m and 3,450 m have < 0.5 m interval jump', () => {
  const up = { x: 0, y: 1, z: 0 }
  const basis = makeOrthonormalBasis(up)

  // 1) Crossing CLOUD_BASE_ALT = 1,450 m (1,449.9 m <-> 1,450.1 m) for upward and downward rays
  for (const mu of [-1.0, -0.75, -0.5, 0.5, 0.75, 1.0]) {
    const ray = makeQuantizedF32Ray(basis, mu)
    const below = intersectCloudShellJS(up, 1449.9, ray)
    const above = intersectCloudShellJS(up, 1450.1, ray)
    assert.ok(
      Math.abs(below.t0 - above.t0) < 0.5,
      `Base boundary t0 jump >= 0.5 m at mu=${mu}: ${below.t0} vs ${above.t0}`,
    )
    assert.ok(
      Math.abs(below.t1 - above.t1) < 0.5,
      `Base boundary t1 jump >= 0.5 m at mu=${mu}: ${below.t1} vs ${above.t1}`,
    )
    assert.ok(
      Math.abs(below.span - above.span) < 0.5,
      `Base boundary span jump >= 0.5 m at mu=${mu}: ${below.span} vs ${above.span}`,
    )
  }

  // 2) Crossing CLOUD_TOP_ALT = 3,450 m (3,449.9 m <-> 3,450.1 m) for upward and downward rays
  for (const mu of [-1.0, -0.75, -0.5, 0.5, 0.75, 1.0]) {
    const ray = makeQuantizedF32Ray(basis, mu)
    const below = intersectCloudShellJS(up, 3449.9, ray)
    const above = intersectCloudShellJS(up, 3450.1, ray)
    assert.ok(
      Math.abs(below.t0 - above.t0) < 0.5,
      `Top boundary t0 jump >= 0.5 m at mu=${mu}: ${below.t0} vs ${above.t0}`,
    )
    assert.ok(
      Math.abs(below.t1 - above.t1) < 0.5,
      `Top boundary t1 jump >= 0.5 m at mu=${mu}: ${below.t1} vs ${above.t1}`,
    )
    assert.ok(
      Math.abs(below.span - above.span) < 0.5,
      `Top boundary span jump >= 0.5 m at mu=${mu}: ${below.span} vs ${above.span}`,
    )
  }
})

test('solid-Earth occlusion clips through-globe rays in LEO (420 km) & Orbit (11,500 km) while passing 1,450..3,450 m limb rays', () => {
  const up = { x: 0, y: 1, z: 0 }
  const basis = makeOrthonormalBasis(up)

  for (const camAlt of [420000.0, 11500000.0]) {
    const rC = R_PLANET + camAlt

    // A) Nadir ray looking straight through Earth center: must hit front cloud layer ONLY (span ~ 2,000 m, t1 < tPlanet)
    const nadirRay = { x: 0, y: -1, z: 0 }
    const nadir = intersectCloudShellJS(up, camAlt, nadirRay)
    assert.equal(nadir.hit, true)
    assert.ok(Math.abs(nadir.span - 2000.0) < 0.05, `Expected 2,000 m nadir cloud thickness, got ${nadir.span}`)
    assert.ok(nadir.t1 < nadir.tPlanet, `Expected cloud exit ${nadir.t1} < solid planet hit ${nadir.tPlanet}`)

    // B) Mid-disc slant ray hitting continents/oceans: clipped before solid Earth, never reaching far side of globe
    const sinMid = (R_PLANET * 0.65) / rC
    const muMid = -Math.sqrt(1.0 - sinMid * sinMid)
    const midRay = makeQuantizedF32Ray(basis, muMid, 0.0)
    const midHit = intersectCloudShellJS(up, camAlt, midRay)
    assert.equal(midHit.hit, true)
    assert.ok(midHit.t1 < midHit.tPlanet, `Expected slant cloud exit ${midHit.t1} < solid planet ${midHit.tPlanet}`)
    assert.ok(midHit.span > 2400.0 && midHit.span < 4000.0)

    // C) Grazing limb rays whose closest approach lies inside [1,450 m .. 3,450 m] above the horizon:
    // Must miss solid Earth completely and pass through the full 200+ km limb chord!
    for (const grazeAlt of [1600.0, 2450.0, 3250.0]) {
      const sinLimb = (R_PLANET + grazeAlt) / rC
      const muLimb = -Math.sqrt(1.0 - sinLimb * sinLimb)
      const limbRay = makeQuantizedF32Ray(basis, muLimb, 0.0)
      const limb = intersectCloudShellJS(up, camAlt, limbRay)
      assert.equal(limb.hit, true, `Expected grazing limb ray at ${grazeAlt} m to hit clouds from alt=${camAlt}`)
      assert.equal(limb.occludedByPlanet, false)
      assert.equal(limb.tPlanet, Infinity)
      assert.ok(
        limb.span > 95000.0,
        `Expected untruncated long grazing limb chord (> 95 km) at grazeAlt=${grazeAlt}, got ${limb.span}`,
      )
    }

    // D) Ray aimed well above the 3,450 m cloud top into deep space: must cleanly miss
    const sinSpace = (R_PLANET + 9000.0) / rC
    const muSpace = -Math.sqrt(1.0 - sinSpace * sinSpace)
    const spaceRay = makeQuantizedF32Ray(basis, muSpace, 0.0)
    const miss = intersectCloudShellJS(up, camAlt, spaceRay)
    assert.equal(miss.hit, false)
    assert.equal(miss.span, 0)
  }

  // E) Below-cloud camera (e.g. 1,380 m where depthTest = false) looking down into terrain/ocean:
  // Solid Earth occludes antipodal clouds on the opposite side of the planet!
  const downFrom1380 = intersectCloudShellJS(up, 1380.0, makeQuantizedF32Ray(basis, -0.35, 0.0))
  assert.equal(downFrom1380.hit, false)
  assert.equal(downFrom1380.occludedByPlanet, true)
})

test('terrainHorizonJS culls 0.8 m grass hidden behind 120 m hill, keeps 28 m peeking tree crown, and never false-culls flat terrain', () => {
  // 1) Flat terrain across all 360 azimuths & distances up to 5,200 m -> ZERO false culls!
  const flatHorizon = buildHorizonTableJS({
    camX: 0,
    camY: 1.7,
    camZ: 0,
    sampleHeightJS: () => 0.0,
  })
  assert.equal(flatHorizon.byteLength, 256 * 64 * 4)
  assert.ok(Math.abs(horizonStepRadiusJS(0) - 45.0) < 1e-6)
  assert.ok(Math.abs(horizonStepRadiusJS(63) - 5200.0) < 1e-6)

  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180.0
    for (const dist of [12, 45, 90, 350, 1200, 2800, 5150]) {
      const wx = Math.cos(rad) * dist
      const wz = Math.sin(rad) * dist
      assert.equal(
        isHorizonVisibleJS(flatHorizon, wx, wz, 0.8),
        true,
        `False-culled 0.8 m grass on flat terrain at dist=${dist}, deg=${deg}`,
      )
      assert.equal(
        isHorizonVisibleJS(flatHorizon, wx, wz, 0.0),
        true,
        `False-culled flat ground point at dist=${dist}, deg=${deg}`,
      )
    }
  }

  // 2) Intervening 120 m tall Gaussian ridge centered at x = 600 m (wide across Z so bracketing azimuth bins both see it),
  // plus a 122 m foothill shelf behind it at x = 760 m where a 0.8 m grass tuft is hidden behind the crest
  // while a 28 m tall tree crown peeks cleanly over the 120 m crest!
  const hillTerrain = (wx, wz) => {
    const d1x = (wx - 600.0) / 145.0
    const d1z = wz / 320.0
    const hill120 = 120.0 * Math.exp(-(d1x * d1x + d1z * d1z))

    const d2x = (wx - 780.0) / 110.0
    const d2z = wz / 320.0
    const backBench = 122.0 * Math.exp(-(d2x * d2x + d2z * d2z))
    return Math.max(hill120, backBench)
  }

  const hillHorizon = buildHorizonTableJS({
    camX: 0,
    camY: 1.7,
    camZ: 0,
    sampleHeightJS: hillTerrain,
  })

  // Low 0.8 m grass tuft in the valley floor directly behind the 120 m hill (x = 1,150 m, ground = 0 m) -> CULLED!
  const valleyGround = hillTerrain(1150.0, 0.0)
  assert.equal(isHorizonVisibleJS(hillHorizon, 1150.0, 0.0, valleyGround + 0.8), false)

  // Low 0.8 m grass tuft on the 122 m back bench at x = 780 m (line-of-sight over 120 m crest at 600 m requires > 155.5 m!) -> CULLED!
  const benchGround = hillTerrain(780.0, 0.0)
  assert.equal(isHorizonVisibleJS(hillHorizon, 780.0, 0.0, benchGround + 0.8), false)

  // 28 m tall tree crown standing on the upper back-slope at x = 640 m -> PEEKS OVER CREST -> VISIBLE!
  // At x = 600 m crest is 120 m (slope = (120 - 1.7)/600 = 0.19717 -> requires height >= 1.7 + 0.19717 * 640 = 127.9 m at x = 640 m)
  // Ground at x = 640 m is ~111.2 m:
  // - 0.8 m grass tuft has topY = 112.0 m (+ 4.5 m bias = 116.5 m < 127.9 m) -> CULLED!
  // - 28 m tall tree has topY = 139.2 m (> 127.9 m) -> VISIBLE!
  const slopeGround640 = hillTerrain(640.0, 0.0)
  assert.equal(
    isHorizonVisibleJS(hillHorizon, 640.0, 0.0, slopeGround640 + 0.8),
    false,
    'Expected 0.8 m grass tuft at x=640 m behind 120 m crest to be culled',
  )
  assert.equal(
    isHorizonVisibleJS(hillHorizon, 640.0, 0.0, slopeGround640 + 28.0),
    true,
    'Expected 28 m tree crown peeking over 120 m crest at x=640 m to remain visible',
  )

  // Foreground grass in front of the hill (x = 220 m) and on the crest (x = 600 m) stays visible!
  assert.equal(isHorizonVisibleJS(hillHorizon, 220.0, 0.0, hillTerrain(220.0, 0.0) + 0.8), true)
  assert.equal(isHorizonVisibleJS(hillHorizon, 600.0, 0.0, hillTerrain(600.0, 0.0) + 0.8), true)

  // Bypass rules: disabled or camAlt > 900 m always returns visible
  assert.equal(isHorizonVisibleJS(hillHorizon, 1150.0, 0.0, valleyGround + 0.8, { enabled: false }), true)
  assert.equal(isHorizonVisibleJS(hillHorizon, 1150.0, 0.0, valleyGround + 0.8, { camAlt: 950.0 }), true)
})

test('WebGPU TSL factories createAtmosphereSkyAndHalo & createTerrainHorizon construct cleanly and enforce depthTest < 1340 m', () => {
  const u = {
    sunDir: uniform(new T.Vector3(-0.55, 0.58, 0.6).normalize()),
    moonDir: uniform(new T.Vector3(0.55, -0.58, -0.6).normalize()),
    lightDir: uniform(new T.Vector3(-0.55, 0.58, 0.6).normalize()),
    sunCol: uniform(new T.Color(0xfff0d4)),
    sunGlowCol: uniform(new T.Color(0xfff0d4)),
    skyTopCol: uniform(new T.Color(0x4f7db8)),
    skyHorCol: uniform(new T.Color(0xb6cde3)),
    fogCol: uniform(new T.Color(0xa9c3db)),
    fogDensity: uniform(0.00016),
    cloudCover: uniform(0.54),
    cloudLean: uniform(1.0),
    cloudLitCol: uniform(new T.Color(0xfff6e8)),
    cloudDarkCol: uniform(new T.Color(0x6e85a4)),
    cloudsEnabled: uniform(1.0),
    starVis: uniform(0.0),
    time: uniform(12.5),
    planetSeedOff: uniform(new T.Vector3(0.13, 0.29, 0.47)),
    isReflectPass: uniform(0.0),
    spaceFactor: uniform(0.0),
    camPos: uniform(new T.Vector3(0, 1.7, 0)),
  }

  const cloudWeatherTex = new T.DataTexture(new Uint8Array(16 * 16 * 4), 16, 16)
  const cloudNoiseTex = new T.Data3DTexture(new Uint8Array(8 * 8 * 8 * 4), 8, 8, 8)
  const worldMapTex = new T.DataTexture(new Uint16Array(16 * 16 * 4), 16, 16, T.RGBAFormat, T.HalfFloatType)

  const atmo = createAtmosphereSkyAndHalo({ u, cloudWeatherTex, cloudNoiseTex, isAlien: false })
  assert.ok(atmo.skyDome.isMesh)
  assert.ok(atmo.cloudShellMesh.isMesh)
  assert.ok(atmo.limbHaloMesh.isMesh)
  assert.equal(atmo.cloudShellMesh.renderOrder, 18)
  assert.equal(atmo.cloudShellMesh.material.transparent, true)
  assert.equal(atmo.cloudShellMesh.material.depthWrite, false)
  assert.equal(atmo.limbHaloMesh.renderOrder, 20)
  assert.ok(Math.abs(atmo.limbHaloMesh.scale.x - R_PLANET * 1.026) < 1.0)

  const cam = { position: new T.Vector3(0, 1.7, 0), far: 65000 }
  atmo.update(cam, 1.7)
  assert.equal(atmo.cloudShellMesh.material.depthTest, true)
  assert.equal(atmo.limbHaloMesh.visible, false)
  assert.ok(Math.abs(atmo.cloudShellMesh.scale.x - 65000 * 0.65) < 1e-3)

  cam.position.set(0, 1339, 0)
  atmo.update(cam, 1339)
  assert.equal(atmo.cloudShellMesh.material.depthTest, true)

  cam.position.set(0, 1340, 0)
  atmo.update(cam, 1340)
  assert.equal(atmo.cloudShellMesh.material.depthTest, false)

  cam.position.set(0, 420000, 0)
  cam.far = 25000000
  atmo.update(cam, 420000)
  assert.equal(atmo.cloudShellMesh.material.depthTest, false)
  assert.equal(atmo.limbHaloMesh.visible, true)

  // Verify TSL graph builders return valid nodes
  const shellNode = intersectCloudShellTSL(atmo.uCamUpDir, atmo.uCamAlt, vec3(0, 1, 0))
  assert.ok(shellNode.hit && shellNode.t0 && shellNode.t1 && shellNode.span)
  const aerialNode = applySphericalAtmosphereTSL(vec3(0.2, 0.3, 0.1), vec3(100, 20, -300), vec3(0, 1, 0), float(317))
  assert.ok(aerialNode)
  const shadowNode = globalCloudShadowAtTSL(vec3(0, 1, 0), float(120), float(-80))
  assert.ok(shadowNode)
  const cloudSampleNode = sampleGlobalCloudTSL(vec3(0, 2000, 0), float(2000))
  assert.ok(cloudSampleNode.dens && cloudSampleNode.h && cloudSampleNode.nSample && cloudSampleNode.alt)
  const reflNode = evalSkyReflectTSL(vec3(0.2, 0.6, -0.7), float(10), float(-20))
  assert.ok(reflNode)

  const horizon = createTerrainHorizon({ worldMapTex, mapSpan: 7680, heightBias: 36, u })
  assert.equal(horizon.byteLength, 65536)
  assert.ok(horizon.computePass)
  assert.equal(horizon.update(cam, 120.0, true), true)
  assert.equal(horizon.update(cam, 950.0, true), false)
  assert.equal(horizon.update(cam, 120.0, false), false)
  const visNode = isHorizonVisibleTSL(float(400), float(-250), float(42))
  assert.ok(visNode)

  horizon.dispose()
  atmo.dispose()
  cloudWeatherTex.dispose()
  cloudNoiseTex.dispose()
  worldMapTex.dispose()
})

test('C-infinity smooth Coriolis factor & unified spherical weather have ZERO n.z = 0 meridian seam or synMix split', () => {
  // 1) Smooth C-infinity Coriolis algebraic properties across n.z = 0 (North Pole Hero Valley!)
  assert.equal(coriolisFactorJS(0.0), 0.0)
  const eps = 1e-4
  const pos = coriolisFactorJS(eps)
  const neg = coriolisFactorJS(-eps)
  assert.ok(Math.abs(pos + neg) < 1e-12, 'Coriolis factor must be strictly odd-symmetric')
  assert.ok(Math.abs(pos - neg) < 0.001, `Expected smooth continuity across n.z=0, got jump ${Math.abs(pos - neg)}`)

  // Verify derivative at n.z = 0 matches exact analytic slope 3.5 and monotonicity across [-1, 1]
  const slope0 = (coriolisFactorJS(1e-5) - coriolisFactorJS(-1e-5)) / 2e-5
  assert.ok(Math.abs(slope0 - 3.5) < 1e-4, `Expected slope 3.5 at n.z=0, got ${slope0}`)
  let prev = -2.0
  for (let i = -20; i <= 20; i++) {
    const val = coriolisFactorJS(i / 20)
    assert.ok(val > prev, `Expected strictly monotonic Coriolis at nz=${i / 20}`)
    assert.ok(Math.abs(val) < 1.0)
    prev = val
  }

  // Verify TSL node helper builds cleanly
  assert.ok(coriolisFactorTSL(float(0.0)))

  // 2) Source-level seam & unification invariants on planetAtmosphere.js
  const __dirname = path.dirname(fileURLToPath(import.meta.url))
  const src = fs.readFileSync(
    path.resolve(__dirname, '../examples/million-tree-forest/planetAtmosphere.js'),
    'utf8',
  )
  assert.equal(/select\(\s*n\.[xz]/.test(src), false, 'Must not contain discontinuous select(n.z/n.x) meridian seam')
  assert.equal(/\batan2?\s*\(/.test(src), false, 'Must not contain atan/atan2 longitude seam')
  assert.equal(/\bconst\s+synMix\b/.test(src), false, 'Must not split ground/orbit clouds via synMix')
  assert.equal(/\bnorthPoleDistanceTSL\b/.test(src), false, 'Must not gate weather by northPoleDistanceTSL')
  assert.ok(src.includes('evalUnifiedGlobalWeatherTSL'), 'Must define unified global spherical weather evaluator')
  assert.ok(src.includes('applyUnderwaterOpticsTSL'), 'Must export applyUnderwaterOpticsTSL')
})

test('applyUnderwaterOpticsTSL, unified global weather, skyDome, cloudShellMesh & limbHaloMesh compile cleanly to WGSL', () => {
  const mockRenderer = {
    backend: {
      isWebGPUBackend: true,
      hasFeature: () => true,
      getMaxAnisotropy: () => 16,
      compatibilityMode: false,
      utils: { getTextureSampleData: () => ({ primarySamples: 1 }) },
    },
    hasFeature: () => true,
    coordinateSystem: T.WebGPUCoordinateSystem,
    toneMapping: T.NoToneMapping,
    outputColorSpace: T.SRGBColorSpace,
    shadowMap: { enabled: false, type: T.PCFShadowMap },
    lighting: { enabled: false },
    debug: { diagnostics: { keywords: false } },
    getOutputRenderTarget: () => null,
    getRenderTarget: () => null,
    getDrawingBufferSize: (v) => v.set(1280, 720),
    getPixelRatio: () => 1,
    isWebGPURenderer: true,
    library: new T.StandardNodeLibrary(),
    nodes: { getForRenderCacheKey: () => null },
    contextNode: context({}),
    _currentRenderContext: null,
  }

  function compileWGSL(mesh, label) {
    const builder = new T.WGSLNodeBuilder(mesh, mockRenderer)
    builder.camera = new T.PerspectiveCamera()
    builder.build()
    const vert = builder.vertexShader || ''
    const frag = builder.fragmentShader || ''
    assert.ok(vert.includes('@vertex'), `${label} missing WGSL @vertex stage`)
    assert.ok(frag.includes('@fragment'), `${label} missing WGSL @fragment stage`)
    return { vert, frag }
  }

  const u = {
    sunDir: uniform(new T.Vector3(-0.55, 0.58, 0.6).normalize()),
    moonDir: uniform(new T.Vector3(0.55, -0.58, -0.6).normalize()),
    lightDir: uniform(new T.Vector3(-0.55, 0.58, 0.6).normalize()),
    sunCol: uniform(new T.Color(0xfff0d4)),
    sunGlowCol: uniform(new T.Color(0xfff0d4)),
    skyTopCol: uniform(new T.Color(0x4f7db8)),
    skyHorCol: uniform(new T.Color(0xb6cde3)),
    fogCol: uniform(new T.Color(0xa9c3db)),
    fogDensity: uniform(0.00016),
    cloudCover: uniform(0.54),
    cloudLean: uniform(1.0),
    cloudLitCol: uniform(new T.Color(0xfff6e8)),
    cloudDarkCol: uniform(new T.Color(0x6e85a4)),
    cloudsEnabled: uniform(1.0),
    starVis: uniform(0.0),
    time: uniform(12.5),
    planetSeedOff: uniform(new T.Vector3(0.13, 0.29, 0.47)),
    isReflectPass: uniform(0.0),
    spaceFactor: uniform(0.0),
    camPos: uniform(new T.Vector3(0, 1.7, 0)),
    camSubmerged: uniform(0.0),
    camSubmergeDepth: uniform(0.0),
    waterLevel: uniform(0.0),
  }

  const cloudWeatherTex = new T.DataTexture(new Uint8Array(16 * 16 * 4), 16, 16)
  const cloudNoiseTex = new T.Data3DTexture(new Uint8Array(8 * 8 * 8 * 4), 8, 8, 8)
  const atmo = createAtmosphereSkyAndHalo({ u, cloudWeatherTex, cloudNoiseTex, isAlien: false })

  // 1) Core atmosphere meshes compile to valid WGSL
  const skyWgsl = compileWGSL(atmo.skyDome, 'skyDome')
  const cloudWgsl = compileWGSL(atmo.cloudShellMesh, 'cloudShellMesh')
  const haloWgsl = compileWGSL(atmo.limbHaloMesh, 'limbHaloMesh')
  assert.ok(skyWgsl.frag.length > 1000)
  assert.ok(cloudWgsl.frag.length > 2000)
  assert.ok(haloWgsl.frag.length > 1000)

  // 2) Standalone applyUnderwaterOpticsTSL compiles to valid WGSL with Beer-Lambert absorption coefficients
  const uwMat = new T.MeshBasicNodeMaterial()
  uwMat.colorNode = applyUnderwaterOpticsTSL(
    vec3(0.8, 0.4, 0.2),
    float(14.0),
    float(6.5),
    float(11.0),
    vec3(0.0, -0.2, -0.98),
    u,
  )
  const boxGeo = new T.BoxGeometry()
  const uwWgsl = compileWGSL(new T.Mesh(boxGeo, uwMat), 'applyUnderwaterOpticsTSL')
  assert.ok(uwWgsl.frag.includes('-0.22') || uwWgsl.frag.includes('0.22'), 'Expected red Beer-Lambert coefficient')
  assert.ok(uwWgsl.frag.includes('0.068'), 'Expected green Beer-Lambert coefficient')
  assert.ok(uwWgsl.frag.includes('0.028'), 'Expected blue Beer-Lambert coefficient')

  // 3) applySphericalAtmosphereTSL with u.camSubmerged automatically compiles integrated underwater optics path
  const atmoMat = new T.MeshBasicNodeMaterial()
  atmoMat.colorNode = applySphericalAtmosphereTSL(
    vec3(0.3, 0.5, 0.2),
    vec3(20.0, -4.0, -150.0),
    vec3(0.0, 1.0, 0.0),
    float(151.4),
  )
  const atmoWgsl = compileWGSL(new T.Mesh(boxGeo, atmoMat), 'applySphericalAtmosphereTSL')
  assert.ok(atmoWgsl.frag.includes('0.068'), 'Expected integrated underwater Beer-Lambert path when u.camSubmerged exists')

  // 4) Unified global weather, synoptic weather, cloud shadow & water reflection TSL nodes compile cleanly
  const synNode = evalSynopticWeatherTSL(vec3(0.05, 0.998, 0.0))
  assert.ok(synNode.cov && synNode.maxH && synNode.detail)
  const uniNode = evalUnifiedGlobalWeatherTSL(vec3(0.05, 0.998, 0.0), float(2200.0))
  assert.ok(uniNode.cov && uniNode.maxH && uniNode.synCov)

  const uniMat = new T.MeshBasicNodeMaterial()
  uniMat.colorNode = vec3(uniNode.cov, uniNode.maxH, uniNode.synCov)
  compileWGSL(new T.Mesh(boxGeo, uniMat), 'evalUnifiedGlobalWeatherTSL')

  const shMat = new T.MeshBasicNodeMaterial()
  shMat.colorNode = vec3(globalCloudShadowAtTSL(vec3(0.0, 1.0, 0.0), float(40.0), float(-30.0)))
  compileWGSL(new T.Mesh(boxGeo, shMat), 'globalCloudShadowAtTSL')

  const reflMat = new T.MeshBasicNodeMaterial()
  reflMat.colorNode = evalSkyReflectTSL(vec3(0.15, 0.65, -0.74), float(10.0), float(-20.0))
  compileWGSL(new T.Mesh(boxGeo, reflMat), 'evalSkyReflectTSL')

  // Cleanup
  boxGeo.dispose()
  uwMat.dispose()
  atmoMat.dispose()
  uniMat.dispose()
  shMat.dispose()
  reflMat.dispose()
  atmo.dispose()
  cloudWeatherTex.dispose()
  cloudNoiseTex.dispose()
})
