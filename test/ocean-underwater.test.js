import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { context, float, positionGeometry, uniform, varying, vec3 } from 'three/tsl'

import {
  GERSTNER_WAVES,
  GERSTNER_MAX_AMPLITUDE,
  UNDERWATER_PLANKTON_COUNT,
  UNDERWATER_SUNBEAM_COUNT,
  UNDERWATER_MAX_DEPTH_M,
  evalGerstnerWaveJS,
  evalGerstnerWaveTSL,
  evalUnderwaterCausticsTSL,
  shadeWaterUndersideTSL,
  createUnderwaterEnvironment,
  computeNaturalSolarState,
  computeLocalSkyPalette,
} from '../examples/million-tree-forest/oceanAndUnderwater.js'

function createMockWGSLRenderer() {
  return {
    backend: {
      isWebGPUBackend: true,
      hasFeature: () => false,
      getMaxAnisotropy: () => 1,
      compatibilityMode: false,
      capabilities: { getUniformBufferLimit: () => 65536 },
    },
    coordinateSystem: T.WebGPUCoordinateSystem,
    toneMapping: T.NoToneMapping,
    outputColorSpace: T.SRGBColorSpace,
    shadowMap: { enabled: false, type: T.PCFShadowMap },
    lighting: { enabled: false },
    getOutputColorSpace: () => T.SRGBColorSpace,
    getCurrentColorSpace: () => T.SRGBColorSpace,
    getRenderTarget: () => null,
    getMRT: () => null,
    getDrawingBufferSize: (v) => v.set(1280, 720),
    getPixelRatio: () => 1,
    contextNode: context({}),
    nodes: { getForRenderCacheKey: () => '', getCacheKey: () => 0 },
    library: {
      fromMaterial: (m) => m,
      getFogNode: () => null,
      getToneMappingNode: () => null,
      getEnvironmentNode: () => null,
      getLightsNode: () => null,
    },
    _nodes: null,
    isWebGPURenderer: true,
    highPrecision: false,
    reversedDepthBuffer: false,
    opaque: true,
    transparent: true,
    debug: { checkShaderErrors: true, diagnostics: { keywords: true } },
  }
}

function buildAndCheckWGSL(mesh) {
  const builder = new T.WGSLNodeBuilder(mesh, createMockWGSLRenderer())
  builder.camera = new T.PerspectiveCamera()
  builder.build()
  assert.ok(builder.vertexShader.includes('@vertex'), 'expected valid @vertex WGSL')
  assert.ok(builder.fragmentShader.includes('@fragment'), 'expected valid @fragment WGSL')
  assert.equal(/undefined|NaN/.test(builder.vertexShader), false, 'vertex WGSL must not contain undefined/NaN')
  assert.equal(/undefined|NaN/.test(builder.fragmentShader), false, 'fragment WGSL must not contain undefined/NaN')
  assert.equal(builder.vertexShader.includes('textureSample'), false, 'vertex WGSL must need zero texture binds')
  assert.equal(builder.fragmentShader.includes('textureSample'), false, 'fragment WGSL must need zero texture binds')
  assert.equal(builder.vertexShader.includes('pow('), false, 'vertex WGSL must avoid unsafe pow()')
  assert.equal(builder.fragmentShader.includes('pow('), false, 'fragment WGSL must avoid unsafe pow()')
  return builder
}

test('GERSTNER_WAVES defines 6 non-commensurate directional trains with exact deep-water dispersion', () => {
  assert.equal(GERSTNER_WAVES.length, 6)
  assert.equal(Object.isFrozen(GERSTNER_WAVES), true)
  assert.deepEqual(
    GERSTNER_WAVES.map((w) => w.wavelength),
    [138, 79, 43, 23, 11.5, 5.7],
  )

  let steepSum = 0
  for (const w of GERSTNER_WAVES) {
    assert.equal(Object.isFrozen(w), true)
    const dirLen = Math.hypot(w.dirX, w.dirZ)
    assert.ok(Math.abs(dirLen - 1.0) < 1e-12, `wave dir must be unit, got ${dirLen}`)
    const expectedK = (Math.PI * 2) / w.wavelength
    assert.ok(Math.abs(w.k - expectedK) < 1e-12)
    const expectedOmega = Math.sqrt(9.81 * expectedK)
    assert.ok(Math.abs(w.omega - expectedOmega) < 1e-12)
    steepSum += w.steepness
  }
  assert.ok(steepSum > 0.4 && steepSum < 1.0, `total steepness ${steepSum} must stay < 1 to avoid self-folding`)
  assert.ok(GERSTNER_MAX_AMPLITUDE >= 1.2 && GERSTNER_MAX_AMPLITUDE <= 1.6)
})

