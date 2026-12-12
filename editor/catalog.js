import { speciesCatalog } from '../src/catalog.js'

// Keep existing gallery URLs usable after the new releases.
const collection = (first, last) =>
  Object.fromEntries(
    speciesCatalog
      .slice(first, last)
      .map(({ name, botanicalName, type }) => [name, [botanicalName, type]]),
  )
export const catalog = collection(0)
export const globalCollection = collection(16, 26)
export const latestCollection = collection(26, 36)
export const forestCollection = collection(36, 56)
export const canopyCollection = collection(56, 66)
export const biomeCollection = collection(66, 86)
export const centuryCollection = collection(86, 100)
export const collections = {
  understorey: collection(171, 186),
  woodlands: collection(156, 171),
  habitats: collection(131, 156),
  century: centuryCollection,
  biomes: biomeCollection,
  canopy: canopyCollection,
  global: globalCollection,
  latest: latestCollection,
  forest: forestCollection,
}
