import ForestWorker from './worker.js?worker&inline'
import { createForestModel } from '../../src/forest/model.js'
import { ThreeJSTreeGen } from '../../src/tree.js'
import { hydrate, parts } from '../parts.js'

function unpack(data) {
  const prepared = {}
  for (const part of parts) prepared[part] = hydrate(part, data.recipe, data[part])
  return new ThreeJSTreeGen(data.recipe, prepared)
}

// Grow one model at a time to bound peak memory. A superseded build can
// finish its current model, but never queues the rest of its palette.
export function modelCache() {
  let worker,
    local = false,
    revision = 0,
    pending = Promise.resolve()
  const cache = new Map()
  function generate(input, options) {
    return new Promise((resolve, reject) => {
      function fallback() {
        local = true
        worker?.terminate()
        setTimeout(() => {
          try {
            resolve(createForestModel(input, options))
          } catch (error) {
            reject(error)
          }
        }, 0)
      }
      if (local) return fallback()
      try {
        worker ??= new ForestWorker()
        worker.onmessage = ({ data }) => {
          try {
            if (data.error) throw Error(data.error)
            resolve(unpack(data))
          } catch (error) {
            reject(error)
          }
        }
        worker.onerror = (event) => {
          event.preventDefault()
          fallback()
        }
        worker.postMessage({ input, options })
      } catch {
        fallback()
      }
    })
  }
  function trim(keep) {
    for (const [key, tree] of cache)
      if (!keep.has(tree)) {
        tree.dispose()
        cache.delete(key)
      }
  }
  return {
    cancel() {
      revision++
    },
    load(plan, options, progress) {
      const id = ++revision
      async function run() {
        const models = []
        const indices = new Set(plan.instances.map((p) => p.model))
        let i = 0
        for (const index of indices) {
          if (revision !== id) return
          const input = plan.models[index]
          const key = JSON.stringify([input, options])
          progress(++i, indices.size)
          if (!cache.has(key)) cache.set(key, await generate(input, options))
          models[index] = cache.get(key)
        }
        if (id === revision) return models
      }
      pending = pending.then(run, run)
      return pending
    },
    retain(models) {
      trim(new Set(models))
    },
    dispose() {
      revision++
      worker?.terminate()
      trim(new Set())
    },
  }
}
