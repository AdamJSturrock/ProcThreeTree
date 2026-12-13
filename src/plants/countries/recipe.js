// Model lengths are metres. Leaf width is a half-width relative to the blade.
// Keep the seed and numeric thumbnail ID tied to the specimen, regardless of sorting.
import { tree } from '../regions.js'
import { shrub } from '../profiles.js'

export function plant(id, name, latin, region, habitat, traits, note, model) {
  const seed = 420000 + id * 193
  const recipe = { ...model.recipe, seed }
  return { id, name, latin, region, habitat, traits, note, ...model, recipe }
}

// Stem tuple follows regions.tree. Each crown has five radii from the
// first branch tier to the tip, independent of the foliage profile.
export function canopy(type, stem, leaves, bark, crown, profile, options = {}) {
  return { type, recipe: { ...tree(0, stem, leaves, bark), ...options }, crown, profile }
}

export function bush(form, profile, options = {}) {
  return { type: 'Shrub', recipe: { ...shrub(...form), ...options }, profile }
}

// count is the number of rays or petals per head, stems the patch population.
// Stem and flower dimensions below are in units of the full plant height.
export function flower(
  height,
  spread,
  leaf,
  tips,
  form,
  count,
  size,
  core,
  stems,
  bladeLength,
  bladeWidth,
  stature,
) {
  return {
    type: 'Flower',
    recipe: {
      height,
      spread,
      leaf,
      tips,
      form,
      count,
      size,
      core,
      stems,
      bladeLength,
      bladeWidth,
      stature,
    },
  }
}

export function grass(height, spread, leaf, tips, form, count, size, rise, arch, heads, panicle) {
  return {
    type: 'Grass',
    recipe: { height, spread, leaf, tips, form, count, size, rise, arch, heads, panicle },
  }
}
