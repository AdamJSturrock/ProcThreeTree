import { strToU8, zipSync } from 'fflate'
import { getForestBuffers } from '../../src/forest/buffers.js'

export function meshletBundle(forest) {
  const files = {}
  let index = 0
  const manifest = JSON.stringify(
    { version: 1, plan: forest.plan, ...getForestBuffers(forest) },
    (_, value) => {
      if (!ArrayBuffer.isView(value)) return value
      const file = `buffers/${index++}.bin`
      files[file] = new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
      return { file, type: value.constructor.name, length: value.length, byteLength: value.byteLength }
    },
    forest.plan.instances.length > 4096 ? 0 : 2,
  )
  files['scene.json'] = strToU8(manifest)
  return zipSync(files, { level: 0 })
}
