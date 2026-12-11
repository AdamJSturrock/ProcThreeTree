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
export const collections = {
  canopy: canopyCollection,
  global: globalCollection,
  latest: latestCollection,
  forest: forestCollection,
}
