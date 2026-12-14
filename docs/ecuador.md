# Ecuador

[190 native plants](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-native) · [177 mainland](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-mainland-native) · [34 Galápagos](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos-native) · [All countries](countries.md)

The collection includes 70 earlier presets and 120 new species at asset IDs 1321–1440. Kew records 21 of the species in both areas. The national total counts each once. Use **All categories → Ecuador** to separate the two areas or **Country additions** to browse the 12 groups of new models.

[Browse all 120 models and reference photos](#coverage) · [Attach plants to a tree](#attach-plants-to-a-tree) · [Plant a cloud forest](#plant-a-cloud-forest) · [JavaScript](#javascript) · [Export checks](#export-checks)

[![Twenty Ecuador models at full detail, from Amazon canopy trees to Galápagos cacti](ecuador-overview.webp)](#coverage)

## Attach plants to a tree

1. Open [Polylepis with bromeliads](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador&species=Polylepis+reticulata&epiphytes=Guzmania+conifera&epiphyteScale=1.32&epiphyteDensity=0.75&epiphyteMaxAngle=63) or load the [saved JSON recipe](ecuador-epiphytes.json) using **Open**. For a manual setup, choose **Polylepis reticulata** and set the seed to **681901**.
2. Scroll to **Shape → Epiphytes** and enable the switch. Choose **Guzmania conifera**. Set **Attachment density** to **75%**, **Minimum height** to **20%**, **Max branch angle** to **63°** and **Plant scale** to **1.32×**. This seed places nine plants.
3. Orbit the tree and switch between the full, game and mobile meshes. Inspect where the rosettes meet the branches. Try **Dracula vampira** to see flowers hanging below the point of attachment.
4. Use **Save** to keep the editable recipe. Export a GLB for a mesh or an [engine package](exports.md) for the bridge. A mesh includes the attached plants in its foliage material. The recipe keeps the placement settings so you can change them later.

![Nine Guzmania conifera plants attached to Polylepis reticulata in the Shape inspector](ecuador-epiphytes.jpg)

| Control | Default when enabled | Effect |
| --- | --- | --- |
| Attached plant | Mixed | Pick an individual species, a mix of orchids or bromeliads, moss or a mixed selection. |
| Attachment density | 50% | Requests up to six sites. At 100% the limit is twelve per tree. |
| Minimum height | 20% | Excludes sites below this fraction of tree height. |
| Max branch angle | 56° | Inclination from horizontal, in either direction. At 90° all inclinations qualify. |
| Plant scale | 1× | Multiplies the preset size from 0.25× to 3×. Each plant stays below 15% of host height. |

The selector offers 41 individual plants from the full library. The **Mixed** option draws from 20 species. Mounted leaves can flutter independently in the wind. Cushion Moss moves with its branch. Spanish Moss hangs below the point of attachment.

The generator samples the upper surface of primary branches, selects up to one site per branch and rejects sites too close to an earlier selection. If the count is low, increase the angle limit or lower the minimum height. For a fixed tree and seed, reducing density keeps the first sites in the same order. Editing the host structure can change the available sites.

## Plant a cloud forest

Open [Andean cloud forest](https://samg-coder.github.io/ProcThreeTree/?view=forest&collection=ecuador-andean-cloud-forest&seed=734&count=36&epiphytes=Mixed&epiphyteScale=1.65). Choose **Forest**, set **Forest seed** to **734**, **Instances** to **36**, **Asset limit** to **4** and **Variants each** to **2**. In the forest inspector enable **Epiphytes**, select **Mixed** and set **Plant scale** to **1.65×**. The example uses 18 *Andesanthus lepidotus*, seven Andean Podocarps, six Quinine Trees and five Red Cinchonas.

![Andean cloud forest in the editor with the forest controls and tree selections visible](ecuador-grove.jpg)

Forest settings apply to tree models. Instances of one model share the same attachments. Increase **Variants each** for more placements per species. Reduced forest geometry can change the host branch layout. The plant selector does not restrict the mix by altitude, range or host ecology. Choose a species explicitly when reconstructing a site.

## JavaScript

```js
import { createTree, createMeshLOD, planForest } from './src/index.js'

const epiphytes = {
  species: 'Guzmania conifera',
  density: 0.75,
  minHeight: 0.2,
  maxAngle: 63,
  scale: 1.32,
}
const tree = createTree({ species: 'Polylepis reticulata', seed: 681901, epiphytes })
const mobile = createMeshLOD(tree, 0.028)
const forest = planForest({}, {
  species: ['Quinine Tree', 'Red Cinchona'],
  count: 36,
  seed: 734,
  epiphytes,
})

// Dispose of the reduced mesh before the tree that owns its textures.
mobile.dispose()
tree.dispose()
```

Omit `epiphytes` or pass `false` to disable placement. Pass `true` for the defaults. The module exports `attachmentSpecies`, `epiphyteOptions`, `epiphyteDefaults` and `epiphyteLimits`. Attached surfaces follow the supporting branch on reduced meshes and inherit its skin weights on rigged trees. The host leaf count and leaf transform IDs exclude the attached plants. The shared atlas reserves one eighth of its height for vertex-coloured surfaces when attachments are enabled.

## Export checks

The browser tests exported and reopened all 120 close-up meshes with Three.js. They checked triangle counts and opacity after import. The [attachment tests](../test/epiphytes.test.js) cover each of the 41 species on the same host, including branch contact, wind attributes and reduced geometry.

The packaged editor exported 120 GLBs and 120 `.treegen` files at the **Game** profile. All 120 GLBs used **MASK** foliage with cutoff **0.43**. A separate full-detail export used the nine-bromeliad recipe above. Godot 4.8 loaded the 121 GLBs and the [bridge](../plugins/godot) imported all 121 engine packages. Headless checks covered 363 mesh levels, switching, geometry, maps, opacity, wind direction and flutter attributes. The three island cacti and succulent mat retained zero wind strength. The images here come from TreeGen. The headless checks do not assess the final appearance of Godot shaders.

## Comparing the models

Open the table under a gallery for individual editor links, reference photos and Kew distribution records. Inspect the branch arrangement first, then the foliage and bark. Each model uses its default seed and its own camera framing. Model heights are editable estimates. The reference images remain with their providers. The [Cajas field guide](https://dspace.uazuay.edu.ec/bitstream/datos/8786/1/uazuay_LibroFloradelParamodelCajas.pdf) and [Charles Darwin Foundation flora guide](https://www.darwinfoundation.org/en/documents/806/Flora_de_las_Islas_Galapagos_low.pdf) provide additional regional context.

## Coverage

| Group | New models |
| --- | ---: |
| [Amazon canopy](#amazon-canopy) | 14 |
| [Rainforest understory](#rainforest-understory) | 10 |
| [Andean cloud forest](#andean-cloud-forest) | 12 |
| [High altitude woodland](#high-altitude-woodland) | 8 |
| [Páramo grassland](#páramo-grassland) | 10 |
| [Pacific dry forest](#pacific-dry-forest) | 10 |
| [Coast and mangroves](#coast-and-mangroves) | 8 |
| [Native palms](#native-palms) | 8 |
| [Orchids](#orchids) | 12 |
| [Bromeliads and epiphytes](#bromeliads-and-epiphytes) | 8 |
| [Tree ferns and ground ferns](#tree-ferns-and-ground-ferns) | 6 |
| [Galápagos](#galápagos) | 14 |

### Amazon canopy

[Open all 14 presets](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Balsa)

![Amazon canopy at full detail](ecuador-amazon-canopy.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Balsa](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Balsa) | [*Ochroma pyramidale*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:171458-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Ochroma_pyramidale) | Wide angular forks carry separated shelves of broad, shallowly lobed leaves. |
| [South American Cedar](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=South+American+Cedar) | [*Cedrela fissilis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:577744-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cedrela_fissilis) | Strong vertical fluting runs into root fins below an uneven dome of long paired leaflets. |
| [Cecropia sciadophylla](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Cecropia+sciadophylla) | [*Cecropia sciadophylla*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:850970-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cecropia_sciadophylla) | Long bare branches fan up to wheels of slender deeply divided blades with silvery undersides. |
| [Mountain Immortelle](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Mountain+Immortelle) | [*Erythrina poeppigiana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:96637-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Erythrina_poeppigiana) | An open grey scaffold shows between upward bunches of pointed vermilion flowers. |
| [Ant Tree](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Ant+Tree) | [*Triplaris americana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:697785-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Triplaris_americana) | A slim trunk and steep forks lift pointed leaves and spikes of deep pink bracts. |
| [Wild Fig](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Wild+Fig) | [*Ficus insipida*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:853024-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Ficus_insipida) | Slab roots flare very widely from a grey bole that divides into heavy ascending limbs. |
| [Dipteryx micrantha](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Dipteryx+micrantha) | [*Dipteryx micrantha*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:492767-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Dipteryx_micrantha) | The tall dark column has pale irregular flecks and a high crown of small paired blades. |
| [Swamp Immortelle](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Swamp+Immortelle) | [*Erythrina fusca*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:494431-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Erythrina_fusca) | The stout mossy trunk forks low under a rounded umbrella of three-part foliage and red flowers. |
| [Jacaranda copaia](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Jacaranda+copaia) | [*Jacaranda copaia*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:109789-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Jacaranda_copaia) | Purple clusters dot a high rounded crown above a straight grey trunk with open lower branches. |
| [Yellow Mombin](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Yellow+Mombin) | [*Spondias mombin*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:71480-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Spondias_mombin) | A deeply ridged trunk sweeps sideways into stout elbows under long sprays of tapered leaflets. |
| [Amazon Grape](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Amazon+Grape) | [*Pourouma cecropiifolia*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:2856079-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pourouma_cecropiifolia) | Silvery backs break up the star-shaped clusters of broad leaves at the ends of high forks. |
| [Balsam of Peru](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Balsam+of+Peru) | [*Myroxylon balsamum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:166483-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Myroxylon_balsamum) | A warm brown trunk splits into ascending poles bearing glossy small leaves in opposite pairs. |
| [Annatto](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=Annatto) | [*Bixa orellana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:33335-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Bixa_orellana) | Pale pink rounded flowers rise just above broad heart-shaped leaves on low spreading stems. |
| [South American Sapote](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-amazon-canopy&species=South+American+Sapote) | [*Matisia cordata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:562392-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Matisia_cordata) | Broad heart-shaped leaves with radiating veins overlap in dense tiers on outward sloping branches. |

</details>

### Rainforest understory

[Open all 10 presets](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-rainforest-understory&species=Dieffenbachia+seguine)

![Rainforest understory at full detail](ecuador-rainforest-understory.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Dieffenbachia seguine](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-rainforest-understory&species=Dieffenbachia+seguine) | [*Dieffenbachia seguine*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:86911-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Dieffenbachia_seguine) | Pale flecks cluster along the midrib inside a deep green rim on large oval leaves. |
| [Goeppertia veitchiana](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-rainforest-understory&species=Goeppertia+veitchiana) | [*Goeppertia veitchiana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:77130077-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Goeppertia_veitchiana) | Broad overlapping blades show a chain of dark feathered marks inside a narrow pale border. |
| [Hanging Lobster Claw](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-rainforest-understory&species=Hanging+Lobster+Claw) | [*Heliconia rostrata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:796978-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Heliconia_rostrata) | A chain of red, yellow-tipped bracts hangs in two tight ranks below broad upright paddles. |
| [Heliconia chartacea](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-rainforest-understory&species=Heliconia+chartacea) | [*Heliconia chartacea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:584831-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Heliconia_chartacea) | Drooping pink axes carry widely spaced pointed bracts with pale green lower edges. |
| [Scarlet Spiral Flag](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-rainforest-understory&species=Scarlet+Spiral+Flag) | [*Costus scaber*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:796376-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Costus_scaber) | Broad blades spiral around curved canes ending in tight red cones with orange tips. |
| [Philodendron verrucosum](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-rainforest-understory&species=Philodendron+verrucosum) | [*Philodendron verrucosum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:314474-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Philodendron_verrucosum) | Long dark velvet hearts carry a network of pale green ribs and a deep notch at the petiole. |
| [Philodendron mamei](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-rainforest-understory&species=Philodendron+mamei) | [*Philodendron mamei*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:87872-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Philodendron_mamei) | Silver patches alternate with green ribs along wide, corrugated, tapering blades. |
| [Philodendron pastazanum](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-rainforest-understory&species=Philodendron+pastazanum) | [*Philodendron pastazanum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:193133-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Philodendron_pastazanum) | Large clean green hearts have rounded shoulders, strongly impressed ribs and long upright stalks. |
| [Nerve Plant](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-rainforest-understory&species=Nerve+Plant) | [*Fittonia albivenis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:105033-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Fittonia_albivenis) | Low pairs of small matte ovals have a bright net of veins running to their margins. |
| [Heliconia hirsuta](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-rainforest-understory&species=Heliconia+hirsuta) | [*Heliconia hirsuta*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:796953-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Heliconia_hirsuta) | Slim lance leaves surround upright fans of narrow orange bracts with long curved points. |

</details>

### Andean cloud forest

[Open all 12 presets](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=Quinine+Tree)

![Andean cloud forest at full detail](ecuador-andean-cloud-forest.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Quinine Tree](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=Quinine+Tree) | [*Cinchona officinalis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:58723-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cinchona_officinalis) | A short fissured brown trunk sits under a deep, nearly hemispherical crown of bright oval leaves. |
| [Red Cinchona](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=Red+Cinchona) | [*Cinchona pubescens*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:746872-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cinchona_pubescens) | Broad dark pairs frame loose pink flower clusters above a straight russet trunk. |
| [Andean Cedar](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=Andean+Cedar) | [*Cedrela montana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:577770-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cedrela_montana) | Deep dark grooves run up a tapering trunk to an uneven open crown of long compound leaves. |
| [Andean Podocarp](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=Andean+Podocarp) | [*Podocarpus oleifolius*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:263553-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Podocarpus_oleifolius) | Dark scaly bark and narrow leathery sprays give the irregular ascending crown a fine texture. |
| [Clusia multiflora](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=Clusia+multiflora) | [*Clusia multiflora*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:427594-1) | [Wikipedia](https://es.wikipedia.org/wiki/Clusia_multiflora) | Thick olive paddles sit in opposed pairs at the tips of short spreading stems. |
| [Red Angel’s Trumpet](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=Red+Angel%E2%80%99s+Trumpet) | [*Brugmansia sanguinea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:814612-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Brugmansia_sanguinea) | Long hanging trumpets widen to orange-red rims beneath elongated drooping leaves. |
| [White Angel’s Trumpet](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=White+Angel%E2%80%99s+Trumpet) | [*Brugmansia arborea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:77109574-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Brugmansia_arborea) | White flared flowers hang below the dark leaf mass of a low forked tree. |
| [Miconia theaezans](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=Miconia+theaezans) | [*Miconia theaezans*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:1110588-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Miconia_theaezans) | Many pointed, strongly ribbed leaves back branching panicles of small ivory flowers. |
| [Andean Coral Tree](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=Andean+Coral+Tree) | [*Erythrina edulis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:96586-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Erythrina_edulis) | Orange red flowers stand in tight groups on open heavy grey limbs with broad three-part leaves. |
| [Andesanthus lepidotus](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=Andesanthus+lepidotus) | [*Andesanthus lepidotus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:77205900-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Andesanthus_lepidotus) | Rounded flanks of dark pointed foliage carry bright purple and magenta blooms on the outer twigs. |
| [Cavendishia bracteata](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=Cavendishia+bracteata) | [*Cavendishia bracteata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:60458979-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cavendishia_bracteata) | Short rosy tubes form compact groups between shiny oval blades on arching stems. |
| [Blue Iochroma](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-andean-cloud-forest&species=Blue+Iochroma) | [*Iochroma cyaneum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:815974-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Iochroma_cyaneum) | Clusters of narrow purple tubes hang from pale stalks between soft pointed leaves. |

</details>

### High altitude woodland

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-high-altitude-woodland&species=Polylepis+reticulata)

![High altitude woodland at full detail](ecuador-high-altitude-woodland.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Polylepis reticulata](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-high-altitude-woodland&species=Polylepis+reticulata) | [*Polylepis reticulata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:206516-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Polylepis_reticulata) | Leaning cinnamon stems bend repeatedly below small separated clusters of grey-green leaves. |
| [Polylepis incana](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-high-altitude-woodland&species=Polylepis+incana) | [*Polylepis incana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:727526-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Polylepis_incana) | Light tan scrolls curl off the long angled trunks under a dense grey crown of short leaflets. |
| [Polylepis pauta](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-high-altitude-woodland&species=Polylepis+pauta) | [*Polylepis pauta*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:206509-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Polylepis_pauta) | Rusty overlapping bark sheets frame long divided sprays of glossy green leaflets. |
| [Gynoxys buxifolia](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-high-altitude-woodland&species=Gynoxys+buxifolia) | [*Gynoxys buxifolia*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:211089-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Gynoxys_buxifolia) | Stiff grey shoots terminate in small yellow heads above a compact mass of leathery leaves. |
| [Hesperomeles ferruginea](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-high-altitude-woodland&species=Hesperomeles+ferruginea) | [*Hesperomeles ferruginea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:725473-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Hesperomeles_ferruginea) | Dark red round fruits sit in small groups against blunt, toothed leaves with pale backs. |
| [Brachyotum ledifolium](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-high-altitude-woodland&species=Brachyotum+ledifolium) | [*Brachyotum ledifolium*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:566862-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Brachyotum_ledifolium) | Red and cream bell clusters dangle from the ends of thin upright branches with small opposite blades. |
| [Vaccinium floribundum](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-high-altitude-woodland&species=Vaccinium+floribundum) | [*Vaccinium floribundum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:858930-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Vaccinium_floribundum) | Fine reddish twigs carry tiny toothed leaves and short clusters of dusty blue berries. |
| [Vallea stipularis](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-high-altitude-woodland&species=Vallea+stipularis) | [*Vallea stipularis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:836044-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Vallea_stipularis) | Rose bells with flared rims hang from thin dark twigs beside broad heart-shaped leaves. |

</details>

### Páramo grassland

[Open all 10 presets](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-paramo-grassland&species=Espeletia+pycnophylla)

![Páramo grassland at full detail](ecuador-paramo-grassland.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Espeletia pycnophylla](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-paramo-grassland&species=Espeletia+pycnophylla) | [*Espeletia pycnophylla*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:97756-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Espeletia_pycnophylla) | A tall dark column wrapped in dead leaves carries a pale woolly rosette and sprays of small yellow heads. |
| [Chuquiraga jussieui](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-paramo-grassland&species=Chuquiraga+jussieui) | [*Chuquiraga jussieui*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:194359-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Chuquiraga_jussieui) | Orange pointed heads cap upright stems lined with short close-set sharp leaves. |
| [Puya clava-herculis](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-paramo-grassland&species=Puya+clava-herculis) | [*Puya clava-herculis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:124407-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Puya_clava-herculis) | Sharp serrated straps form a low bronze rosette beneath a thick upright club with pale blue flowers. |
| [Plantago rigida](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-paramo-grassland&species=Plantago+rigida) | [*Plantago rigida*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:685595-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Plantago_rigida) | Many small starry rosettes press together over the curved surface of a spreading cushion. |
| [Gentiana sedifolia](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-paramo-grassland&species=Gentiana+sedifolia) | [*Gentiana sedifolia*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:317620-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Gentiana_sedifolia) | Small pale blue stars with a white inner band and yellow centres open just above the grass. |
| [Werneria nubigena](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-paramo-grassland&species=Werneria+nubigena) | [*Werneria nubigena*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:260421-1) | [Wikipedia](https://es.wikipedia.org/wiki/Werneria_nubigena) | The broad yellow disk is fringed by thin white rays above a basal tuft of strap leaves. |
| [Gentianella hirculus](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-paramo-grassland&species=Gentianella+hirculus) | [*Gentianella hirculus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:108692-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Gentianella_hirculus) | Short stems hold nearly closed yellow cups with orange edges above very small leaves. |
| [Ichu Grass](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-paramo-grassland&species=Ichu+Grass) | [*Jarava ichu*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:326284-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Jarava_ichu) | Wiry pale blades and straw-coloured awns sweep out from a dense compact tuft. |
| [Purple Pampas Grass](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-paramo-grassland&species=Purple+Pampas+Grass) | [*Cortaderia jubata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:66302-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cortaderia_jubata) | Arching basal ribbons give way to long near-vertical stems with smoky pink plumes. |
| [Puya hamata](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-paramo-grassland&species=Puya+hamata) | [*Puya hamata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:214597-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Puya_hamata) | A long narrow cream spike rises clear of a broad sphere of rigid silver-green leaves. |

</details>

### Pacific dry forest

[Open all 10 presets](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-pacific-dry-forest&species=Ceiba+trischistandra)

![Pacific dry forest at full detail](ecuador-pacific-dry-forest.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Ceiba trischistandra](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-pacific-dry-forest&species=Ceiba+trischistandra) | [*Ceiba trischistandra*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:51087-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Ceiba_trischistandra) | A green swollen base divides into thick outstretched arms with long exposed bends and a wide fine crown. |
| [Ceiba insignis](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-pacific-dry-forest&species=Ceiba+insignis) | [*Ceiba insignis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:945332-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Ceiba_insignis) | A swollen grey green bottle tapers sharply under an open umbrella of fingered leaves and blush flowers. |
| [Handroanthus chrysanthus](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-pacific-dry-forest&species=Handroanthus+chrysanthus) | [*Handroanthus chrysanthus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:77085066-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Handroanthus_chrysanthus) | Dense clusters of bright yellow trumpets break up the fine brown branches of a rounded crown. |
| [Palo Santo](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-pacific-dry-forest&species=Palo+Santo) | [*Bursera graveolens*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:127138-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Bursera_graveolens) | Smooth pale limbs form a crooked open framework with sparse tips of small divided leaves. |
| [Vachellia macracantha](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-pacific-dry-forest&species=Vachellia+macracantha) | [*Vachellia macracantha*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:60441223-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Vachellia_macracantha) | A low dark fork supports delicate horizontal fans of paired leaflets with scattered gold flower balls. |
| [Buttercup Tree](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-pacific-dry-forest&species=Buttercup+Tree) | [*Cochlospermum vitifolium*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:111539-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cochlospermum_vitifolium) | Large broad yellow flowers bunch above thick bare tips over a vertically striped grey trunk. |
| [Loxopterygium huasango](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-pacific-dry-forest&species=Loxopterygium+huasango) | [*Loxopterygium huasango*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:69866-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Loxopterygium_huasango) | Fine leaf sprays and pale green tips sit along the upper edges of a broad open fan of limbs. |
| [Yellow Cordia](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-pacific-dry-forest&species=Yellow+Cordia) | [*Cordia lutea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:274993-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cordia_lutea) | Clusters of yellow fluted blooms sit just above thick round leaves on a wide spreading bush. |
| [Cavanillesia platanifolia](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-pacific-dry-forest&species=Cavanillesia+platanifolia) | [*Cavanillesia platanifolia*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:559273-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cavanillesia_platanifolia) | An exceptionally long pale column supports a shallow umbrella with large lobed leaves at its high rim. |
| [Golden Wonder Tree](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-pacific-dry-forest&species=Golden+Wonder+Tree) | [*Senna spectabilis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:234663-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Senna_spectabilis) | A short forked trunk supports arching compound sprays beneath a cap of golden flowers. |

</details>

### Coast and mangroves

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-coast-and-mangroves&species=Black+Mangrove)

![Coast and mangroves at full detail](ecuador-coast-and-mangroves.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Black Mangrove](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-coast-and-mangroves&species=Black+Mangrove) | [*Avicennia germinans*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:861125-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Avicennia_germinans) | Narrow olive leaves spread from a low branching crown above dark cracked bark and pencil roots. |
| [White Mangrove](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-coast-and-mangroves&species=White+Mangrove) | [*Laguncularia racemosa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:170672-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Laguncularia_racemosa) | Short thick oval leaves grow opposite each other on fine twigs over pale ridged bark. |
| [Rhizophora racemosa](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-coast-and-mangroves&species=Rhizophora+racemosa) | [*Rhizophora racemosa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:719838-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Rhizophora_racemosa) | Pale arching supports raise the dark mass of pointed, leathery foliage above the tidal margin. |
| [Buttonwood](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-coast-and-mangroves&species=Buttonwood) | [*Conocarpus erectus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:319151-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Conocarpus_erectus) | A leaning, deeply grooved trunk opens into a wind-shaped canopy of small silvery tapered leaves. |
| [Sea Hibiscus](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-coast-and-mangroves&species=Sea+Hibiscus) | [*Hibiscus tiliaceus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:30143354-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Hibiscus_tiliaceus) | Round heart-shaped leaves surround pale yellow flowers in a low broadly spreading crown. |
| [Beach Morning Glory](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-coast-and-mangroves&species=Beach+Morning+Glory) | [*Ipomoea pes-caprae*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:30040623-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Ipomoea_pes-caprae) | Long runners trail over the sand, carrying notched paired lobes and pink funnel flowers. |
| [Seashore Dropseed](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-coast-and-mangroves&species=Seashore+Dropseed) | [*Sporobolus virginicus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:423010-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Sporobolus_virginicus) | Thin close upright spikes rise above a loose spreading tuft of pale grey blades. |
| [Seashore Paspalum](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-coast-and-mangroves&species=Seashore+Paspalum) | [*Paspalum vaginatum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:184742-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Paspalum_vaginatum) | Running green turf carries two diverging slim green spikes on each flowering stem. |

</details>

### Native palms

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-native-palms&species=Ecuador+Ivory+Palm)

![Native palms at full detail](ecuador-native-palms.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Ecuador Ivory Palm](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-native-palms&species=Ecuador+Ivory+Palm) | [*Phytelephas aequatorialis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:668982-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Phytelephas_aequatorialis) | A massive fibrous base supports a low fountain of long regular combs of dark green leaflets. |
| [Solitary Açaí Palm](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-native-palms&species=Solitary+A%C3%A7a%C3%AD+Palm) | [*Euterpe precatoria*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:666949-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Euterpe_precatoria) | Thin drooping leaflets fall almost vertically from arched ribs high on a pale, narrow shaft. |
| [Iriartea deltoidea](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-native-palms&species=Iriartea+deltoidea) | [*Iriartea deltoidea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:667594-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Iriartea_deltoidea) | A dark cone of stilt roots braces the upright trunk below a short head of coarse divided fronds. |
| [Attalea colenda](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-native-palms&species=Attalea+colenda) | [*Attalea colenda*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:272952-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Attalea_colenda) | Large arched feather leaves form a broad dense crown above a stout pale trunk. |
| [Geonoma undata](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-native-palms&species=Geonoma+undata) | [*Geonoma undata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:667287-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Geonoma_undata) | A small crown carries broad irregular leaf divisions that bend down at the ends of each arch. |
| [Bactris major](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-native-palms&species=Bactris+major) | [*Bactris major*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:664668-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Bactris_major) | Slender dark canes cluster closely and each carries narrow ascending feather leaves. |
| [Attalea butyracea](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-native-palms&species=Attalea+butyracea) | [*Attalea butyracea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:1172851-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Attalea_butyracea) | Dense upright spears rise above a skirt of recurved older fronds on a thick rough trunk. |
| [Ceroxylon vogelianum](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-native-palms&species=Ceroxylon+vogelianum) | [*Ceroxylon vogelianum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:665703-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Ceroxylon_vogelianum) | An exceptionally slim pale shaft with fine grey rings ends in a small sparse head of arching feathers. |

</details>

### Orchids

[Open all 12 presets](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Dracula+vampira)

![Orchids at full detail](ecuador-orchids.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Dracula vampira](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Dracula+vampira) | [*Dracula vampira*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:84027-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Dracula_vampira) | Three dark striped sepals extend into threadlike tails around a pale cupped lip below the leaves. |
| [Cattleya maxima](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Cattleya+maxima) | [*Cattleya maxima*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:622161-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cattleya_maxima) | A forked spray of lilac blooms carries frilled pink lips above broad leathery leaves and upright pseudobulbs. |
| [Phragmipedium besseae](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Phragmipedium+besseae) | [*Phragmipedium besseae*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:194352-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Phragmipedium_besseae) | Wide pointed scarlet petals frame a rounded pouch below a single bright dorsal sepal. |
| [Phragmipedium longifolium](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Phragmipedium+longifolium) | [*Phragmipedium longifolium*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:194361-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Phragmipedium_longifolium) | Long slightly twisted lateral ribbons spread beyond the green slipper and the narrow striped upright sepal. |
| [Miltoniopsis vexillaria](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Miltoniopsis+vexillaria) | [*Miltoniopsis vexillaria*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:161453-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Miltoniopsis_vexillaria) | Rounded overlapping pink petals make a flat face around a yellow eye and a very wide lower lip. |
| [Lycaste macrophylla](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Lycaste+macrophylla) | [*Lycaste macrophylla*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:323411-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Lycaste_macrophylla) | Broad pleated foliage surrounds short stems bearing heavy triangular blooms with olive sepals and white petals. |
| [Sobralia rosea](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Sobralia+rosea) | [*Sobralia rosea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:657945-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Sobralia_rosea) | Alternating pleated leaves climb upright canes to white stars with frilled purple throats. |
| [Brassia caudata](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Brassia+caudata) | [*Brassia caudata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:1161131-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Brassia_caudata) | Long narrow cream sepals trail around a much shorter spotted white lip beneath arching green leaves. |
| [Brassia arcuigera](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Brassia+arcuigera) | [*Brassia arcuigera*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:618075-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Brassia_arcuigera) | An arched row of yellow spiders has exceptionally long pointed rays with brown basal spots. |
| [Gongora quinquenervis](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Gongora+quinquenervis) | [*Gongora quinquenervis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:636036-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Gongora_quinquenervis) | Spotted ochre flowers hang like small hooks in two loose ranks on a long descending spike. |
| [Epidendrum nocturnum](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Epidendrum+nocturnum) | [*Epidendrum nocturnum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:30010607-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Epidendrum_nocturnum) | Slender straw coloured segments spread from a white three-part lip at the end of a leafy cane. |
| [Epidendrum medusae](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-orchids&species=Epidendrum+medusae) | [*Epidendrum medusae*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:91812-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Epidendrum_medusae) | Short sprays of clasping leaves arch over maroon flowers with finely fringed circular lips. |

</details>

### Bromeliads and epiphytes

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-bromeliads-and-epiphytes&species=Guzmania+monostachia)

![Bromeliads and epiphytes at full detail](ecuador-bromeliads-and-epiphytes.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Guzmania monostachia](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-bromeliads-and-epiphytes&species=Guzmania+monostachia) | [*Guzmania monostachia*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:115178-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Guzmania_monostachia) | A slender red-tipped spike with small white flowers in the green lower ranks rises above a loose cup. |
| [Ball Moss](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-bromeliads-and-epiphytes&species=Ball+Moss) | [*Tillandsia recurvata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:1194855-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Tillandsia_recurvata) | Many fine curling grey blades turn back on themselves to form an irregular compact ball. |
| [Tillandsia tectorum](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-bromeliads-and-epiphytes&species=Tillandsia+tectorum) | [*Tillandsia tectorum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:125712-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Tillandsia_tectorum) | Narrow chalky white leaves radiate from a tight centre and curve out to hairlike tips. |
| [Tillandsia complanata](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-bromeliads-and-epiphytes&species=Tillandsia+complanata) | [*Tillandsia complanata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:125000-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Tillandsia_complanata) | Slender pink flower sprays arch out and down from the sides of a deep green funnel. |
| [Aechmea chantinii](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-bromeliads-and-epiphytes&species=Aechmea+chantinii) | [*Aechmea chantinii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:5385-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aechmea_chantinii) | Bold silver bands cross the dark vase of foliage beneath a branching red and yellow flower spike. |
| [Guzmania conifera](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-bromeliads-and-epiphytes&species=Guzmania+conifera) | [*Guzmania conifera*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:115106-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Guzmania_conifera) | Overlapping pointed bracts turn from red to golden yellow up a tight cone above glossy green blades. |
| [Guzmania sanguinea](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-bromeliads-and-epiphytes&species=Guzmania+sanguinea) | [*Guzmania sanguinea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:115224-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Guzmania_sanguinea) | Broad arching green outer straps enclose a red star with yellow flowers low in the central cup. |
| [Mistletoe Cactus](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-bromeliads-and-epiphytes&species=Mistletoe+Cactus) | [*Rhipsalis baccifera*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:219250-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Rhipsalis_baccifera) | Slender cylindrical stems fork and droop in long green curtains dotted with white berries. |

</details>

### Tree ferns and ground ferns

[Open all 6 presets](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-tree-ferns-and-ground-ferns&species=Cyathea+caracasana)

![Tree ferns and ground ferns at full detail](ecuador-tree-ferns-and-ground-ferns.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Cyathea caracasana](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-tree-ferns-and-ground-ferns&species=Cyathea+caracasana) | [*Cyathea caracasana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:73146-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cyathea_caracasana) | A straight rust-brown stem marked by old leaf bases supports large ascending finely cut fronds. |
| [Cyathea arborea](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-tree-ferns-and-ground-ferns&species=Cyathea+arborea) | [*Cyathea arborea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:17071820-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cyathea_arborea) | Long reddish stalks curve out into a flat umbrella of light green divided foliage around a coiled central crozier. |
| [Lophosoria quadripinnata](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-tree-ferns-and-ground-ferns&species=Lophosoria+quadripinnata) | [*Lophosoria quadripinnata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:143624-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Lophosoria_quadripinnata) | Broad triangular light green fronds arch in overlapping tiers from a low stool. |
| [Blechnum brasiliense](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-tree-ferns-and-ground-ferns&species=Blechnum+brasiliense) | [*Blechnum brasiliense*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:17058320-1) | [Wikipedia](https://en.wikipedia.org/wiki/Blechnum_brasiliense) | Upright red young fronds stand in the middle of a low fountain of green combs. |
| [Large-leaved Maidenhair](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-tree-ferns-and-ground-ferns&species=Large-leaved+Maidenhair) | [*Adiantum macrophyllum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:17011380-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Adiantum_macrophyllum) | Broad asymmetrical leaflets in green and copper alternate along fine black arching stalks. |
| [Asplenium serratum](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-tree-ferns-and-ground-ferns&species=Asplenium+serratum) | [*Asplenium serratum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:22751-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Asplenium_serratum) | Long tapering straps with wavy sides cluster in a rosette with visible parallel ribs. |

</details>

### Galápagos

[Open all 14 presets](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Gal%C3%A1pagos+Tree+Daisy)

![Galápagos at full detail](ecuador-galapagos.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Galápagos Tree Daisy](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Gal%C3%A1pagos+Tree+Daisy) | [*Scalesia pedunculata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:317737-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Scalesia_pedunculata) | Light green rounded crowns sit high on slender grey trunks with extensive pale lichen patches. |
| [Scalesia affinis](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Scalesia+affinis) | [*Scalesia affinis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:317740-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Scalesia_affinis) | Pale heads appear among dense clusters of sharply pointed dark green leaves. |
| [Galápagos Prickly Pear](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Gal%C3%A1pagos+Prickly+Pear) | [*Opuntia galapageia*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:317749-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Opuntia_galapageia) | A dark woody trunk supports upright overlapping oval pads with regularly spaced clusters of spines. |
| [Galápagos Candelabra Cactus](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Gal%C3%A1pagos+Candelabra+Cactus) | [*Jasminocereus thouarsii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:131414-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Jasminocereus_thouarsii) | Narrow columns branch repeatedly from narrowed joints, with tawny spines and small red fruits. |
| [Lava Cactus](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Lava+Cactus) | [*Brachycereus nesioticus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:35892-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Brachycereus_nesioticus) | Short spreading grey stems hug the ground while the youngest upright fingers carry a gold coat. |
| [Miconia robinsoniana](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Miconia+robinsoniana) | [*Miconia robinsoniana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:159649-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Miconia_robinsoniana) | A loose pink panicle rises from the centre of drooping, long prominently ribbed leaves. |
| [Darwin’s Cotton](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Darwin%E2%80%99s+Cotton) | [*Gossypium darwinii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:112670-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Gossypium_darwinii) | Large lemon yellow flowers with dark throats contrast with pointed, shallowly divided foliage. |
| [Galápagos Tomato](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Gal%C3%A1pagos+Tomato) | [*Solanum cheesmaniae*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:285196-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Solanum_cheesmaniae) | Loose bunches of small orange fruits sit beneath finely divided leaves on sprawling shoots. |
| [Lecocarpus pinnatifidus](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Lecocarpus+pinnatifidus) | [*Lecocarpus pinnatifidus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:317736-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Lecocarpus_pinnatifidus) | Small bright yellow heads stand clear of tightly lobed leaves on low ascending twigs. |
| [Croton scouleri](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Croton+scouleri) | [*Croton scouleri*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:343453-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Croton_scouleri) | Thin pale branches divide repeatedly above a low base and retain sparse tufts of narrow leaves. |
| [Cryptocarpus pyriformis](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Cryptocarpus+pyriformis) | [*Cryptocarpus pyriformis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:604495-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cryptocarpus_pyriformis) | A dense low tangle of arching pale branches carries small rounded leaves with blunt tips. |
| [Sesuvium edmonstonei](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Sesuvium+edmonstonei) | [*Sesuvium edmonstonei*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:235141-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Sesuvium_edmonstonei) | Pairs of pale cylindrical leaves turn rusty red on the older stems of a tightly spreading mat. |
| [Scalesia helleri](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Scalesia+helleri) | [*Scalesia helleri*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:228718-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Scalesia_helleri) | Small clusters of white flower heads rise from a rounded dome of finely cut green foliage. |
| [Tiquilia nesiotica](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-galapagos&species=Tiquilia+nesiotica) | [*Tiquilia nesiotica*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:254629-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Tiquilia_nesiotica) | Slender pale stems radiate close to the ground with little silver leaf clusters on the tips. |

</details>

## Range data

The [country index](../src/plants/country-ranges.js) uses R. Govaerts, [World Checklist of Vascular Plants v16](https://doi.org/10.34885/egs6-cp24), Royal Botanic Gardens, Kew (2026), under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The [range script](../scripts/country-ranges.js) filters accepted species and excludes introduced, extinct and doubtful records. It retains separate ECU and GAL records. The 14 new models in the Galápagos gallery are a subset of the 34 island natives in the full library. The country target of 190 is a preset count. The groups are for scene selection and do not establish local co-occurrence.
