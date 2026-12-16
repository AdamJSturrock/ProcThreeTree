import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three/webgpu'
import {
  clamp,
  context,
  float,
  mix,
  positionGeometry,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
} from 'three/tsl'

import {
  SIERRA_ABSORPTION,
  SIERRA_BEAM_LOSS,
  SIERRA_DIFFUSE_LOSS,
  SIERRA_RETURN_FIT,
  SIERRA_LAKE_MODES,
  SIERRA_MAX_INDEX,
  SIERRA_RIPPLE_GAIN,
  SIERRA_CAUSTIC_MEAN,
  SIERRA_CLOCK_PERIOD,
  SIERRA_SOURCE_URL,
  WATER_F0,
  buildSierraSurfaceAtlasData,
  createSierraUniforms,
  createSierraWaterPasses,
  applySierraState,
  effectiveRippleWind,
  fixedFrequency,
  gravityCapillaryOmega,
  lakePhases,
  normalizeSierraSettings,
  parseSierraParams,
  refractedSun,
  refractedCosine,
  rotateLakeModes,
  shoalingIndex,
  sierraBedReturn,
  sierraCausticPatternJS,
  sierraDeepReflectance,
  sierraLakeSwellJS,
  sierraOpticalDepth,
  sierraTransmittance,
  updateSierraClock,
  waterFresnel,
  writeSierraParams,
} from '../examples/million-tree-forest/sierraWater.js'
import {
  heroBlendWeightTSL,
  softClampHeroCoordTSL,
} from '../examples/million-tree-forest/planetSurface.js'
import { evalRainRipplesTSL } from '../examples/million-tree-forest/weatherSystem.js'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const close = (a, b, eps, msg) =>
  assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} expected ${b}, got ${a}`)

test('Sierra optical coefficients match the reference lake optics exactly', () => {
  assert.deepEqual([...SIERRA_ABSORPTION], [0.298, 0.058, 0.044])
  assert.equal(SIERRA_BEAM_LOSS, 0.22)
  assert.equal(SIERRA_DIFFUSE_LOSS, 0.03)
  assert.deepEqual([...SIERRA_RETURN_FIT], [0.47459, 5.8254, 2.6168, 29.6214])
  assert.equal(Object.isFrozen(SIERRA_ABSORPTION), true)
  close(WATER_F0, 0.0204, 2e-4, 'air-water F0')
  assert.equal(SIERRA_SOURCE_URL, 'https://patch.gg/rehan/sierra-water')
})

test('Optical depth follows lakeOpticalDepth: absorption on both paths, beam on view, diffuse on drop', () => {
  const [r, g, b] = sierraOpticalDepth(2.0, 1.5, 1.2)
  close(r, 0.298 * 3.5 + 0.22 * 2.0 + 0.03 * 1.2, 1e-12)
  close(g, 0.058 * 3.5 + 0.22 * 2.0 + 0.03 * 1.2, 1e-12)
  close(b, 0.044 * 3.5 + 0.22 * 2.0 + 0.03 * 1.2, 1e-12)

  // Red is lost first, blue survives longest: shallow beds read teal-green.
  const t = sierraTransmittance(2, 2, 1.5)
  assert.ok(t[0] < t[1] && t[1] < t[2], `expected R < G < B transmittance, got ${t}`)
  assert.ok(t.every((x) => x > 0 && x < 1))

  // Depth-dependent clarity: transmittance falls monotonically with depth.
  let prev = [1, 1, 1]
  for (const d of [0.25, 0.5, 1, 2, 4, 8]) {
    const cur = sierraTransmittance(d, d, d)
    for (let i = 0; i < 3; i++) assert.ok(cur[i] < prev[i])
    prev = cur
  }
  // Clarity divides optical depth; turbidity scales only the beam loss.
  const clear = sierraOpticalDepth(1, 1, 1, 1.6)
  const ref = sierraOpticalDepth(1, 1, 1, 1)
  for (let i = 0; i < 3; i++) close(clear[i], ref[i] / 1.6, 1e-12)
  const silty = sierraOpticalDepth(1, 0, 0, 1, 2)
  close(silty[1] - sierraOpticalDepth(1, 0, 0, 1, 1)[1], 0.22, 1e-12)
})

test('refractedSun obeys Snell and keeps the cosine ratio', () => {
  const light = { x: 0.6, y: 0.48, z: 0.64 }
  const s = refractedSun(light)
  close(s.x, 0.6 / 1.333, 1e-12)
  close(s.z, 0.64 / 1.333, 1e-12)
  close(s.w, light.y / s.y, 1e-12)
  // sin(theta_air) = n sin(theta_water)
  close(Math.sqrt(1 - light.y * light.y), 1.333 * Math.sqrt(1 - s.y * s.y), 1e-9)
  // The refracted cosine never drops below the critical-angle cosine.
  close(refractedCosine(0), Math.sqrt(1 - 1 / 1.333 ** 2), 1e-12)
  close(refractedCosine(1), 1, 1e-12)
})

test('Bed return brightens shallow beds and fades with depth; Fresnel and deep colour are physical', () => {
  const shallow = sierraBedReturn(0.4)
  const deep = sierraBedReturn(12)
  for (let i = 0; i < 3; i++) {
    assert.ok(shallow[i] > 1 && shallow[i] < 1.2, `shallow gain ${shallow[i]}`)
    assert.ok(deep[i] >= 1 && deep[i] < shallow[i])
  }
  assert.deepEqual(sierraBedReturn(0), [1, 1, 1])

  close(waterFresnel(1), WATER_F0, 1e-12)
  close(waterFresnel(0), 1, 1e-12)
  assert.ok(waterFresnel(0.3) > waterFresnel(0.7))

  const rInf = sierraDeepReflectance()
  assert.ok(
    rInf[2] > rInf[1] && rInf[1] > rInf[0],
    `deep water should be blue > green > red, got ${rInf}`,
  )
  assert.ok(rInf[2] < 0.06 && rInf[0] > 0.001, 'clear-lake irradiance reflectance is a few percent')
  const murky = sierraDeepReflectance(0.4)
  assert.ok(murky[1] > rInf[1], 'lower clarity brightens and greens the deep colour')
})

test('Lake modes reproduce lake-swell.js with gravity-capillary dispersion and bounded phases', () => {
  const ref = [
    [0.96, -0.36, 0.01904, 0.35],
    [1.15, -0.09, 0.0168, 2.48],
    [0.81, 0.31, 0.0224, 3.11],
    [1.27, 0.55, 0.01344, 5.8],
  ]
  assert.equal(SIERRA_LAKE_MODES.length, 4)
  SIERRA_LAKE_MODES.forEach((m, i) => {
    assert.deepEqual([m.x, m.z, m.a, m.f], ref[i])
    close(m.k, Math.hypot(ref[i][0], ref[i][1]), 1e-12)
    // Capillary correction is < 0.1 % at these ~5 m wavelengths.
    close(m.omega, Math.sqrt(9.81 * m.k), Math.sqrt(9.81 * m.k) * 1e-3)
    close(m.omega, gravityCapillaryOmega(m.k), 1e-12)
  })
  // Incommensurate: no pair of periods has a small integer ratio.
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++) {
      const ratio = SIERRA_LAKE_MODES[i].omega / SIERRA_LAKE_MODES[j].omega
      assert.ok(Math.abs(ratio - Math.round(ratio)) > 0.02)
    }

  const p = lakePhases(1e6)
  for (const v of p) assert.ok(v >= 0 && v < Math.PI * 2)
  // Rotation keeps |k| and turns the fetch to the wind.
  const rot = rotateLakeModes({ x: 0, z: 1 })
  rot.forEach((m, i) => close(Math.hypot(m.kx, m.kz), SIERRA_LAKE_MODES[i].k, 1e-12))
  const meanDir = rot.reduce((acc, m) => [acc[0] + m.kx, acc[1] + m.kz], [0, 0])
  assert.ok(meanDir[1] > Math.abs(meanDir[0]), 'modes travel mostly along the wind')
})

test('Closed-form shoaling index tracks the Sierra fixed-frequency solver', () => {
  for (const h of [0.5, 0.8, 1.2, 2, 3, 5, 8, 15]) {
    const exact = fixedFrequency(h)
    const nExact = Math.min(exact.k / fixedFrequency(40).k, SIERRA_MAX_INDEX)
    // Residual of k tanh(kh) = k0
    close(exact.k * Math.tanh(exact.k * h), fixedFrequency(40).k, 1e-9, `dispersion residual at ${h} m`)
    const approx = shoalingIndex(h)
    assert.ok(Math.abs(approx.n - nExact) / nExact < 0.05, `index at ${h} m: ${approx.n} vs ${nExact}`)
    assert.ok(approx.n >= 1 && approx.n <= SIERRA_MAX_INDEX)
    assert.ok(approx.dn <= 0, 'index grows toward the shore')
  }
  // Deep water: no shoaling.
  const deep = shoalingIndex(40)
  close(deep.n, 1, 1e-6)
  close(deep.gain, 1, 1e-3)
  assert.throws(() => fixedFrequency(0), RangeError)
  // The waterline taper keeps the gain bounded as depth vanishes.
  assert.ok(shoalingIndex(0.01).gain < 1)
})

test('Lake swell slopes are the exact derivatives of its height, with shoreward refraction', () => {
  const windDir = { x: 0.6, z: -0.8 }
  const opts = { windDir, gradH: { x: 0, z: 0 } }
  const t = 37.25
  for (const [x, z] of [
    [12.5, -40.1],
    [-310, 822.4],
  ]) {
    const s = sierraLakeSwellJS(x, z, t, 30, opts)
    const e = 1e-4
    const dx =
      (sierraLakeSwellJS(x + e, z, t, 30, opts).h - sierraLakeSwellJS(x - e, z, t, 30, opts).h) / (2 * e)
    const dz =
      (sierraLakeSwellJS(x, z + e, t, 30, opts).h - sierraLakeSwellJS(x, z - e, t, 30, opts).h) / (2 * e)
    close(s.sx, dx, 1e-6, 'dh/dx')
    close(s.sz, dz, 1e-6, 'dh/dz')
    assert.ok(Math.abs(s.h) <= 0.0714 + 1e-9, 'height bounded by the summed Sierra amplitudes')
  }
  // In shoaling water a depth gradient adds a shoreward wavenumber component.
  const flat = sierraLakeSwellJS(3, 4, t, 1.0, { windDir, gradH: { x: 0, z: 0 } })
  const sloped = sierraLakeSwellJS(3, 4, t, 1.0, { windDir, gradH: { x: 0.12, z: 0 } })
  assert.notEqual(flat.sx, sloped.sx)
  close(flat.sz, sloped.sz, 1e-12)
})

test('Surface atlas port is deterministic, periodic-safe and calibrated', () => {
  const a = buildSierraSurfaceAtlasData()
  const b = buildSierraSurfaceAtlasData()
  assert.equal(a.length, 256 * 256 * 4)
  assert.deepEqual(a.subarray(0, 4096), b.subarray(0, 4096))
  let sr = 0
  let sg = 0
  let mr = 0
  let caustic = 0
  const n = 256 * 256
  for (let i = 0; i < n; i++) {
    const r = a[4 * i] / 255 - 0.5
    const g = a[4 * i + 1] / 255 - 0.5
    sr += r * r
    sg += g * g
    mr += r
  }
  const sigma = Math.sqrt((sr + sg) / (2 * n))
  close(mr / n, 0, 0.005, 'zero-mean slopes')
  // Wind ripple RMS slope at 100 % (two taps weighted .55/.45, mean gust .85).
  const rms = Math.SQRT2 * Math.hypot(0.55, 0.45) * sigma * 0.85 * SIERRA_RIPPLE_GAIN
  close(rms, 0.06, 0.006, 'wind ripple RMS slope')
  let seed = 7
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const samples = 200000
  for (let i = 0; i < samples; i++) {
    caustic += sierraCausticPatternJS(
      a[4 * Math.floor(rnd() * n) + 2] / 255,
      a[4 * Math.floor(rnd() * n) + 2] / 255,
    )
  }
  close(caustic / samples, SIERRA_CAUSTIC_MEAN, 0.01, 'caustic modulation preserves mean bed irradiance')
})

test('Settings default to Classic, clamp to the Sierra ranges and round-trip through the URL', () => {
  assert.deepEqual(parseSierraParams(new URLSearchParams('')), {
    style: 'classic',
    clarity: 1,
    ripple: 1,
    current: 1,
  })
  assert.deepEqual(
    parseSierraParams(
      new URLSearchParams('waterStyle=sierra&waterClarity=9&waterRipples=-1&waterCurrent=abc'),
    ),
    { style: 'sierra', clarity: 1.6, ripple: 0, current: 1 },
  )
  assert.equal(normalizeSierraSettings({ style: 'lava' }).style, 'classic')

  const params = new URLSearchParams('world=autumn&tod=sunset')
  writeSierraParams(params, { style: 'sierra', clarity: 0.75, ripple: 1.2, current: 1 })
  assert.equal(params.get('waterStyle'), 'sierra')
  assert.equal(params.get('waterClarity'), '0.75')
  assert.equal(params.get('waterRipples'), '1.2')
  assert.equal(params.has('waterCurrent'), false, 'defaults stay out of the URL')
  assert.deepEqual(parseSierraParams(params), {
    style: 'sierra',
    clarity: 0.75,
    ripple: 1.2,
    current: 1,
  })
  // Restoring Classic with default tuning restores the original URL.
  writeSierraParams(params, { style: 'classic', clarity: 1, ripple: 1, current: 1 })
  assert.equal(params.toString(), 'world=autumn&tod=sunset')

  assert.equal(effectiveRippleWind(1.2, true, 1.5), 1.2 * 1.5)
  assert.equal(effectiveRippleWind(1.2, false, 1.5), 0)
})

test('Sierra uniforms follow the showcase state and the clock stays bounded', () => {
  const u = createSierraUniforms({ clarity: 3, ripple: 2.4, current: 0.1 })
  assert.equal(u.sierraClarity.value, 1.6)
  assert.equal(u.sierraRipple.value, 2.4, 'effective ripple wind may exceed the slider range')
  assert.equal(u.sierraCurrent.value, 0.25)
  applySierraState(u, {
    sierraClarity: 0.8,
    sierraRipple: 1.4,
    sierraCurrent: 1.5,
    wind: true,
    windSpeed: 2,
  })
  close(u.sierraClarity.value, 0.8, 1e-12)
  close(u.sierraRipple.value, 2.8, 1e-12)
  close(u.sierraCurrent.value, 1.5, 1e-12)
  applySierraState(u, { sierraClarity: 1, sierraRipple: 1, sierraCurrent: 1, wind: false, windSpeed: 2 })
  assert.equal(u.sierraRipple.value, 0, 'turning the showcase wind off calms the water')

  updateSierraClock(u, 123456.75)
  close(u.sierraClock.value, 123456.75 % SIERRA_CLOCK_PERIOD, 1e-9)
  for (const k of ['x', 'y', 'z', 'w'])
    assert.ok(u.sierraLakePhase.value[k] >= 0 && u.sierraLakePhase.value[k] < Math.PI * 2)
})

function createMockWGSLRenderer() {
  return {
    backend: {
      isWebGPUBackend: true,
      hasFeature: () => false,
      getMaxAnisotropy: () => 1,
      compatibilityMode: false,
      capabilities: { getUniformBufferLimit: () => 65536 },
      utils: { getTextureSampleData: () => ({ primarySamples: 1 }) },
    },
    hasFeature: () => false,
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

// WGSL requires implicit-derivative texture samples in uniform control flow.
function samplesInsideBranches(wgsl) {
  const stack = []
  let inside = 0
  let total = 0
  for (const line of wgsl.split('\n')) {
    const opens = (line.match(/\{/g) || []).length
    const closes = (line.match(/\}/g) || []).length
    if (/textureSample\(/.test(line)) {
      total++
      if (stack.includes('cf')) inside++
    }
    for (let i = 0; i < closes; i++) stack.pop()
    for (let i = 0; i < opens; i++)
      stack.push(/\b(if|else|for|loop|while|switch)\b/.test(line) ? 'cf' : 'block')
  }
  return { inside, total }
}

test('Both Sierra passes compile to WGSL with standard blend factors and uniform-flow sampling', () => {
  const data = (type) => {
    const t = new T.DataTexture(
      type === T.HalfFloatType ? new Uint16Array(16) : new Uint8Array(16),
      2,
      2,
      T.RGBAFormat,
      type,
    )
    t.needsUpdate = true
    return t
  }
  const mapTex = data(T.HalfFloatType)
  const waterTex = data(T.HalfFloatType)
  const flowTex = data(T.UnsignedByteType)
  const reflectTex = data(T.HalfFloatType)
  const worldUv = (x, z) => vec2(x.div(7680).add(0.5), z.div(7680).add(0.5))
  const u = {
    ...createSierraUniforms({ clarity: 1.2, ripple: 0.9, current: 1.4 }),
    mtnScale: uniform(1),
    seaLevelOffset: uniform(0),
    waterDetailFade: uniform(1),
    camPos: uniform(new T.Vector3(0, 30, 0)),
    lightDir: uniform(new T.Vector3(0.35, 0.8, 0.25).normalize()),
    sunDir: uniform(new T.Vector3(0.35, 0.8, 0.25).normalize()),
    sunCol: uniform(new T.Color(3.1, 2.9, 2.6)),
    skyCol: uniform(new T.Color(1.2, 1.3, 1.45)),
    reflectProjView: uniform(new T.Matrix4()),
    reflectMix: uniform(1),
    time: uniform(12.5),
    rainAmount: uniform(0.3),
  }
  const geo = new T.PlaneGeometry(120, 120, 6, 6)
  geo.rotateX(-Math.PI / 2)
  const wp = positionGeometry
  const { mulMaterial, addMaterial } = createSierraWaterPasses({
    u,
    positionNode: wp,
    makeMask: () => varying(positionGeometry.xz).x.abs().lessThan(588),
    vWp: varying(wp),
    vBedY: varying(wp.y.sub(3)),
    vGerstN: varying(vec3(0, 1, 0)),
    vGerstFoam: varying(float(0)),
    sampleWorldMap: (x, z) => texture(mapTex, worldUv(x, z)).level(0),
    sampleWorldWater: (x, z) => texture(waterTex, worldUv(x, z)).level(0),
    sampleWorldFlow: (x, z) => texture(flowTex, worldUv(x, z)).level(0),
    heroBlendWeight: heroBlendWeightTSL,
    softClampHeroCoord: softClampHeroCoordTSL,
    cloudShadowAt: () => float(0.85),
    evalSkyReflect: (dir) => mix(vec3(0.62, 0.74, 0.86), vec3(0.22, 0.42, 0.8), clamp(dir.y, 0, 1)),
    applyAerial: (col, p, dist) => mix(col, vec3(0.6, 0.7, 0.82), clamp(dist.div(25000), 0, 0.8)),
    rainRipples: (x, z) => evalRainRipplesTSL(x, z, u.time, u.rainAmount),
    reflectTexture: reflectTex,
    windDir: { x: 0.6, z: -0.8 },
  })

  for (const k of ['CustomBlending', 'ZeroFactor', 'OneFactor', 'SrcColorFactor', 'OneMinusSrcAlphaFactor'])
    assert.equal(typeof T[k], 'number', `three/webgpu exports ${k}`)
  assert.equal(mulMaterial.blending, T.CustomBlending)
  assert.equal(mulMaterial.blendSrc, T.ZeroFactor)
  assert.equal(mulMaterial.blendDst, T.SrcColorFactor, 'multiply pass scales the bed per RGB channel')
  assert.equal(mulMaterial.blendDstAlpha, T.OneFactor)
  assert.equal(addMaterial.blendSrc, T.OneFactor)
  assert.equal(addMaterial.blendDst, T.OneMinusSrcAlphaFactor, 'surface pass is premultiplied over')
  for (const m of [mulMaterial, addMaterial]) {
    assert.equal(m.transparent, true)
    assert.equal(m.depthWrite, false)
    assert.equal(m.premultipliedAlpha, false)
    assert.ok(m.maskNode, 'clipmap mask carried over')
  }

  for (const material of [mulMaterial, addMaterial]) {
    const builder = new T.WGSLNodeBuilder(new T.Mesh(geo, material), createMockWGSLRenderer())
    builder.camera = new T.PerspectiveCamera()
    builder.build()
    const { vertexShader: vs, fragmentShader: fs } = builder
    assert.ok(vs.includes('@vertex') && fs.includes('@fragment'))
    assert.equal(
      /undefined|NaN/.test(vs + fs),
      false,
      `${material.name} WGSL must not contain undefined/NaN`,
    )
    assert.ok(fs.includes('exp('), 'spectral Beer-Lambert extinction')
    const { inside, total } = samplesInsideBranches(fs)
    assert.ok(total >= 2, `${material.name} samples the Sierra atlas`)
    assert.equal(inside, 0, `${material.name}: textureSample must stay in uniform control flow`)
  }
  geo.dispose()
  mulMaterial.dispose()
  addMaterial.dispose()
})

test('Showcase exposes the Sierra option, keeps Classic as default and ships the MIT notice', () => {
  const html = read('../examples/million-tree-forest/index.html')
  assert.match(html, /data-k="waterStyle" data-v="classic"[^>]*>Classic</)
  assert.match(html, /data-k="waterStyle"\s+data-v="sierra"[\s\S]*?>\s*Sierra\s*</)
  for (const p of ['sierraClarity', 'sierraRipple', 'sierraCurrent'])
    assert.match(html, new RegExp(`data-param="${p}"`))
  assert.match(html, /id="sierraSection"[^>]*hidden/, 'tuning appears only when Sierra is selected')
  assert.match(html, /href="https:\/\/patch\.gg\/rehan\/sierra-water"/)

  const main = read('../examples/million-tree-forest/main.js')
  assert.match(main, /from '\.\/sierraWater\.js'/)
  assert.match(main, /waterStyle: qSierra\.style/)
  assert.match(
    main,
    /sierraMeshes\.forEach\(\(m\) => \(m\.visible = false\)\)/,
    'hidden during the mirror pass',
  )
  assert.match(
    main,
    /state\.waterStyle === 'sierra' && u\.camSubmerged\.value < 0\.5/,
    'dive keeps the classic underside',
  )

  const src = read('../examples/million-tree-forest/sierraWater.js')
  const notice = read('../examples/million-tree-forest/SIERRA-WATER-NOTICE.md')
  const banner = src.slice(0, src.indexOf('*/'))
  assert.ok(banner.startsWith('/*!'), 'legal comment is preserved by esbuild bundles')
  const mit = notice.slice(
    notice.indexOf('MIT License'),
    notice.lastIndexOf('SOFTWARE.') + 'SOFTWARE.'.length,
  )
  assert.ok(mit.length > 1000)
  assert.ok(banner.includes(mit), 'source banner carries the same MIT text as the notice')
  assert.match(notice, /https:\/\/patch\.gg\/rehan\/sierra-water/)
  assert.match(notice, /## Modifications/)
})
