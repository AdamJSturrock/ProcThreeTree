import { customOrgan } from '../src/designer.js'
import { plantKind } from '../src/catalog.js'
import { presets } from '../src/rules.js'
import { floweringShape, fruitShape } from '../src/plants/catalog.js'

// Keep the catalogue measurements and the first model opened by the editor in sync.
export function specimenDetail(name, profile = 'full') {
  if (profile !== 'full') return 'balanced'
  const shape = presets[name]?.shape
  if (
    ['flower', 'crop', 'fern'].includes(plantKind[name]) ||
    (plantKind[name] === 'tree' &&
      (floweringShape(shape) || fruitShape(shape) || customOrgan(presets[name])))
  )
    return 'closeup'
  return 'balanced'
}
