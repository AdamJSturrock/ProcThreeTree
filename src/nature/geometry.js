import { nature } from './catalog.js'
import { makeBrush } from './brush.js'
import { cactus, succulent } from './arid.js'
import { bamboo, tropical, climbers } from './canopy.js'
import { fungi, timber, litter, moss } from './forest-floor.js'
import { herbs, plantations, landscaping } from './garden.js'
import { water, carnivores } from './water.js'
const generators = {
  cactus,
  succulent,
  bamboo,
  tropical,
  climber: climbers,
  fungus: fungi,
  moss,
  debris: (b) => (b.m.traits.startsWith('deadwood') ? timber(b) : litter(b)),
  herb: herbs,
  ornamental: herbs,
  scrub: herbs,
  plantation: plantations,
  landscaping,
  marine: water,
  aquatic: water,
  carnivorous: carnivores,
}
export function growNature(p, batch, rng) {
  const m = nature[p.species]
  const brush = makeBrush(batch, p, m, rng)
  generators[m.kind](brush)
  return brush.finish()
}
