import Planner from './planner.js?worker&inline'
import { planForest } from '../../src/forest/plan.js'
import { bakeImpostor } from '../../src/impostor.js'
import { forestAtlasOptions } from '../../src/forest/render.js'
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
  const atlases = new Map()
  let stopPlanning
  function plan(tags, options) {
    if (options.count <= 4096 || local) return planForest(tags, options)
    return new Promise((resolve, reject) => {
      let worker
      function finish() {
        worker?.terminate()
        stopPlanning = null
      }
      function fallback() {
        finish()
        try {
          resolve(planForest(tags, options))
        } catch (error) {
          reject(error)
        }
      }
      try {
        worker = new Planner()
        stopPlanning = () => {
          finish()
          resolve(null)
        }
        worker.onerror = (e) => {
          e.preventDefault()
          fallback()
        }
        worker.onmessage = ({ data }) => {
          finish()
          if (data.error) reject(Error(data.error))
          else resolve(data.plan)
        }
        worker.postMessage({ tags, options })
      } catch {
        fallback()
      }
    })
  }
  async function bake(renderer, models, progress, {grid=5,tile=128,parallax='single'} = {}) {
    const key = [grid, tile, parallax].join('/')
    const count = models.filter(t=>t && !t.recipe.planes).length
    if (count * (grid*tile)**2 > 32000000)
      throw Error('Atlas memory limit. Use fewer views or smaller tiles.')
    const id = revision,
      result = []
    for (const [index, tree] of models.entries()) {
      if (!tree || tree.recipe.planes) continue
      if (atlases.get(tree)?.key !== key) {
        progress(index + 1, models.length)
        await new Promise(requestAnimationFrame)
        if (id !== revision) return
        const atlas = bakeImpostor(renderer, tree, {...forestAtlasOptions, grid, tile, parallax})
        atlases.get(tree)?.atlas.dispose()
        atlases.set(tree, {atlas, key})
      }
      result[index] = atlases.get(tree).atlas
    }
    return result
  }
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
        atlases.get(tree)?.atlas.dispose()
        atlases.delete(tree)
        tree.dispose()
        cache.delete(key)
      }
  }
  return {
    plan,
    bake,
    cancel() {
      stopPlanning?.()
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
      stopPlanning?.()
      revision++
      worker?.terminate()
      trim(new Set())
    },
  }
}
