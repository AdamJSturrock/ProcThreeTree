import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { context, float, uniform, vec3 } from 'three/tsl'

import {
  WEATHER_MODES,
  WEATHER_PRESETS,
  WEATHER_BOX_SIZE,
  WEATHER_PARTICLE_COUNT,
  WEATHER_FADE_START_ALT_M,
  WEATHER_MAX_ALT_M,
  WEATHER_MIN_ACTIVE,
  WEATHER_FALL_SPEEDS,
  createWeatherUniforms,
  createWeatherState,
  stepWeatherState,
  evalRainRipplesTSL,
  applyWeatherToSurfaceTSL,
  createWeatherParticleSystem,
} from '../examples/million-tree-forest/weatherSystem.js'
import { evalEffectiveWindTSL } from '../examples/million-tree-forest/spatialWindAndAudio.js'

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

test('WEATHER_MODES and WEATHER_PRESETS match exact target parameters and are immutable', () => {
  assert.deepEqual(WEATHER_MODES, ['clear', 'rain', 'snow', 'leaves'])
  assert.equal(Object.isFrozen(WEATHER_MODES), true)
  assert.equal(Object.isFrozen(WEATHER_PRESETS), true)

  assert.deepEqual(WEATHER_PRESETS.clear, {
    rain: 0,
    snow: 0,
    leaves: 0,
    wetness: 0,
    snowAccum: 0,
    cloudBoost: 0,
    fogBoost: 0,
    lightDim: 1.0,
    windBoost: 1.0,
  })
  assert.deepEqual(WEATHER_PRESETS.rain, {
    rain: 1,
    snow: 0,
    leaves: 0,
    wetness: 0.92,
    snowAccum: 0,
    cloudBoost: 0.32,
    fogBoost: 0.45,
    lightDim: 0.62,
    windBoost: 1.55,
  })
  assert.deepEqual(WEATHER_PRESETS.snow, {
    rain: 0,
    snow: 1,
    leaves: 0,
    wetness: 0.15,
    snowAccum: 0.85,
    cloudBoost: 0.24,
    fogBoost: 0.35,
    lightDim: 0.78,
    windBoost: 1.25,
  })
  assert.deepEqual(WEATHER_PRESETS.leaves, {
    rain: 0,
    snow: 0,
    leaves: 1,
    wetness: 0.08,
    snowAccum: 0,
    cloudBoost: 0.08,
    fogBoost: 0.08,
    lightDim: 0.96,
    windBoost: 1.45,
  })

  for (const mode of WEATHER_MODES) {
    assert.equal(Object.isFrozen(WEATHER_PRESETS[mode]), true)
  }

  assert.deepEqual(WEATHER_BOX_SIZE, { x: 68.0, y: 36.0, z: 68.0 })
  assert.equal(WEATHER_PARTICLE_COUNT, 10000)
  assert.equal(WEATHER_MAX_ALT_M, 2200.0)
  assert.deepEqual(WEATHER_FALL_SPEEDS, { rain: 18.0, snow: 1.9, leaves: 1.4 })
})

test('createWeatherUniforms returns all 8 TSL uniform nodes with expected defaults', () => {
  const weatherU = createWeatherUniforms()
  const expectedKeys = [
    'rainAmount',
    'snowAmount',
    'leavesAmount',
    'wetness',
    'snowAccum',
    'weatherCloudBoost',
    'weatherFogBoost',
    'weatherLightDim',
  ]

  assert.deepEqual(Object.keys(weatherU), expectedKeys)
  for (const key of expectedKeys) {
    assert.equal(weatherU[key].isNode, true, `Expected ${key} to be a TSL node`)
    assert.equal(weatherU[key].isUniformNode, true, `Expected ${key} to be a UniformNode`)
  }

  assert.equal(weatherU.rainAmount.value, 0)
  assert.equal(weatherU.snowAmount.value, 0)
  assert.equal(weatherU.leavesAmount.value, 0)
  assert.equal(weatherU.wetness.value, 0)
  assert.equal(weatherU.snowAccum.value, 0)
  assert.equal(weatherU.weatherCloudBoost.value, 0)
  assert.equal(weatherU.weatherFogBoost.value, 0)
  assert.equal(weatherU.weatherLightDim.value, 1.0)

  const snowU = createWeatherUniforms('snow')
  assert.equal(snowU.snowAmount.value, 1)
  assert.equal(snowU.snowAccum.value, 0.85)
  assert.equal(snowU.weatherLightDim.value, 0.78)
})

