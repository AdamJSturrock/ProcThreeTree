import { planForest } from '../../src/forest/plan.js'
self.onmessage = ({ data: { tags, options } }) => {
  try {
    self.postMessage({ plan: planForest(tags, options) })
  } catch (error) {
    self.postMessage({ error: error.message })
  }
}
