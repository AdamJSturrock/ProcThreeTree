import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three/webgpu'
import { uniform, vec3, float, normalize, positionGeometry, texture } from 'three/tsl'
import { buildWorldTerrain, MAP_HALF, SEA_LEVEL } from '../examples/million-tree-forest/worldGen.js'
import {
  R_PLANET,
  HERO_INNER_RADIUS,
  HERO_OUTER_RADIUS,
  MACRO_ELEV_MIN,
  MACRO_ELEV_MAX,
  normalToTangentJS,
  tangentToNormalJS,
  worldToNormalJS,
  evalPlanetWorldPosJS,
  evalSphereTangentFrameJS,
  heroBlendWeightJS,
  softClampHeroCoordJS,
  valueNoise3DJS,
  fbm3DJS,
  ridged3DJS,
  evalMacroElevationJS,
  evalPlanetElevationJS,
  evalPlanetSurfaceSampleJS,
  evalPlanetSurfaceNormalJS,
  valueNoise3DTSL,
  fbm3DTSL,
  ridged3DTSL,
  evalMacroElevationTSL,
  evalPlanetElevationTSL,
  evalPlanetWorldPosTSL,
  evalPlanetSurfaceNormalTSL,
  createPlanetSurfaceShaderTSL,
} from '../examples/million-tree-forest/planetSurface.js'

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

// Smooth analytical Hero terrain model matching worldGen.js geography (coast at z ~ +680 m)
function smoothHeroHeightFn(wx, wz) {
  const coastZ = 680.0 + Math.sin(wx / 950.0) * 180.0 + Math.cos(wx / 410.0) * 65.0
  const s = coastZ - wz
  const baseProfile = (40.0 * s) / Math.sqrt(520.0 * 520.0 + s * s)
  const inland = Math.max(0.0, s)
  const northRise = Math.min(1.0, inland / 3600.0)
  const hills = (Math.sin(wx / 620.0) * Math.cos(wz / 580.0) * 0.5 + 0.5) * 165.0 * northRise
  return baseProfile + northRise * 95.0 + hills
}

test('north-pole stereographic tangent mapping matches (wx, wz) within < 1 mm at 3,840 m and is smooth/invertible', () => {
  // 1. Check accuracy at r = MAP_HALF = 3,840 m across all azimuths
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180.0
    const wx = Math.cos(rad) * MAP_HALF
    const wz = Math.sin(rad) * MAP_HALF

    // Exact sphere surface point at horizontal (wx, wz)
    const wyExact = Math.sqrt(R_PLANET * R_PLANET - MAP_HALF * MAP_HALF) - R_PLANET
    const nExact = worldToNormalJS(wx, wyExact, wz)
    const tExact = normalToTangentJS(nExact)
    const errExact = Math.hypot(tExact.tx - wx, tExact.tz - wz)
    assert.ok(errExact < 0.001, `expected < 1 mm error at 3,840 m (exact sphere), got ${errExact} m`)

    // Parabolic curved clipmap point wy = -r^2 / (2 * R_PLANET)
    const wyParabolic = -(MAP_HALF * MAP_HALF) / (2.0 * R_PLANET)
    const nPara = worldToNormalJS(wx, wyParabolic, wz)
    const tPara = normalToTangentJS(nPara)
    const errPara = Math.hypot(tPara.tx - wx, tPara.tz - wz)
    assert.ok(errPara < 0.001, `expected < 1 mm error at 3,840 m (parabolic drop), got ${errPara} m`)
  }

  // 2. Check < 0.04 m error at r = 15,000 m
  {
    const r15 = 15000.0
    const wx = r15 * 0.6
    const wz = r15 * 0.8
    const wy = Math.sqrt(R_PLANET * R_PLANET - r15 * r15) - R_PLANET
    const { tx, tz } = normalToTangentJS(worldToNormalJS(wx, wy, wz))
    const err15 = Math.hypot(tx - wx, tz - wz)
    assert.ok(err15 < 0.04, `expected < 0.04 m error at 15 km, got ${err15} m`)
  }

  // 3. Exact invertibility & C1 smoothness across the entire northern hemisphere (0 m -> 6,371 km)
  const testRadii = [0.0, 1.7, 250.0, 3840.0, 15000.0, 120000.0, 1500000.0, R_PLANET]
  for (const r of testRadii) {
    for (let deg = 0; deg < 360; deg += 45) {
      const a = (deg * Math.PI) / 180.0
      const txIn = Math.cos(a) * r
      const tzIn = Math.sin(a) * r
      const n = tangentToNormalJS(txIn, tzIn)
      const nLen = Math.hypot(n.x, n.y, n.z)
      assert.ok(Math.abs(nLen - 1.0) < 1e-12, 'tangentToNormalJS must return unit normal')
      assert.ok(n.y >= -1e-12, 'northern hemisphere radii <= 2*R_PLANET must stay in ny >= 0')

      const back = normalToTangentJS(n)
      const roundtripErr = Math.hypot(back.tx - txIn, back.tz - tzIn)
      assert.ok(roundtripErr < 1e-6, `roundtrip error ${roundtripErr} m at r=${r}`)
    }
  }

  // 4. Cancellation-free displaced world pos & singularity-free tangent frame at North Pole
  const poleFrame = evalSphereTangentFrameJS(0, 1, 0)
  assert.ok(Math.hypot(poleFrame.east.x - 1, poleFrame.east.y, poleFrame.east.z) < 1e-12)
  assert.ok(Math.hypot(poleFrame.south.x, poleFrame.south.y, poleFrame.south.z - 1) < 1e-12)
  const walkPos = evalPlanetWorldPosJS(tangentToNormalJS(12.5, -24.0), 38.42)
  assert.ok(Math.abs(walkPos.y - 38.42) < 0.001)
})