test('stepWeatherState smoothly exponentially converges across all modes and syncs uniforms', () => {
  const weatherU = createWeatherUniforms()
  const stateObj = createWeatherState('clear', weatherU)

  // Step 1 frame toward rain: values move monotonically without overshooting
  stepWeatherState(stateObj, 'rain', 0.25)
  assert.equal(stateObj.mode, 'rain')
  assert.ok(stateObj.rain > 0 && stateObj.rain < 1, `Expected partial rain progress, got ${stateObj.rain}`)
  assert.ok(stateObj.wetness > 0 && stateObj.wetness < 0.92)
  assert.ok(
    stateObj.wetness / 0.92 < stateObj.rain,
    'Surface wetness should build more gradually than airborne rain',
  )
  assert.equal(weatherU.rainAmount.value, stateObj.rain)
  assert.equal(weatherU.wetness.value, stateObj.wetness)
  assert.equal(weatherU.weatherCloudBoost.value, stateObj.cloudBoost)
  assert.equal(weatherU.weatherFogBoost.value, stateObj.fogBoost)
  assert.equal(weatherU.weatherLightDim.value, stateObj.lightDim)

  // Converge fully across rain -> snow -> leaves -> clear
  for (const mode of ['rain', 'snow', 'leaves', 'clear']) {
    for (let i = 0; i < 600; i++) {
      stepWeatherState(stateObj, mode, 0.1)
    }
    const target = WEATHER_PRESETS[mode]
    assert.equal(stateObj.mode, mode)
    assert.ok(Math.abs(stateObj.rain - target.rain) < 1e-4, `${mode}: rain mismatch`)
    assert.ok(Math.abs(stateObj.snow - target.snow) < 1e-4, `${mode}: snow mismatch`)
    assert.ok(Math.abs(stateObj.leaves - target.leaves) < 1e-4, `${mode}: leaves mismatch`)
    assert.ok(Math.abs(stateObj.wetness - target.wetness) < 1e-4, `${mode}: wetness mismatch`)
    assert.ok(Math.abs(stateObj.snowAccum - target.snowAccum) < 1e-4, `${mode}: snowAccum mismatch`)
    assert.ok(Math.abs(stateObj.cloudBoost - target.cloudBoost) < 1e-4, `${mode}: cloudBoost mismatch`)
    assert.ok(Math.abs(stateObj.fogBoost - target.fogBoost) < 1e-4, `${mode}: fogBoost mismatch`)
    assert.ok(Math.abs(stateObj.lightDim - target.lightDim) < 1e-4, `${mode}: lightDim mismatch`)
    assert.ok(Math.abs(stateObj.windBoost - target.windBoost) < 1e-4, `${mode}: windBoost mismatch`)

    assert.equal(weatherU.rainAmount.value, stateObj.rain)
    assert.equal(weatherU.snowAmount.value, stateObj.snow)
    assert.equal(weatherU.leavesAmount.value, stateObj.leaves)
    assert.equal(weatherU.wetness.value, stateObj.wetness)
    assert.equal(weatherU.snowAccum.value, stateObj.snowAccum)
    assert.equal(weatherU.weatherCloudBoost.value, stateObj.cloudBoost)
    assert.equal(weatherU.weatherFogBoost.value, stateObj.fogBoost)
    assert.equal(weatherU.weatherLightDim.value, stateObj.lightDim)
  }

  // Handles dt=0, negative/NaN dt, unknown mode fallback, and plain stateObj cleanly
  const plain = {}
  const plainU = createWeatherUniforms()
  stepWeatherState(plain, 'unknown-mode', NaN, plainU)
  assert.equal(plain.mode, 'clear')
  assert.equal(plain.lightDim, 1.0)
  assert.equal(plainU.weatherLightDim.value, 1.0)
  stepWeatherState(plain, 'leaves', -5, plainU)
  assert.equal(plain.leaves, 0)
  stepWeatherState(plain, 'leaves', 1.0, plainU)
  assert.ok(plain.leaves > 0.3 && plain.leaves < 0.7)
  assert.equal(plainU.leavesAmount.value, plain.leaves)
})

test('evalRainRipplesTSL and applyWeatherToSurfaceTSL build valid zero-texture WGSL TSL graphs', () => {
  const uTime = uniform(4.2)
  const weatherU = createWeatherUniforms('rain')

  const rippleNode = evalRainRipplesTSL(float(18.5), float(-42.1), uTime, weatherU.rainAmount)
  assert.equal(rippleNode.isNode, true)

  const rippleDryNode = evalRainRipplesTSL(18.5, -42.1, 4.2, 0.0)
  assert.equal(rippleDryNode.isNode, true)

  const surf = applyWeatherToSurfaceTSL(
    vec3(0.24, 0.31, 0.14),
    float(0.88),
    float(64.0),
    weatherU.wetness,
    weatherU.snowAccum,
    float(0.45),
  )
  assert.equal(surf.albedo.isNode, true)
  assert.equal(surf.roughnessBoost.isNode, true)
  assert.equal(surf.snowMask.isNode, true)

  // Verify full Three.js r187 WGSL shader compilation with zero texture fetches
  const mat = new T.MeshBasicNodeMaterial({ fog: false })
  mat.colorNode = surf.albedo.add(vec3(rippleNode.x, rippleNode.y, surf.roughnessBoost.add(surf.snowMask)))
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), mat)
  const builder = new T.WGSLNodeBuilder(mesh, createMockWGSLRenderer())
  builder.camera = new T.PerspectiveCamera()
  builder.build()

  assert.ok(builder.vertexShader.includes('@vertex'))
  assert.ok(builder.fragmentShader.includes('@fragment'))
  assert.equal(/undefined|NaN/.test(builder.fragmentShader), false)
  assert.equal(builder.fragmentShader.includes('textureSample'), false)
  assert.equal(builder.fragmentShader.includes('pow('), false)

  mesh.geometry.dispose()
  mat.dispose()
})

