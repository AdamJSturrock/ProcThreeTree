import { prepare } from './parts.js'
self.onmessage = ({ data: { part, recipe } }) => {
  try {
    const { data, buffers } = prepare(part, recipe)
    self.postMessage({ data }, buffers)
  } catch (e) {
    self.postMessage({ error: e.message })
  }
}
