# Crops

[Open all 32 crops](https://samg-coder.github.io/ProcThreeTree/?collection=crops) · [Browse Edible](https://samg-coder.github.io/ProcThreeTree/?tags=edible) · [Start with a strawberry](https://samg-coder.github.io/ProcThreeTree/?species=Garden+Strawberry)

![Four rows of eight crops in the order listed below](crops.webp)

Each thumbnail shows a separate fitted view. Use **Compare → True scale** in the editor to see the size difference between two models.

| Collection | Models from left to right |
| --- | --- |
| [Grains](https://samg-coder.github.io/ProcThreeTree/?collection=grains) | Bread wheat, barley, oats, rice, grain sorghum, maize, pearl millet, rye |
| [Pulses and oilseeds](https://samg-coder.github.io/ProcThreeTree/?collection=pulses) | Common sunflower, rapeseed, peanut, soybean, garden pea, common bean, lentil, chickpea |
| [Fruiting crops](https://samg-coder.github.io/ProcThreeTree/?collection=fruiting) | Tomato, aubergine, bell pepper, pumpkin, cucumber, garden strawberry, watermelon, courgette |
| [Leaf and root crops](https://samg-coder.github.io/ProcThreeTree/?collection=vegetables) | Cabbage, lettuce, beetroot, carrot, onion, leek, radish, potato |

## Filtering and detail

Choose **Asset type → Crops** for a field or kitchen garden. **Add tag → Edible** also includes selected trees and shrubs. Clear the Crops filter to see apple trees, blueberries and other food plants. Edible is a scene design tag only. It makes no claim about the safety of any plant or plant part.

**Close-up · 3D** builds the stems, leaves and reproductive structures as geometry. Try barley beside oats to compare awns and branching seed heads. Switch from pumpkin to courgette to see a ground runner beside a compact plant. A cereal preset can represent several tillers. Height, spread, density, seed, lean and colour are editable.

**Balanced**, **Game** and **Mobile** use flat, crossed, star or hash cards (2, 4, 6 or 8 triangles). The same procedural shapes feed both paths. An atlas with three silhouettes and one surface quadrant lets a close-up model switch to cards without loading new maps.

```js
import { createTree, findSpecies, planForest } from 'threejs-tree-gen'

const foods = findSpecies('edible')
const grains = findSpecies({ kind: 'crop', tags: ['grain'] })
const plant = createTree({ species: 'Tomato', seed: 411, detail: 'closeup' })
const field = planForest(
  { kind: 'crop', tags: ['grain'] },
  { seed: 123, count: 400, planes: 'cross', variant: 'ripe' },
)
```

## Model scope

The growth variants are visual presets. They do not simulate agricultural yields, underground root systems or the timing of harvest. Regions are suggestions for scene composition. These procedural interpretations have only had a partial photographic review.

Selected reference photographs from the NC State Extension Plant Toolbox include [maize](https://plants.ces.ncsu.edu/plants/zea-mays/), [peanut](https://plants.ces.ncsu.edu/plants/arachis-hypogaea/), [pumpkin](https://plants.ces.ncsu.edu/plants/cucurbita-maxima/) and [cabbage](https://plants.ces.ncsu.edu/plants/brassica-oleracea/).
