import test from 'node:test'
import assert from 'node:assert/strict'
import { float, uint } from 'three/tsl'
import {
  HULL_INDICES,
  HULL_VERTEX_COUNT,
  createHullTemplateGeometry,
  evalHullVertexTSL,
  hullAreaRatio,
  isUvInsideHull,
  measureSpeciesSilhouette8,
  packMultiSpeciesHulls,
} from '../examples/million-tree-forest/impostorSilhouettes.js'
import {
  ProceduralWorldAudio,
  WIND_ADVECT_SPEED,
  WIND_DIR,
  WIND_PERP_DIR,
  computeAudioLayerGains,
  evalEffectiveWindJS,
  evalSurfBreakerEnvelope,
  evalWindGustJS,
  evalWindGustTSL,
  sampleWorldAudioEnv,
} from '../examples/million-tree-forest/spatialWindAndAudio.js'

/**
 * Generates a realistic 64-cell (8x8 hemi-octahedral) RGBA8 atlas for a synthetic conifer
 * (narrow trunk + sharply tapering conical crown with per-angle branch jitter & top-down views).
 */
function buildSyntheticConiferAtlas(atlasSize = 512, grid = 8) {
  const cell = atlasSize / grid
  const rgba = new Uint8Array(atlasSize * atlasSize * 4)

  for (let cy = 0; cy < grid; cy++) {
    for (let cx = 0; cx < grid; cx++) {
      const kx = cx / (grid - 1)
      const ky = cy / (grid - 1)
      const hx = kx + ky - 1
      const hz = kx - ky
      const hy = Math.max(0, 1 - Math.abs(hx) - Math.abs(hz))
      const elev = hy / Math.hypot(hx, hy, hz) // 0 = horizon side view, ~1 = top-down zenith
      const azim = Math.atan2(hz, hx)
      const lean = Math.sin(azim * 2.0 + 0.4) * 0.025 * (1 - elev)

      for (let py = 0; py < cell; py++) {
        const v = (py + 0.5) / cell
        for (let px = 0; px < cell; px++) {
          const u = (px + 0.5) / cell
          let inside = false

          if (elev > 0.82) {
            // Steep overhead octahedral cells: compact circular conifer crown footprint around center
            const r = Math.hypot(u - 0.5, v - 0.5)
            const branchWobble = 0.02 * Math.sin(Math.atan2(v - 0.5, u - 0.5) * 7 + azim)
            inside = r <= 0.27 + branchWobble
          } else {
            // Side & oblique views: narrow trunk at bottom + conical tapered spruce crown
            const ySpan = 0.92 * (1 - 0.26 * elev)
            const vBot = 0.5 - ySpan * 0.5
            const vTop = 0.5 + ySpan * 0.5
            if (v >= vBot && v <= vTop) {
              const hNorm = (v - vBot) / Math.max(1e-4, vTop - vBot)
              const centerU = 0.5 + lean * hNorm
              if (hNorm < 0.18) {
                // Narrow trunk base
                inside = Math.abs(u - centerU) <= 0.038
              } else {
                // Conical crown tapering sharply from 0.29 half-width at skirt to 0.018 at apex
                const crownT = (hNorm - 0.18) / 0.82
                const whorl = 0.018 * Math.sin(crownT * 26.0 + azim) * (1 - crownT)
                const halfW = 0.29 * Math.pow(1 - crownT, 0.92) + 0.016 + Math.max(0, whorl)
                inside = Math.abs(u - centerU) <= halfW
              }
            }
          }

          if (inside) {
            const idx = ((cy * cell + py) * atlasSize + (cx * cell + px)) * 4
            rgba[idx] = 42
            rgba[idx + 1] = 88
            rgba[idx + 2] = 46
            rgba[idx + 3] = 220
          }
        }
      }
    }
  }
  return rgba
}

/**
 * Generates a realistic 64-cell (8x8) RGBA8 atlas for a synthetic broadleaf oak
 * (narrow trunk + wide rounded dome crown with asymmetric foliage lobes).
 */