test('evalPlanetElevationJS matches heroHeightFn 100% inside r < 3,350 m and transitions C1-smoothly across 3,350..9,800 m', () => {
  const seed = 4281
  const rnd = mulberry32(9001)

  // 1. 100% exact match with heroHeightFn inside r < 3,350 m
  for (let i = 0; i < 400; i++) {
    const r = Math.sqrt(rnd()) * (HERO_INNER_RADIUS - 0.5)
    const ang = rnd() * Math.PI * 2.0
    const tx = Math.cos(ang) * r
    const tz = Math.sin(ang) * r
    const n = tangentToNormalJS(tx, tz)
    const expected = smoothHeroHeightFn(tx, tz)
    const actual = evalPlanetElevationJS(n, smoothHeroHeightFn, seed)
    assert.ok(
      Math.abs(actual - expected) < 1e-9,
      `mismatch inside Hero radius at r=${r.toFixed(1)}: got ${actual}, expected ${expected}`,
    )
  }

  // Verify heroBlendWeightJS boundary values and softClampHeroCoordJS identity
  assert.equal(heroBlendWeightJS(0), 1.0)
  assert.equal(heroBlendWeightJS(HERO_INNER_RADIUS), 1.0)
  assert.equal(heroBlendWeightJS(HERO_OUTER_RADIUS), 0.0)
  assert.equal(heroBlendWeightJS(25000), 0.0)
  assert.equal(softClampHeroCoordJS(3350), 3350)
  assert.ok(Math.abs(softClampHeroCoordJS(20000)) < MAP_HALF)

  // 2. Continuous C1 elevation across Hero transition and regional bridge up to r = 9,800 m (step delta < 1.5 m per 10 m)
  let maxStepDelta = 0.0
  for (let deg = 0; deg < 360; deg += 10) {
    const ang = (deg * Math.PI) / 180.0
    const ca = Math.cos(ang)
    const sa = Math.sin(ang)
    const rStart = HERO_INNER_RADIUS - 50.0
    const rEnd = 9800.0
    let prevH = evalPlanetElevationJS(tangentToNormalJS(ca * rStart, sa * rStart), smoothHeroHeightFn, seed)
    for (let r = rStart + 10.0; r <= rEnd; r += 10.0) {
      const h = evalPlanetElevationJS(tangentToNormalJS(ca * r, sa * r), smoothHeroHeightFn, seed)
      const delta = Math.abs(h - prevH)
      if (delta > maxStepDelta) maxStepDelta = delta
      assert.ok(
        delta < 1.5,
        `step delta ${delta.toFixed(3)} m >= 1.5 m per 10 m at deg=${deg}, r=${r} m`,
      )
      prevH = h
    }
  }
  assert.ok(maxStepDelta > 0.01 && maxStepDelta < 1.5)

  // 2b. Regional cordillera north of Hero Valley rises into majestic 1,600-2,800 m snow-capped alpine peaks
  let maxCordillera = -Infinity
  for (let tx = -18000; tx <= 18000; tx += 1000) {
    for (let tz = -26000; tz <= -10000; tz += 1000) {
      const e = evalMacroElevationJS(tangentToNormalJS(tx, tz), seed)
      if (e > maxCordillera) maxCordillera = e
    }
  }
  assert.ok(
    maxCordillera >= 1600.0 && maxCordillera <= 3200.0,
    `expected regional cordillera peaks in [1600, 3200] m north of Hero Valley, got ${maxCordillera.toFixed(1)} m`,
  )

  // 3. Preserves ocean (elev < 0) south of z = +1,200 m and land (elev > 0) north of z = -500 m across regional bridge
  for (let tx = -12000; tx <= 12000; tx += 400) {
    for (let tz = -12000; tz <= 12000; tz += 400) {
      const r = Math.hypot(tx, tz)
      if (r < HERO_INNER_RADIUS || r > 14000) continue
      const n = tangentToNormalJS(tx, tz)
      const elev = evalPlanetElevationJS(n, smoothHeroHeightFn, seed)
      if (tz > 1200) {
        assert.ok(
          elev < 0.0,
          `expected ocean (elev < 0) south of z=+1200 m at (${tx}, ${tz}), got ${elev.toFixed(2)} m`,
        )
      } else if (tz < -500) {
        assert.ok(
          elev > 0.0,
          `expected land (elev > 0) north of z=-500 m at (${tx}, ${tz}), got ${elev.toFixed(2)} m`,
        )
      }
    }
  }
})

