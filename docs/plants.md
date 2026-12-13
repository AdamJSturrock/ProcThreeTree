# Shrubs, grasses and wildflowers

[Browse shrubs](https://samg-coder.github.io/ProcThreeTree/?kind=shrub) · [Try seeded grasses](https://samg-coder.github.io/ProcThreeTree/?kind=grass&variant=seeded&planes=cross) · [See peak bloom](https://samg-coder.github.io/ProcThreeTree/?kind=flower&variant=peak&planes=hash) · [Fly through a meadow](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=groundcover&count=1000&theme=dark)

![The original 30 shrub, grass and flower presets rendered in Three.js](plants.webp)

[See the next 25 additions, including wetland, alpine and rainforest plants](habitats.md)

[Compare eight grasses and ten wildflowers with their earlier models](plant-comparisons.md). These grasses open with individual blades and seed heads in the Full profile. Game and Mobile use projections of the same geometry.

[Explore five regional sets of shrubs, grasses and wildflowers](understorey.md)

[Browse six new habitats with all four plant types](landscapes.md)

[Explore 50 more plants in ten regional palettes](regions.md)

[Compare the Kutch shrubs, grasses and trees](kutch.md)

## Choose a plant

Use **Asset library → All assets** to select a type, then choose a growth variant. Add regional, habitat and trait tags to narrow the selection. For example, **Shrubs** with **Australia** and **Yellow** finds Hairpin Banksia. Click a thumbnail to apply the selection. **Shape** changes the current specimen, while **Forest** uses the filtered pool.

| Type | Species | Growth variants |
| --- | ---: | --- |
| Tree | 541 | Natural, sapling, old, windswept and [ten tree conditions](nature.md#tree-conditions) |
| Shrub | 134 | Natural, compact, spreading, sparse, hedge |
| Grass | 72 | Natural, short, lush, dry, seeded, windswept |
| Flower | 82 | Natural, buds, peak, sparse, faded, windswept |

Shrubs grow multiple woody stems from the base. The preset controls stem spacing, leaf profile and flower arrangement. Try switching a shrub from **Compact** to **Spreading** with the same seed. For an elongated planting, choose **Hedge**.

## 3D wildflowers

[Inspect a Golden Peruvian Lily](https://samg-coder.github.io/ProcThreeTree/?species=Golden%20Peruvian%20Lily&focus=flower) · [See the first 17 close-ups and photographic comparisons](flowers.md)

Wildflowers open in **Close-up · 3D** in the full editor profile. Click **Shape → Inspect bloom** to frame a flower. **LOD cards** controls the distant geometry. The near mesh uses the fourth atlas quadrant for its surfaces. The remaining three quadrants provide cutouts for distance.

## Grass and flower cards

**Shape → Card layout** sets the geometry of a single clump. **Forest → Distribution → Ground cards** applies it across a planting. These are fixed, double-sided alpha-tested planes. They rotate with the plant and can be exported as standard meshes.

| Layout | Planes | Base triangles | Intended use |
| --- | ---: | ---: | --- |
| Flat | 1 | 2 | A known view direction. The plane disappears edge-on. |
| X cross | 2 | 4 | Thin clumps seen from several directions |
| Star | 3 | 6 | Default for free movement around a clump |
| Hash | 4 | 8 | Two offset pairs for a fuller patch |

Each Balanced atlas contains four different clumps. A plane samples one quadrant. The seed controls blade curvature, flower placement, colour and height. Change **Density** to paint more stems without adding triangles. **Material** controls foliage colour, seed heads or petals, roughness and variation. The texture export includes alpha in the albedo, a normal map and a packed occlusion, roughness and metalness map.

Lower mesh levels can reduce a clump to two planes or one. A stand containing only grass and flowers uses instanced cards at all distances and skips the separate depth atlas bake. The existing camera-dependent impostor system still applies to large mixed stands with woody plants. The forest meshlet archive contains the source cards, textures and transforms.

## Three.js

```js
import { createForest, createTree, findSpecies } from 'threejs-tree-gen'

const bushes = findSpecies({ kind: 'shrub', tags: ['australia'], variant: 'spreading' })
const specimen = createTree({ species: bushes[0].name, variant: 'spreading', seed: 123 })
const meadow = createForest(
  { kind: 'flower', tags: ['meadow'], variant: 'peak' },
  { count: 1000, variants: 2, speciesLimit: 4, planes: 'cross', seed: 734 }
)
scene.add(specimen, meadow)
// On removal, dispose both objects to release their GPU resources.
```

Every catalogue entry has a stable ID, `kind`, `isTree`, `type`, `regions`, `habitats`, `traits`, `tags` and `variants`. Use `kind: 'tree'` to restrict a broad geographic query to trees. The `bush` tag matches shrubs, `wildflower` matches flowers and `groundcover` matches grasses and flowers. Regions are scene suggestions. The library keeps the existing tree `habit` field. The new species use `variant`. The plural forest setting `variants` determines how many separately seeded models are shared for each species.

## Reference guide

Select a plant name to open the generated model. The last column links to external reference pages. **Photo** indicates direct visual comparison. **Description** indicates that the reference image description guided the model. Some hosts restrict image access. All surfaces and silhouettes are procedurally generated approximations. No reference photographs are bundled.

| Preset | Feature to compare | Reference |
| --- | --- | --- |
| [Blue Blossom](https://samg-coder.github.io/ProcThreeTree/?species=Blue%20Blossom) | Blue panicles above dark foliage | [Photo](https://sonomacountyplants.com/plants/blue-blossom/) |
| [Hairpin Banksia](https://samg-coder.github.io/ProcThreeTree/?species=Hairpin%20Banksia) | Upright golden spikes on spreading stems | [Photo](https://foliagelandscaping.com.au/blog/easy-low-maintenance-plants) |
| [Common Box](https://samg-coder.github.io/ProcThreeTree/?species=Common%20Box) | Rounded evergreen outline and small oval leaves | [Photo](https://verdena.ro/products/buxus-sempervirens-globular) |
| [Common Heather](https://samg-coder.github.io/ProcThreeTree/?species=Common%20Heather) | Low mass of pink-purple spikes | [Photo](https://kijkenindenatuur.nl/bloemen/struikhei.htm) |
| [Satsuki Azalea](https://samg-coder.github.io/ProcThreeTree/?species=Satsuki%20Azalea) | Pink flowers over a rounded mound | [Description](https://www.klta.or.kr/html/tree_dic_read.php?no=0000114&page=1) |
| [Bigleaf Hydrangea](https://samg-coder.github.io/ProcThreeTree/?species=Bigleaf%20Hydrangea) | Blue mophead clusters and wide blades | [Photo](https://plantes-avenue.fr/arbustes/99997852-hortensia-macrophylla-bleu-3565421149396.html) |
| [Rosemary](https://samg-coder.github.io/ProcThreeTree/?species=Rosemary) | Narrow leaves on upright stems | [Photo](https://www.palmers.co.nz/products/998032302) |
| [Big Sagebrush](https://samg-coder.github.io/ProcThreeTree/?species=Big%20Sagebrush) | Silvery irregular branching | [Description](https://www.calfloranursery.com/plants/artemisia-tridentata/) |
| [Mānuka](https://samg-coder.github.io/ProcThreeTree/?species=M%C4%81nuka) | Fine foliage and small pink flowers | [Photo](https://nurserynearme.com.au/cdn/shop/files/Tea-Tree-Leptospermum-Kiwi.png?v=1766223767&width=1214) |
| [Oleander](https://samg-coder.github.io/ProcThreeTree/?species=Oleander) | Pink terminal clusters and lance-like leaves | [Photo](https://plantes-avenue.fr/arbustes/100001335-laurier-rose-rose-simple-silence-ca-pousse--3565421278010.html) |
| [Japanese Spirea](https://samg-coder.github.io/ProcThreeTree/?species=Japanese%20Spirea) | Flattened pink clusters on arching stems | [Photo](https://plantes-avenue.fr/arbustes/99995965-spiree-japonica-manon-3565420303058.html) |
| [King Protea](https://samg-coder.github.io/ProcThreeTree/?species=King%20Protea) | Broad leaves and layered pink bracts | [Photo](https://seedschoice.com/products/king-protea-seeds-protea-cynaroides) |
| [Blue Fescue](https://samg-coder.github.io/ProcThreeTree/?species=Blue%20Fescue) | Fine blue-grey blades | [Description](https://ecgrowers.com/festuca-glauca-elijah-blue-50/) |
| [Mexican Feather Grass](https://samg-coder.github.io/ProcThreeTree/?species=Mexican%20Feather%20Grass) | Pale, airy seed heads | [Description](https://www.walmart.com/ip/3426415123) |
| [Kangaroo Grass](https://samg-coder.github.io/ProcThreeTree/?species=Kangaroo%20Grass) | Copper forked seed heads | [Description](https://www.nativeshop.com.au/products/themeda-australis) |
| [Fountain Grass](https://samg-coder.github.io/ProcThreeTree/?species=Fountain%20Grass) | Curved blades and brush-like spikes | [Description](https://plusgarden.co.kr/plant/39888) |
| [Chinese Silver Grass](https://samg-coder.github.io/ProcThreeTree/?species=Chinese%20Silver%20Grass) | Tall blades and silver fans | [Description](https://allegro.pl/produkt/miskant-chinski-silver-charm-elegancki-srebrzyste-wiechy-fontannowy-ed8b653b-2c1d-4215-8702-2922d9a7868c) |
| [Pink Muhly](https://samg-coder.github.io/ProcThreeTree/?species=Pink%20Muhly) | Clouds of tiny pink florets | [Description](https://cjgardeningcenter.com/products/pink-hair-grass) |
| [Marram Grass](https://samg-coder.github.io/ProcThreeTree/?species=Marram%20Grass) | Upright sand-coloured spikes | [Description](https://de-de.bakker.com/products/strandhafer) |
| [Cheatgrass](https://samg-coder.github.io/ProcThreeTree/?species=Cheatgrass) | Drooping seed heads | [Description](https://azinvasiveplants.arizona.edu/invasive-plant/cheatgrass) |
| [Oxeye Daisy](https://samg-coder.github.io/ProcThreeTree/?species=Oxeye%20Daisy) | White rays and a gold centre | [Description](https://meadowmania.co.uk/products/oxeye-daisy-wildflower-seed-leucanthemum-vulgare) |
| [Common Poppy](https://samg-coder.github.io/ProcThreeTree/?species=Common%20Poppy) | Red cups with dark centres | [Description](https://www.crocus.co.uk/plants/_/papaver-rhoeas/classid.1000000958/) |
| [Black-eyed Susan](https://samg-coder.github.io/ProcThreeTree/?species=Black-eyed%20Susan) | Yellow rays and dark discs | [Description](https://seedtherapy.com/products/black-eyed-susans-rudbeckia-hirta-100-seeds) |
| [Cornflower](https://samg-coder.github.io/ProcThreeTree/?species=Cornflower) | Blue fringed florets | [Description](https://goldenseeds.bg/bg/product/310-centaurea_cyanus_double_flowered_tall_blue_diadem_large_fully_double_flowers.html) |
| [Large-leaved Lupine](https://samg-coder.github.io/ProcThreeTree/?species=Large-leaved%20Lupine) | Tapering columns of purple flowers | [Description](https://ogorod.ua/lyupin-vyirashhivanie-iz-semyan-kogda-sazhat) |
| [California Poppy](https://samg-coder.github.io/ProcThreeTree/?species=California%20Poppy) | Open orange cups | [Description](https://www.outsidepride.com/seed/flower-seed/poppy/poppy-california-wildflower-seed.html) |
| [Royal Bluebell](https://samg-coder.github.io/ProcThreeTree/?species=Royal%20Bluebell) | Five-pointed blue corollas | [Description](https://www.inaturalist.org/taxa/210146-Wahlenbergia-gloriosa) |
| [Garden Cosmos](https://samg-coder.github.io/ProcThreeTree/?species=Garden%20Cosmos) | Pink rays and fine foliage | [Description](https://www.bulkwildflowers.com/products/dwarf-early-rose-cosmos-seeds) |
| [Purple Coneflower](https://samg-coder.github.io/ProcThreeTree/?species=Purple%20Coneflower) | Drooping pink rays and raised brown centres | [Description](https://zpitomnik.ru/product/ekhinatseya_purpurnaya_magnus_superior/) |
| [Common Yarrow](https://samg-coder.github.io/ProcThreeTree/?species=Common%20Yarrow) | Flat clusters of small white flowers | [Description](https://combinatus.com.br/item/achillea-millefolium-subsp-millefolium-var-millefolium) |
