import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { context, float, uniform, uniformArray, vec3 } from 'three/tsl'

import {
  R_PLANET,
  SEA_LEVEL,
  evalMacroElevationTSL,
  evalPlanetWorldPosJS,
} from '../examples/million-tree-forest/planetSurface.js'
import {
  createHullTemplateGeometry,
  packMultiSpeciesHulls,
} from '../examples/million-tree-forest/impostorSilhouettes.js'
import { evalEffectiveWindTSL } from '../examples/million-tree-forest/spatialWindAndAudio.js'
import {
  REANCHOR_DIST_M,
  MAX_VISIBLE_ALT_M,
  NEAR_INSTANCE_COUNT,
  NEAR_CELL_STEP,
  MACRO_INSTANCE_COUNT,
  MACRO_CELL_STEP,
  ROCK_INSTANCE_COUNT,
  ROCK_CELL_STEP,
  computeAnchorFrameJS,
  computeAnchorDistanceJS,
  shouldReanchorJS,
  evalGlobalBiomeDensityJS,
  buildProceduralRockGeometry,
  createGlobalForestSystem,
} from '../examples/million-tree-forest/globalForestSystem.js'

function compileMeshToWGSL(mesh, camera) {
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const prevWin = globalThis.window
  const prevDoc = globalThis.document
  try {
    Object.defineProperty(globalThis, 'navigator', { value: { gpu: {} }, configurable: true })
    globalThis.window = { devicePixelRatio: 1, addEventListener: () => {} }
    globalThis.document = { createElementNS: () => ({ style: {}, getContext: () => ({}) }) }

    const renderer = new T.WebGPURenderer()
    renderer.hasFeature = () => true
    renderer._bindings = { getSharedBindGroup: (bg) => bg }
    const builder = renderer.backend.createNodeBuilder(mesh, renderer)
    builder.scene = new T.Scene()
    builder.camera = camera || new T.PerspectiveCamera()
    builder.build()
    return { vertexShader: builder.vertexShader, fragmentShader: builder.fragmentShader }
  } finally {
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav)
    else delete globalThis.navigator
    globalThis.window = prevWin
    globalThis.document = prevDoc
  }
}

function createSharedUniforms() {
  return {
    seed: uniform(4281),
    time: uniform(12.5),
    camPos: uniform(new T.Vector3(0, 65, 0)),
    windStrength: uniform(0.65),
    peakStart: uniform(222.0),
    canopyAvgCol: uniform(new T.Vector3(0.08, 0.16, 0.05)),
    rockCol: uniform(new T.Vector3(0.24, 0.25, 0.27)),
    peakCol: uniform(new T.Vector3(0.84, 0.88, 0.94)),
    sunCol: uniform(new T.Color(0xfff0d4)),
    skyCol: uniform(new T.Color(0xd5eaff)),
    groundCol: uniform(new T.Color(0x475234)),
    bounceCol: uniform(new T.Color(0x5a6e32)),
    lightDir: uniform(new T.Vector3(-0.55, 0.58, 0.6).normalize()),
    sunDir: uniform(new T.Vector3(-0.55, 0.58, 0.6).normalize()),
    wetness: uniform(0.0),
    snowAccum: uniform(0.0),
    showTiers: uniform(0.0),
    reflectClipY: uniform(-99999.0),
  }
}

function createDummyArrayTex(layers = 4) {
  const tex = new T.DataArrayTexture(new Uint8Array(4 * 4 * 4 * layers), 4, 4, layers)
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  return tex
}

function createDummyPackedHulls(speciesCount = 4) {
  const hullUvs = new Float32Array([0.1, 0, 0.9, 0, 0.05, 0.33, 0.95, 0.33, 0.1, 0.66, 0.9, 0.66, 0.2, 1, 0.8, 1])
  return packMultiSpeciesHulls(Array.from({ length: speciesCount }, () => hullUvs))
}

