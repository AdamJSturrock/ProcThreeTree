# Nature collections

In **Asset library → All categories**, choose **All nature collections** for IDs 428–567. Select a smaller collection to narrow the library, or use the address parameter `?collection=arid`. A new seed generates another specimen. **Compare → True scale** is useful for checking the size of ground debris beside trees.

![All 140 additions rendered in catalogue order from left to right](nature.webp)

The first three collections have 24 assets each. **Cacti and succulents** combines 12 of each. **Bamboo and tropical foliage** combines 8 bamboo species and 16 foliage plants. **Wood, fungi and forest floor** combines 8 fungi, 6 timber and root models, 8 litter models and 2 mosses. The remaining 68 assets cover the Australian outback, tundra, orchards, plantations, common weeds, garden plants, landscaping, carnivorous plants, marine and freshwater foliage, climbers and formations.

[Browse the next nine collections](collections.md) for IDs 568–639.

## Catalogue order

| IDs | Collection key | Models |
| --- | --- | --- |
| 428–439 | `cacti` | Saguaro, Organ Pipe Cactus, Golden Barrel Cactus, Fishhook Barrel, Prickly Pear, Bunny Ears Cactus, Beavertail Cactus, Peruvian Apple Cactus, Old Man Cactus, Silver Torch, Mammillaria Cushion, Easter Lily Cactus |
| 440–451 | `succulents` | Century Plant, Queen Victoria Agave, Blue Agave, Aloe Vera, Zebra Haworthia, Mexican Snowball, Hens and Chicks, Black Rose Aeonium, Jade Plant, Burro’s Tail, String of Pearls, Living Stones |
| 452–459 | `bamboos` | Moso Bamboo, Black Bamboo, Golden Bamboo, Giant Bamboo, Japanese Timber Bamboo, Buddha Belly Bamboo, Striped Bamboo, Fountain Bamboo |
| 460–475 | `tropicals` | Banana, Monstera, Elephant Ear, Bird of Paradise, Scarlet Bromeliad, Silver Vase Bromeliad, Flamingo Lily, White Caladium, Croton, Giant Water Taro, Split Leaf Philodendron, Prayer Plant, Red Ti Plant, Torch Ginger, Screw Pine, Peace Lily |
| 476–483 | `fungi` | Fly Agaric, Porcini, Golden Chanterelle, Common Morel, Oyster Mushroom, Turkey Tail, Shaggy Ink Cap, Common Puffball |
| 484–489 | `deadwood` | Fallen Oak Log, Hollow Log, Mossy Fallen Timber, Saw Cut Stump, Splintered Stump, Exposed Root Fan |
| 490–497 | `litter` | Oak Leaf Litter, Maple Leaf Litter, Fallen Pine Needles, Scattered Twigs, Pinecone Cluster, Acorn Scatter, Eucalypt Bark Ribbons, Beech Nut Husks |
| 498–499 | `mosses` | Cushion Moss, Haircap Moss |
| 500–503 | `outbackTrees` | Mulga, Ghost Gum, Desert Oak, Red Mallee |
| 504–507 | `outbackFlora` | Old Man Saltbush, Grass Tree, Sturt’s Desert Pea, Emu Bush |
| 508–512 | `tundra` | Arctic Willow, Cotton Grass, Mountain Avens, Black Crowberry, Purple Saxifrage |
| 513–519 | `orchards` | Lemon Tree, Peach Tree, Pear Tree, Avocado Tree, Almond Tree, Apricot Tree, Sweet Cherry Tree |
| 520–525 | `plantations` | Arabica Coffee, Cocoa Tree, Tea Bush, Upland Cotton, Sugarcane, Tobacco |
| 526–531 | `weeds` | Dandelion, Spear Thistle, Stinging Nettle, White Clover, Broad-leaved Dock, Field Bindweed |
| 532–537 | `ornamentals` | Garden Rose, Garden Tulip, English Lavender, Chinese Peony, Garden Dahlia, African Marigold |
| 538–541 | `landscaping` | Spiral Topiary, Sculpted Box Hedge, Ornamental Ball, Manicured Lawn |
| 542–544 | `carnivores` | Venus Flytrap, Trumpet Pitcher Plant, Round-leaved Sundew |
| 545–548 | `marine` | Giant Kelp, Eelgrass, Sea Lettuce, Bladderwrack |
| 549–556 | `aquatics` | White Water Lily, Sacred Lotus, Common Duckweed, Water Hyacinth, Broadleaf Cattail, Common Bulrush, Hornwort, Water Lettuce |
| 557–562 | `climbers` | English Ivy, Japanese Wisteria, Grapevine, Rainforest Liana, Golden Pothos, Climbing Rose |
| 563–567 | `formations` | Sandstone Cliff Face, Desert Rock Arch, Calcite Stalagmites, Limestone Stalactites, Alpine Scree |

