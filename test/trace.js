import * as T from 'three'
import { createTree } from '../src/index.js'
import { frame } from '../editor/studio.js'
import { buildBVH, traceInput } from '../editor/trace/bvh.js'
import { createTracer, defaults } from '../editor/trace/renderer.js'
const post = (key, body) => fetch('/' + key, { method: 'POST', body })
async function run() {
  const renderer = new T.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true })
  const camera = new T.PerspectiveCamera(28, 1, 0.01, 1000)
  const tree = createTree({ resolution: 256 })
  renderer.setSize(144, 144)
  frame(tree, camera)
  const data = buildBVH(traceInput(tree))
  const tracer = createTracer(renderer, tree, data)
  const settings = { ...defaults, samples: 3 }
  const light = { angle: -48, elevation: 42, power: 3.55, sky: 1.59 }
  const gl = renderer.getContext()
  renderer.setSize(1659, 1244)
  tracer.reset(camera, settings, light)
  if (tracer.dimensions !== '1659 × 1244') throw Error('Native trace was downscaled')
  tracer.reset(camera, { ...settings, resolution: 768 }, light)
  if (tracer.dimensions !== '768 × 576') throw Error('Resolution cap ignored')
  renderer.setSize(144, 144)
  const stats = []
  for (const [skyMode, floorMode] of [
    [0, 2],
    [1, 1],
    [2, 4],
    [3, 5],
    [4, 0],
  ]) {
    Object.assign(settings, { skyMode, floorMode })
    tracer.reset(camera, settings, light)
    if (tracer.samples !== 0) throw Error('Samples not reset')
    while (tracer.samples < settings.samples) {
      tracer.advance(camera, settings)
      await new Promise(requestAnimationFrame)
    }
    const pixels = new Uint8Array(144 * 144 * 4)
    gl.readPixels(0, 0, 144, 144, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL error')
    stats.push(pixels.reduce((sum, v) => sum + v, 0))
    await post('path' + skyMode, renderer.domElement.toDataURL())
  }
  if (new Set(stats).size !== stats.length || stats.some((v) => v < 144 * 144 * 270))
    throw Error('No lighting variation')
  // Repeat an identical sample sequence with only the transport term changed.
  // With the primary sky and sun fixed, the differences must come from hits.
  renderer.setSize(80, 80)
  async function measure(indirect, transmission) {
    Object.assign(settings, {
      skyMode: 0,
      floorMode: 1,
      samples: 4,
      denoise: false,
      indirect,
      transmission,
    })
    tracer.reset(camera, settings, light)
    while (tracer.samples < settings.samples) {
      tracer.advance(camera, settings)
      await new Promise(requestAnimationFrame)
    }
    const pixels = new Uint8Array(80 * 80 * 4)
    gl.readPixels(0, 0, 80, 80, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    if (gl.getError() !== gl.NO_ERROR) throw Error('Transfer render failed')
    return pixels
  }
  const direct = await measure(0, 0.36)
  const bounced = await measure(1, 0.36)
  const opaque = await measure(1, 0)
  let lifted = 0,
    transmitted = 0
  for (let i = 0; i < direct.length; i += 4) {
    if (bounced[i + 1] > direct[i + 1] + 4) lifted++
    if (Math.abs(opaque[i + 1] - bounced[i + 1]) > 4) transmitted++
  }
  if (lifted < 200 || transmitted < 50)
    throw Error('Missing indirect or transmitted light ' + [lifted, transmitted])
  tracer.dispose()
  tree.dispose()
  await post('result', 'PASS path tracing ' + JSON.stringify(stats))
}
run()