function assertWGSLUniformity(fragmentShader, label) {
  const lines = fragmentShader.split('\n')
  let ifDepth = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (/\bif\s*\(/.test(line)) ifDepth++
    if (ifDepth > 0) {
      assert.ok(
        !/\btextureSample\s*\(/.test(line),
        `${label}: WGSL uniformity violation (implicit textureSample inside if) at line ${i + 1}: ${line.trim()}`,
      )
    }
    if (ifDepth > 0 && line.trim() === '}') ifDepth--
  }
}

test('computeAnchorFrameJS produces exact orthonormal tangent frames across entire 6,371 km sphere', () => {
  const sampleNormals = [
    [0, 1, 0], // North Pole (Hero Valley)
    [1, 0, 0], // Equator +X
    [-1, 0, 0], // Equator -X
    [0, 0, 1], // Polar +Z
    [0, 0, -1], // Polar -Z
    [0.5, 0.6, -0.6245], // Mid-latitude
    [0.12, -0.992, 0.04], // Near South Pole antipode
    [0, -1, 0], // Exact South Pole antipode
  ]

  for (const [nx, ny, nz] of sampleNormals) {
    const len = Math.hypot(nx, ny, nz)
    const unit = { x: nx / len, y: ny / len, z: nz / len }
    const worldPos = evalPlanetWorldPosJS(unit, 150.0)
    const frame = computeAnchorFrameJS(worldPos)

    const dotEU = frame.east.x * frame.up.x + frame.east.y * frame.up.y + frame.east.z * frame.up.z
    const dotES = frame.east.x * frame.south.x + frame.east.y * frame.south.y + frame.east.z * frame.south.z
    const dotUS = frame.up.x * frame.south.x + frame.up.y * frame.south.y + frame.up.z * frame.south.z

    assert.ok(Math.abs(Math.hypot(frame.east.x, frame.east.y, frame.east.z) - 1.0) < 1e-12)
    assert.ok(Math.abs(Math.hypot(frame.up.x, frame.up.y, frame.up.z) - 1.0) < 1e-12)
    assert.ok(Math.abs(Math.hypot(frame.south.x, frame.south.y, frame.south.z) - 1.0) < 1e-12)
    assert.ok(Math.abs(dotEU) < 1e-12, `east . up = ${dotEU}`)
    assert.ok(Math.abs(dotES) < 1e-12, `east . south = ${dotES}`)
    assert.ok(Math.abs(dotUS) < 1e-12, `up . south = ${dotUS}`)
    assert.ok(Math.hypot(frame.anchorN.x - unit.x, frame.anchorN.y - unit.y, frame.anchorN.z - unit.z) < 1e-10)
  }

  // North Pole aligns exactly with (+X, +Y, +Z)
  const pole = computeAnchorFrameJS({ x: 0, y: 50, z: 0 })
  assert.ok(Math.hypot(pole.east.x - 1, pole.east.y, pole.east.z) < 1e-12)
  assert.ok(Math.hypot(pole.up.x, pole.up.y - 1, pole.up.z) < 1e-12)
  assert.ok(Math.hypot(pole.south.x, pole.south.y, pole.south.z - 1) < 1e-12)
})

test('shouldReanchorJS stays stable within 120 km and triggers cleanly beyond 120 km', () => {
  const anchor = computeAnchorFrameJS({ x: 0, y: 120, z: 0 })

  // Small & medium movements inside 120 km radius do NOT re-anchor
  for (const distM of [0, 12.5, 500, 18000, 85000, 119000]) {
    const ang = distM / R_PLANET
    const nMoved = { x: Math.sin(ang), y: Math.cos(ang), z: 0 }
    const posMoved = evalPlanetWorldPosJS(nMoved, 250.0)
    const measured = computeAnchorDistanceJS(anchor.anchorN, posMoved)
    assert.ok(Math.abs(measured - distM) < 0.05, `expected ~${distM} m, got ${measured} m`)
    assert.equal(shouldReanchorJS(anchor.anchorN, posMoved), false)
  }

  // Movements beyond 120 km DO re-anchor
  for (const distM of [REANCHOR_DIST_M + 500, 250000, 3500000, 15000000]) {
    const ang = distM / R_PLANET
    const nMoved = { x: Math.sin(ang), y: Math.cos(ang), z: 0 }
    const posMoved = evalPlanetWorldPosJS(nMoved, 250.0)
    assert.equal(shouldReanchorJS(anchor.anchorN, posMoved), true)
  }

  // Null anchor always triggers re-anchor
  assert.equal(shouldReanchorJS(null, { x: 0, y: 10, z: 0 }), true)
})

test('evalGlobalBiomeDensityJS gates oceans, snowpeaks, polar ice, deserts, and temperate valleys', () => {
  const temperateN = { x: 0.7, y: 0.7, z: 0.14 }

  // 1. Ocean & coastal surf (elev <= SEA_LEVEL + 2.5 m) => strictly 0
  for (const elev of [-2500, -15, SEA_LEVEL, SEA_LEVEL + 1.2, SEA_LEVEL + 2.5]) {
    assert.equal(evalGlobalBiomeDensityJS(temperateN, elev), 0.0, `expected 0 at elev=${elev}`)
  }

  // 2. Alpine snowpeaks => strictly 0 everywhere
  assert.equal(evalGlobalBiomeDensityJS(temperateN, 1050.0), 0.0, 'high equatorial alpine peak must be 0')
  assert.equal(evalGlobalBiomeDensityJS({ x: 0.1, y: 0.65, z: 0.75 }, 420.0), 0.0, 'high-latitude snowpeak must be 0')
  assert.equal(evalGlobalBiomeDensityJS({ x: 0, y: 1, z: 0 }, 240.0), 0.0, 'Hero-valley snowpeak must be 0')

  // 3. Polar ice cap (|n.z| near 1) => strictly 0
  assert.equal(evalGlobalBiomeDensityJS({ x: 0.08, y: 0.18, z: 0.98 }, 80.0), 0.0, 'polar ice cap must be 0')
  assert.equal(evalGlobalBiomeDensityJS({ x: 0.08, y: 0.18, z: -0.98 }, 80.0), 0.0, 'south polar ice cap must be 0')

  // 4. Temperate valley => lush positive forest density (> 0.25)
  const valleyDensity = evalGlobalBiomeDensityJS(temperateN, 95.0)
  assert.ok(valleyDensity > 0.25 && valleyDensity <= 1.0, `expected lush valley density > 0.25, got ${valleyDensity}`)

  // 5. Subtropical desert belt => very low density (< 0.10)
  const desertN = { x: 0.85, y: 0.35, z: 0.39 }
  const desertDensity = evalGlobalBiomeDensityJS(desertN, 120.0, { moisture: 0.08 })
  assert.ok(desertDensity < 0.08, `expected arid desert density < 0.08, got ${desertDensity}`)
  assert.ok(desertDensity < valleyDensity * 0.25, 'desert density must be much lower than temperate valley')

  // Also verify natural (un-overridden) desert points exist in the subtropical belt with low density
  let minNaturalSubtrop = 1.0
  let maxNaturalTemperate = 0.0
  for (let i = 0; i < 64; i++) {
    const th = (i / 64) * Math.PI * 2
    const nSub = { x: Math.cos(th) * 0.92, y: Math.sin(th) * 0.92, z: 0.39 }
    const dSub = evalGlobalBiomeDensityJS(nSub, 110.0)
    if (dSub < minNaturalSubtrop) minNaturalSubtrop = dSub

    const nTemp = { x: Math.cos(th) * 0.98, y: Math.sin(th) * 0.98, z: 0.12 }
    const dTemp = evalGlobalBiomeDensityJS(nTemp, 110.0)
    if (dTemp > maxNaturalTemperate) maxNaturalTemperate = dTemp
  }
  assert.ok(minNaturalSubtrop < 0.18, `expected natural arid belt pockets < 0.18, got ${minNaturalSubtrop}`)
  assert.ok(maxNaturalTemperate > 0.5, `expected natural temperate groves > 0.5, got ${maxNaturalTemperate}`)

  // 6. Pure determinism
  assert.equal(evalGlobalBiomeDensityJS(temperateN, 95.0), valleyDensity)
})

test('buildProceduralRockGeometry builds valid 42-triangle granite boulder with outward creased normals, AO, and mossy tops', () => {
  const geo = buildProceduralRockGeometry({ seed: 1337 })
  try {
    const pos = geo.getAttribute('position')
    const norm = geo.getAttribute('normal')
    const col = geo.getAttribute('color')

    assert.ok(pos && norm && col, 'rock geometry must provide position, normal, and color attributes')
    assert.equal(pos.count, 42 * 3, `expected exact 42 triangles (126 vertices), got ${pos.count / 3} tris`)
    assert.equal(norm.count, pos.count)
    assert.equal(col.count, pos.count)

    let topMossSum = 0
    let topCount = 0
    let bottomMossSum = 0
    let bottomCount = 0
    let outwardCount = 0

    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i)
      const py = pos.getY(i)
      const pz = pos.getZ(i)
      const nx = norm.getX(i)
      const ny = norm.getY(i)
      const nz = norm.getZ(i)
      const ao = col.getX(i)
      const moss = col.getY(i)
      const grain = col.getZ(i)

      assert.ok(Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz))
      assert.ok(Number.isFinite(nx) && Number.isFinite(ny) && Number.isFinite(nz))
      const nLen = Math.hypot(nx, ny, nz)
      assert.ok(Math.abs(nLen - 1.0) < 1e-5, `normal at vertex ${i} not unit length: ${nLen}`)
      if (px * nx + py * ny + pz * nz > 0) outwardCount++

      assert.ok(ao >= 0.35 && ao <= 1.0, `AO out of range: ${ao}`)
      assert.ok(moss >= 0.0 && moss <= 1.0, `moss out of range: ${moss}`)
      assert.ok(grain >= 0.7 && grain <= 1.2, `grain out of range: ${grain}`)

      if (ny > 0.65 && py > 0.2) {
        topMossSum += moss
        topCount++
      } else if (ny < -0.3) {
        bottomMossSum += moss
        bottomCount++
      }
    }

    assert.equal(outwardCount, pos.count, 'every rock vertex normal must point outward')
    assert.ok(topCount > 0 && bottomCount > 0)
    assert.ok(
      topMossSum / topCount > 0.35 && bottomMossSum / bottomCount < 0.01,
      'moss mask must cover upward-facing tops and be 0 on undersides',
    )
    assert.ok(geo.boundingBox.max.x - geo.boundingBox.min.x > 1.5)
    assert.ok(geo.boundingBox.max.y - geo.boundingBox.min.y > 0.9)
  } finally {
    geo.dispose()
  }
})

