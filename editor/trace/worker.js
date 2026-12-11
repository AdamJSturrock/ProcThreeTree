import { buildBVH } from './bvh.js'
self.onmessage = ({ data }) => {
  try {
    const result = buildBVH(data)
    self.postMessage(result, [result.boxes.buffer, result.faces.buffer, result.attributes.buffer])
  } catch (error) {
    self.postMessage({ error: error.message })
  }
}
