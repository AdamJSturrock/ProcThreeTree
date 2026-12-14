# Madagascar

[Browse all 136 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar) · [135 native plants](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-native) · [80 recorded only in Madagascar](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-only) · [All countries](countries.md)

The library had five Madagascar tags. Checking older models against Kew added 27 more. IDs 1221–1320 add 100 native species across 12 groups. Four more species from [Ecuador](ecuador.md) have native records here. The country target is 130. All counts refer to distinct plant presets.

## Reproduce the grove

1. Open [Baobabs and bottle trees](https://samg-coder.github.io/ProcThreeTree/?view=forest&collection=madagascar-baobabs-and-bottle-trees&seed=734&count=36) or select **All categories → Country additions → Madagascar / Baobabs and bottle trees**. Clear any search and tag filters.
2. Choose **Forest**. Set **Forest seed** to **734**, **Instances** to **36**, **Asset limit** to **4** and **Variants each** to **2**. The mix contains 10 Decary’s Delonix, 10 Za Baobab, 9 Fony Baobab and 7 Madagascar Baobab instances.
3. Keep the seed fixed and switch **Distribution → Geometry** between **High detail**, **Game** and **Mobile · low poly**. Check the base of the Fony Baobab, the high branches of the Za Baobab and the lower forks of the Madagascar Baobab.
4. For just the six native baobabs, use **All categories → Madagascar → Native baobabs**. This [filter](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-baobabs) includes the earlier Grandidier’s Baobab. The wider group in step 1 also contains two Moringa species and a Delonix.

![Forest view with the seed, count and asset limit visible](madagascar-grove.jpg)

## Compare individual plants

The gallery renders show the default seed at full detail, with each plant framed separately. Expand the table under an image to open a preset and its source photos. Use **Shape → Field references** in the editor. Seasonal state, maturity, lens angle and lighting vary between photos. For example, Hildebrandt’s Moringa is based on a young specimen. The Tahina Palm shows the vegetative crown.

- Compare the paired leaves along the spiny stems of **Madagascar Ocotillo** with the long leaf tufts of **Madagascar Octopus Tree**.
- Check the swollen trunk and raised rosettes of **Pachypodium brevicaule** from the side. Inspect **Mother of Thousands** and **Chandelier Plant** up close for the positions of their plantlets.
- View **Darwin’s Orchid** from the side to see the spur behind the flower. Place hanging orchids on a support in your scene.
- Look through **Madagascar Lace Plant** against a contrasting background. Ribs and transverse veins form the openings in the mesh. Align the water lilies to the water plane in your scene.

## Export checks

The packaged editor exported each new preset as a GLB and a `.treegen` file using **Game**. Godot 4.8 loaded all 100 GLBs with leaf materials set to alpha cutout at 0.43. The [Godot bridge](../plugins/godot) imported all 100 packages. The test switched between all 300 mesh levels and checked the mesh indices, tangents, textures, material opacity, collision counts when supplied, wind direction and leaf flutter attributes. The 37 succulent presets use zero motion.

These checks ran in headless mode. The images in this guide come from the editor. For a visual check in Godot, compare the **Golden Cane Palm** and **Madagascar Ocotillo** beside one another with the same wind source. The palm fronds should move and the succulent stems should stay fixed.

## Coverage

| Group | New models |
| --- | ---: |
| [Baobabs and bottle trees](#baobabs-and-bottle-trees) | 8 |
| [Dry woodland](#dry-woodland) | 8 |
| [Forest trees and cycads](#forest-trees-and-cycads) | 8 |
| [Palms](#palms) | 10 |
| [Spiny thicket](#spiny-thicket) | 8 |
| [Pachypodium](#pachypodium) | 8 |
| [Rock outcrops](#rock-outcrops) | 8 |
| [Succulent understory](#succulent-understory) | 8 |
| [Orchids](#orchids) | 8 |
| [Flowering shrubs and herbs](#flowering-shrubs-and-herbs) | 8 |
| [Grassland and margins](#grassland-and-margins) | 8 |
| [Wetlands and shores](#wetlands-and-shores) | 10 |

### Baobabs and bottle trees

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-baobabs-and-bottle-trees&species=Fony+Baobab)

![Baobabs and bottle trees at full detail](madagascar-baobabs-and-bottle-trees.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Fony Baobab](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-baobabs-and-bottle-trees&species=Fony+Baobab) | [*Adansonia fony*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:558629-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Adansonia_fony) | The russet barrel swells above the foot and pinches in below an open fan of finely divided limbs. |
| [Madagascar Baobab](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-baobabs-and-bottle-trees&species=Madagascar+Baobab) | [*Adansonia madagascariensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:558633-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Adansonia_madagascariensis) | The thick grey trunk splits comparatively low into wide bent arms with a heavy ridged surface. |
| [Perrier’s Baobab](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-baobabs-and-bottle-trees&species=Perrier%E2%80%99s+Baobab) | [*Adansonia perrieri*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:112189-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Adansonia_perrieri) | Dark pitted bark continues into steep forks with small patches of foliage between the exposed tips. |
| [Suarez Baobab](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-baobabs-and-bottle-trees&species=Suarez+Baobab) | [*Adansonia suarezensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:112193-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Adansonia_suarezensis) | A nearly parallel pale shaft ends in a shallow umbrella of long lateral limbs with green leaf pads. |
| [Za Baobab](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-baobabs-and-bottle-trees&species=Za+Baobab) | [*Adansonia za*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:558639-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Adansonia_za) | A warm buff column tapers steadily up to a small high crown of unevenly rising forks. |
| [Madagascar Bottle Tree](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-baobabs-and-bottle-trees&species=Madagascar+Bottle+Tree) | [*Moringa drouhardii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:584726-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Moringa_drouhardii) | The ivory swollen lower bole narrows rapidly beneath fine ascending sprays of small leaflets. |
| [Hildebrandt’s Moringa](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-baobabs-and-bottle-trees&species=Hildebrandt%E2%80%99s+Moringa) | [*Moringa hildebrandtii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:584729-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Moringa_hildebrandtii) | A slender young specimen with a light straight stem and an open top of feathery new leaves. |
| [Decary’s Delonix](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-baobabs-and-bottle-trees&species=Decary%E2%80%99s+Delonix) | [*Delonix decaryi*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:491228-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Delonix_decaryi) | A stout grey base supports a low spreading crown with blunt paired leaflets and small cream flowers. |

</details>

### Dry woodland

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-dry-woodland&species=Yellow+Delonix)

![Dry woodland at full detail](madagascar-dry-woodland.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Yellow Delonix](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-dry-woodland&species=Yellow+Delonix) | [*Delonix floribunda*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:491230-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Delonix_floribunda) | An uneven crown breaks into golden terminal tufts over a long straight reddish trunk. |
| [Dwarf Delonix](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-dry-woodland&species=Dwarf+Delonix) | [*Delonix pumila*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:984167-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Delonix_pumila) | The pale short trunk is largely hidden inside a squat spray of leaflets and cream flowers. |
| [Colville’s Glory](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-dry-woodland&species=Colville%E2%80%99s+Glory) | [*Colvillea racemosa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:486928-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Colvillea_racemosa) | Coarse mottled bark carries a wide canopy of fernlike foliage punctuated by orange racemes. |
| [Madagascar Elephant Tree](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-dry-woodland&species=Madagascar+Elephant+Tree) | [*Operculicarya decaryi*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:70148-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Operculicarya_decaryi) | Knobbly flaking branches twist sharply between small sprays of glossy rounded leaflets. |
| [Operculicarya pachypus](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-dry-woodland&species=Operculicarya+pachypus) | [*Operculicarya pachypus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:986930-1) | [Wikipedia](https://en.wikipedia.org/wiki/Operculicarya_pachypus) | A squat conical caudex abruptly gives way to thin zigzag twigs and widely spaced dark leaflets. |
| [Beach Calophyllum](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-dry-woodland&species=Beach+Calophyllum) | [*Calophyllum inophyllum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:427190-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Calophyllum_inophyllum) | Dense glossy paired leaves with close veins form a deep dome above a short fissured trunk. |
| [Madagascar Almond](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-dry-woodland&species=Madagascar+Almond) | [*Terminalia mantaly*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:171229-1) | [Wikipedia](https://en.wikipedia.org/wiki/Terminalia_mantaly) | Distinct shelves of almost horizontal branches carry small fans of blunt leaves at their ends. |
| [Silver Thicket](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-dry-woodland&species=Silver+Thicket) | [*Euphorbia stenoclada*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:348349-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Euphorbia_stenoclada) | The silver crown resolves into repeating pairs of short tapered forks ending in sharp points. |

</details>

### Forest trees and cycads

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-forest-trees-and-cycads&species=Pink+Ball+Tree)

![Forest trees and cycads at full detail](madagascar-forest-trees-and-cycads.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Pink Ball Tree](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-forest-trees-and-cycads&species=Pink+Ball+Tree) | [*Dombeya wallichii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:823281-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Dombeya_wallichii) | Large toothed heart leaves shelter drooping round bunches of pink flowers. |
| [Dombeya spectabilis](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-forest-trees-and-cycads&species=Dombeya+spectabilis) | [*Dombeya spectabilis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:823228-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Dombeya_spectabilis) | Pale flowers emerge between rough scalloped leaves on a small open branching frame. |
| [Strawberry Snowball Tree](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-forest-trees-and-cycads&species=Strawberry+Snowball+Tree) | [*Dombeya cacuminum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:822962-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Dombeya_cacuminum) | A straight grey stem supports a rounded crown of sharply toothed leaves and coral red clusters. |
| [Baron’s Rosewood](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-forest-trees-and-cycads&species=Baron%E2%80%99s+Rosewood) | [*Dalbergia baronii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:490096-1) | [Wikipedia](https://en.wikipedia.org/wiki/Dalbergia_baronii) | A narrow bole rises to a light irregular canopy with thin branches and small rounded leaflets. |
| [Giant Yellow Fig](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-forest-trees-and-cycads&species=Giant+Yellow+Fig) | [*Ficus lutea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:853155-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Ficus_lutea) | Large leathery leaves cluster over a deep spreading crown with heavy low limbs and fluted roots. |
| [Madagascar Cycad](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-forest-trees-and-cycads&species=Madagascar+Cycad) | [*Cycas thouarsii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:297044-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cycas_thouarsii) | A rough scale covered column carries a single dense rosette of long rigid pinnate leaves. |
| [Dracaena reflexa](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-forest-trees-and-cycads&species=Dracaena+reflexa) | [*Dracaena reflexa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:534338-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Dracaena_reflexa) | Narrow shiny leaves arch outwards from the tips of crooked upright canes. |
| [Uapaca bojeri](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-forest-trees-and-cycads&species=Uapaca+bojeri) | [*Uapaca bojeri*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:358109-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Uapaca_bojeri) | Small rounded crowns sit low on rough trunks with thick deeply cracked cork plates. |

</details>

### Palms

[Open all 10 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-palms&species=Golden+Cane+Palm)

![Palms at full detail](madagascar-palms.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Golden Cane Palm](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-palms&species=Golden+Cane+Palm) | [*Chrysalidocarpus lutescens*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:665962-1) | [Wikipedia](https://en.wikipedia.org/wiki/Chrysalidocarpus_lutescens) | Slim golden canes of different heights spread into arching bright green feather leaves. |
| [Chrysalidocarpus decipiens](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-palms&species=Chrysalidocarpus+decipiens) | [*Chrysalidocarpus decipiens*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:665956-1) | [Wikipedia](https://en.wikipedia.org/wiki/Chrysalidocarpus_decipiens) | A thick ringed foot and pale upper trunk carry a broad head of dark recurved fronds. |
| [Madagascar Cane Palm](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-palms&species=Madagascar+Cane+Palm) | [*Chrysalidocarpus madagascariensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:665963-1) | [Wikipedia](https://en.wikipedia.org/wiki/Chrysalidocarpus_madagascariensis) | Long thin stems open into airy crowns with irregular groups of leaflets. |
| [Baron’s Palm](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-palms&species=Baron%E2%80%99s+Palm) | [*Chrysalidocarpus baronii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:665952-1) | [Wikipedia](https://en.wikipedia.org/wiki/Chrysalidocarpus_baronii) | Short closely grouped stems fill out a low clump with narrow feathery leaves at several heights. |
| [High Plateau Coconut](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-palms&species=High+Plateau+Coconut) | [*Beccariophoenix alfredii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:60445866-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Beccariophoenix_alfredii) | Long leaves sweep outwards and down over a stout pale column with a full central spear. |
| [Madagascar Window Palm](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-palms&species=Madagascar+Window+Palm) | [*Beccariophoenix madagascariensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:664846-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Beccariophoenix_madagascariensis) | The crown flares from a rough brown collar into numerous arching fronds with hanging leaf tips. |
| [Majesty Palm](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-palms&species=Majesty+Palm) | [*Ravenea rivularis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:669550-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Ravenea_rivularis) | A tall tapering trunk supports a fountain of green fronds with two even ranks of narrow leaflets. |
| [Ravenea xerophila](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-palms&species=Ravenea+xerophila) | [*Ravenea xerophila*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:669553-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Ravenea_xerophila) | Short upright blue grey leaves form a loose narrow crown above a slender grey trunk. |
| [Tahina Palm](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-palms&species=Tahina+Palm) | [*Tahina spectabilis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:77086615-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Tahina_spectabilis) | Huge almost circular pleated blades stand clear of one another above a thick trunk in the vegetative stage. |
| [Satranala Palm](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-palms&species=Satranala+Palm) | [*Satranala decussilvae*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:981580-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Satranala_decussilvae) | A fine stem supports a loose spray of paler green fans split deeply into narrow pointed segments. |

</details>

### Spiny thicket

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-spiny-thicket&species=Madagascar+Ocotillo)

![Spiny thicket at full detail](madagascar-spiny-thicket.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Madagascar Ocotillo](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-spiny-thicket&species=Madagascar+Ocotillo) | [*Alluaudia procera*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:316435-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Alluaudia_procera) | Tall silver stems bow and then straighten, with small oval leaves paired along rows of thorns. |
| [Alluaudia ascendens](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-spiny-thicket&species=Alluaudia+ascendens) | [*Alluaudia ascendens*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:316429-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Alluaudia_ascendens) | Thick woody columns divide well above the ground, with broad round leaves crowding the tips. |
| [Alluaudia montagnacii](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-spiny-thicket&species=Alluaudia+montagnacii) | [*Alluaudia montagnacii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:316434-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Alluaudia_montagnacii) | A close group of thin erect rods bears tiny green leaves between dense ranks of pale spines. |
| [Alluaudia dumosa](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-spiny-thicket&species=Alluaudia+dumosa) | [*Alluaudia dumosa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:316431-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Alluaudia_dumosa) | Grey green whip stems spread from the base into an open tangle of almost naked fine branches. |
| [Alluaudia comosa](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-spiny-thicket&species=Alluaudia+comosa) | [*Alluaudia comosa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:316430-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Alluaudia_comosa) | A short trunk divides repeatedly into an umbrella of pale angular thorn twigs with few leaves. |
| [Madagascar Octopus Tree](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-spiny-thicket&species=Madagascar+Octopus+Tree) | [*Didierea madagascariensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:69521-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Didierea_madagascariensis) | A single bare trunk splits high into thick crooked arms clad in tufts of narrow leaves and long spines. |
| [Didierea trollii](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-spiny-thicket&species=Didierea+trollii) | [*Didierea trollii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:316439-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Didierea_trollii) | Spiny stems bend out along the ground at the base of the longer upright shoots. |
| [Zigzag Plant](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-spiny-thicket&species=Zigzag+Plant) | [*Decarya madagascariensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:316438-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Decarya_madagascariensis) | The greenish stems reverse direction at the nodes, forming a rounded lattice dotted with small leaves. |

</details>

### Pachypodium

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-pachypodium&species=Madagascar+Palm)

![Pachypodium at full detail](madagascar-pachypodium.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Madagascar Palm](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-pachypodium&species=Madagascar+Palm) | [*Pachypodium lamerei*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:80705-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pachypodium_lamerei) | Silver spiny trunks fork into several heads of glossy long leaves with a pale midrib. |
| [Pachypodium geayi](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-pachypodium&species=Pachypodium+geayi) | [*Pachypodium geayi*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:80699-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pachypodium_geayi) | A single tall smooth sided tower ends in a tight tuft of narrow grey green blades with reddish veins. |
| [Pachypodium rutenbergianum](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-pachypodium&species=Pachypodium+rutenbergianum) | [*Pachypodium rutenbergianum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:80713-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pachypodium_rutenbergianum) | Long spreading arms fork high, leaving gaps between the white flower clusters and leaf rosettes. |
| [Elephant’s Foot Plant](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-pachypodium&species=Elephant%E2%80%99s+Foot+Plant) | [*Pachypodium rosulatum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:80712-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pachypodium_rosulatum) | Thick grey branches radiate from a low base with bright yellow flowers held on long thin stems. |
| [Pachypodium brevicaule](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-pachypodium&species=Pachypodium+brevicaule) | [*Pachypodium brevicaule*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:80694-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pachypodium_brevicaule) | A flattened cushion of silvery lobes carries tiny groups of leaves and disproportionately large flowers. |
| [Pachypodium densiflorum](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-pachypodium&species=Pachypodium+densiflorum) | [*Pachypodium densiflorum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:80697-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pachypodium_densiflorum) | A mass of short ascending prongs bears close terminal leaf tufts and bunches of deep yellow flowers. |
| [Pachypodium horombense](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-pachypodium&species=Pachypodium+horombense) | [*Pachypodium horombense*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:80703-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pachypodium_horombense) | A wide rounded trunk divides into a few short stout arms below tall lemon yellow flower stems. |
| [Pachypodium baronii](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-pachypodium&species=Pachypodium+baronii) | [*Pachypodium baronii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:80691-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pachypodium_baronii) | A tapered thorny trunk gives rise to thin shoots bearing broad leaves and scarlet flowers with pale eyes. |

</details>

### Rock outcrops

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-rock-outcrops&species=Malagasy+Tree+Aloe)

![Rock outcrops at full detail](madagascar-rock-outcrops.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Malagasy Tree Aloe](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-rock-outcrops&species=Malagasy+Tree+Aloe) | [*Aloe vaombe*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:530004-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aloe_vaombe) | Long green blades bend down in a skirt below the raised rosette and branched red flower stalks. |
| [Aloe macroclada](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-rock-outcrops&species=Aloe+macroclada) | [*Aloe macroclada*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:529626-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aloe_macroclada) | The low broad rosette grades from rusty outer tips to upright green blades around a single tall dense spike. |
| [Aloe capitata](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-rock-outcrops&species=Aloe+capitata) | [*Aloe capitata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:529304-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aloe_capitata) | Blue grey pointed leaves surround thin straight stalks topped with short rounded yellow and orange heads. |
| [Haworthia Aloe](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-rock-outcrops&species=Haworthia+Aloe) | [*Aloe haworthioides*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:529508-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aloe_haworthioides) | Compact rosettes of short dark leaves are covered by numerous contrasting white bristles. |
| [Aloe bellatula](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-rock-outcrops&species=Aloe+bellatula) | [*Aloe bellatula*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:529250-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aloe_bellatula) | Slender speckled leaves spill below a loose raceme of coral bells. |
| [Snowflake Aloe](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-rock-outcrops&species=Snowflake+Aloe) | [*Aloe rauhii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:529827-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aloe_rauhii) | Large irregular pale flecks cross the short triangular blades of a flattened star rosette. |
| [White Flowered Aloe](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-rock-outcrops&species=White+Flowered+Aloe) | [*Aloe albiflora*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:529183-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aloe_albiflora) | Fine arching muted green leaves sit well below small white bells on an airy stalk. |
| [Aloe divaricata](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-rock-outcrops&species=Aloe+divaricata) | [*Aloe divaricata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:529407-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aloe_divaricata) | Multiple tall stems each carry a narrow spiky crown and a spreading branched red inflorescence. |

</details>

### Succulent understory

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-succulent-understory&species=Felt+Bush)

![Succulent understory at full detail](madagascar-succulent-understory.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Felt Bush](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-succulent-understory&species=Felt+Bush) | [*Kalanchoe beharensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:274270-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Kalanchoe_beharensis) | A woody stem rises to broad triangular grey green leaves with folded wavy margins. |
| [Panda Plant](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-succulent-understory&species=Panda+Plant) | [*Kalanchoe tomentosa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:274502-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Kalanchoe_tomentosa) | Pale fuzzy oval blades end in a series of dark rust coloured notches. |
| [Mother of Thousands](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-succulent-understory&species=Mother+of+Thousands) | [*Kalanchoe daigremontiana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:274315-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Kalanchoe_daigremontiana) | Opposite broad tapering leaves carry a double row of miniature plants along their margins. |
| [Chandelier Plant](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-succulent-understory&species=Chandelier+Plant) | [*Kalanchoe delagoensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:274320-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Kalanchoe_delagoensis) | Slender whorled tubes have dark speckles along the shaft and tiny plantlets crowded at the tip. |
| [Lavender Scallops](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-succulent-understory&species=Lavender+Scallops) | [*Kalanchoe fedtschenkoi*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:274335-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Kalanchoe_fedtschenkoi) | Stacks of blue green leaves edged in pink carry loose clusters of downward facing bells. |
| [Flaming Katy](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-succulent-understory&species=Flaming+Katy) | [*Kalanchoe blossfeldiana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:274279-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Kalanchoe_blossfeldiana) | Thick rounded dark leaves support a low mound of compact bright four petalled flower clusters. |
| [Walking Kalanchoe](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-succulent-understory&species=Walking+Kalanchoe) | [*Kalanchoe synsepala*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:274493-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Kalanchoe_synsepala) | Broad fleshy leaves have dark notched margins and long runners ending in smaller daughter rosettes. |
| [Copper Spoons](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-succulent-understory&species=Copper+Spoons) | [*Kalanchoe orgyalis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:274427-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Kalanchoe_orgyalis) | Pairs of spoon shaped leaves change from grey olive on the lower stem to copper near the tip. |

</details>

### Orchids

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-orchids&species=Darwin%E2%80%99s+Orchid)

![Orchids at full detail](madagascar-orchids.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Darwin’s Orchid](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-orchids&species=Darwin%E2%80%99s+Orchid) | [*Angraecum sesquipedale*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:616416-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Angraecum_sesquipedale) | Broad strap leaves alternate in two ranks under large waxy stars with a very long trailing nectar spur. |
| [Angraecum eburneum](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-orchids&species=Angraecum+eburneum) | [*Angraecum eburneum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:616096-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Angraecum_eburneum) | A tall upright raceme carries green pointed sepals and broad white lips facing upwards. |
| [Lion’s Ear Orchid](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-orchids&species=Lion%E2%80%99s+Ear+Orchid) | [*Angraecum leonis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:616224-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Angraecum_leonis) | Fleshy curved leaves open like a fan behind a few white stars with a wide projecting lip. |
| [Angraecum magdalenae](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-orchids&species=Angraecum+magdalenae) | [*Angraecum magdalenae*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:616244-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Angraecum_magdalenae) | Several heavy white flowers with broad overlapping petals sit low against stiff strap leaves. |
| [Aerangis citrata](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-orchids&species=Aerangis+citrata) | [*Aerangis citrata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:614988-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aerangis_citrata) | The short broad blades overhang long dropping chains of tiny round white flowers. |
| [Aerangis articulata](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-orchids&species=Aerangis+articulata) | [*Aerangis articulata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:614974-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aerangis_articulata) | A loose arching spray of ivory stars carries slender spurs that extend far below each bloom. |
| [Aerangis fastuosa](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-orchids&species=Aerangis+fastuosa) | [*Aerangis fastuosa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:615006-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aerangis_fastuosa) | A few large pointed flowers with broad white lips hang in front of short dark oval leaves. |
| [Angraecum viguieri](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-orchids&species=Angraecum+viguieri) | [*Angraecum viguieri*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:616478-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Angraecum_viguieri) | Fine copper sepals radiate around a flared white lip with an orange throat. |

</details>

### Flowering shrubs and herbs

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-flowering-shrubs-and-herbs&species=Madagascar+Periwinkle)

![Flowering shrubs and herbs at full detail](madagascar-flowering-shrubs-and-herbs.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Madagascar Periwinkle](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-flowering-shrubs-and-herbs&species=Madagascar+Periwinkle) | [*Catharanthus roseus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:77880-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Catharanthus_roseus) | Glossy paired blades with a pale midrib sit below flat pinwheels of five pink petals with a dark eye. |
| [Polka Dot Plant](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-flowering-shrubs-and-herbs&species=Polka+Dot+Plant) | [*Hypoestes phyllostachya*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:49962-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Hypoestes_phyllostachya) | Pairs of pointed green leaves are interrupted by irregular islands of pink between darker veins. |
| [Uncarina grandidieri](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-flowering-shrubs-and-herbs&species=Uncarina+grandidieri) | [*Uncarina grandidieri*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:676020-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Uncarina_grandidieri) | Broad heart shaped leaves and bright yellow trumpets with dark throats open at the ends of thick branches. |
| [Uncarina roeoesliana](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-flowering-shrubs-and-herbs&species=Uncarina+roeoesliana) | [*Uncarina roeoesliana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:987253-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Uncarina_roeoesliana) | A low spreading crown bears shallow yellow bells above dark leaves with deeply indented margins. |
| [Crown of Thorns](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-flowering-shrubs-and-herbs&species=Crown+of+Thorns) | [*Euphorbia milii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:347359-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Euphorbia_milii) | Paired red bracts on long stalks sit above rounded green leaves and tangled thorn studded branches. |
| [Madagascar Jewel](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-flowering-shrubs-and-herbs&species=Madagascar+Jewel) | [*Euphorbia leuconeura*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:347109-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Euphorbia_leuconeura) | A ridged column rises to a loose crown of long deep green leaves marked by pale branching veins. |
| [Euphorbia lophogona](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-flowering-shrubs-and-herbs&species=Euphorbia+lophogona) | [*Euphorbia lophogona*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:347181-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Euphorbia_lophogona) | Fleshy leaves gather near the tops of ribbed stems around small pink bracts with yellow centres. |
| [Thornless Crown of Thorns](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-flowering-shrubs-and-herbs&species=Thornless+Crown+of+Thorns) | [*Euphorbia geroldii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:975827-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Euphorbia_geroldii) | Smooth slender dark branches carry paired glossy leaves and clusters of scarlet discs with tiny yellow eyes. |

</details>

### Grassland and margins

[Open all 8 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-grassland-and-margins&species=Loudetia+simplex)

![Grassland and margins at full detail](madagascar-grassland-and-margins.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Loudetia simplex](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-grassland-and-margins&species=Loudetia+simplex) | [*Loudetia simplex*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:407627-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Loudetia_simplex) | An upright narrow green tuft opens into small loose clusters of tawny grains on fine stalks. |
| [Aristida rufescens](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-grassland-and-margins&species=Aristida+rufescens) | [*Aristida rufescens*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:389744-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aristida_rufescens) | Dense low clumps carry tall fine straw coloured stems with long hairlike awns. |
| [Cogon Grass](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-grassland-and-margins&species=Cogon+Grass) | [*Imperata cylindrica*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:30138371-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Imperata_cylindrica) | Erect bright green blade fans surround narrow cylindrical silky white seed heads. |
| [Molasses Grass](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-grassland-and-margins&species=Molasses+Grass) | [*Melinis minutiflora*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:408232-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Melinis_minutiflora) | Arching fine blades surround an airy spreading veil of softly pink branched panicles. |
| [Stinkgrass](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-grassland-and-margins&species=Stinkgrass) | [*Eragrostis cilianensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:1104599-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Eragrostis_cilianensis) | A small low spreading tuft supports thin bare culms with loose greenish flattened spikelets. |
| [Sporobolus pyramidalis](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-grassland-and-margins&species=Sporobolus+pyramidalis) | [*Sporobolus pyramidalis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:422898-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Sporobolus_pyramidalis) | A dense green base throws up slender stems with long narrow tapering brown panicles. |
| [Black Speargrass](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-grassland-and-margins&species=Black+Speargrass) | [*Heteropogon contortus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:404772-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Heteropogon_contortus) | Long dark leaning awns stand out above the arc of an olive green tussock. |
| [Jaragua Grass](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-grassland-and-margins&species=Jaragua+Grass) | [*Hyparrhenia rufa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:405583-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Hyparrhenia_rufa) | Sparse pairs of rusty brown grain heads branch out above tall straw tipped blades. |

</details>

### Wetlands and shores

[Open all 10 presets](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-wetlands-and-shores&species=Madagascar+Lace+Plant)

![Wetlands and shores at full detail](madagascar-wetlands-and-shores.webp)

<details>
<summary>Compare models, native ranges and reference photos</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Madagascar Lace Plant](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-wetlands-and-shores&species=Madagascar+Lace+Plant) | [*Aponogeton madagascariensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:82957-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aponogeton_madagascariensis) | Long curved blades are open meshes of longitudinal ribs and transverse veins with clear gaps between them. |
| [African Reed](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-wetlands-and-shores&species=African+Reed) | [*Phragmites mauritianus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:415950-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Phragmites_mauritianus) | Tall jointed canes carry alternate narrow leaves and loose brown plumes nodding above the stand. |
| [Madagascar Arum](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-wetlands-and-shores&species=Madagascar+Arum) | [*Typhonodorum lindleyanum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:89272-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Typhonodorum_lindleyanum) | A thick ringed stem emerges from the water and divides into long petioles supporting great arrow shaped leaves. |
| [Blue Star Water Lily](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-wetlands-and-shores&species=Blue+Star+Water+Lily) | [*Nymphaea nouchali*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:605643-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Nymphaea_nouchali) | Violet pointed petals rise clear of the notched round floating leaves on a long green stem. |
| [White Egyptian Lotus](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-wetlands-and-shores&species=White+Egyptian+Lotus) | [*Nymphaea lotus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:605604-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Nymphaea_lotus) | A wide white flower with a yellow centre opens close to the surface among finely toothed pads. |
| [Madagascar Sundew](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-wetlands-and-shores&species=Madagascar+Sundew) | [*Drosera madagascariensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:321892-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Drosera_madagascariensis) | An upright stem bears extended spoon shaped leaves fringed with red glistening tentacles. |
| [Madagascar Pitcher Plant](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-wetlands-and-shores&species=Madagascar+Pitcher+Plant) | [*Nepenthes madagascariensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:603755-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Nepenthes_madagascariensis) | Slim yellow green traps flare into wide rounded mouths under raised lids at the ends of long tendrils. |
| [Nepenthes masoalensis](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-wetlands-and-shores&species=Nepenthes+masoalensis) | [*Nepenthes masoalensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:603756-1) | [Wikipedia](https://en.wikipedia.org/wiki/Nepenthes_masoalensis) | Shorter reddish pitchers swell low down and narrow to a sloping rim with a rounded lid. |
| [Fish Poison Tree](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-wetlands-and-shores&species=Fish+Poison+Tree) | [*Barringtonia asiatica*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:469061-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Barringtonia_asiatica) | A short divided trunk forms a broad low crown of glossy paddle shaped leaves over the shore. |
| [Umbrella Sedge](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-wetlands-and-shores&species=Umbrella+Sedge) | [*Cyperus alternifolius*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:303729-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cyperus_alternifolius) | A starburst of long narrow bracts surrounds small groups of spikelets at the top of each bare stem. |

</details>

## Range data

Kew’s [World Checklist of Vascular Plants v16](https://doi.org/10.34885/egs6-cp24) supplies the distribution records. See the [data and regeneration notes](countries.md#range-data). The Madagascar filter uses area `MDG`. The native list excludes introduced, doubtful and extinct records. The African Baobab remains in the general country selection for scenes.

For the coverage comparison, we screened individual Kew areas representing a country with at least 5,000 recorded native species. We counted accepted species once, excluded hybrids and checked catalogue names and synonyms. Before this addition, 31 of the 11,890 eligible species in MDG had a model (0.26%). The current 131 cover 1.10% of that list. The target of 130 is a library milestone.

**Madagascar only (Kew)** requires a confirmed native record in MDG and no non-introduced record in any other Kew area, including areas without a country collection in the editor. Historical or uncertain records outside MDG also exclude a plant from this filter. Range data can change between releases. The twelve galleries group the new models by habitat or plant form for comparison. They do not assert that the species grow together at one site.
