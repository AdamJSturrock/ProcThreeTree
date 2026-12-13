import { countryPlans } from '../countries.js'
import { usa } from './usa.js'
import { canada } from './canada.js'
import { mexico } from './mexico.js'
import { australia } from './australia.js'
import { japan } from './japan.js'
import { china } from './china.js'
import { colombia } from './colombia.js'
import { india } from './india.js'
import { southafrica } from './south-africa.js'
import { uk } from './uk.js'

const groups = {
  usa,
  canada,
  mexico,
  australia,
  japan,
  china,
  colombia,
  india,
  'south-africa': southafrica,
  uk,
}
export const countryPlants = Object.entries(groups)
  .flatMap(([key, list]) => list.map((p) => ({ ...p, country: key })))
  .sort((a, b) => a.id - b.id)

const select = (fn) =>
  Object.fromEntries(
    countryPlants.flatMap((plant) => {
      const value = fn(plant)
      return value ? [[plant.name, value]] : []
    }),
  )
export const countryTrees = select((p) => p.crown && p.recipe)
export const countryShrubs = select((p) => p.type === 'Shrub' && p.recipe)
export const countryFlowers = select((p) => p.type === 'Flower' && p.recipe)
export const countryGrasses = select((p) => p.type === 'Grass' && p.recipe)
export const countryLeaves = select((p) => p.profile)
export const countryCrowns = select((p) => p.crown)
export const countryRows = countryPlants.map((p) => [
  p.name,
  p.latin,
  p.type,
  countryPlans[p.country][1] + ' ' + p.country,
  p.habitat,
  p.traits,
])

// Photo sources are kept separate from distribution and measurement evidence.
const photos = {
  'Velvet Mesquite': 'Neltuma_velutina',
  'Alaska Yellow Cedar': 'Callitropsis_nootkatensis',
  'Chinese Quince': 'Pseudocydonia_sinensis',
}
export const countryPhotos = select(({ name, latin, note }) => {
  if (latin === 'Stipa grandis')
    return ['IUCN · Marie Fischborn', 'https://www.flickr.com/photos/iucnweb/9469241399/', note]
  if (photos[name]) return ['Wikipedia', 'https://en.wikipedia.org/wiki/' + photos[name], note]
  return [
    'Wikimedia Commons',
    'https://commons.wikimedia.org/wiki/Category:' + latin.replaceAll(' ', '_'),
    note,
  ]
})