test('evalGerstnerWaveJS produces bounded open-ocean waves, exact unit analytical normals, and [0,1] foam', () => {
  // ampScale = 0 -> exact flat calm ocean
  const flat = evalGerstnerWaveJS(123.4, -567.8, 42.1, 0)
  assert.deepEqual(flat, { dx: 0, dy: 0, dz: 0, nx: 0, ny: 1, nz: 0, foam: 0, crest: 0 })

  // Negative ampScale safely clamps to flat
  const neg = evalGerstnerWaveJS(10, 20, 5, -0.5)
  assert.deepEqual(neg, { dx: 0, dy: 0, dz: 0, nx: 0, ny: 1, nz: 0, foam: 0, crest: 0 })

  // Sample across a 240 m x 240 m open-ocean patch and multiple timestamps
  let minDy = Infinity
  let maxDy = -Infinity
  let maxFoam = 0
  let troughFoamMax = 0

  for (let t = 0; t <= 20; t += 5) {
    for (let x = -120; x <= 120; x += 8) {
      for (let z = -120; z <= 120; z += 8) {
        const s = evalGerstnerWaveJS(x, z, t, 1.0)
        for (const k of ['dx', 'dy', 'dz', 'nx', 'ny', 'nz', 'foam', 'crest']) {
          assert.ok(Number.isFinite(s[k]), `${k} must be finite`)
        }

        const nLen = Math.hypot(s.nx, s.ny, s.nz)
        assert.ok(Math.abs(nLen - 1.0) < 1e-10, `normal must be unit length, got ${nLen}`)
        assert.ok(s.ny > 0.2, `normal must point upward, got ny=${s.ny}`)
        assert.ok(s.foam >= 0 && s.foam <= 1, `foam must be in [0,1], got ${s.foam}`)
        assert.equal(s.crest, Math.max(0, s.dy))

        if (s.dy < minDy) minDy = s.dy
        if (s.dy > maxDy) maxDy = s.dy
        if (s.foam > maxFoam) maxFoam = s.foam
        if (s.dy < -0.5 && s.foam > troughFoamMax) troughFoamMax = s.foam
      }
    }
  }

  const peakToTrough = maxDy - minDy
  assert.ok(
    peakToTrough >= 1.2 && peakToTrough <= 3.0,
    `open-ocean peak-to-trough wave height should be ~1.2..3.0 m, got ${peakToTrough.toFixed(3)} m`,
  )
  assert.ok(maxFoam > 0.25, `breaking crests should produce non-trivial whitecap foam, got maxFoam=${maxFoam}`)
  assert.ok(troughFoamMax < 0.05, `deep troughs should have near-zero foam, got ${troughFoamMax}`)

  // Sheltered cove ampScale = 0.05 stays calm and proportional
  const openSample = evalGerstnerWaveJS(37, -81, 6.2, 1.0)
  const coveSample = evalGerstnerWaveJS(37, -81, 6.2, 0.05)
  assert.ok(Math.abs(coveSample.dy - openSample.dy * 0.05) < 1e-12)
  assert.ok(Math.abs(coveSample.dy) < 0.08)

  // Verify analytical normal matches numerical finite-difference tangent cross product
  const eps = 1e-4
  const px = 41.7
  const pz = -29.3
  const pt = 7.4
  const center = evalGerstnerWaveJS(px, pz, pt, 1.0)
  const xp = evalGerstnerWaveJS(px + eps, pz, pt, 1.0)
  const xm = evalGerstnerWaveJS(px - eps, pz, pt, 1.0)
  const zp = evalGerstnerWaveJS(px, pz + eps, pt, 1.0)
  const zm = evalGerstnerWaveJS(px, pz - eps, pt, 1.0)

  const tx = [(2 * eps + xp.dx - xm.dx) / (2 * eps), (xp.dy - xm.dy) / (2 * eps), (xp.dz - xm.dz) / (2 * eps)]
  const tz = [(zp.dx - zm.dx) / (2 * eps), (zp.dy - zm.dy) / (2 * eps), (2 * eps + zp.dz - zm.dz) / (2 * eps)]
  const cx = tz[1] * tx[2] - tz[2] * tx[1]
  const cy = tz[2] * tx[0] - tz[0] * tx[2]
  const cz = tz[0] * tx[1] - tz[1] * tx[0]
  const cLen = Math.hypot(cx, cy, cz)
  assert.ok(Math.abs(center.nx - cx / cLen) < 1e-6)
  assert.ok(Math.abs(center.ny - cy / cLen) < 1e-6)
  assert.ok(Math.abs(center.nz - cz / cLen) < 1e-6)
})