function buildSyntheticOakAtlas(atlasSize = 512, grid = 8) {
  const cell = atlasSize / grid
  const rgba = new Uint8Array(atlasSize * atlasSize * 4)

  for (let cy = 0; cy < grid; cy++) {
    for (let cx = 0; cx < grid; cx++) {
      const kx = cx / (grid - 1)
      const ky = cy / (grid - 1)
      const hx = kx + ky - 1
      const hz = kx - ky
      const hy = Math.max(0, 1 - Math.abs(hx) - Math.abs(hz))
      const elev = hy / Math.hypot(hx, hy, hz)
      const azim = Math.atan2(hz, hx)

      for (let py = 0; py < cell; py++) {
        const v = (py + 0.5) / cell
        for (let px = 0; px < cell; px++) {
          const u = (px + 0.5) / cell
          let inside = false

          // Trunk visible in side/oblique views
          if (elev < 0.78 && v >= 0.05 && v <= 0.34) {
            const trunkCenter = 0.5 + 0.015 * Math.sin(azim)
            if (Math.abs(u - trunkCenter) <= 0.05) inside = true
          }

          // Broad rounded oak canopy dome centered above trunk
          const crownCenterY = 0.6 - 0.1 * elev
          const rx = 0.4
          const ry = 0.34 + 0.05 * elev
          const dx = (u - 0.5) / rx
          const dy = (v - crownCenterY) / ry
          const lobe = 0.06 * Math.sin(Math.atan2(dy, dx) * 5 + azim * 1.7)
          if (Math.hypot(dx, dy) <= 1.0 + lobe) inside = true

          if (inside) {
            const idx = ((cy * cell + py) * atlasSize + (cx * cell + px)) * 4
            rgba[idx] = 68
            rgba[idx + 1] = 112
            rgba[idx + 2] = 44
            rgba[idx + 3] = 235
          }
        }
      }
    }
  }
  return rgba
}

function assertAllTrianglesCCW(hull) {
  for (let t = 0; t < HULL_INDICES.length; t += 3) {
    const i0 = HULL_INDICES[t] * 2
    const i1 = HULL_INDICES[t + 1] * 2
    const i2 = HULL_INDICES[t + 2] * 2
    const ax = hull.positions[i0]
    const ay = hull.positions[i0 + 1]
    const bx = hull.positions[i1]
    const by = hull.positions[i1 + 1]
    const cx = hull.positions[i2]
    const cy = hull.positions[i2 + 1]
    const signedArea2 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    assert.ok(
      signedArea2 > 1e-6,
      `Triangle ${t / 3} must have strictly positive CCW signed area (got ${signedArea2})`,
    )
  }
}

function countClippedOpaquePixels(rgba, atlasSize, grid, alphaThreshold, hull) {
  const cell = atlasSize / grid
  let totalOpaque = 0
  let clipped = 0

  for (let cy = 0; cy < grid; cy++) {
    for (let cx = 0; cx < grid; cx++) {
      for (let py = 0; py < cell; py++) {
        for (let px = 0; px < cell; px++) {
          const alpha = rgba[((cy * cell + py) * atlasSize + (cx * cell + px)) * 4 + 3]
          if (alpha >= alphaThreshold) {
            totalOpaque++
            const u = (px + 0.5) / cell
            const v = (py + 0.5) / cell
            if (!isUvInsideHull(hull, u, v)) {
              clipped++
            }
          }
        }
      }
    }
  }
  return { totalOpaque, clipped }
}