test('evalPlanetElevationJS integrates seamlessly with real hydraulic-eroded buildWorldTerrain', () => {
  const terrain = buildWorldTerrain(4281)
  try {
    // 100% match inside r < 3,350 m
    for (const [tx, tz] of [
      [0, 0],
      [-420, -310],
      [1200, 1650],
      [-1600, -1400],
      [1700, 1700],
    ]) {
      const n = tangentToNormalJS(tx, tz)
      const expected = terrain.sampleJS(tx, tz).height
      const sample = evalPlanetSurfaceSampleJS(n, terrain)
      assert.ok(Math.abs(sample.elev - expected) < 1e-9)
      assert.equal(sample.wHero, 1.0)
    }

    // Preserves southern ocean (z > +1200 m) and northern massif land (z < -500 m) across 3.35..12 km bridge
    for (let tx = -10000; tx <= 10000; tx += 500) {
      for (let tz = -10000; tz <= 10000; tz += 500) {
        const r = Math.hypot(tx, tz)
        if (r < HERO_INNER_RADIUS || r > 12000) continue
        const elev = evalPlanetElevationJS(tangentToNormalJS(tx, tz), terrain)
        if (tz > 1200) {
          assert.ok(elev < 0.0, `real terrain bridge ocean check failed at (${tx}, ${tz}): ${elev}`)
        } else if (tz < -500) {
          assert.ok(elev > 0.0, `real terrain bridge land check failed at (${tx}, ${tz}): ${elev}`)
        }
      }
    }

    const nSurf = evalPlanetSurfaceNormalJS(tangentToNormalJS(0, 0), terrain)
    assert.ok(nSurf.y > 0.85 && Math.abs(Math.hypot(nSurf.x, nSurf.y, nSurf.z) - 1.0) < 1e-9)
  } finally {
    terrain.dispose()
  }
})

