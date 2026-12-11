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
  tracer.dispose()
  tree.dispose()
  await post('result', 'PASS path tracing ' + JSON.stringify(stats))
}
run()