test('evalGerstnerWaveTSL, evalUnderwaterCausticsTSL, and shadeWaterUndersideTSL compile cleanly to WGSL', () => {
  const uTime = uniform(12.5)
  const uAmp = uniform(1.0)
  const uCamPos = uniform(new T.Vector3(0, -4.5, 0))
  const uSunDir = uniform(new T.Vector3(0.35, 0.85, 0.39).normalize())
  const uSkyTop = uniform(new T.Color(0x3a70ba))
  const uSkyHor = uniform(new T.Color(0xaecce4))
  const uSunCol = uniform(new T.Color(0xfff4dd))
  const uSunGlow = uniform(new T.Color(0xffdfa8))
  const uSubmergeDepth = uniform(4.5)

  const geo = new T.PlaneGeometry(40, 40, 4, 4)
  geo.rotateX(-Math.PI / 2)
  const mat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false })

  const wave = evalGerstnerWaveTSL(positionGeometry.x, positionGeometry.z, uTime, uAmp)
  assert.ok(wave.disp)
  assert.ok(wave.normal)
  assert.ok(wave.foam)
  assert.ok(wave.crest)

  const displaced = positionGeometry.add(wave.disp)
  mat.positionNode = displaced

  const vWp = varying(displaced)
  const vNormal = varying(wave.normal)
  const vFoam = varying(wave.foam)
  const vCrest = varying(wave.crest)

  const viewDir = uCamPos.sub(vWp)
  const undersideCol = shadeWaterUndersideTSL({
    viewDir,
    normalW: vNormal,
    sunDir: uSunDir,
    skyTopCol: uSkyTop,
    skyHorCol: uSkyHor,
    sunCol: uSunCol,
    sunGlowCol: uSunGlow,
    submergeDepth: uSubmergeDepth,
  })
  const causticsCol = evalUnderwaterCausticsTSL(vWp.x, vWp.z, float(6.0).add(vCrest), uTime, uSunDir)
  mat.colorNode = undersideCol.add(causticsCol).add(vec3(vFoam.mul(0.25)))

  const mesh = new T.Mesh(geo, mat)
  const builder = buildAndCheckWGSL(mesh)
  assert.ok(builder.vertexShader.includes('sin(') && builder.vertexShader.includes('cos('))
  assert.ok(builder.fragmentShader.includes('exp('))

  geo.dispose()
  mat.dispose()
})