test('global planet elevation stays strictly within Earth-scale [-5,800 m, +6,800 m] with dramatic >2,500 m alpine peaks', () => {
  assert.equal(MACRO_ELEV_MIN, -5800.0)
  assert.equal(MACRO_ELEV_MAX, 6800.0)

  const rnd = mulberry32(20261214)
  const seed = 4281
  let minElev = Infinity
  let maxElev = -Infinity
  let highPeakCount = 0

  for (let i = 0; i < 10000; i++) {
    // Uniform random point on unit sphere S^2
    const u = rnd() * 2.0 - 1.0
    const phi = rnd() * Math.PI * 2.0
    const s = Math.sqrt(Math.max(0.0, 1.0 - u * u))
    const nx = s * Math.cos(phi)
    const ny = u
    const nz = s * Math.sin(phi)

    const elev = evalPlanetElevationJS([nx, ny, nz], smoothHeroHeightFn, seed)
    assert.ok(Number.isFinite(elev), `non-finite elevation at point ${i}`)
    if (elev < minElev) minElev = elev
    if (elev > maxElev) maxElev = elev
    if (elev > 2500.0) highPeakCount++

    assert.ok(
      elev >= MACRO_ELEV_MIN && elev <= MACRO_ELEV_MAX,
      `elevation ${elev.toFixed(2)} m out of [${MACRO_ELEV_MIN}, ${MACRO_ELEV_MAX}] bounds at (${nx.toFixed(3)}, ${ny.toFixed(3)}, ${nz.toFixed(3)})`,
    )
  }

  // Ensure deep Earth-scale abyssal ocean basins and dramatic continental alpine ranges (> 2,500 m) actually exist
  assert.ok(minElev < -3600.0, `expected deep ocean abyss < -3600 m, got minElev=${minElev.toFixed(1)} m`)
  assert.ok(maxElev > 2500.0, `expected dramatic alpine peaks > +2500 m, got maxElev=${maxElev.toFixed(1)} m`)
  assert.ok(highPeakCount >= 20, `expected substantial >2500 m mountain belts, got only ${highPeakCount} samples`)
})

test('5,000 Fibonacci-sphere samples have realistic continent/ocean coverage (22%..48% land) and seed determinism', () => {
  const N = 5000
  const goldenAngle = Math.PI * (3.0 - Math.sqrt(5.0))
  const points = new Array(N)
  for (let i = 0; i < N; i++) {
    const ny = 1.0 - (i / (N - 1)) * 2.0
    const rad = Math.sqrt(Math.max(0.0, 1.0 - ny * ny))
    const th = goldenAngle * i
    points[i] = [Math.cos(th) * rad, ny, Math.sin(th) * rad]
  }

  for (const seed of [4281, 101, 2026, 7777]) {
    let landCount = 0
    for (let i = 0; i < N; i++) {
      const elev = evalMacroElevationJS(points[i], seed)
      if (elev > SEA_LEVEL) landCount++
    }
    const landFrac = landCount / N
    const oceanFrac = 1.0 - landFrac
    assert.ok(
      landFrac >= 0.22 && landFrac <= 0.48,
      `seed ${seed}: land fraction ${(landFrac * 100).toFixed(1)}% outside [22%, 48%]`,
    )
    assert.ok(
      oceanFrac >= 0.52 && oceanFrac <= 0.78,
      `seed ${seed}: ocean fraction ${(oceanFrac * 100).toFixed(1)}% outside [52%, 78%]`,
    )
  }

  // Determinism per seed + variation across seeds + float32 vs float64 parity (< 0.05 m)
  let diffSeedsCount = 0
  for (let i = 0; i < 200; i += 1) {
    const p = points[i * 25]
    const a1 = evalMacroElevationJS(p, 4281)
    const a2 = evalMacroElevationJS(p, 4281)
    const b1 = evalMacroElevationJS(p, 9137)
    assert.equal(a1, a2, 'evalMacroElevationJS must be 100% deterministic for identical seed')
    if (Math.abs(a1 - b1) > 5.0) diffSeedsCount++

    // Float32 quantized normal (matching GPU WGSL f32 varying precision) agrees within < 0.05 m
    const fx = Math.fround(p[0])
    const fy = Math.fround(p[1])
    const fz = Math.fround(p[2])
    const fLen = Math.fround(Math.hypot(fx, fy, fz))
    const aF32 = evalMacroElevationJS([Math.fround(fx / fLen), Math.fround(fy / fLen), Math.fround(fz / fLen)], 4281)
    assert.ok(
      Math.abs(a1 - aF32) < 0.05,
      `f32 vs f64 macro elevation drift ${Math.abs(a1 - aF32)} m >= 0.05 m at sample ${i}`,
    )
  }
  assert.ok(diffSeedsCount > 150, 'distinct seeds should produce distinct global continental layouts')

  // Verify 3D noise bounds
  for (let i = 0; i < 100; i++) {
    const p = points[i * 50]
    const vn = valueNoise3DJS(p[0] * 17.3, p[1] * 17.3, p[2] * 17.3, 4281)
    const fb = fbm3DJS(p, 4281, 5)
    const rg = ridged3DJS(p, 4281, 4)
    assert.ok(vn >= 0.0 && vn <= 1.0)
    assert.ok(fb >= -1.0 && fb <= 1.0)
    assert.ok(rg >= 0.0 && rg <= 1.0)
  }
})

