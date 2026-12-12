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
  landscapes: collection(186, 210),
  prairieMix: collection(186, 190),
  heathMix: collection(190, 194),
  duneMix: collection(194, 198),
  savannaMix: collection(198, 202),
  montaneMix: collection(202, 206),
  floodplainMix: collection(206, 210),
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