test('measureSpeciesSilhouette8 covers 100% of opaque pixels across all 64 cells with CCW triangles and >35% conifer area savings', () => {
  const atlasSize = 512
  const grid = 8
  const alphaThreshold = 16

  const coniferRGBA = buildSyntheticConiferAtlas(atlasSize, grid)
  const coniferHull = measureSpeciesSilhouette8(coniferRGBA, atlasSize, grid, alphaThreshold)

  assert.equal(coniferHull.uvs.length, HULL_VERTEX_COUNT * 2)
  assert.equal(coniferHull.indices.length, 18)
  assertAllTrianglesCCW(coniferHull)

  const coniferCheck = countClippedOpaquePixels(
    coniferRGBA,
    atlasSize,
    grid,
    alphaThreshold,
    coniferHull,
  )
  assert.ok(
    coniferCheck.totalOpaque > 20000,
    'Synthetic conifer atlas should contain many opaque pixels',
  )
  assert.equal(coniferCheck.clipped, 0, 'Conifer hull must clip 0 opaque pixels across all 64 cells')

  const coniferRatio = hullAreaRatio(coniferHull)
  assert.ok(
    coniferRatio < 0.65,
    `Conifer hullAreaRatio should be < 0.65 (>35% quad area saved), got ${coniferRatio.toFixed(4)}`,
  )
  assert.ok(Math.abs(coniferRatio - coniferHull.areaRatio) < 1e-6)

  const oakRGBA = buildSyntheticOakAtlas(atlasSize, grid)
  const oakHull = measureSpeciesSilhouette8(oakRGBA, atlasSize, grid, alphaThreshold)
  assertAllTrianglesCCW(oakHull)

  const oakCheck = countClippedOpaquePixels(oakRGBA, atlasSize, grid, alphaThreshold, oakHull)
  assert.ok(oakCheck.totalOpaque > 40000, 'Synthetic oak atlas should contain many opaque pixels')
  assert.equal(oakCheck.clipped, 0, 'Oak hull must clip 0 opaque pixels across all 64 cells')

  const oakRatio = hullAreaRatio(oakHull)
  assert.ok(
    oakRatio < 0.85,
    `Oak hullAreaRatio should cut wasted quad corners, got ${oakRatio.toFixed(4)}`,
  )
  assert.ok(
    coniferRatio < oakRatio,
    'Tapered conifer should have tighter hull area ratio than broad oak',
  )

  // Multi-species packing & single-indirect-draw template geometry
  const packed = packMultiSpeciesHulls([coniferHull, oakHull])
  assert.equal(packed.speciesCount, 2)
  assert.equal(packed.uvData.length, 2 * 8 * 2)
  assert.equal(packed.vectors.length, 2 * 8)
  assert.ok(packed.uniformNode)
  assert.ok(packed.avgAreaSaved > 0.2)

  const geo = createHullTemplateGeometry()
  assert.equal(geo.attributes.position.count, 8)
  assert.equal(geo.index.count, 18)
  for (let c = 0; c < 8; c++) {
    assert.equal(geo.attributes.position.getZ(c), c)
    assert.equal(geo.attributes.uv.getX(c), c)
  }
  const tslVert = evalHullVertexTSL(packed.uniformNode, uint(1))
  assert.ok(tslVert.hullUv)
  assert.ok(tslVert.localXY)
  geo.dispose()
})

test('evalWindGustJS advects gusts positively along windDir, boosts exposed alpine ridges, and stays bounded at large coordinates', () => {
  // 1) Downwind crest propagation: sample fine 1D line along WIND_DIR at t0 and t0 + dt
  const groundY = 90
  const t0 = 4.0
  const dt = 1.6
  const expectedShift = WIND_ADVECT_SPEED * dt // +23.2 m downwind

  // Search a single local crest window along s in [-40, 40] at t0, then track it at t0 + dt
  let bestS0 = 0
  let bestVal0 = -Infinity
  for (let s = -45; s <= 45; s += 0.1) {
    const val = evalWindGustJS(s * WIND_DIR.x, s * WIND_DIR.z, groundY, t0, 0.65)
    if (val > bestVal0) {
      bestVal0 = val
      bestS0 = s
    }
  }

  let bestS1 = bestS0
  let bestVal1 = -Infinity
  for (let s = bestS0 - 5; s <= bestS0 + 45; s += 0.1) {
    const val = evalWindGustJS(s * WIND_DIR.x, s * WIND_DIR.z, groundY, t0 + dt, 0.65)
    if (val > bestVal1) {
      bestVal1 = val
      bestS1 = s
    }
  }

  const measuredShift = bestS1 - bestS0
  assert.ok(
    measuredShift > 0,
    `Gust crest must propagate positively along windDir (shift=${measuredShift})`,
  )
  assert.ok(
    Math.abs(measuredShift - expectedShift) < 0.25,
    `Gust crest shift (${measuredShift.toFixed(2)} m) should match 14.5 * dt (${expectedShift.toFixed(2)} m)`,
  )

  // Cross-wind lateral warp breaks up flat wave fronts across WIND_PERP_DIR
  const gCenter = evalWindGustJS(120, 80, groundY, t0, 0.65)
  const gSide = evalWindGustJS(120 + WIND_PERP_DIR.x * 75, 80 + WIND_PERP_DIR.z * 75, groundY, t0, 0.65)
  assert.notEqual(gCenter.toFixed(4), gSide.toFixed(4))

  // 2) Topographic exposure: 220 m exposed ridge > 20 m sheltered valley everywhere
  for (const [wx, wz, tm] of [
    [0, 0, 0],
    [430, -290, 12.4],
    [-1850, 920, 47.1],
  ]) {
    const valley = evalWindGustJS(wx, wz, 20, tm, 0.65)
    const ridge = evalWindGustJS(wx, wz, 220, tm, 0.65)
    assert.ok(ridge > valley * 1.7, `220m ridge (${ridge}) must exceed 20m valley (${valley})`)
  }

  // 3) Boundedness and finiteness across huge planetary coordinates
  const minBound = 0.42 * 0.74 - 1e-6
  const maxBound = 1.55 * 1.32 + 1e-6
  for (const [wx, wz, gy, tm] of [
    [0, 0, 0, 0],
    [1e7, -1e7, 250, 1e5],
    [-6.371e6, 4.2e6, -120, 99999.9],
    [3.5e8, 2.1e8, 8848, 0.123],
  ]) {
    const g = evalWindGustJS(wx, wz, gy, tm, 0.8)
    assert.ok(Number.isFinite(g), `Gust must be finite at (${wx}, ${wz})`)
    assert.ok(g >= minBound && g <= maxBound, `Gust ${g} out of bounds [${minBound}, ${maxBound}]`)
  }

  assert.equal(evalEffectiveWindJS(100, 200, 120, 3.0, 0), 0)

  // TSL node construction parity check
  const tslNode = evalWindGustTSL(float(120), float(-80), float(145), float(3.5), float(0.65))
  assert.ok(tslNode)
})