test('createGlobalForestSystem manages 3-draw-call spherical streaming, Hero handoff, orbit culling, and compiles clean WGSL', () => {
  const u = createSharedUniforms()
  const speciesCount = 4
  const colourArrayTex = createDummyArrayTex(speciesCount)
  const surfaceArrayTex = createDummyArrayTex(speciesCount)
  const hullTemplateGeo = createHullTemplateGeometry()
  const packedHulls = createDummyPackedHulls(speciesCount)
  const spHeights = uniformArray([16, 20, 24, 14])
  const spCenters = uniformArray([
    new T.Vector3(0, 8, 0),
    new T.Vector3(0, 10, 0),
    new T.Vector3(0, 12, 0),
    new T.Vector3(0, 7, 0),
  ])
  const spRadii = uniformArray([8, 10, 11, 7])

  const sys = createGlobalForestSystem({
    u,
    evalElevationTSL: (n) => evalMacroElevationTSL(n, u.seed),
    colourArrayTex,
    surfaceArrayTex,
    hullTemplateGeo,
    packedHulls,
    spHeights,
    spCenters,
    spRadii,
    speciesCount,
    shadeCanopy: (alb) => alb,
    applyAerialPerspective: (col) => col,
    evalWindTSL: evalEffectiveWindTSL,
    isAlien: false,
  })

  try {
    // 1. Exact 3 instanced draw calls inside returned group
    assert.equal(sys.group.children.length, 3)
    assert.equal(sys.nearForestMesh.isInstancedMesh, true)
    assert.equal(sys.macroCanopyMesh.isInstancedMesh, true)
    assert.equal(sys.rockMesh.isInstancedMesh, true)
    assert.equal(sys.nearForestMesh.count, NEAR_INSTANCE_COUNT)
    assert.equal(sys.macroCanopyMesh.count, MACRO_INSTANCE_COUNT)
    assert.equal(sys.rockMesh.count, ROCK_INSTANCE_COUNT)
    assert.equal(sys.nearForestMesh.frustumCulled, false)
    assert.equal(sys.macroCanopyMesh.frustumCulled, false)
    assert.equal(sys.rockMesh.frustumCulled, false)

    const cam = new T.PerspectiveCamera(60, 1.6, 0.5, 500000)

    // 2. Inside Hero Valley (heroDist = 450 m, camAlt = 55 m):
    //    Near global trees OFF (Hero 1M owns them), Macro Canopy ON, Surface Rocks ON!
    cam.position.set(300, 55, 335)
    cam.updateMatrixWorld(true)
    sys.update(cam, 55, 450)
    assert.equal(sys.group.visible, true)
    assert.equal(sys.stats.nearFade, 0.0)
    assert.equal(sys.nearForestMesh.visible, false)
    assert.equal(sys.macroCanopyMesh.visible, true)
    assert.equal(sys.rockMesh.visible, true)
    assert.equal(sys.stats.activeDrawCalls, 2)
    assert.equal(sys.stats.reanchorCount, 1)

    // Sub-cell movement keeps integer toroidal origins locked (zero swimming!)
    const prevRockOx = sys.uniforms.uRockOrigin.value.x
    const prevRockOz = sys.uniforms.uRockOrigin.value.y
    cam.position.set(300 + ROCK_CELL_STEP * 0.25, 55, 335 + ROCK_CELL_STEP * 0.25)
    cam.updateMatrixWorld(true)
    sys.update(cam, 55, 452)
    assert.equal(sys.uniforms.uRockOrigin.value.x, prevRockOx)
    assert.equal(sys.uniforms.uRockOrigin.value.y, prevRockOz)
    assert.equal(sys.stats.reanchorCount, 1)

    // Moving by 1.2 rock cells increments uRockOrigin by integer step (+1) without re-anchoring
    cam.position.set(300 + ROCK_CELL_STEP * 1.2, 55, 335)
    cam.updateMatrixWorld(true)
    sys.update(cam, 55, 465)
    assert.equal(sys.uniforms.uRockOrigin.value.x, prevRockOx + 1)
    assert.equal(sys.stats.reanchorCount, 1)

    // 3. Hero handoff ramp (heroDist = 3000 m -> nearFade ~ 0.5)
    sys.update(cam, 120, 3000)
    assert.ok(sys.stats.nearFade > 0.45 && sys.stats.nearFade < 0.55)
    assert.equal(sys.nearForestMesh.visible, true)
    assert.equal(sys.stats.activeDrawCalls, 3)

    // 4. Flying to another continent 4,500 km away (re-anchors cleanly, all 3 layers active!)
    const eqPos = evalPlanetWorldPosJS({ x: 0.72, y: 0.68, z: 0.14 }, 85.0)
    cam.position.set(eqPos.x, eqPos.y, eqPos.z)
    cam.updateMatrixWorld(true)
    sys.update(cam, 85.0, 4500000.0)
    assert.equal(sys.stats.reanchorCount, 2)
    assert.equal(sys.stats.nearFade, 1.0)
    assert.equal(sys.stats.macroFade, 1.0)
    assert.equal(sys.stats.rockFade, 1.0)
    assert.equal(sys.stats.activeDrawCalls, 3)
    assert.ok(Math.hypot(sys.group.position.x - eqPos.x, sys.group.position.y - eqPos.y, sys.group.position.z - eqPos.z) < 1e-6)

    // 5. High flight altitude gating
    // 2,000 m: rocks hidden, near & macro trees visible
    sys.update(cam, 2000.0, 4500000.0)
    assert.equal(sys.rockMesh.visible, false)
    assert.equal(sys.nearForestMesh.visible, true)
    assert.equal(sys.macroCanopyMesh.visible, true)

    // 27,000 m: near trees hidden, macro canopy still active
    sys.update(cam, 27000.0, 4500000.0)
    assert.equal(sys.rockMesh.visible, false)
    assert.equal(sys.nearForestMesh.visible, false)
    assert.equal(sys.macroCanopyMesh.visible, true)
    assert.ok(sys.stats.macroFade > 0.1 && sys.stats.macroFade < 0.9)

    // Above 32 km (LEO / Orbit): EVERYTHING hidden -> 0 GPU cost!
    sys.update(cam, MAX_VISIBLE_ALT_M + 100.0, 4500000.0)
    assert.equal(sys.group.visible, false)
    assert.equal(sys.nearForestMesh.visible, false)
    assert.equal(sys.macroCanopyMesh.visible, false)
    assert.equal(sys.rockMesh.visible, false)
    assert.equal(sys.stats.activeDrawCalls, 0)

    // 6. setVisible(false) / setVisible(true)
    sys.update(cam, 85.0, 4500000.0)
    assert.equal(sys.group.visible, true)
    sys.setVisible(false)
    assert.equal(sys.group.visible, false)
    assert.equal(sys.stats.activeDrawCalls, 0)
    sys.setVisible(true)
    assert.equal(sys.group.visible, true)
    assert.equal(sys.stats.activeDrawCalls, 3)

    // 7. Compile ALL 3 TSL NodeMaterials all the way to WebGPU WGSL (pure CPU, zero GPU!)
    for (const [label, mesh] of [
      ['GlobalNearForest', sys.nearForestMesh],
      ['GlobalMacroCanopy', sys.macroCanopyMesh],
      ['GlobalSurfaceRocks', sys.rockMesh],
    ]) {
      const { vertexShader, fragmentShader } = compileMeshToWGSL(mesh, cam)

      assert.ok(vertexShader.includes('@vertex'), `${label}: missing @vertex`)
      assert.ok(vertexShader.includes('instance_index'), `${label}: missing instance_index`)
      assert.ok(fragmentShader.includes('@fragment'), `${label}: missing @fragment`)
      assert.equal(/undefined|NaN/.test(vertexShader), false, `${label}: undefined/NaN in vertex WGSL`)
      assert.equal(/undefined|NaN/.test(fragmentShader), false, `${label}: undefined/NaN in fragment WGSL`)
      assertWGSLUniformity(fragmentShader, label)
      if (label !== 'GlobalSurfaceRocks') {
        assert.ok(
          fragmentShader.includes('textureSampleLevel'),
          `${label}: expected explicit-mip textureSampleLevel in fragment WGSL`,
        )
      }
    }
  } finally {
    sys.dispose()
    hullTemplateGeo.dispose()
    colourArrayTex.dispose()
    surfaceArrayTex.dispose()
  }
})

