# Habitat collection

[Open all 25 presets](https://samg-coder.github.io/ProcThreeTree/?collection=habitats&theme=dark) · [Plant controls](plants.md) · [Forest generator](forest.md)

![All 25 additions rendered from their default recipes, in catalogue order](habitats.webp)

Each plant is framed separately. The gallery compares silhouettes and colour, so the heights are not to scale. Select a plant in the editor to see its height in metres.

## What to try

| Plant type | Additions | What to inspect |
| --- | --- | --- |
| Trees | Paper Birch, Black Tupelo, Mango, Tawa | Compare the pale forked birch and the taller clear trunk of Tawa. Black Tupelo starts in autumn colours. |
| Shrubs | Labrador Tea, Dwarf Birch, Buttonbush, Magellan Fuchsia, Princess Flower, Jungle Geranium, Creosote Bush | Zoom in on the spherical Buttonbush blooms and hanging fuchsia flowers. Compare the low Dwarf Birch with the open stems of Creosote Bush. |
| Grasses | Common Reed, Tufted Hairgrass, Pampas Grass, Hard Spinifex, Snow Tussock, Natal Grass, Basketgrass | Compare the upright reed stems with the arching tussock, fine hairgrass seed heads and broad leaves of Basketgrass. |
| Wildflowers | Yellow Flag Iris, Marsh Marigold, Edelweiss, Fireweed, Golden Peruvian Lily, Treasure Flower, Parrot Heliconia | Switch between buds and peak bloom. Look for narrow iris blades, pink flower spikes on Fireweed and alternating orange bracts on Heliconia. |

## Quality review

- **Coverage.** The [wetland](https://samg-coder.github.io/ProcThreeTree/?tags=wetland), [alpine](https://samg-coder.github.io/ProcThreeTree/?tags=alpine), [boreal](https://samg-coder.github.io/ProcThreeTree/?tags=boreal), [tropical](https://samg-coder.github.io/ProcThreeTree/?tags=tropical), [rainforest](https://samg-coder.github.io/ProcThreeTree/?tags=rainforest) and [South America](https://samg-coder.github.io/ProcThreeTree/?tags=south-america) filters each return all four plant types. Combining filters narrows the results. The original 131 species retain their catalogue IDs.
- **Filtering.** Plant type and growth now have separate labels and equal widths. Switching from conifers to grasses clears the conifer constraint. Active tags remain visible and can be cleared separately.
- **Texture edges.** Each grass and flower tile extends its edge colours one pixel into transparent space. This reduces dark fringes during filtering while preserving the alpha silhouette.
- **Shrub geometry.** The short section where the stems meet the ground used full tree trunk detail. At Balanced, that section now takes 256 triangles instead of 9,216. Common Box drops from 37,186 to 28,226 wood triangles with the same 81,900 foliage triangles at its default seed.
- **Mixed stands.** A broad forest query starts with a tree when one matches. Grass and flower cards remain instanced at every distance, leaving the near mesh budget for woody plants.

## Remaining work

1. Inspect the finest stalks in motion against bright skies at low texture sizes. Colour padding cannot prevent every subpixel stem from disappearing. The next texture improvement is to preserve alpha coverage across mip levels.
2. Check flowers from above. Vertical cards look thin at steep angles. Use **Hash** for more viewing directions. Detailed close-ups would benefit from a near mesh with actual petal and blade geometry.
3. Validate silhouettes and foliage against multiple field photographs per species. These are procedural interpretations. Habitat tags help choose a visual palette and do not model natural distributions or whether two species grow together.