test('createWeatherParticleSystem constructs GPU-instanced WebGPU mesh, compiles WGSL, and gates visibility', () => {
  const u = {
    camPos: uniform(new T.Vector3(120, 42, -85)),
    time: uniform(12.5),
    windStrength: uniform(0.65),
  }
  const weatherU = createWeatherUniforms('clear')

  const ps = createWeatherParticleSystem({
    u,
    weatherU,
    evalWindTSL: evalEffectiveWindTSL,
  })

  assert.equal(ps.mesh.isInstancedMesh, true)
  assert.equal(ps.mesh.count, WEATHER_PARTICLE_COUNT)
  assert.equal(ps.mesh.frustumCulled, false)
  assert.equal(ps.material.isNodeMaterial, true)
  assert.equal(ps.material.transparent, true)
  assert.equal(ps.material.depthWrite, false)
  assert.equal(ps.material.side, T.DoubleSide)
  assert.equal(ps.material.fog, false)
  assert.ok(ps.material.positionNode)
  assert.ok(ps.material.colorNode)
  assert.ok(ps.material.opacityNode)

  // Clear weather (rain + snow + leaves == 0 < 0.01) stays hidden
  assert.equal(ps.update(42), false)
  assert.equal(ps.mesh.visible, false)

  // Below activation threshold (< 0.01) stays hidden
  weatherU.rainAmount.value = WEATHER_MIN_ACTIVE * 0.5
  assert.equal(ps.update(42), false)
  assert.equal(ps.mesh.visible, false)

  // Active rain at ground level is visible with full altitude fade
  weatherU.rainAmount.value = 1.0
  assert.equal(ps.update(42), true)
  assert.equal(ps.mesh.visible, true)
  assert.equal(ps.uAltFade.value, 1.0)

  // Mid-fade altitude between 1,650 m and 2,200 m smoothly attenuates uAltFade
  const midAlt = (WEATHER_FADE_START_ALT_M + WEATHER_MAX_ALT_M) * 0.5
  assert.equal(ps.update(midAlt), true)
  assert.equal(ps.mesh.visible, true)
  assert.ok(ps.uAltFade.value > 0.2 && ps.uAltFade.value < 0.8)

  // Above 2,200 m (clouds/stratosphere/orbit) cleanly hides the instanced mesh
  assert.equal(ps.update(WEATHER_MAX_ALT_M + 1), false)
  assert.equal(ps.mesh.visible, false)
  assert.equal(ps.uAltFade.value, 0.0)
  assert.equal(ps.update(420000), false)
  assert.equal(ps.mesh.visible, false)

  // Switching to snow or leaves re-enables at ground altitude
  weatherU.rainAmount.value = 0.0
  weatherU.snowAmount.value = 1.0
  assert.equal(ps.update(120), true)
  assert.equal(ps.mesh.visible, true)

  weatherU.snowAmount.value = 0.0
  weatherU.leavesAmount.value = 1.0
  assert.equal(ps.update(15), true)
  assert.equal(ps.mesh.visible, true)

  // Verify full Three.js r187 WGSL vertex + fragment compilation with toroidal fract wrapping
  const builder = new T.WGSLNodeBuilder(ps.mesh, createMockWGSLRenderer())
  builder.camera = new T.PerspectiveCamera()
  builder.build()
  assert.ok(builder.vertexShader.includes('@vertex'))
  assert.ok(builder.vertexShader.includes('instance_index'))
  assert.ok(builder.vertexShader.includes('fract('))
  assert.ok(builder.fragmentShader.includes('@fragment'))
  assert.equal(/undefined|NaN/.test(builder.vertexShader), false)
  assert.equal(/undefined|NaN/.test(builder.fragmentShader), false)
  assert.equal(builder.vertexShader.includes('textureSample'), false)
  assert.equal(builder.fragmentShader.includes('textureSample'), false)
  assert.equal(builder.fragmentShader.includes('pow('), false)

  ps.dispose()

  // Also constructs cleanly without optional evalWindTSL or windStrength
  const psFallback = createWeatherParticleSystem({
    u: { camPos: uniform(new T.Vector3()), time: uniform(0) },
    weatherU: createWeatherUniforms('leaves'),
  })
  assert.equal(psFallback.mesh.isInstancedMesh, true)
  assert.equal(psFallback.update(10), true)
  psFallback.dispose()

  // Invalid inputs throw clear TypeErrors
  assert.throws(() => createWeatherParticleSystem({}), TypeError)
  assert.throws(() => createWeatherParticleSystem({ u }), TypeError)
})