test('createGlobalForestSystem supports minimal fallbacks, alien biome, and throws clear TypeErrors on missing required inputs', () => {
  assert.throws(() => createGlobalForestSystem({}), TypeError)
  assert.throws(() => createGlobalForestSystem({ u: { camPos: uniform(new T.Vector3()) } }), TypeError)

  const colourArrayTex = createDummyArrayTex(2)
  const u = { camPos: uniform(new T.Vector3(0, 40, 0)), time: uniform(1.0) }
  const alienSys = createGlobalForestSystem({
    u,
    colourArrayTex,
    speciesCount: 2,
    isAlien: true,
  })
  try {
    alienSys.update({ x: 0, y: 40, z: 0 })
    assert.equal(alienSys.group.children.length, 3)
    const cam = new T.PerspectiveCamera()
    for (const mesh of [alienSys.nearForestMesh, alienSys.macroCanopyMesh, alienSys.rockMesh]) {
      const { vertexShader, fragmentShader } = compileMeshToWGSL(mesh, cam)
      assert.ok(vertexShader.includes('@vertex'))
      assert.ok(fragmentShader.includes('@fragment'))
      assert.equal(/undefined|NaN/.test(vertexShader), false)
      assert.equal(/undefined|NaN/.test(fragmentShader), false)
    }
  } finally {
    alienSys.dispose()
    colourArrayTex.dispose()
  }
})
