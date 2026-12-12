import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  atlasInfo,
  captureDirection,
  impostorSystems,
  loadAtlas,
  createImpostor,
  impostorDefaults,
} from '../src/index.js'
import { unpackAtlasMap } from '../editor/atlas-maps.js'
import { readProject } from '../editor/projects.js'

test('capture and display agree at poles and wrap the full azimuth', () => {
  for (const system of impostorSystems) {
    for (let x = 0; x < 7; x++)
      for (let y = 0; y < 7; y++) {
        const d = captureDirection(x, y, 7, system, { yaw: 53, pitch: 19 })
        assert.ok(Math.abs(d.length() - 1) < 1e-6, system)
      }
  }
  assert.equal(captureDirection(0, 0, 7, 'sphere').y, -1)
  assert.equal(captureDirection(3, 3, 7, 'sphere').y, 1)
  assert.equal(captureDirection(4, 0, 7, 'latitude').y, -1)
  assert.equal(captureDirection(2, 6, 7, 'latitude').y, 1)
  assert.ok(captureDirection(0, 0, 5, 'ringBlend', { yaw: 90 }).x > 0.999)
  assert.ok(captureDirection(0, 0, 1, 'billboard', { pitch: -30 }).y < -0.49)
  const info = atlasInfo({ system: 'billboard', tile: 512, supersample: 4 })
  assert.equal(info.views, 1)
  assert.equal(info.peakBytes, info.bytes + 2048 ** 2 * 12)
})
test('capture settings survive project migration and reject unsafe parameters', () => {
  const old = readProject({ species: 'English Oak' })
  for (const [key, v] of Object.entries(impostorDefaults)) assert.equal(old.lod[key], v)
  const lod = {
    ...old.lod,
    grid: 13,
    system: 'sphere',
    parallax: 'iterative',
    iterations: 5,
    blend: 'bilinear',
    channels: 'separate',
    supersample: 4,
  }
  assert.deepEqual(readProject({ ...old, lod }).lod, lod)
  for (const bad of [
    { yaw: NaN },
    { iterations: 7 },
    { captureCutoff: 0 },
    { pivot: 'other' },
    { supersample: 0 },
    { padding: 13 },
    { blend: 'bogus' },
    { normalStrength: Infinity },
    { parallaxScale: -1 },
    { softness: 0 },
    { alphaMode: 'invalid' },
    { depthMode: 'other' },
    { viewsPerFrame: 1.5 },
  ]) {
    assert.throws(() => readProject({ ...old, lod: { ...lod, ...bad } }))
    assert.throws(() => atlasInfo(bad))
  }
})
test('legacy RGBA buffers load, live edits share depth and leave texture objects intact', () => {
  const bytes = new Uint8Array(96 * 96 * 4)
  const atlas = loadAtlas({ version: 1, radius: 4, center: [0, 4, 0], tile: 32, grid: 3 }, bytes, bytes)
  const mesh = createImpostor(atlas)
  const map = mesh.material.uniforms.pigment.value
  mesh.updateImpostor(
    { parallax: 'iterative', iterations: 6, alphaMode: 'dither', brightness: 0.44 },
    'depth',
  )
  assert.equal(mesh.customDepthMaterial.defines.PARALLAX_STEPS, 6)
  assert.equal(mesh.material.uniforms.brightness.value, 0.44)
  assert.equal(mesh.material.uniforms.pigment.value, map)
  assert.equal(mesh.customDepthMaterial.uniforms.cutoff, mesh.material.uniforms.cutoff)
  assert.throws(() => mesh.updateImpostor({}, 'bogus'))
  mesh.dispose()
  atlas.dispose()
})
test('separate map export removes coverage from packed normals, depth and roughness', () => {
  const colour = Uint8Array.of(64, 128, 0, 128, 0, 0, 0, 0),
    surface = Uint8Array.of(64, 64, 32, 96, 0, 0, 0, 0)
  const channel = (k) => [...unpackAtlasMap(k, colour, surface).slice(0, 4)]
  assert.deepEqual(channel('normal'), [128, 128, 255, 255])
  assert.deepEqual(channel('albedo'), [137, 255, 0, 255])
  assert.equal(channel('coverage')[0], 128)
  assert.equal(channel('depth')[0], 64)
  assert.equal(channel('roughness')[0], 191)
})