test('createUnderwaterEnvironment builds GPU-instanced plankton + sunbeams, compiles WGSL, and costs 0 above water', () => {
  const u = {
    camPos: uniform(new T.Vector3(10, 5, -20)),
    time: uniform(3.5),
    sunDir: uniform(new T.Vector3(0.3, 0.88, 0.36).normalize()),
  }

  const env = createUnderwaterEnvironment({ u })
  assert.equal(env.group.isGroup, true)
  assert.equal(env.group.visible, false, 'must start hidden above water (0.00 ms GPU cost)')
  assert.equal(env.planktonMesh.isInstancedMesh, true)
  assert.equal(env.planktonMesh.count, UNDERWATER_PLANKTON_COUNT)
  assert.equal(env.planktonMesh.frustumCulled, false)
  assert.equal(env.sunbeamMesh.isInstancedMesh, true)
  assert.equal(env.sunbeamMesh.count, UNDERWATER_SUNBEAM_COUNT)
  assert.equal(env.sunbeamMesh.frustumCulled, false)
  assert.equal(env.sunbeamMesh.material.blending, T.AdditiveBlending)

  // Compile both instanced meshes cleanly to WGSL
  const planktonBuilder = buildAndCheckWGSL(env.planktonMesh)
  assert.ok(planktonBuilder.vertexShader.includes('instance_index'))
  assert.ok(planktonBuilder.vertexShader.includes('fract('))

  const beamBuilder = buildAndCheckWGSL(env.sunbeamMesh)
  assert.ok(beamBuilder.vertexShader.includes('instance_index'))
  assert.ok(beamBuilder.vertexShader.includes('fract('))

  // Above water: stays completely hidden
  assert.equal(env.update(new T.Vector3(0, 2, 0), 0.0, 0.0, new T.Vector3(0, 1, 0), 10.0), false)
  assert.equal(env.group.visible, false)
  assert.equal(env.uniforms.beamFade.value, 0)

  // Shallow submerged in sunlit water (depth = 4 m): both sunbeams and plankton active
  assert.equal(env.update(new T.Vector3(5, -4, -12), 0.0, 4.0, new T.Vector3(0.25, 0.9, 0.35), 11.2), true)
  assert.equal(env.group.visible, true)
  assert.equal(env.sunbeamMesh.visible, true)
  assert.equal(env.planktonMesh.visible, true)
  assert.ok(env.uniforms.beamFade.value > 0.9)
  assert.ok(env.uniforms.sunFade.value > 0.9)
  assert.equal(env.uniforms.camPos.value.y, -4)
  assert.equal(env.uniforms.time.value, 11.2)

  // Mid depth (35 m): beams partially attenuated
  assert.equal(env.update(new T.Vector3(5, -35, -12), 0.0, 35.0, new T.Vector3(0.25, 0.9, 0.35), 12.0), true)
  assert.ok(env.uniforms.beamFade.value > 0.1 && env.uniforms.beamFade.value < 0.85)

  // Deep ocean (>= 60 m): sunbeams faded out, dim marine snow still visible
  assert.equal(
    env.update(new T.Vector3(5, -65, -12), 0.0, UNDERWATER_MAX_DEPTH_M + 5, new T.Vector3(0.25, 0.9, 0.35), 13.0),
    true,
  )
  assert.equal(env.uniforms.beamFade.value, 0)
  assert.equal(env.sunbeamMesh.visible, false)
  assert.equal(env.planktonMesh.visible, true)

  // Submerged at night (sun below horizon): sunbeams hidden
  assert.equal(env.update(new T.Vector3(5, -4, -12), 0.0, 4.0, new T.Vector3(0.0, -0.8, 0.6), 14.0), true)
  assert.equal(env.uniforms.sunFade.value, 0)
  assert.equal(env.sunbeamMesh.visible, false)

  // Resurfacing immediately hides group again
  assert.equal(env.update(new T.Vector3(5, 1, -12), 0.0, -1.0, new T.Vector3(0.25, 0.9, 0.35), 15.0), false)
  assert.equal(env.group.visible, false)

  env.dispose()
})

