# Field collections

[Browse all 100 plants](https://samg-coder.github.io/ProcThreeTree/?collection=flora) in the editor. Choose a collection under **Field collections** to narrow the library. The regional groups cover several habitats, including gardens. Use habitat tags to select neighbours for a particular site. Heights are preset scene sizes, in metres.

Each name opens the specimen. The botanical links search Kew’s Plants of the World Online. These procedural models depict one growth stage or season per preset. They are artistic interpretations and have not all been validated against photos.

![All ten collections in table order](field.webp)

## How to compare them

Read each row from left to right in the same order as the tables. Select **Fit** to compare silhouettes or choose a fixed scale to compare sizes. In the full profile, **Inspect bloom** frames one of the 3D flowers. Grasses and distant flowers use procedural cutouts. Shrub fruit and small florets use crossed or individual textured blades.

Collection names also work as location tags. A region tag can include earlier species from the same area. Combine it with a habitat to narrow the selection.

```js
import { findSpecies, planForest } from 'threejs-tree-gen'

const species = findSpecies(['eastern-australia', 'woodland']).map(plant => plant.name)
const plan = planForest({}, { species, count: 240, speciesLimit: species.length, seed: 192 })
```

## Selected form references

- [Longleaf Pine](https://plants.ces.ncsu.edu/plants/pinus-palustris/) uses a high, irregular crown with foliage toward the ends of the shoots.
- The white bracts on [Flowering Dogwood](https://plants.ces.ncsu.edu/plants/cornus-florida/) have a notch. [Kousa Dogwood](https://plants.ces.ncsu.edu/plants/cornus-kousa/) has pointed bracts.
- [American Beautyberry](https://plants.ces.ncsu.edu/plants/callicarpa-americana/) bears clusters along the shoot. [Northern Sea Oats](https://plants.ces.ncsu.edu/plants/chasmanthium-latifolium/) has flattened, drooping spikelets and [Blue Grama](https://plants.ces.ncsu.edu/plants/bouteloua-gracilis/) has one-sided combs.
- Compare the whorl of three leaves on [Great White Trillium](https://plants.ces.ncsu.edu/plants/trillium-grandiflorum/), the spurs on [Wild Columbine](https://plants.ces.ncsu.edu/plants/aquilegia-canadensis/) and the fluted corona on [Wild Daffodil](https://plants.ces.ncsu.edu/plants/narcissus-pseudonarcissus/).

## [Southeastern US](https://samg-coder.github.io/ProcThreeTree/?collection=southeastUS)

| Species | Botanical name | Type | Height (m) | Features |
| --- | --- | --- | ---: | --- |
| [Longleaf Pine](https://samg-coder.github.io/ProcThreeTree/?species=Longleaf%20Pine) | [*Pinus palustris*](https://powo.science.kew.org/results?q=Pinus%20palustris) | Conifer | 26 | evergreen open long-needles |
| [Water Oak](https://samg-coder.github.io/ProcThreeTree/?species=Water%20Oak) | [*Quercus nigra*](https://powo.science.kew.org/results?q=Quercus%20nigra) | Broadleaf | 19 | deciduous rounded spoon-leaved |
| [Flowering Dogwood](https://samg-coder.github.io/ProcThreeTree/?species=Flowering%20Dogwood) | [*Cornus florida*](https://powo.science.kew.org/results?q=Cornus%20florida) | Flowering | 6.7 | deciduous flowering white tiered |
| [Sweetbay Magnolia](https://samg-coder.github.io/ProcThreeTree/?species=Sweetbay%20Magnolia) | [*Magnolia virginiana*](https://powo.science.kew.org/results?q=Magnolia%20virginiana) | Flowering | 10.2 | semi-evergreen flowering cream fragrant |
| [American Beautyberry](https://samg-coder.github.io/ProcThreeTree/?species=American%20Beautyberry) | [*Callicarpa americana*](https://powo.science.kew.org/results?q=Callicarpa%20americana) | Shrub | 1.74 | deciduous purple berries arching |
| [Oakleaf Hydrangea](https://samg-coder.github.io/ProcThreeTree/?species=Oakleaf%20Hydrangea) | [*Hydrangea quercifolia*](https://powo.science.kew.org/results?q=Hydrangea%20quercifolia) | Shrub | 1.92 | deciduous white flowering lobed |
| [Northern Sea Oats](https://samg-coder.github.io/ProcThreeTree/?species=Northern%20Sea%20Oats) | [*Chasmanthium latifolium*](https://powo.science.kew.org/results?q=Chasmanthium%20latifolium) | Grass | 0.94 | shade flat drooping |
| [Wiregrass](https://samg-coder.github.io/ProcThreeTree/?species=Wiregrass) | [*Aristida stricta*](https://powo.science.kew.org/results?q=Aristida%20stricta) | Grass | 0.73 | fine tufted awned |
| [Cardinal Flower](https://samg-coder.github.io/ProcThreeTree/?species=Cardinal%20Flower) | [*Lobelia cardinalis*](https://powo.science.kew.org/results?q=Lobelia%20cardinalis) | Flower | 1.02 | red spire perennial |
| [Wild Columbine](https://samg-coder.github.io/ProcThreeTree/?species=Wild%20Columbine) | [*Aquilegia canadensis*](https://powo.science.kew.org/results?q=Aquilegia%20canadensis) | Flower | 0.58 | red nodding spurred |

## [Great Lakes](https://samg-coder.github.io/ProcThreeTree/?collection=lakes)

| Species | Botanical name | Type | Height (m) | Features |
| --- | --- | --- | ---: | --- |
| [Eastern Hemlock](https://samg-coder.github.io/ProcThreeTree/?species=Eastern%20Hemlock) | [*Tsuga canadensis*](https://powo.science.kew.org/results?q=Tsuga%20canadensis) | Conifer | 23 | evergreen pendulous tiered |
| [American Basswood](https://samg-coder.github.io/ProcThreeTree/?species=American%20Basswood) | [*Tilia americana*](https://powo.science.kew.org/results?q=Tilia%20americana) | Broadleaf | 22 | deciduous heart-shaped shade |
| [Kentucky Coffeetree](https://samg-coder.github.io/ProcThreeTree/?species=Kentucky%20Coffeetree) | [*Gymnocladus dioicus*](https://powo.science.kew.org/results?q=Gymnocladus%20dioicus) | Broadleaf | 17 | deciduous open bipinnate |
| [American Hophornbeam](https://samg-coder.github.io/ProcThreeTree/?species=American%20Hophornbeam) | [*Ostrya virginiana*](https://powo.science.kew.org/results?q=Ostrya%20virginiana) | Broadleaf | 11.4 | deciduous oval shaggy |
| [Highbush Blueberry](https://samg-coder.github.io/ProcThreeTree/?species=Highbush%20Blueberry) | [*Vaccinium corymbosum*](https://powo.science.kew.org/results?q=Vaccinium%20corymbosum) | Shrub | 1.61 | blue berries deciduous |
| [Red Osier Dogwood](https://samg-coder.github.io/ProcThreeTree/?species=Red%20Osier%20Dogwood) | [*Cornus sericea*](https://powo.science.kew.org/results?q=Cornus%20sericea) | Shrub | 2.27 | white berries deciduous red-stems |
| [Switchgrass](https://samg-coder.github.io/ProcThreeTree/?species=Switchgrass) | [*Panicum virgatum*](https://powo.science.kew.org/results?q=Panicum%20virgatum) | Grass | 1.56 | upright airy perennial |
| [Canada Wild Rye](https://samg-coder.github.io/ProcThreeTree/?species=Canada%20Wild%20Rye) | [*Elymus canadensis*](https://powo.science.kew.org/results?q=Elymus%20canadensis) | Grass | 1.24 | nodding awned perennial |
| [Great White Trillium](https://samg-coder.github.io/ProcThreeTree/?species=Great%20White%20Trillium) | [*Trillium grandiflorum*](https://powo.science.kew.org/results?q=Trillium%20grandiflorum) | Flower | 0.34 | white spring perennial |
| [Wild Bergamot](https://samg-coder.github.io/ProcThreeTree/?species=Wild%20Bergamot) | [*Monarda fistulosa*](https://powo.science.kew.org/results?q=Monarda%20fistulosa) | Flower | 0.95 | lavender tufted perennial |

## [Rockies and High Plains](https://samg-coder.github.io/ProcThreeTree/?collection=interiorWest)

| Species | Botanical name | Type | Height (m) | Features |
| --- | --- | --- | ---: | --- |
| [Ponderosa Pine](https://samg-coder.github.io/ProcThreeTree/?species=Ponderosa%20Pine) | [*Pinus ponderosa*](https://powo.science.kew.org/results?q=Pinus%20ponderosa) | Conifer | 28 | evergreen tall orange-bark |
| [Subalpine Fir](https://samg-coder.github.io/ProcThreeTree/?species=Subalpine%20Fir) | [*Abies lasiocarpa*](https://powo.science.kew.org/results?q=Abies%20lasiocarpa) | Conifer | 20 | evergreen narrow spire blue-green |
| [Rocky Mountain Juniper](https://samg-coder.github.io/ProcThreeTree/?species=Rocky%20Mountain%20Juniper) | [*Juniperus scopulorum*](https://powo.science.kew.org/results?q=Juniperus%20scopulorum) | Conifer | 7.35 | evergreen scale-leaved blue |
| [Boxelder](https://samg-coder.github.io/ProcThreeTree/?species=Boxelder) | [*Acer negundo*](https://powo.science.kew.org/results?q=Acer%20negundo) | Broadleaf | 13 | deciduous compound irregular |
| [Antelope Bitterbrush](https://samg-coder.github.io/ProcThreeTree/?species=Antelope%20Bitterbrush) | [*Purshia tridentata*](https://powo.science.kew.org/results?q=Purshia%20tridentata) | Shrub | 1.06 | yellow flowering low |
| [Mountain Snowberry](https://samg-coder.github.io/ProcThreeTree/?species=Mountain%20Snowberry) | [*Symphoricarpos oreophilus*](https://powo.science.kew.org/results?q=Symphoricarpos%20oreophilus) | Shrub | 0.91 | deciduous white berries low |
| [Blue Grama](https://samg-coder.github.io/ProcThreeTree/?species=Blue%20Grama) | [*Bouteloua gracilis*](https://powo.science.kew.org/results?q=Bouteloua%20gracilis) | Grass | 0.43 | comb low tufted |
| [Sideoats Grama](https://samg-coder.github.io/ProcThreeTree/?species=Sideoats%20Grama) | [*Bouteloua curtipendula*](https://powo.science.kew.org/results?q=Bouteloua%20curtipendula) | Grass | 0.81 | pendant unilateral |
| [Blanketflower](https://samg-coder.github.io/ProcThreeTree/?species=Blanketflower) | [*Gaillardia aristata*](https://powo.science.kew.org/results?q=Gaillardia%20aristata) | Flower | 0.61 | yellow red bicolour |
| [Prairie Coneflower](https://samg-coder.github.io/ProcThreeTree/?species=Prairie%20Coneflower) | [*Ratibida columnifera*](https://powo.science.kew.org/results?q=Ratibida%20columnifera) | Flower | 0.754 | yellow columnar drooping |

## [British hedgerows](https://samg-coder.github.io/ProcThreeTree/?collection=british)

| Species | Botanical name | Type | Height (m) | Features |
| --- | --- | --- | ---: | --- |
| [European Rowan](https://samg-coder.github.io/ProcThreeTree/?species=European%20Rowan) | [*Sorbus aucuparia*](https://powo.science.kew.org/results?q=Sorbus%20aucuparia) | Broadleaf | 10.4 | deciduous compound open |
| [Field Maple](https://samg-coder.github.io/ProcThreeTree/?species=Field%20Maple) | [*Acer campestre*](https://powo.science.kew.org/results?q=Acer%20campestre) | Broadleaf | 11 | deciduous lobed rounded |
| [Common Hawthorn](https://samg-coder.github.io/ProcThreeTree/?species=Common%20Hawthorn) | [*Crataegus monogyna*](https://powo.science.kew.org/results?q=Crataegus%20monogyna) | Flowering | 6.25 | deciduous white flowering thorny |
| [White Willow](https://samg-coder.github.io/ProcThreeTree/?species=White%20Willow) | [*Salix alba*](https://powo.science.kew.org/results?q=Salix%20alba) | Broadleaf | 18 | deciduous silver arching |
| [Blackthorn](https://samg-coder.github.io/ProcThreeTree/?species=Blackthorn) | [*Prunus spinosa*](https://powo.science.kew.org/results?q=Prunus%20spinosa) | Shrub | 2.84 | deciduous blue berries thorny |
| [Dog Rose](https://samg-coder.github.io/ProcThreeTree/?species=Dog%20Rose) | [*Rosa canina*](https://powo.science.kew.org/results?q=Rosa%20canina) | Shrub | 2.02 | pink flowering arching |
| [Quaking Grass](https://samg-coder.github.io/ProcThreeTree/?species=Quaking%20Grass) | [*Briza media*](https://powo.science.kew.org/results?q=Briza%20media) | Grass | 0.51 | drooping heart-shaped |
| [Crested Dog’s-tail](https://samg-coder.github.io/ProcThreeTree/?species=Crested%20Dog%E2%80%99s-tail) | [*Cynosurus cristatus*](https://powo.science.kew.org/results?q=Cynosurus%20cristatus) | Grass | 0.57 | upright narrow |
| [Common Snowdrop](https://samg-coder.github.io/ProcThreeTree/?species=Common%20Snowdrop) | [*Galanthus nivalis*](https://powo.science.kew.org/results?q=Galanthus%20nivalis) | Flower | 0.172 | white nodding winter |
| [Wild Daffodil](https://samg-coder.github.io/ProcThreeTree/?species=Wild%20Daffodil) | [*Narcissus pseudonarcissus*](https://powo.science.kew.org/results?q=Narcissus%20pseudonarcissus) | Flower | 0.321 | yellow trumpet spring |

## [Mediterranean basin](https://samg-coder.github.io/ProcThreeTree/?collection=medBasin)

| Species | Botanical name | Type | Height (m) | Features |
| --- | --- | --- | ---: | --- |
| [Oriental Plane](https://samg-coder.github.io/ProcThreeTree/?species=Oriental%20Plane) | [*Platanus orientalis*](https://powo.science.kew.org/results?q=Platanus%20orientalis) | Broadleaf | 23 | deciduous mottled lobed |
| [Carob](https://samg-coder.github.io/ProcThreeTree/?species=Carob) | [*Ceratonia siliqua*](https://powo.science.kew.org/results?q=Ceratonia%20siliqua) | Broadleaf | 8.2 | evergreen rounded leathery |
| [European Nettle Tree](https://samg-coder.github.io/ProcThreeTree/?species=European%20Nettle%20Tree) | [*Celtis australis*](https://powo.science.kew.org/results?q=Celtis%20australis) | Broadleaf | 14.6 | deciduous spreading serrated |
| [Strawberry Tree](https://samg-coder.github.io/ProcThreeTree/?species=Strawberry%20Tree) | [*Arbutus unedo*](https://powo.science.kew.org/results?q=Arbutus%20unedo) | Broadleaf | 5.9 | evergreen peeling glossy |
| [Spanish Broom](https://samg-coder.github.io/ProcThreeTree/?species=Spanish%20Broom) | [*Spartium junceum*](https://powo.science.kew.org/results?q=Spartium%20junceum) | Shrub | 2.48 | yellow flowering upright |
| [Myrtle](https://samg-coder.github.io/ProcThreeTree/?species=Myrtle) | [*Myrtus communis*](https://powo.science.kew.org/results?q=Myrtus%20communis) | Shrub | 1.81 | evergreen white flowering |
| [Hare’s-tail Grass](https://samg-coder.github.io/ProcThreeTree/?species=Hare%E2%80%99s-tail%20Grass) | [*Lagurus ovatus*](https://powo.science.kew.org/results?q=Lagurus%20ovatus) | Grass | 0.405 | white fluffy annual |
| [Giant Feather Grass](https://samg-coder.github.io/ProcThreeTree/?species=Giant%20Feather%20Grass) | [*Celtica gigantea*](https://powo.science.kew.org/results?q=Celtica%20gigantea) | Grass | 1.87 | arching airy golden |
| [Autumn Daffodil](https://samg-coder.github.io/ProcThreeTree/?species=Autumn%20Daffodil) | [*Sternbergia lutea*](https://powo.science.kew.org/results?q=Sternbergia%20lutea) | Flower | 0.206 | yellow autumn bulb |
| [Cretan Sowbread](https://samg-coder.github.io/ProcThreeTree/?species=Cretan%20Sowbread) | [*Cyclamen creticum*](https://powo.science.kew.org/results?q=Cyclamen%20creticum) | Flower | 0.156 | white reflexed spring |

## [East Asian forests](https://samg-coder.github.io/ProcThreeTree/?collection=eastAsia)

| Species | Botanical name | Type | Height (m) | Features |
| --- | --- | --- | ---: | --- |
| [Katsura](https://samg-coder.github.io/ProcThreeTree/?species=Katsura) | [*Cercidiphyllum japonicum*](https://powo.science.kew.org/results?q=Cercidiphyllum%20japonicum) | Broadleaf | 17.7 | deciduous heart-shaped upright |
| [Hinoki Cypress](https://samg-coder.github.io/ProcThreeTree/?species=Hinoki%20Cypress) | [*Chamaecyparis obtusa*](https://powo.science.kew.org/results?q=Chamaecyparis%20obtusa) | Conifer | 22 | evergreen sprays tiered |
| [Chinese Pistache](https://samg-coder.github.io/ProcThreeTree/?species=Chinese%20Pistache) | [*Pistacia chinensis*](https://powo.science.kew.org/results?q=Pistacia%20chinensis) | Broadleaf | 10.9 | deciduous compound rounded |
| [Kousa Dogwood](https://samg-coder.github.io/ProcThreeTree/?species=Kousa%20Dogwood) | [*Cornus kousa*](https://powo.science.kew.org/results?q=Cornus%20kousa) | Flowering | 7.64 | deciduous white flowering pointed |
| [Japanese Beautyberry](https://samg-coder.github.io/ProcThreeTree/?species=Japanese%20Beautyberry) | [*Callicarpa japonica*](https://powo.science.kew.org/results?q=Callicarpa%20japonica) | Shrub | 1.36 | purple berries arching |
| [Japanese Quince](https://samg-coder.github.io/ProcThreeTree/?species=Japanese%20Quince) | [*Chaenomeles japonica*](https://powo.science.kew.org/results?q=Chaenomeles%20japonica) | Shrub | 1.07 | red flowering spreading |
| [Japanese Blood Grass](https://samg-coder.github.io/ProcThreeTree/?species=Japanese%20Blood%20Grass) | [*Imperata cylindrica ‘Rubra’*](https://powo.science.kew.org/results?q=Imperata%20cylindrica) | Grass | 0.665 | red-tipped rhizomatous |
| [Frost Grass](https://samg-coder.github.io/ProcThreeTree/?species=Frost%20Grass) | [*Spodiopogon sibiricus*](https://powo.science.kew.org/results?q=Spodiopogon%20sibiricus) | Grass | 1.28 | tufted upright bronze |
| [Japanese Anemone](https://samg-coder.github.io/ProcThreeTree/?species=Japanese%20Anemone) | [*Anemone hupehensis*](https://powo.science.kew.org/results?q=Anemone%20hupehensis) | Flower | 0.876 | pink autumn perennial |
| [Chinese Ground Orchid](https://samg-coder.github.io/ProcThreeTree/?species=Chinese%20Ground%20Orchid) | [*Bletilla striata*](https://powo.science.kew.org/results?q=Bletilla%20striata) | Flower | 0.447 | pink orchid perennial |

## [Himalayan slopes](https://samg-coder.github.io/ProcThreeTree/?collection=himalaya)

| Species | Botanical name | Type | Height (m) | Features |
| --- | --- | --- | ---: | --- |
| [Himalayan Blue Pine](https://samg-coder.github.io/ProcThreeTree/?species=Himalayan%20Blue%20Pine) | [*Pinus wallichiana*](https://powo.science.kew.org/results?q=Pinus%20wallichiana) | Conifer | 25.3 | evergreen pendulous blue-green |
| [West Himalayan Spruce](https://samg-coder.github.io/ProcThreeTree/?species=West%20Himalayan%20Spruce) | [*Picea smithiana*](https://powo.science.kew.org/results?q=Picea%20smithiana) | Conifer | 29 | evergreen hanging spire |
| [Himalayan Horse Chestnut](https://samg-coder.github.io/ProcThreeTree/?species=Himalayan%20Horse%20Chestnut) | [*Aesculus indica*](https://powo.science.kew.org/results?q=Aesculus%20indica) | Broadleaf | 20.4 | deciduous palmate spreading |
| [Indian Rosewood](https://samg-coder.github.io/ProcThreeTree/?species=Indian%20Rosewood) | [*Dalbergia sissoo*](https://powo.science.kew.org/results?q=Dalbergia%20sissoo) | Broadleaf | 16 | deciduous irregular compound |
| [Himalayan Honeysuckle](https://samg-coder.github.io/ProcThreeTree/?species=Himalayan%20Honeysuckle) | [*Leycesteria formosa*](https://powo.science.kew.org/results?q=Leycesteria%20formosa) | Shrub | 2.03 | pendant burgundy flowering |
| [Flaky Juniper](https://samg-coder.github.io/ProcThreeTree/?species=Flaky%20Juniper) | [*Juniperus squamata*](https://powo.science.kew.org/results?q=Juniperus%20squamata) | Shrub | 0.795 | evergreen low blue |
| [False Brome](https://samg-coder.github.io/ProcThreeTree/?species=False%20Brome) | [*Brachypodium sylvaticum*](https://powo.science.kew.org/results?q=Brachypodium%20sylvaticum) | Grass | 0.876 | arching spikelets |
| [Himalayan Fairy Grass](https://samg-coder.github.io/ProcThreeTree/?species=Himalayan%20Fairy%20Grass) | [*Miscanthus nepalensis*](https://powo.science.kew.org/results?q=Miscanthus%20nepalensis) | Grass | 1.38 | golden plumes arching |
| [Himalayan Blue Poppy](https://samg-coder.github.io/ProcThreeTree/?species=Himalayan%20Blue%20Poppy) | [*Meconopsis grandis*](https://powo.science.kew.org/results?q=Meconopsis%20grandis) | Flower | 0.843 | blue perennial |
| [Drumstick Primrose](https://samg-coder.github.io/ProcThreeTree/?species=Drumstick%20Primrose) | [*Primula denticulata*](https://powo.science.kew.org/results?q=Primula%20denticulata) | Flower | 0.296 | purple spherical spring |

## [Eastern Australia](https://samg-coder.github.io/ProcThreeTree/?collection=eastAU)

| Species | Botanical name | Type | Height (m) | Features |
| --- | --- | --- | ---: | --- |
| [Sydney Red Gum](https://samg-coder.github.io/ProcThreeTree/?species=Sydney%20Red%20Gum) | [*Angophora costata*](https://powo.science.kew.org/results?q=Angophora%20costata) | Broadleaf | 18.8 | evergreen salmon-bark twisting |
| [Mountain Ash Eucalypt](https://samg-coder.github.io/ProcThreeTree/?species=Mountain%20Ash%20Eucalypt) | [*Eucalyptus regnans*](https://powo.science.kew.org/results?q=Eucalyptus%20regnans) | Broadleaf | 30 | evergreen tall open |
| [Broad-leaved Paperbark](https://samg-coder.github.io/ProcThreeTree/?species=Broad-leaved%20Paperbark) | [*Melaleuca quinquenervia*](https://powo.science.kew.org/results?q=Melaleuca%20quinquenervia) | Broadleaf | 12.5 | evergreen peeling white-bark |
| [Illawarra Flame Tree](https://samg-coder.github.io/ProcThreeTree/?species=Illawarra%20Flame%20Tree) | [*Brachychiton acerifolius*](https://powo.science.kew.org/results?q=Brachychiton%20acerifolius) | Flowering | 14.4 | deciduous flowering red |
| [Crimson Bottlebrush](https://samg-coder.github.io/ProcThreeTree/?species=Crimson%20Bottlebrush) | [*Melaleuca citrina*](https://powo.science.kew.org/results?q=Melaleuca%20citrina) | Shrub | 2.71 | red flowering brush |
| [Coastal Wattle](https://samg-coder.github.io/ProcThreeTree/?species=Coastal%20Wattle) | [*Acacia longifolia*](https://powo.science.kew.org/results?q=Acacia%20longifolia) | Shrub | 3.66 | yellow flowering spikes |
| [Wallaby Grass](https://samg-coder.github.io/ProcThreeTree/?species=Wallaby%20Grass) | [*Rytidosperma caespitosum*](https://powo.science.kew.org/results?q=Rytidosperma%20caespitosum) | Grass | 0.637 | white tufts dry |
| [Weeping Grass](https://samg-coder.github.io/ProcThreeTree/?species=Weeping%20Grass) | [*Microlaena stipoides*](https://powo.science.kew.org/results?q=Microlaena%20stipoides) | Grass | 0.516 | arching slender perennial |
| [Flannel Flower](https://samg-coder.github.io/ProcThreeTree/?species=Flannel%20Flower) | [*Actinotus helianthi*](https://powo.science.kew.org/results?q=Actinotus%20helianthi) | Flower | 0.58 | white silver bracts |
| [Chocolate Lily](https://samg-coder.github.io/ProcThreeTree/?species=Chocolate%20Lily) | [*Arthropodium strictum*](https://powo.science.kew.org/results?q=Arthropodium%20strictum) | Flower | 0.648 | purple scented perennial |

## [Southern Africa](https://samg-coder.github.io/ProcThreeTree/?collection=capeSA)

| Species | Botanical name | Type | Height (m) | Features |
| --- | --- | --- | ---: | --- |
| [Cape Chestnut](https://samg-coder.github.io/ProcThreeTree/?species=Cape%20Chestnut) | [*Calodendrum capense*](https://powo.science.kew.org/results?q=Calodendrum%20capense) | Flowering | 14.1 | flowering pink rounded |
| [Real Yellowwood](https://samg-coder.github.io/ProcThreeTree/?species=Real%20Yellowwood) | [*Podocarpus latifolius*](https://powo.science.kew.org/results?q=Podocarpus%20latifolius) | Conifer | 21.2 | evergreen broad crown |
| [Wild Plum](https://samg-coder.github.io/ProcThreeTree/?species=Wild%20Plum) | [*Harpephyllum caffrum*](https://powo.science.kew.org/results?q=Harpephyllum%20caffrum) | Broadleaf | 13.7 | evergreen compound dense |
| [Camel Thorn](https://samg-coder.github.io/ProcThreeTree/?species=Camel%20Thorn) | [*Vachellia erioloba*](https://powo.science.kew.org/results?q=Vachellia%20erioloba) | Broadleaf | 8.9 | flat-topped bipinnate thorny |
| [Golden Conebush](https://samg-coder.github.io/ProcThreeTree/?species=Golden%20Conebush) | [*Leucadendron laureolum*](https://powo.science.kew.org/results?q=Leucadendron%20laureolum) | Shrub | 1.873 | yellow flowering upright |
| [Wild Dagga](https://samg-coder.github.io/ProcThreeTree/?species=Wild%20Dagga) | [*Leonotis leonurus*](https://powo.science.kew.org/results?q=Leonotis%20leonurus) | Shrub | 1.511 | orange flowering upright |
| [Fine Thatching Grass](https://samg-coder.github.io/ProcThreeTree/?species=Fine%20Thatching%20Grass) | [*Hyparrhenia filipendula*](https://powo.science.kew.org/results?q=Hyparrhenia%20filipendula) | Grass | 1.33 | paired straw awned |
| [Common Finger Grass](https://samg-coder.github.io/ProcThreeTree/?species=Common%20Finger%20Grass) | [*Digitaria eriantha*](https://powo.science.kew.org/results?q=Digitaria%20eriantha) | Grass | 0.991 | digitate perennial |
| [African Lily](https://samg-coder.github.io/ProcThreeTree/?species=African%20Lily) | [*Agapanthus africanus*](https://powo.science.kew.org/results?q=Agapanthus%20africanus) | Flower | 0.71 | blue umbel perennial |
| [Wild Garlic](https://samg-coder.github.io/ProcThreeTree/?species=Wild%20Garlic) | [*Tulbaghia violacea*](https://powo.science.kew.org/results?q=Tulbaghia%20violacea) | Flower | 0.463 | lilac umbel perennial |

## [Southern Andes](https://samg-coder.github.io/ProcThreeTree/?collection=andes)

| Species | Botanical name | Type | Height (m) | Features |
| --- | --- | --- | ---: | --- |
| [Coihue](https://samg-coder.github.io/ProcThreeTree/?species=Coihue) | [*Nothofagus dombeyi*](https://powo.science.kew.org/results?q=Nothofagus%20dombeyi) | Broadleaf | 26.4 | evergreen tiered horizontal |
| [Patagonian Cypress](https://samg-coder.github.io/ProcThreeTree/?species=Patagonian%20Cypress) | [*Fitzroya cupressoides*](https://powo.science.kew.org/results?q=Fitzroya%20cupressoides) | Conifer | 28.5 | evergreen tall irregular |
| [Chilean Cedar](https://samg-coder.github.io/ProcThreeTree/?species=Chilean%20Cedar) | [*Austrocedrus chilensis*](https://powo.science.kew.org/results?q=Austrocedrus%20chilensis) | Conifer | 16.4 | evergreen columnar |
| [Winter’s Bark](https://samg-coder.github.io/ProcThreeTree/?species=Winter%E2%80%99s%20Bark) | [*Drimys winteri*](https://powo.science.kew.org/results?q=Drimys%20winteri) | Broadleaf | 11.6 | evergreen aromatic glossy |
| [Darwin’s Barberry](https://samg-coder.github.io/ProcThreeTree/?species=Darwin%E2%80%99s%20Barberry) | [*Berberis darwinii*](https://powo.science.kew.org/results?q=Berberis%20darwinii) | Shrub | 2.284 | orange flowering evergreen |
| [Chilean Guava](https://samg-coder.github.io/ProcThreeTree/?species=Chilean%20Guava) | [*Ugni molinae*](https://powo.science.kew.org/results?q=Ugni%20molinae) | Shrub | 1.145 | red berries evergreen |
| [Chilean Needle Grass](https://samg-coder.github.io/ProcThreeTree/?species=Chilean%20Needle%20Grass) | [*Nassella neesiana*](https://powo.science.kew.org/results?q=Nassella%20neesiana) | Grass | 0.887 | purple awned tufted |
| [Fuegian Fescue](https://samg-coder.github.io/ProcThreeTree/?species=Fuegian%20Fescue) | [*Festuca gracillima*](https://powo.science.kew.org/results?q=Festuca%20gracillima) | Grass | 0.538 | tufted golden fine |
| [Cutleaf Anemone](https://samg-coder.github.io/ProcThreeTree/?species=Cutleaf%20Anemone) | [*Anemone multifida*](https://powo.science.kew.org/results?q=Anemone%20multifida) | Flower | 0.333 | cream divided perennial |
| [Andean Amaryllis](https://samg-coder.github.io/ProcThreeTree/?species=Andean%20Amaryllis) | [*Zephyranthes andicola*](https://powo.science.kew.org/results?q=Zephyranthes%20andicola) | Flower | 0.214 | pink spring bulb |
