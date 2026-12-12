# Close-up flowers and photographic review

[Inspect an iris](https://samg-coder.github.io/ProcThreeTree/?species=Yellow%20Flag%20Iris&focus=flower) · [View all wildflowers in 3D](https://samg-coder.github.io/ProcThreeTree/?kind=flower&detail=closeup) · [Grass and flower cards](plants.md)

The full editor profile opens the whole patch in **Close-up · 3D**. Choose **Shape → Inspect bloom** to focus on an open bloom. Drag to orbit or press **F** to frame the plant. The seed, growth variant, density, spread, lean and colours still apply.

![Seven flower close-ups from the habitat collection and a full heliconia plant](habitat-flowers.webp)

[View five more 3D flowers from the Understorey collection](understorey.md#inspect-the-blooms)

## How the levels work

```js
const plant = createTree({
  species: 'Yellow Flag Iris',
  detail: 'closeup',
  planes: 'star',
  resolution: 512,
})
const lod = createTreeLODChain(plant, null, { count: 3, system: 'none' })
scene.add(lod)
// In the animation loop, after updating the camera
lod.update(camera)
```

The first level contains individual petals, leaves and stems. Three cutouts share the atlas with the petal, leaf and pollen surfaces in the fourth quadrant. Lower levels switch to cards. **Hash** reuses one of the three cutouts. The cards approximate the patch and do not reproduce every stem position, so a change in silhouette can be visible at the transition. Adjust the switch height in **LODs**.

The module defaults to Balanced. Both Balanced and the forest generator use cards. Game and Mobile export reduced card levels. For an editable 3D model use the full profile and export GLB or glTF. Keep vertex colours enabled on import. The close-up mesh uses those colours with the surface textures. Dispose of both the LOD chain and the original plant when finished.

## Distant foliage

The renderer builds the leaf colour mip chain in the generation worker. Colour averaging uses linear light and weights samples by opacity. Each quadrant is measured independently at the 0.43 alpha cutoff. When filtering removes thin blades or stems, the generator increases opacity with a bounded multiplier. It downscales the original values before correction so the boost does not compound.

The editor and Three.js module use these mipmaps. Exported PNGs and standard glTF textures contain the base image. Engines that regenerate their own mipmaps need equivalent alpha coverage settings. At extreme distances individual subpixel stems can still disappear.

Run `ENTRY=test/distance.js node test/gpu.js` with Chrome configured as for the other GPU tests. The fixture counts visible pixels in rows of the same rotated cards rendered at 6, 12, 24 and 48 pixels of plant height. In a local Chromium software-rendering run the 6-pixel Fireweed row went from 69 to 117 visible pixels and the Pampas Grass row from 318 to 339. The test measures coverage only.

## Reference checks

The gallery contains renders from the generator. Each photo link opens an external reference for a specific visible trait. No photograph is baked into the assets. The review covers the 25 habitat additions and the original ten wildflowers. Colour varies by season, lighting and cultivar. A single view cannot establish the complete form of a species.

### Habitat wildflowers

| Editor preset | Photo | Comparison and modelling decision |
| --- | --- | --- |
| [Yellow Flag Iris](https://samg-coder.github.io/ProcThreeTree/?species=Yellow%20Flag%20Iris&focus=flower) | [Reference](https://static.plant-world-seeds.com/uploads/legacy/8029-IRIS_PSEUDOCORUS.jpg) · [Second view](https://assessment.ifas.ufl.edu/site/assets/files/24278/yellow_flag_iris-_iris_pseudacorus_-_geograph_org_uk_-_822830.600x400.jpg) | Three broad falls carry brown lines near the throat. The mesh alternates the arched falls with narrow upright segments. |
| [Marsh Marigold](https://samg-coder.github.io/ProcThreeTree/?species=Marsh%20Marigold&focus=flower) | [Reference](https://www.mein-schoener-garten.de/sites/mein-schoener-garten.de/files/styles/inline_scaled_l/public/sumpfdotterblume-wasserpflanze-2428941-blp-msg.jpg?itok=Ec2Me0r9) | Yellow cups rise above broad leaves on long petioles. Added separate leaf stalks and a ring of stamens. |
| [Edelweiss](https://samg-coder.github.io/ProcThreeTree/?species=Edelweiss&focus=flower) | [Reference](https://image.jimcdn.com/app/cms/image/transf/dimension%3D1010x10000%3Aformat%3Djpg/path/sf4437d827d8a09d2/image/i241c5b5a741559c8/version/1659020814/image.jpg) · [Second view](https://static.inaturalist.org/photos/45612391/medium.jpg) | The pale star surrounds several small rounded heads. Grouped seven centres and shortened the exposed stems. Hair is approximated with surface grain. |
| [Fireweed](https://samg-coder.github.io/ProcThreeTree/?species=Fireweed&focus=flower) | [Reference](https://assets.highcountrygardens.com/media/catalog/product/c/h/chamerion-angustifolia-3.jpg?auto=webp&fit=bounds&format=pjpg&height=&quality=85&width=3840) | Open flowers sit below a tapering band of buds. The spike has lateral four-petalled flowers and darker tips. |
| [Golden Peruvian Lily](https://samg-coder.github.io/ProcThreeTree/?species=Golden%20Peruvian%20Lily&focus=flower) | [Reference](https://cdn.pflanzmich.de/produkt/69672/Alstroemeria-aurea-CA-25.jpg) · [Second view](https://cdn.plantiary.com/images/plants/alstroemeria-aurea.jpg) | Streaks appear mainly on the inner petals. Only the alternating inner group uses the marked surface. |
| [Treasure Flower](https://samg-coder.github.io/ProcThreeTree/?species=Treasure%20Flower&focus=flower) | [Reference](https://viverosgonzalez.es/14134-large_default/gazania-rigens-c11.jpg) | Dark patches sit near the base of the rays. Added basal markings. The preset uses an orange colour form while the photo shows yellow. |
| [Parrot Heliconia](https://samg-coder.github.io/ProcThreeTree/?species=Parrot%20Heliconia&focus=flower) | [Reference](https://theheliconiaguy.com/cdn/shop/files/Petra.jpg?v=1744873946&width=533) | The bracts alternate along a stem. Narrowed the bracts and separated the tubular flowers with black and pale tips. The reference is a cultivated form. |

### Earlier wildflowers

![Ten close-up models from Oxeye Daisy through Common Yarrow](flower-heads.webp)

| Editor preset | Photo | Comparison and modelling decision |
| --- | --- | --- |
| [Oxeye Daisy](https://samg-coder.github.io/ProcThreeTree/?species=Oxeye%20Daisy&focus=flower) | [Reference](https://www.wildlifeinsight.com/wp-content/gallery/gb_wildflowers/oxeyedaisy_5937.jpg) | The yellow disc is made of many small florets. The mesh uses a raised centre with staggered pollen grains and overlapping white rays. |
| [Common Poppy](https://samg-coder.github.io/ProcThreeTree/?species=Common%20Poppy&focus=flower) | [Reference](https://static.plant-world-seeds.com/uploads/legacy/11227-PAPAVER_RHOEAS.png) | The pale ribbed capsule sits inside a ring of dark stamens. Added both and loosened the petal edges. |
| [Black-eyed Susan](https://samg-coder.github.io/ProcThreeTree/?species=Black-eyed%20Susan&focus=flower) | [Reference](https://cdn12.picryl.com/photo/2016/12/31/flower-black-eyed-susan-yellow-nature-landscapes-96d89b-1024.jpg) | The dark centre has a rounded, grainy profile. Increased its radius and height separately from the daisy. |
| [Cornflower](https://samg-coder.github.io/ProcThreeTree/?species=Cornflower&focus=flower) | [Reference](https://www.bund-bremen.net/fileadmin/bremen/Arbeitskreise/AK_Insektengarten_am_Weserwehr/Pflanzenfotos_von_Johann_Janssen/DSC_2937-Kornblume_Foto_Johann_Janssen.jpg) | The outer blue flowers split at the ends. Slender lobes surround a darker centre with pale tips. |
| [Large-leaved Lupine](https://samg-coder.github.io/ProcThreeTree/?species=Large-leaved%20Lupine&focus=flower) | [Reference](https://gardenshop.symbiop.com/cdn/shop/products/1W2A3851_1ccb892c-7904-4238-8852-3138f367a733_2000x2000.jpg?v=1651417211) | Pale upper petals break up the purple spike. Individual florets have asymmetric wings and the tip carries buds. |
| [California Poppy](https://samg-coder.github.io/ProcThreeTree/?species=California%20Poppy&focus=flower) | [Reference](https://statesymbolsusa.org/sites/statesymbolsusa.org/files/primary-images/CAflowerCaliforniaPoppy.jpg) | The cup has curved, overlapping orange faces. The mesh uses four cupped petals and lighter stamens. |
| [Royal Bluebell](https://samg-coder.github.io/ProcThreeTree/?species=Royal%20Bluebell&focus=flower) | [Reference](https://bushbling.com.au/cdn/shop/products/B27724C6-5CCA-4D64-9655-CA4324341966_2048x.jpg?v=1660688742) | Five pointed blue lobes surround a pale throat. Added a light gradient and a single central style. |
| [Garden Cosmos](https://samg-coder.github.io/ProcThreeTree/?species=Garden%20Cosmos&focus=flower) | [Reference](https://s3.amazonaws.com/eit-planttoolbox-prod/media/images/Cosmos_bipinnatus-ca_dTgK3zKEKrIZ.jpg) | Fine veins run along the pink rays. The petals have ribbed surfaces and a textured yellow disc. |
| [Purple Coneflower](https://samg-coder.github.io/ProcThreeTree/?species=Purple%20Coneflower&focus=flower) | [Reference](https://apps.rhs.org.uk/plantselectorimages/detail/rile00019.jpg) | The centre has projecting orange tips. These follow the curve of the cone above swept-back pink rays. |
| [Common Yarrow](https://samg-coder.github.io/ProcThreeTree/?species=Common%20Yarrow&focus=flower) | [Reference](https://minnesotaseasons.com/Plants/Large/C/common_yarrow_17.jpg) | The white head resolves into multiple little flowers. Each cluster uses branching stems and five-rayed florets. |

### Trees, shrubs and grasses

[Compare the full habitat silhouettes](habitats.md)

| Editor preset | Photo | Comparison and modelling decision |
| --- | --- | --- |
| [Paper Birch](https://samg-coder.github.io/ProcThreeTree/?species=Paper%20Birch) | [Reference](https://pepinieresavio.com/hubfs/Imported_Blog_Media/Betula-papyrifera-1-Feb-27-2024-01-27-40-9253-AM.jpg) | Pale branches remain visible inside the canopy. Kept the forked stems and light paper bark. The preset shows summer foliage. |
| [Black Tupelo](https://samg-coder.github.io/ProcThreeTree/?species=Black%20Tupelo) | [Reference](https://i.pinimg.com/originals/c3/03/c9/c303c982b11a2a7e60686cb4055dab08.jpg) | Bright red leaves sit beside darker scarlet patches. Reduced orange in the autumn palette. |
| [Mango](https://samg-coder.github.io/ProcThreeTree/?species=Mango) | [Reference](https://media.diariouno.com.ar/p/5051819e4f7d6f1a9f309355833c8ed8/adjuntos/298/imagenes/009/620/0009620850/1200x0/smart/arbol-mango-1.jpg) | The foliage hangs in narrow sprays. Narrowed the blades and increased droop. |
| [Tawa](https://samg-coder.github.io/ProcThreeTree/?species=Tawa) | [Reference](https://temperate.theferns.info/plantimages/2/d/2da4a31ec78cf7e9ca9737c4e9f168a02721bc64.jpg) | Sunlit branch tips stand out from a dark interior. Deepened the leaf base colour. |
| [Labrador Tea](https://samg-coder.github.io/ProcThreeTree/?species=Labrador%20Tea) | [Reference](https://zielonozakreceni.pl/media/kunena/attachments/1164/Ledumgroenlandium%27Compactum%27%2Cbagnogrenlandzkie%27Compactum%27%282%29.jpg) | The foliage is narrow alongside the rounded white clusters. Narrowed the blades. The photo shows a compact cultivar. |
| [Dwarf Birch](https://samg-coder.github.io/ProcThreeTree/?species=Dwarf%20Birch) | [Reference](https://www.eggert-baumschulen.de/images/product_images/popup_images/124_1_Betula-nana-Zwergbirke.jpg) | The leaf detail shows an uneven surface. Kept the broad toothed profile. Fine surface relief is approximate. |
| [Buttonbush](https://samg-coder.github.io/ProcThreeTree/?species=Buttonbush) | [Reference](https://naturehills.com/cdn/shop/files/buttonbush-cephalanthus-occidentalis.jpg?v=1775618675&width=1200) | Fine projections with pale ends extend beyond the globe. Added more projections and lengthened the exposed shafts. |
| [Magellan Fuchsia](https://samg-coder.github.io/ProcThreeTree/?species=Magellan%20Fuchsia) | [Reference](https://de-de.bakker.com/cdn/shop/files/ADO_20650_3_1721383054420.jpg?v=1763561862&width=1024) | Long red outer segments hang around a dark inner flower. Retained the two layers. The long individual stamens remain simplified. |
| [Princess Flower](https://samg-coder.github.io/ProcThreeTree/?species=Princess%20Flower) | [Reference](https://heronsheadnursery.com/cdn/shop/files/Screenshot2024-09-24at9.23.03AM.png?v=1759235910&width=1008) | Purple blooms appear between prominently ribbed leaves. The preset retains the open shoots and purple flowers. Venation is approximate. |
| [Jungle Geranium](https://samg-coder.github.io/ProcThreeTree/?species=Jungle%20Geranium) | [Reference](https://wayanadantouchgarden.com/cdn/shop/files/thechi_reddd.png?v=1781262849) | Small four-lobed blooms collect in red clusters. Darkened the foliage and shifted the flower colour toward red. |
| [Creosote Bush](https://samg-coder.github.io/ProcThreeTree/?species=Creosote%20Bush) | [Reference](https://upload.wikimedia.org/wikipedia/commons/3/35/Larrea_tridentata_2.jpg) | The reference shows five yellow petals with contrasting stamens. The shrub keeps small five-lobed cards. |
| [Common Reed](https://samg-coder.github.io/ProcThreeTree/?species=Common%20Reed) | [Reference](https://s3.amazonaws.com/eit-planttoolbox-prod/media/images/Phragmites_australis_nnJqJYV99vtw.jpeg) | The seed head bends under its own weight. Increased the length and arc of the panicle. |
| [Tufted Hairgrass](https://samg-coder.github.io/ProcThreeTree/?species=Tufted%20Hairgrass) | [Reference](https://www.promessedefleurs.com/media/catalog/product/D/e/Deschampsia-cespitosa-8171-2.jpg) | Thin pale seed heads rise above greener blades. Reduced the gold tint. |
| [Pampas Grass](https://samg-coder.github.io/ProcThreeTree/?species=Pampas%20Grass) | [Reference](https://cdn.awsli.com.br/600x700/2772/2772039/produto/374092643/capim-dos-pampas-vocstdcy5l.jpg) | The cream plumes have dense, feathered edges. Increased the number of strands per plume. |
| [Hard Spinifex](https://samg-coder.github.io/ProcThreeTree/?species=Hard%20Spinifex) | [Reference](https://florabase.dbca.wa.gov.au/science/timage/680ic1.jpg) | Fine leaves extend outward from a compact hummock. Adjusted the blade arc and dry colour. |
| [Snow Tussock](https://samg-coder.github.io/ProcThreeTree/?species=Snow%20Tussock) | [Reference](https://www.nzflora.info/factsheet/images/Image1U27large.jpg) | Golden outer blades surround green-brown stems. Reduced the orange tint and kept a more upright centre. The reference is subsp. amara. |
| [Natal Grass](https://samg-coder.github.io/ProcThreeTree/?species=Natal%20Grass) | [Reference](https://plantnet.rbgsyd.nsw.gov.au/HerbLink/multimedia/67/805/Melinis%20repens%202.JPG) | Pink spikelets hang from fine stalks. Added tapered tips and variation along the side branches. |
| [Basketgrass](https://samg-coder.github.io/ProcThreeTree/?species=Basketgrass) | [Reference](https://kyw-public-weed-images.s3.amazonaws.com/2020/9/6989_Oplismenus_hirtellus__Starr%20Environmental_25006532206.jpg) | Broad blades overlap in layers. Lightened the green while retaining the alternating arrangement. |
