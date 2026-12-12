# Woodlands

[Open the 15 trees](https://samg-coder.github.io/ProcThreeTree/?collection=woodlands) · [Browse all plants](https://samg-coder.github.io/ProcThreeTree/) · [Editor guide](studio.md)

Each pair shows a whole tree in Balanced mode and an isolated leaf or shoot in Close-up. Both are rendered by TreeGen. The images are scaled independently. The models are procedural interpretations of the linked botanical descriptions, with simplified leaf arrangement and branching.

![Fifteen labelled trees and their foliage, from American Elm to Rubber Tree](woodlands.webp)

## Inspect a species

Select the tree name to orbit a shoot. Press **F** to frame the whole tree. In the library, choose **All categories → Woodlands · 15** and use **Add tag** to narrow the collection. Try **Riparian** for riverbanks or **Conifer** for the five conifers.

| Inspect in TreeGen | Botanical reference | Features in the preset |
| --- | --- | --- |
| [American Elm](https://samg-coder.github.io/ProcThreeTree/?species=American%20Elm&focus=foliage) | [Ulmus americana](https://plants.ces.ncsu.edu/plants/ulmus-americana/) | Arching limbs and a vase-shaped crown. The toothed blade has an uneven base. |
| [Black Walnut](https://samg-coder.github.io/ProcThreeTree/?species=Black%20Walnut&focus=foliage) | [Juglans nigra](https://landscapeplants.oregonstate.edu/plants/juglans-nigra) | Dark furrows and long compound leaves with nine pairs of leaflets. |
| [Eastern Cottonwood](https://samg-coder.github.io/ProcThreeTree/?species=Eastern%20Cottonwood&focus=foliage) | [Populus deltoides](https://landscapeplants.oregonstate.edu/plants/populus-deltoides) | An open crown with broad triangular leaves and a deeply ridged trunk. |
| [Western Redcedar](https://samg-coder.github.io/ProcThreeTree/?species=Western%20Redcedar&focus=foliage) | [Thuja plicata](https://landscapeplants.oregonstate.edu/plants/thuja-plicata) | Low, drooping branches and flattened sprays of overlapping scales. |
| [Giant Sequoia](https://samg-coder.github.io/ProcThreeTree/?species=Giant%20Sequoia&focus=foliage) | [Sequoiadendron giganteum](https://landscapeplants.oregonstate.edu/plants/sequoiadendron-giganteum) | A thick, slowly tapering trunk with reddish bark and a raised crown. The preset stops at the editor’s 30 m limit. |
| [English Yew](https://samg-coder.github.io/ProcThreeTree/?species=English%20Yew&focus=foliage) | [Taxus baccata](https://landscapeplants.oregonstate.edu/plants/taxus-baccata) | A low, dense crown with dark, flat sprays and a flared base. |
| [Sweet Chestnut](https://samg-coder.github.io/ProcThreeTree/?species=Sweet%20Chestnut&focus=foliage) | [Castanea sativa](https://landscapeplants.oregonstate.edu/plants/castanea-sativa) | A spreading crown and long, pointed leaves with coarse teeth. |
| [Small-leaved Lime](https://samg-coder.github.io/ProcThreeTree/?species=Small-leaved%20Lime&focus=foliage) | [Tilia cordata](https://landscapeplants.oregonstate.edu/plants/tilia-cordata) | Rounded crown with finely serrated, heart-shaped leaves. |
| [Japanese Zelkova](https://samg-coder.github.io/ProcThreeTree/?species=Japanese%20Zelkova&focus=foliage) | [Zelkova serrata](https://plants.ces.ncsu.edu/plants/zelkova-serrata/) | A fan of rising limbs with a copper autumn palette. |
| [Dawn Redwood](https://samg-coder.github.io/ProcThreeTree/?species=Dawn%20Redwood&focus=foliage) | [Metasequoia glyptostroboides](https://landscapeplants.oregonstate.edu/plants/metasequoia-glyptostroboides) | A tapered crown with light green needles arranged in two ranks. |
| [Neem](https://samg-coder.github.io/ProcThreeTree/?species=Neem&focus=foliage) | [Azadirachta indica](https://dbt.gov.in/storage/media/publication/Compendium.pdf#page=86) | Spreading branches with slender paired leaflets and a terminal leaflet. |
| [African Mahogany](https://samg-coder.github.io/ProcThreeTree/?species=African%20Mahogany&focus=foliage) | [Khaya senegalensis](https://powo.science.kew.org/taxon/urn%3Alsid%3Aipni.org%3Anames%3A578867-1/general-information) | A high rounded crown with four pairs of broad leaflets. |
| [Outeniqua Yellowwood](https://samg-coder.github.io/ProcThreeTree/?species=Outeniqua%20Yellowwood&focus=foliage) | [Afrocarpus falcatus](https://powo.science.kew.org/taxon/urn%3Alsid%3Aipni.org%3Anames%3A946473-1) | A tall trunk with narrow, curved leaves and a rounded canopy. |
| [Jarrah](https://samg-coder.github.io/ProcThreeTree/?species=Jarrah&focus=foliage) | [Eucalyptus marginata](https://powo.science.kew.org/taxon/urn%3Alsid%3Aipni.org%3Anames%3A593101-1/general-information) | Rough dark bark and hanging clusters of curved eucalyptus leaves. |
| [Rubber Tree](https://samg-coder.github.io/ProcThreeTree/?species=Rubber%20Tree&focus=foliage) | [Hevea brasiliensis](https://powo.science.kew.org/taxon/urn%3Alsid%3Aipni.org%3Anames%3A349913-1/general-information) | A slender trunk and leaves divided into three separate leaflets. |

## Use the presets in Three.js

```js
import { createTree, findSpecies } from 'threejs-tree-gen'

const tree = createTree({ species: 'Jarrah', detail: 'closeup', seed: 19029 })
scene.add(tree)

const riverbank = findSpecies({ kind: 'tree', tags: ['riparian', 'north-america'] })
```

The new records use IDs 156–170. Existing catalogue IDs and thumbnail paths are unchanged. Save the species name and seed to replay a specific tree. A tag query can draw different trees as its matching pool grows.

To reproduce the gallery frames, run these commands with Chromium installed. The first renders the library thumbnails. The second renders each close-up shoot. Both write PNGs under `dist/test`.

```sh
THUMBS=156-170 node test/gpu.js
THUMBS=156-170 ENTRY=test/canopy.js node test/gpu.js
```