test('computeNaturalSolarState produces exact unit sunDir/moonDir, accurate diurnal arc, and orbital sweep', () => {
  const tilt = 0.4091
  const cosTilt = Math.cos(tilt)
  const sinTilt = Math.sin(tilt)

  // Verify unit vectors across all 24 hours & multiple orbit angles
  for (let orb = 0; orb < Math.PI * 2; orb += Math.PI / 4) {
    for (let h = 0; h < 24; h += 1.5) {
      const s = computeNaturalSolarState(h, orb, tilt)
      const sLen = Math.hypot(s.sunDir.x, s.sunDir.y, s.sunDir.z)
      const mLen = Math.hypot(s.moonDir.x, s.moonDir.y, s.moonDir.z)
      assert.ok(Math.abs(sLen - 1.0) < 1e-12, `sunDir not unit at h=${h}, orb=${orb}`)
      assert.ok(Math.abs(mLen - 1.0) < 1e-12, `moonDir not unit at h=${h}, orb=${orb}`)
      assert.ok(s.lunarPhase >= 0 && s.lunarPhase <= 1)
    }
  }

  // Sunrise (6:00): due East (+X) on horizon (y = 0)
  const sunrise = computeNaturalSolarState(6, 0, tilt)
  assert.ok(Math.abs(sunrise.sunDir.x - 1.0) < 1e-12)
  assert.ok(Math.abs(sunrise.sunDir.y) < 1e-12)
  assert.ok(Math.abs(sunrise.sunDir.z) < 1e-12)
  assert.ok(sunrise.goldenFactor > 0.8)

  // Solar Noon (12:00): peak elevation cos(23.44 deg) ~ 0.9175, tilted southward (+Z)
  const noon = computeNaturalSolarState(12, 0, tilt)
  assert.ok(Math.abs(noon.sunDir.x) < 1e-12)
  assert.ok(Math.abs(noon.sunDir.y - cosTilt) < 1e-12)
  assert.ok(Math.abs(noon.sunDir.z - sinTilt) < 1e-12)
  assert.equal(noon.dayFactor, 1.0)
  assert.equal(noon.nightFactor, 0.0)
  assert.equal(noon.starVis, 0.0)

  // Sunset (18:00): due West (-X) on horizon (y = 0)
  const sunset = computeNaturalSolarState(18, 0, tilt)
  assert.ok(Math.abs(sunset.sunDir.x + 1.0) < 1e-12)
  assert.ok(Math.abs(sunset.sunDir.y) < 1e-12)
  assert.ok(Math.abs(sunset.sunDir.z) < 1e-12)
  assert.ok(sunset.goldenFactor > 0.8)

  // Solar Midnight (0:00): nadir -cos(23.44 deg), Moon high overhead with ~5.1 deg orbital inclination
  const midnight = computeNaturalSolarState(0, 0, tilt)
  assert.ok(Math.abs(midnight.sunDir.x) < 1e-12)
  assert.ok(Math.abs(midnight.sunDir.y + cosTilt) < 1e-12)
  assert.ok(Math.abs(midnight.sunDir.z + sinTilt) < 1e-12)
  assert.equal(midnight.dayFactor, 0.0)
  assert.equal(midnight.nightFactor, 1.0)
  assert.equal(midnight.starVis, 1.0)
  assert.ok(midnight.moonDir.y > 0.8, `moon should be high at midnight, got y=${midnight.moonDir.y}`)

  // Moon has authentic inclination & slow phase offset (not trivially -sunDir)
  const dotMid =
    midnight.sunDir.x * midnight.moonDir.x +
    midnight.sunDir.y * midnight.moonDir.y +
    midnight.sunDir.z * midnight.moonDir.z
  assert.ok(dotMid < -0.9 && dotMid > -0.9999, `expected inclined moon near antipode, got dot=${dotMid}`)

  // orbitAngle smoothly sweeps day/night around the globe
  const oppSide = computeNaturalSolarState(12, Math.PI, tilt)
  assert.ok(Math.abs(oppSide.sunDir.y + cosTilt) < 1e-12, 'orbitAngle=pi flips noon to midnight')
  const termEast = computeNaturalSolarState(12, -Math.PI / 2, tilt)
  assert.ok(Math.abs(termEast.sunDir.y) < 1e-12 && Math.abs(termEast.sunDir.x - 1.0) < 1e-12)
  const termWest = computeNaturalSolarState(12, Math.PI / 2, tilt)
  assert.ok(Math.abs(termWest.sunDir.y) < 1e-12 && Math.abs(termWest.sunDir.x + 1.0) < 1e-12)

  // Continuous sweep monotonicity along 0 -> pi from noon
  let prevY = 2
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI
    const curY = computeNaturalSolarState(12, a, tilt).sunElev
    assert.ok(curY <= prevY + 1e-12, 'sunElev must decrease smoothly from 0 to pi')
    prevY = curY
  }
})

test('computeLocalSkyPalette derives coherent day/golden/night, Earth/Alien, and weather-dimmed palettes', () => {
  const noon = computeLocalSkyPalette(0.85, false, 1.0)
  const golden = computeLocalSkyPalette(0.05, false, 1.0)
  const night = computeLocalSkyPalette(-0.7, false, 1.0)
  const stormNoon = computeLocalSkyPalette(0.85, false, 0.62)
  const alienNoon = computeLocalSkyPalette(0.85, true, 1.0)

  for (const p of [noon, golden, night, stormNoon, alienNoon]) {
    for (const key of ['skyTop', 'skyHorizon', 'fog', 'sunColor', 'sunGlow', 'cloudLit', 'cloudShadow', 'ambientSky', 'ambientGround']) {
      assert.equal(p[key].length, 3)
      for (const ch of p[key]) {
        assert.ok(Number.isFinite(ch) && ch >= 0 && ch <= 1.2, `${key} channel out of bounds: ${ch}`)
      }
    }
  }

  // Earth noon sky is blue (B > R), bright sun, zero stars
  assert.ok(noon.skyTop[2] > noon.skyTop[0])
  assert.ok(noon.sunIntensity > 0.9)
  assert.equal(noon.starVis, 0)

  // Golden hour warms horizon (R > B)
  assert.ok(golden.skyHorizon[0] > golden.skyHorizon[2])
  assert.ok(golden.goldenFactor > 0.9)

  // Night is dark with stars and moonlight
  assert.ok(night.skyTop[2] < 0.1)
  assert.equal(night.sunIntensity, 0)
  assert.ok(night.moonIntensity > 0.6)
  assert.equal(night.starVis, 1)

  // Storm weatherDim dims sun & sky coherently
  assert.ok(stormNoon.sunIntensity < noon.sunIntensity)
  assert.ok(stormNoon.cloudLit[0] < noon.cloudLit[0])

  // Alien sky horizon carries magenta/rose signature (R > G)
  assert.ok(alienNoon.skyHorizon[0] > alienNoon.skyHorizon[1])
})