test('computeAudioLayerGains and ProceduralWorldAudio attenuate into space, peak in gorges & coasts, and safely no-op without AudioContext', () => {
  const altitudes = [0, 250, 1500, 6000, 18000, 45000, 80000, 420000, 11500000]
  let prev = null
  for (const camAlt of altitudes) {
    const g = computeAudioLayerGains({
      camAlt,
      windStrength: 0.75,
      gust: 1.2,
      riverFlux: 0.8,
      oceanProximity: 0.8,
      forestProximity: 0.85,
    })
    if (prev) {
      assert.ok(g.atmoDensity < prev.atmoDensity, `atmoDensity must decrease at ${camAlt}m`)
      assert.ok(g.windGain < prev.windGain, `windGain must decrease at ${camAlt}m`)
      assert.ok(g.riverGain <= prev.riverGain, `riverGain must decrease at ${camAlt}m`)
      assert.ok(g.surfGain <= prev.surfGain, `surfGain must decrease at ${camAlt}m`)
    }
    if (camAlt >= 80000) {
      assert.ok(
        g.atmoDensity < 0.002,
        `atmoDensity at ${camAlt}m must be < 0.002 (got ${g.atmoDensity})`,
      )
      assert.ok(g.windGain < 0.002, `windGain at ${camAlt}m must be < 0.002`)
      assert.ok(g.riverGain < 0.002, `riverGain at ${camAlt}m must be < 0.002`)
      assert.ok(g.surfGain < 0.002, `surfGain at ${camAlt}m must be < 0.002`)
      assert.ok(g.masterGain < 0.002, `masterGain at ${camAlt}m must be < 0.002`)
    }
    prev = g
  }

  // Gorge rapids peak when riverFlux is high
  const gorgeMix = computeAudioLayerGains({
    camAlt: 2,
    windStrength: 0.35,
    gust: 0.85,
    riverFlux: 0.96,
    oceanProximity: 0.0,
    forestProximity: 0.5,
  })
  const dryRidgeMix = computeAudioLayerGains({
    camAlt: 2,
    windStrength: 0.35,
    gust: 0.85,
    riverFlux: 0.0,
    oceanProximity: 0.0,
    forestProximity: 0.5,
  })
  assert.ok(gorgeMix.riverGain > 0.3)
  assert.equal(dryRidgeMix.riverGain, 0)
  assert.ok(gorgeMix.riverGain > gorgeMix.windGain && gorgeMix.riverGain > gorgeMix.surfGain)

  // Coastline surf peaks when oceanProximity is high
  const coastMix = computeAudioLayerGains({
    camAlt: 2,
    windStrength: 0.3,
    gust: 0.9,
    riverFlux: 0.0,
    oceanProximity: 0.98,
    forestProximity: 0.1,
  })
  assert.ok(coastMix.surfGain > 0.3)
  assert.ok(coastMix.surfGain > coastMix.riverGain && coastMix.surfGain > coastMix.windGain)
  assert.equal(coastMix.surfMinHz, 180)
  assert.equal(coastMix.surfMaxHz, 900)

  // Wind filter sweeps 320 Hz -> 1,150 Hz with gust strength
  const calmWind = computeAudioLayerGains({
    camAlt: 2,
    windStrength: 0,
    gust: 1.0,
    forestProximity: 1.0,
  })
  const galeWind = computeAudioLayerGains({
    camAlt: 2,
    windStrength: 1.2,
    gust: 1.4,
    forestProximity: 1.0,
  })
  assert.equal(calmWind.windCutoffHz, 320)
  assert.equal(galeWind.windCutoffHz, 1150)

  // Breaker swell envelope stays smooth in [0, 1]
  for (let t = 0; t < 15; t += 0.35) {
    const env = evalSurfBreakerEnvelope(t)
    assert.ok(env >= 0 && env <= 1.000001)
  }

  // Safe Node no-op when global AudioContext is absent
  const headlessAudio = new ProceduralWorldAudio()
  assert.equal(headlessAudio.enabled, false)
  assert.equal(headlessAudio.setEnabled(true), false)
  assert.equal(headlessAudio.enabled, false)
  const updatedGains = headlessAudio.update({
    time: 5.0,
    camX: 120,
    camZ: -40,
    camAlt: 1.7,
    windStrength: 0.65,
    riverFlux: 0.4,
    oceanProximity: 0.1,
    forestProximity: 0.8,
    isWalking: true,
    walkPhase: 5.0,
  })
  assert.ok(updatedGains.windGain > 0)
  assert.equal(headlessAudio.triggerStep('forest').triggered, false)
  assert.equal(headlessAudio.triggerStep('sand').triggered, false)
  headlessAudio.dispose()

  // Full WebAudio graph + walk-mode footstep trigger verification via mock AudioContext
  const makeParam = (init = 0) => ({
    value: init,
    setTargetAtTime(v) {
      this.value = v
    },
    setValueAtTime(v) {
      this.value = v
    },
    linearRampToValueAtTime(v) {
      this.value = v
    },
    exponentialRampToValueAtTime(v) {
      this.value = v
    },
  })

  class MockAudioContext {
    constructor() {
      this.sampleRate = 22050
      this.currentTime = 1.0
      this.state = 'suspended'
      this.destination = {}
    }
    resume() {
      this.state = 'running'
      return Promise.resolve()
    }
    suspend() {
      this.state = 'suspended'
      return Promise.resolve()
    }
    close() {
      this.state = 'closed'
      return Promise.resolve()
    }
    createBuffer(channels, length, sampleRate) {
      const chans = Array.from({ length: channels }, () => new Float32Array(length))
      return {
        duration: length / sampleRate,
        getChannelData: (c) => chans[c],
      }
    }
    createBufferSource() {
      return {
        buffer: null,
        loop: false,
        connect() {},
        disconnect() {},
        start() {},
        stop() {},
      }
    }
    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: makeParam(440),
        Q: makeParam(1),
        connect() {},
        disconnect() {},
      }
    }
    createGain() {
      return {
        gain: makeParam(1),
        connect() {},
        disconnect() {},
      }
    }
    createOscillator() {
      return {
        type: 'sine',
        frequency: makeParam(440),
        connect() {},
        disconnect() {},
        start() {},
        stop() {},
      }
    }
  }

  const mockAudio = new ProceduralWorldAudio({ AudioContextClass: MockAudioContext })
  assert.equal(mockAudio.enabled, false)
  assert.equal(mockAudio.ctx, null)
  assert.equal(mockAudio.setEnabled(true), true)
  assert.equal(mockAudio.enabled, true)
  assert.ok(mockAudio.ctx)

  // Walk across bottom dead center (sin(walkPhase) trough at 3*pi/2) triggers a 65ms footstep
  mockAudio.update({ time: 1.0, camAlt: 1.7, isWalking: true, walkPhase: 4.0, surfaceType: 'cobble' })
  mockAudio.ctx.currentTime = 1.5
  mockAudio.update({
    time: 1.5,
    camAlt: 1.7,
    isWalking: true,
    walkPhase: 4.0 + Math.PI * 2,
    surfaceType: 'cobble',
  })
  assert.equal(mockAudio.stepCount, 1)
  assert.equal(mockAudio.lastSurfaceType, 'cobble')

  // sampleWorldAudioEnv graceful fallback & classification
  const env = sampleWorldAudioEnv(
    {
      sampleJS: (x, z) => ({
        height: z > 100 ? 0.2 : 45,
        waterDepth: z > 100 ? 1.5 : 0,
        riverFlux: Math.abs(x) < 20 ? 0.85 : 0,
      }),
    },
    0,
    0,
  )
  assert.ok(env.riverFlux >= 0.85)
  assert.equal(env.surfaceType, 'cobble')

  mockAudio.setEnabled(false)
  assert.equal(mockAudio.enabled, false)
  mockAudio.dispose()
  assert.equal(mockAudio.ctx, null)
})
