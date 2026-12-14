// Snapshot real, resolved settings. Names are replaced by the same "species"
// marker in both training and inference, including multiword botanical names.
import { assetCatalog } from '../../src/catalog.js'
import { limits, rules } from '../../src/rules.js'
import { designerOptions } from '../../src/designer.js'

const trees = assetCatalog
  .filter((a) => a.isTree)
  .map(({ name }) => {
    const p = rules({ species: name })
    const tags = ['barkType/' + p.barkType]
    for (const [key, group, lo, hi, a, b] of [
      ['spread', 'width', 0.28, 0.57, 'narrow', 'wide'],
      ['height', 'height', 6, 16, 'short', 'tall'],
      ['density', 'density', 0.8, 1.3, 'sparse', 'dense'],
      ['radius', 'radius', 0.22, 0.48, 'thin', 'thick'],
      ['bend', 'bend', 0.18, 0.75, 'straight', 'twisted'],
      ['leafSize', 'size', 0.14, 0.31, 'small', 'large'],
      ['branches', 'branches', 14, 37, 'few', 'many'],
      ['start', 'start', 0.13, 0.4, 'low', 'high'],
    ]) {
      if (p[key] <= lo) tags.push(group + '/' + a)
      if (p[key] >= hi) tags.push(group + '/' + b)
    }
    for (const key of ['leafForm', 'margin', 'arrangement', 'venation', 'organ']) {
      if (p[key] !== 'native') tags.push(key + '/' + p[key])
    }
    const controls = Object.fromEntries(
      Object.keys(limits)
        .filter((k) => typeof p[k] === 'number')
        .map((k) => [k, p[k]]),
    )
    return { name, tags, controls }
  })
console.log(JSON.stringify({ trees, options: designerOptions, limits }))