test('TSL elevation, normal, and unified planet surface shader builders construct valid NodeMaterial graphs', () => {
  const nNode = normalize(positionGeometry)
  const uSeed = uniform(4281)

  assert.equal(valueNoise3DTSL(nNode.mul(8.0), uSeed).isNode, true)
  assert.equal(fbm3DTSL(nNode.mul(4.0), uSeed, 5).isNode, true)
  assert.equal(ridged3DTSL(nNode.mul(4.0), uSeed, 4).isNode, true)
  assert.equal(evalMacroElevationTSL(nNode, uSeed).isNode, true)
  assert.equal(evalPlanetElevationTSL(nNode, null, uSeed).isNode, true)
  assert.equal(evalPlanetWorldPosTSL(nNode, float(42.0)).isNode, true)
  assert.equal(evalPlanetSurfaceNormalTSL(nNode, { uSeed }).isNode, true)

  const dummyTex = new T.DataTexture(new Uint8Array(16), 2, 2)
  const groundMaps = { albedo: dummyTex, normal: dummyTex, orm: dummyTex }
  const u = {
    seed: uSeed,
    time: uniform(0),
    camPos: uniform(new T.Vector3(0, 120, 40)),
    waterEnabled: uniform(1),
    cloudsEnabled: uniform(1),
    shadowsEnabled: uniform(1),
    spaceFactor: uniform(0),
    reflectClipY: uniform(-99999),
    fogDensity: uniform(0.00016),
    fogCol: uniform(new T.Color(0xa9c3db)),
    canopyAvgCol: uniform(new T.Vector3(0.08, 0.16, 0.05)),
    rockCol: uniform(new T.Vector3(0.22, 0.24, 0.27)),
    peakCol: uniform(new T.Vector3(0.84, 0.88, 0.94)),
    peakStart: uniform(222),
    sandCol: uniform(new T.Vector3(0.5, 0.45, 0.35)),
    oceanDeepCol: uniform(new T.Color(0x071d2c)),
    oceanShallowCol: uniform(new T.Color(0x165e68)),
    lakeDeepCol: uniform(new T.Color(0x082330)),
    lakeShallowCol: uniform(new T.Color(0x1b6668)),
    riverCol: uniform(new T.Color(0x0f3b46)),
    waterSSSCol: uniform(new T.Color(0x1aa89c)),
    sunDir: uniform(new T.Vector3(-0.55, 0.58, 0.6).normalize()),
    moonDir: uniform(new T.Vector3(0.55, -0.58, -0.6).normalize()),
    lightDir: uniform(new T.Vector3(-0.55, 0.58, 0.6).normalize()),
    camSubmerged: uniform(0),
    camAlt: uniform(120),
    waterDetailFade: uniform(1),
    sunCol: uniform(new T.Color(0xfff0d4)),
    skyCol: uniform(new T.Color(0xd5eaff)),
    groundCol: uniform(new T.Color(0x475234)),
    bounceCol: uniform(new T.Color(0x5a6e32)),
    skyTopCol: uniform(new T.Color(0x4f7db8)),
    skyHorCol: uniform(new T.Color(0xb6cde3)),
    sunGlowCol: uniform(new T.Color(0xfff0d4)),
  }

  const surfaceShader = createPlanetSurfaceShaderTSL({
    u,
    meadowGround: groundMaps,
    forestGround: groundMaps,
    sampleWorldMap: (x, z) => texture(dummyTex, vec3(x, z, 0).xy).level(0),
    sampleWorldFlow: (x, z) => texture(dummyTex, vec3(x, z, 0).xy).level(0),
    clearingMaskTSL: () => float(0.2),
    cloudShadowAt: (x, z) => texture(dummyTex, vec3(x, z, 0).xy).r,
    sampleTreeShadow: () => float(1.0),
    evalSkyReflect: () => vec3(0.4, 0.6, 0.85),
    applyAtmosphereTSL: (col) => col,
  })

  assert.equal(typeof surfaceShader, 'function')
  const shadedNode = surfaceShader(nNode, vec3(0, 38, 0))
  assert.equal(shadedNode.isNode, true)

  const mat = surfaceShader.createMaterial()
  assert.equal(mat.isNodeMaterial, true)
  assert.ok(mat.positionNode)
  assert.ok(mat.colorNode)
  assert.ok(mat.maskNode)

  // Compile TSL AST all the way to WGSL vertex & fragment shaders via Three's WGSLNodeBuilder (pure CPU, zero GPU!)
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const prevWin = globalThis.window
  const prevDoc = globalThis.document
  try {
    Object.defineProperty(globalThis, 'navigator', { value: { gpu: {} }, configurable: true })
    globalThis.window = { devicePixelRatio: 1, addEventListener: () => {} }
    globalThis.document = { createElementNS: () => ({ style: {}, getContext: () => ({}) }) }

    const mesh = new T.Mesh(new T.SphereGeometry(1, 8, 6), mat)
    const renderer = new T.WebGPURenderer()
    renderer.hasFeature = () => true
    renderer._bindings = { getSharedBindGroup: (bg) => bg }
    const builder = renderer.backend.createNodeBuilder(mesh, renderer)
    builder.scene = new T.Scene()
    builder.camera = new T.PerspectiveCamera()
    builder.build()

    assert.ok(builder.vertexShader.length > 500 && builder.vertexShader.length < 48000)
    assert.ok(builder.fragmentShader.length > 1000 && builder.fragmentShader.length < 80000)
    assert.ok(builder.vertexShader.includes('374761393u'), 'expected integer-lattice hash primes in WGSL vertex shader')

    // Verify WebGPU WGSL uniformity invariant: zero implicit-derivative textureSample() calls inside non-uniform if()
    const fragLines = builder.fragmentShader.split('\n')
    let ifDepth = 0
    for (let i = 0; i < fragLines.length; i++) {
      const line = fragLines[i]
      if (/\bif\s*\(/.test(line)) ifDepth++
      if (ifDepth > 0) {
        assert.ok(
          !/\btextureSample\s*\(/.test(line),
          `WGSL uniformity violation at fragment line ${i + 1}: ${line.trim()}`,
        )
      }
      if (ifDepth > 0 && line.trim() === '}') ifDepth--
    }
    mesh.geometry.dispose()
  } finally {
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav)
    globalThis.window = prevWin
    globalThis.document = prevDoc
  }

  mat.dispose()
  dummyTex.dispose()
})

test('planetSurface is 100% natural world (zero fake city lights, unified sun/moon lighting, underwater support)', () => {
  const src = readFileSync(new URL('../examples/million-tree-forest/planetSurface.js', import.meta.url), 'utf8')
  for (const forbidden of ['cityRegion', 'cityCluster', 'cityWeb', 'cityCore', 'cityArtery', 'cityGlow', 'cityCol', 'orbitalMix']) {
    assert.ok(!src.includes(forbidden), `planetSurface.js must not contain removed identifier: ${forbidden}`)
  }
  assert.ok(src.includes('u.moonDir') || src.includes('u?.moonDir'), 'expected natural moonlight using u.moonDir')
  assert.ok(src.includes('camSubmerged'), 'expected underwater seabed/fog support via u.camSubmerged')
})
