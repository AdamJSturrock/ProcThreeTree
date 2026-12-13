import { createMeshLOD, planTreeLODs } from '../src/lod.js'
import { getLeafTransforms } from '../src/leaf-transforms.js'

// Write the same mesh levels as the LOD bundle, excluding the final image.
export function leafDocument(tree, options) {
  const { profile, levels } = planTreeLODs(tree, options)
  const doc = {
    version: 1,
    species: tree.recipe.species,
    seed: tree.recipe.seed,
    profile,
    space: 'tree-local',
    units: 'metres',
    quaternionOrder: 'xyzw',
    sizeOrder: ['width', 'length'],
    levels: [],
  }
  for (const { level, factor, impostor } of levels) {
    if (impostor) continue
    const model = factor === 1 ? tree : createMeshLOD(tree, factor)
    try {
      doc.levels.push({ level, factor, leaves: getLeafTransforms(model) })
    } finally {
      if (model !== tree) model.dispose()
    }
  }
  return doc
}
