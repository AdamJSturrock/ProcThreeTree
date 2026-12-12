import TreeWorker from './worker.js?worker&inline'
import { parts, partKey, prepare, hydrate } from './parts.js'
import { ThreeJSTreeGen } from '../src/index.js'

// One in-flight calculation and one replaceable request per independent part.
// Keep at most the currently displayed resources and the incoming arrays.
function channel(part) {
  let worker,
    active,
    next,
    local = false
  const finish = ({ data, error }) => {
    if (error) active.reject(Error(error))
    else active.resolve(data)
    active = null
    if (next) {
      const job = next
      next = null
      start(job)
    }
  }
  function start(job) {
    active = job
    if (!local) {
      try {
        if (!worker) {
          worker = new TreeWorker()
          worker.onmessage = (e) => finish(e.data)
          worker.onerror = (e) => {
            e.preventDefault()
            worker.terminate()
            local = true
            start(active)
          }
        }
        worker.postMessage({ part, recipe: job.recipe })
        return
      } catch {
        local = true
      }
    }
    // Browsers that disallow blob workers can still open the standalone editor.
    setTimeout(() => {
      try {
        finish(prepare(part, job.recipe))
      } catch (e) {
        finish({ error: e.message })
      }
    }, 0)
  }
  return (key, recipe) => {
    if (next?.key === key) return next.promise
    if (next) {
      next.resolve(null)
      next = null
    }
    if (active?.key === key) return active.promise
    const job = { key, recipe }
    job.promise = new Promise((resolve, reject) => Object.assign(job, { resolve, reject }))
    if (active) next = job
    else start(job)
    return job.promise
  }
}
export function generator() {
  const workers = Object.fromEntries(parts.map((p) => [p, channel(p)]))
  const cache = {}
  let revision = 0,
    tree
  return async (recipe) => {
    const id = ++revision
    const keys = Object.fromEntries(parts.map((p) => [p, partKey(p, recipe)]))
    const changed = parts.filter((p) => cache[p]?.key !== keys[p])
    const incoming = await Promise.all(changed.map((part) => workers[part](keys[part], recipe)))
    if (revision !== id) return null
    const prepared = {}
    for (const part of parts) {
      const i = changed.indexOf(part)
      prepared[part] = i < 0 ? cache[part].resource : hydrate(part, recipe, incoming[i])
    }
    if (!tree) tree = new ThreeJSTreeGen(recipe, prepared)
    else {
      // Keep the two materials and their compiled programs across edits.
      for (const key of Object.keys(tree.recipe)) if (!(key in recipe)) delete tree.recipe[key]
      Object.assign(tree.recipe, recipe)
      tree.name = recipe.species
      const { wood, foliage, bounds, leaves } = prepared.geometry
      tree.bounds = bounds
      tree.stats = { leaves, triangles: (wood.index.count + foliage.index.count) / 3 }
      for (const mesh of tree.children) {
        const name = mesh.name
        mesh.geometry = name === 'bark' ? wood : foliage
        mesh.visible = mesh.geometry.index.count > 0
        if (changed.includes(name)) {
          const { albedo, normal, orm } = (tree.maps[name] = prepared[name])
          Object.assign(mesh.material, { map: albedo, normalMap: normal, aoMap: orm, roughnessMap: orm })
        }
      }
    }
    for (const part of changed) {
      const old = cache[part]?.resource
      if (old) {
        if (part === 'geometry') {
          old.wood.dispose()
          old.foliage.dispose()
        } else for (const t of Object.values(old)) t.dispose()
      }
      cache[part] = { key: keys[part], resource: prepared[part] }
    }
    return { tree, changed }
  }
}