The combined collection keys are `nature`, `arid`, `jungle`, `forestFloor` and `outback`. Use `findAssets` to include scenery and geological assets. `findSpecies` covers the 1,142 botanical records, `sceneryCatalog` holds the 54 scenery records and `findRocks` covers 25 stones and formations.

## Tree conditions

Choose **Shape → Growth form** on any of the 608 trees, or filter a forest by a compatible variant. The three rows show English Oak, Blue Spruce and Coconut Palm. Each row starts with Natural, followed by the ten forms in the table.

![Three trees shown with all ten conditions beside their natural form](tree-conditions.webp)

| Growth form | Recipe value | What changes |
| --- | --- | --- |
| Winter | `winter` | Removes foliage while retaining the natural skeleton. Applies to evergreens too. |
| Dead and decaying | `dead` | Removes foliage, breaks limbs and weathers the wood. |
| Fire damaged | `charred` | Shortens the leader, fractures branches and darkens the bark. |
| Lightning struck | `lightning` | Cuts a scar down the trunk and removes part of the crown. |
| Storm damaged | `storm` | Leans the trunk and breaks exposed branches. |
| Snow covered | `snow` | Adds droop and a pale coating weighted toward upward-facing surfaces. |
| Moss covered | `moss` | Builds uneven deposits on lower wood and sheltered branches. |
| Pollarded | `pollarded` | Concentrates regrowth around cut scaffold ends on branching trees. |
| Pruned | `pruned` | Shapes a smaller and more regular crown. |
| Uprooted | `uprooted` | Tips the tree, exposes torn roots and flattens branches in ground contact. |

One growth form is active at a time. The saved recipe retains the underlying tree parameters, so selecting **Natural** restores the original shape for the same seed. Palm crowns have their own pruning behaviour. The forms are artistic controls. They do not simulate tree health or predict how a species responds to pruning.

## Three.js

```js
import { createTree, createRock, findAssets, planForest } from 'threejs-tree-gen'

const bamboo = createTree({ species: 'Moso Bamboo', seed: 52, variant: 'spreading' })
const stump = createTree({ species: 'Saw Cut Stump', detail: 'closeup' })
const tree = createTree({ species: 'Ghost Gum', habit: 'storm', seed: 177 })
const arch = createRock({ species: 'Desert Rock Arch', height: 6 })
const understory = planForest({}, {
  species: findAssets({ kind: 'fungus' }).map(item => item.name),
  count: 50, variants: 2
})
```

For the new non-tree organic meshes, **Form** selects Natural, Compact or Spreading. Change height in metres, spread, lean and colour variation under **Shape**. **Material** adjusts base colour, accent, relief and roughness. The active material uses the leaf slot with vertex colour and a four-part texture atlas. Use the complete model export to retain the vertex colours. The surface count in Details measures generated patches.

A single model represents one clump or patch where appropriate. Forest placement uses the measured horizontal span of these presets. Place standalone climbers alongside their supports and aquatic foliage at the intended water level. Neither supports nor water volumes are generated automatically. The cave formations use a bottom-aligned bounding box like other rocks. Position stalactites by their top edge.

To extend the catalogue, preserve ID order and include a matching WebP thumbnail. Run `npm run library:stats` to refresh the date fingerprints, measured spans and triangle counts. Verify the result with `npm run library:stats -- --check`.
