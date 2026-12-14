# Country collections

Open **All categories → Countries** to browse scene presets, including crops and introduced plants. **Native range · Kew** limits the selection to botanical species with a native distribution record. Each selection works with the existing search, plant type, habitat filters and forest tool. Use a narrower habitat before planting a grove. Species from one country can live in very different conditions.

The first milestone sets a minimum for each country, counting a botanical preset once in each applicable country. Variants, materials, levels of detail, rocks and debris do not count. The numbers are scene-building goals. They do not measure the proportion of a country's flora represented.

## Plant one habitat

1. Open **All categories → Country additions** and select **Japan / Mountain forest**. Choose Japanese Hemlock to put the first tree in the viewport.
2. Open **Forest**. Set **Asset limit** to **4** and **Instances** to **36**. The group contains Japanese Hemlock, Japanese Fir, Japanese Cherry and Japanese Spicebush.
3. Keep the seed fixed and compare **Geometry → High detail** and **Mobile · low poly**. Check the branching and open spaces between trees. To inspect an individual plant, return to the model and use **Shape → Field references**.
4. To change country, clear the active tags before choosing the next group. Selecting a group filters the list. Choose a plant to change the viewport.

The first ten country collections added 100 presets at IDs 993–1092. [Brazil](brazil.md) adds 128 more at IDs 1093–1220, with six biome filters and 15 habitat groups. [Madagascar](madagascar.md) adds 100 native plants at IDs 1221–1320 in 12 groups. [Ecuador](ecuador.md) adds 120 native plants at IDs 1321–1440 in 12 groups, with separate mainland and Galápagos filters. The full catalogue has 1,362 plant presets. Multiple countries can share a species, so adding the rows together would count some species several times. The increase in a row also includes existing models with newly verified ranges.

Use the country links to see the new renders. Click a total to open the filtered editor, or expand a reference table to compare one plant. The renders use the editor's Full profile. Photos informed the modelling choices and remain with the linked providers.

## Checking the exports

Four local export passes covered the first 100 additions, the 128 [Brazil additions](brazil.md#export-checks), the 100 [Madagascar additions](madagascar.md#export-checks) and the 120 [Ecuador additions](ecuador.md#export-checks). All used the **Game** profile. Godot 4.8 loaded the GLBs with leaf materials set to alpha cutout at 0.43. The [Godot bridge](../plugins/godot) imported three mesh levels per `.treegen` file. The checks covered level selection, indices, tangents, textures, leaf flutter attributes and wind strength. These checks exercised the imported data and scene logic in headless mode. Visual comparisons on this page use the editor renderer.

## Coverage

| Collection | Starting count | Minimum | Current | Kew native | New models |
| --- | ---: | ---: | ---: | ---: | ---: |
| [United States](#united-states) | 213 | 300 | [321](https://samg-coder.github.io/ProcThreeTree/?collection=usa) | [318](https://samg-coder.github.io/ProcThreeTree/?collection=usa-native) | 26 |
| [Canada](#canada) | 95 | 170 | [176](https://samg-coder.github.io/ProcThreeTree/?collection=canada) | [173](https://samg-coder.github.io/ProcThreeTree/?collection=canada-native) | 8 |
| [Mexico](#mexico) | 49 | 155 | [219](https://samg-coder.github.io/ProcThreeTree/?collection=mexico) | [218](https://samg-coder.github.io/ProcThreeTree/?collection=mexico-native) | 8 |
| [Australia](#australia) | 116 | 145 | [153](https://samg-coder.github.io/ProcThreeTree/?collection=australia) | [142](https://samg-coder.github.io/ProcThreeTree/?collection=australia-native) | 10 |
| [Japan](#japan) | 62 | 125 | [134](https://samg-coder.github.io/ProcThreeTree/?collection=japan) | [128](https://samg-coder.github.io/ProcThreeTree/?collection=japan-native) | 8 |
| [China](#china) | 62 | 190 | [203](https://samg-coder.github.io/ProcThreeTree/?collection=china) | [200](https://samg-coder.github.io/ProcThreeTree/?collection=china-native) | 8 |
| [Colombia](#colombia) | 52 | 60 | [194](https://samg-coder.github.io/ProcThreeTree/?collection=colombia) | [193](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-native) | 8 |
| [India](#india) | 41 | 90 | [102](https://samg-coder.github.io/ProcThreeTree/?collection=india) | [97](https://samg-coder.github.io/ProcThreeTree/?collection=india-native) | 8 |
| [South Africa](#south-africa) | 40 | 75 | [94](https://samg-coder.github.io/ProcThreeTree/?collection=south-africa) | [93](https://samg-coder.github.io/ProcThreeTree/?collection=south-africa-native) | 8 |
| [United Kingdom](#united-kingdom) | 34 | 105 | [108](https://samg-coder.github.io/ProcThreeTree/?collection=uk) | [104](https://samg-coder.github.io/ProcThreeTree/?collection=uk-native) | 8 |
| [Brazil](brazil.md) | 30 | 180 | [234](https://samg-coder.github.io/ProcThreeTree/?collection=brazil) | [232](https://samg-coder.github.io/ProcThreeTree/?collection=brazil-native) | 128 |
| [Madagascar](madagascar.md) | 5 | 130 | [136](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar) | [135](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-native) | 100 |
| [Ecuador](ecuador.md) | 1 | 190 | [190](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador) | [190](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador-native) | 120 |

## United States

[Pacific Northwest (6)](https://samg-coder.github.io/ProcThreeTree/?collection=usa-pacific-northwest&species=Pacific+Silver+Fir) · [California (2)](https://samg-coder.github.io/ProcThreeTree/?collection=usa-california&species=California+Buckeye) · [Rocky Mountains (2)](https://samg-coder.github.io/ProcThreeTree/?collection=usa-rocky-mountains&species=Showy+Fleabane) · [Northeast (2)](https://samg-coder.github.io/ProcThreeTree/?collection=usa-northeast&species=Eastern+Redcedar) · [Southeast (2)](https://samg-coder.github.io/ProcThreeTree/?collection=usa-southeast&species=Atlantic+White+Cedar) · [Great Plains (2)](https://samg-coder.github.io/ProcThreeTree/?collection=usa-great-plains&species=Little+Bluestem) · [Southwest (3)](https://samg-coder.github.io/ProcThreeTree/?collection=usa-southwest&species=Velvet+Mesquite) · [Florida (2)](https://samg-coder.github.io/ProcThreeTree/?collection=usa-florida&species=Gumbo+Limbo) · [Alaska (2)](https://samg-coder.github.io/ProcThreeTree/?collection=usa-alaska&species=Bog+Blueberry) · [Hawaii (3)](https://samg-coder.github.io/ProcThreeTree/?collection=usa-hawaii&species=Coastal+Sandalwood)

![United States additions at Full detail](country-usa.webp)

<details>
<summary>Open the 26 models and their references</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Pacific Silver Fir](https://samg-coder.github.io/ProcThreeTree/?collection=usa-pacific-northwest&species=Pacific+Silver+Fir) | [*Abies amabilis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:325658-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Abies_amabilis) | Check the straight trunk and short forward needles between the longer lateral ranks. |
| [Pacific Dogwood](https://samg-coder.github.io/ProcThreeTree/?collection=usa-pacific-northwest&species=Pacific+Dogwood) | [*Cornus nuttallii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:66154-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cornus_nuttallii) | Look for an open crown with paired pointed leaves and large white bracts around the flower heads. |
| [Red Huckleberry](https://samg-coder.github.io/ProcThreeTree/?collection=usa-pacific-northwest&species=Red+Huckleberry) | [*Vaccinium parvifolium*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:317275-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Vaccinium_parvifolium) | Trace the green angled twigs with small oval leaves and scattered bright red berries. |
| [Salmonberry](https://samg-coder.github.io/ProcThreeTree/?collection=usa-pacific-northwest&species=Salmonberry) | [*Rubus spectabilis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:223579-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Rubus_spectabilis) | Compare the spreading canes, three serrated leaflets and magenta flowers. |
| [Western Trillium](https://samg-coder.github.io/ProcThreeTree/?collection=usa-pacific-northwest&species=Western+Trillium) | [*Trillium ovatum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:317429-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Trillium_ovatum) | Check the three broad leaves and the short stalk holding three white petals above them. |
| [Twinflower](https://samg-coder.github.io/ProcThreeTree/?collection=usa-pacific-northwest&species=Twinflower) | [*Linnaea borealis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:140689-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Linnaea_borealis) | Inspect the paired hanging pink bells and the small evergreen leaves along the runners. |
| [California Buckeye](https://samg-coder.github.io/ProcThreeTree/?collection=usa-california&species=California+Buckeye) | [*Aesculus californica*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:781583-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Aesculus_californica) | Compare the low broad crown, grey bark and fans of five toothed leaflets. |
| [Sticky Monkeyflower](https://samg-coder.github.io/ProcThreeTree/?collection=usa-california&species=Sticky+Monkeyflower) | [*Diplacus aurantiacus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:802107-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Diplacus_aurantiacus) | Look for narrow paired leaves on ascending stems and yellow-orange trumpets. |
| [Showy Fleabane](https://samg-coder.github.io/ProcThreeTree/?collection=usa-rocky-mountains&species=Showy+Fleabane) | [*Erigeron speciosus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:204526-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Erigeron_speciosus) | Check the many fine lavender rays, yellow disc and narrow leaves on erect stems. |
| [Mountain Mahogany](https://samg-coder.github.io/ProcThreeTree/?collection=usa-rocky-mountains&species=Mountain+Mahogany) | [*Cercocarpus ledifolius*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:722110-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cercocarpus_ledifolius) | Compare the open, irregular habit and short leathery leaves with curled margins. |
| [Eastern Redcedar](https://samg-coder.github.io/ProcThreeTree/?collection=usa-northeast&species=Eastern+Redcedar) | [*Juniperus virginiana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:132551-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Juniperus_virginiana) | Inspect the densely packed ascending sprays and the red-brown strips on the trunk. |
| [New England Aster](https://samg-coder.github.io/ProcThreeTree/?collection=usa-northeast&species=New+England+Aster) | [*Symphyotrichum novae-angliae*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:981863-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Symphyotrichum_novae-angliae) | Compare the tall leafy patch, narrow purple rays and warm orange centres. |
| [Atlantic White Cedar](https://samg-coder.github.io/ProcThreeTree/?collection=usa-southeast&species=Atlantic+White+Cedar) | [*Chamaecyparis thyoides*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:54814-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Chamaecyparis_thyoides) | Look for a long clear stem with fine vertical ridges and dense blue-green fans near the tips. |
| [Lanceleaf Coreopsis](https://samg-coder.github.io/ProcThreeTree/?collection=usa-southeast&species=Lanceleaf+Coreopsis) | [*Coreopsis lanceolata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:319152-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Coreopsis_lanceolata) | Compare the toothed tips on the golden rays and the narrow lance-shaped leaves. |
| [Little Bluestem](https://samg-coder.github.io/ProcThreeTree/?collection=usa-great-plains&species=Little+Bluestem) | [*Schizachyrium scoparium*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:420956-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Schizachyrium_scoparium) | Check the narrow blue-green clump and pale seed clusters held above the blades. |
| [Prairie Smoke](https://samg-coder.github.io/ProcThreeTree/?collection=usa-great-plains&species=Prairie+Smoke) | [*Geum triflorum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:109871-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Geum_triflorum) | Look for divided basal leaves and nodding rose-coloured heads in small groups. |
| [Velvet Mesquite](https://samg-coder.github.io/ProcThreeTree/?collection=usa-southwest&species=Velvet+Mesquite) | [*Neltuma velutina*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:168112-2) | [Wikipedia](https://en.wikipedia.org/wiki/Neltuma_velutina) | Inspect the broad low canopy and the two levels of division on the fine leaves. |
| [Fairy Duster](https://samg-coder.github.io/ProcThreeTree/?collection=usa-southwest&species=Fairy+Duster) | [*Calliandra eriophylla*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:42149-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Calliandra_eriophylla) | Compare the open twiggy outline and the sprays of long pink stamens above fine paired leaflets. |
| [Desert Marigold](https://samg-coder.github.io/ProcThreeTree/?collection=usa-southwest&species=Desert+Marigold) | [*Baileya multiradiata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:310721-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Baileya_multiradiata) | Check how the yellow heads stand clear of the low silvery foliage. |
| [Gumbo Limbo](https://samg-coder.github.io/ProcThreeTree/?collection=usa-florida&species=Gumbo+Limbo) | [*Bursera simaruba*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:127217-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Bursera_simaruba) | Compare the copper-coloured peeling bark, crooked forks and smooth oval leaflets. |
| [Firebush](https://samg-coder.github.io/ProcThreeTree/?collection=usa-florida&species=Firebush) | [*Hamelia patens*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:752194-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Hamelia_patens) | Check the outward-pointing red tubes and the broad leaves grouped below the tips. |
| [Bog Blueberry](https://samg-coder.github.io/ProcThreeTree/?collection=usa-alaska&species=Bog+Blueberry) | [*Vaccinium uliginosum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:30184367-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Vaccinium_uliginosum) | Compare the low flexible stems, rounded muted leaves and blue berries. |
| [Alaska Yellow Cedar](https://samg-coder.github.io/ProcThreeTree/?collection=usa-alaska&species=Alaska+Yellow+Cedar) | [*Callitropsis nootkatensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:60450448-2) | [Wikipedia](https://en.wikipedia.org/wiki/Callitropsis_nootkatensis) | Inspect the hanging branchlets and long strips of fibre on the trunk. |
| [Coastal Sandalwood](https://samg-coder.github.io/ProcThreeTree/?collection=usa-hawaii&species=Coastal+Sandalwood) | [*Santalum ellipticum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:780604-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Santalum_ellipticum) | Check the low spreading habit and opposite, thick oval leaves on the wind-exposed crown. |
| [Hawaiian Hibiscus](https://samg-coder.github.io/ProcThreeTree/?collection=usa-hawaii&species=Hawaiian+Hibiscus) | [*Hibiscus brackenridgei*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:77361079-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Hibiscus_brackenridgei) | Compare the large five-petalled yellow flowers against the shallowly lobed foliage. |
| [Hawaiian Lovegrass](https://samg-coder.github.io/ProcThreeTree/?collection=usa-hawaii&species=Hawaiian+Lovegrass) | [*Eragrostis variabilis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:401687-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Eragrostis_variabilis) | Look for a dense rounded tuft and narrow tawny panicles above its outer skirt. |

</details>

## Canada

[Boreal forest (4)](https://samg-coder.github.io/ProcThreeTree/?collection=canada-boreal-forest&species=Boreal+Bunchberry) · [Prairies and tundra (4)](https://samg-coder.github.io/ProcThreeTree/?collection=canada-prairies-and-tundra&species=Northern+Sweetgrass)

![Canada additions at Full detail](country-canada.webp)

<details>
<summary>Open the 8 models and their references</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Boreal Bunchberry](https://samg-coder.github.io/ProcThreeTree/?collection=canada-boreal-forest&species=Boreal+Bunchberry) | [*Cornus canadensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:271519-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cornus_canadensis) | Look for a carpet of six-leaf whorls with four white bracts surrounding the small centre. |
| [Canada Mayflower](https://samg-coder.github.io/ProcThreeTree/?collection=canada-boreal-forest&species=Canada+Mayflower) | [*Maianthemum canadense*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:538030-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Maianthemum_canadense) | Check the two broad, staggered leaves below a short stalk of white star-like flowers. |
| [American Mountain Ash](https://samg-coder.github.io/ProcThreeTree/?collection=canada-boreal-forest&species=American+Mountain+Ash) | [*Sorbus americana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:240773-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Sorbus_americana) | Compare the open crown, slender mottled branches and pinnate leaves with tapered toothed leaflets. |
| [Saskatoon Serviceberry](https://samg-coder.github.io/ProcThreeTree/?collection=canada-boreal-forest&species=Saskatoon+Serviceberry) | [*Amelanchier alnifolia*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:721172-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Amelanchier_alnifolia) | Compare the multiple ascending stems and white flower sprays against the rounded, toothed foliage. |
| [Northern Sweetgrass](https://samg-coder.github.io/ProcThreeTree/?collection=canada-prairies-and-tundra&species=Northern+Sweetgrass) | [*Anthoxanthum nitens*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:914834-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Anthoxanthum_nitens) | Check the satin green blades and loose amber panicles on slender vertical stems. |
| [Prairie Crocus](https://samg-coder.github.io/ProcThreeTree/?collection=canada-prairies-and-tundra&species=Prairie+Crocus) | [*Pulsatilla nuttalliana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:1218474-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pulsatilla_nuttalliana) | Compare the six pale violet segments around the yellow centre and the low cut foliage. |
| [Dwarf Labrador Tea](https://samg-coder.github.io/ProcThreeTree/?collection=canada-prairies-and-tundra&species=Dwarf+Labrador+Tea) | [*Rhododendron tomentosum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:961622-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Rhododendron_tomentosum) | Look for the rounded white clusters above thin leaves and the rusty young stems. |
| [White Arctic Heather](https://samg-coder.github.io/ProcThreeTree/?collection=canada-prairies-and-tundra&species=White+Arctic+Heather) | [*Cassiope tetragona*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:1043713-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cassiope_tetragona) | Inspect the close mat of short leafy stems under small white hanging bells. |

</details>

## Mexico

[Highland forests (4)](https://samg-coder.github.io/ProcThreeTree/?collection=mexico-highland-forests&species=Sacred+Fir) · [Dry forests (4)](https://samg-coder.github.io/ProcThreeTree/?collection=mexico-dry-forests&species=Tree+Dahlia)

![Mexico additions at Full detail](country-mexico.webp)

<details>
<summary>Open the 8 models and their references</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Sacred Fir](https://samg-coder.github.io/ProcThreeTree/?collection=mexico-highland-forests&species=Sacred+Fir) | [*Abies religiosa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:261625-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Abies_religiosa) | Trace the narrow spire and the horizontal, ascending tiers of dark needle sprays. |
| [Mexican Blue Pine](https://samg-coder.github.io/ProcThreeTree/?collection=mexico-highland-forests&species=Mexican+Blue+Pine) | [*Pinus maximartinezii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:197021-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pinus_maximartinezii) | Compare the short trunk and broad open crown with its bluish bundles of long needles. |
| [Mexican White Oak](https://samg-coder.github.io/ProcThreeTree/?collection=mexico-highland-forests&species=Mexican+White+Oak) | [*Quercus polymorpha*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:296607-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Quercus_polymorpha) | Compare the irregular spreading crown, fissured stem and mostly smooth-edged oval leaves. |
| [Mexican Bush Sage](https://samg-coder.github.io/ProcThreeTree/?collection=mexico-highland-forests&species=Mexican+Bush+Sage) | [*Salvia leucantha*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:226705-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Salvia_leucantha) | Inspect the tall purple flower spikes curving out above narrow grey-green blades. |
| [Tree Dahlia](https://samg-coder.github.io/ProcThreeTree/?collection=mexico-dry-forests&species=Tree+Dahlia) | [*Dahlia imperialis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:200959-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Dahlia_imperialis) | Check the high open stems, divided leaves and eight pale pink rays around each gold disc. |
| [Mexican Sunflower](https://samg-coder.github.io/ProcThreeTree/?collection=mexico-dry-forests&species=Mexican+Sunflower) | [*Tithonia rotundifolia*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:254724-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Tithonia_rotundifolia) | Look for orange rays around the ochre centre above the coarse leaves on tall stems. |
| [Pine Muhly](https://samg-coder.github.io/ProcThreeTree/?collection=mexico-dry-forests&species=Pine+Muhly) | [*Muhlenbergia dubia*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:408994-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Muhlenbergia_dubia) | Compare the arching, fine-leaved cushion with the slender upright panicles in the centre. |
| [Poinsettia](https://samg-coder.github.io/ProcThreeTree/?collection=mexico-dry-forests&species=Poinsettia) | [*Euphorbia pulcherrima*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:30176564-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Euphorbia_pulcherrima) | Follow the green lower leaves into the red pointed bracts clustered at the branch tips. |

</details>

## Australia

[Southwest woodlands (5)](https://samg-coder.github.io/ProcThreeTree/?collection=australia-southwest-woodlands&species=Yellow+Tingle) · [Eastern forests (5)](https://samg-coder.github.io/ProcThreeTree/?collection=australia-eastern-forests&species=Blackwood)

![Australia additions at Full detail](country-australia.webp)

<details>
<summary>Open the 10 models and their references</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Yellow Tingle](https://samg-coder.github.io/ProcThreeTree/?collection=australia-southwest-woodlands&species=Yellow+Tingle) | [*Eucalyptus guilfoylei*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:592982-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Eucalyptus_guilfoylei) | Compare the clear lower trunk, persistent grey-brown fibres and long hanging leaves high in the crown. |
| [Sheoak](https://samg-coder.github.io/ProcThreeTree/?collection=australia-southwest-woodlands&species=Sheoak) | [*Allocasuarina fraseriana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:909944-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Allocasuarina_fraseriana) | Look for the divided, fissured bole and the drooping masses of thin, jointed green branchlets. |
| [Firewood Banksia](https://samg-coder.github.io/ProcThreeTree/?collection=australia-southwest-woodlands&species=Firewood+Banksia) | [*Banksia menziesii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:703141-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Banksia_menziesii) | Check the irregular low forks, rough corky plates, saw-edged leaves and upright two-tone red spikes. |
| [Pink Everlasting](https://samg-coder.github.io/ProcThreeTree/?collection=australia-southwest-woodlands&species=Pink+Everlasting) | [*Rhodanthe chlorocephala*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:969106-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Rhodanthe_chlorocephala) | Compare the pointed overlapping pink bracts with the circular yellow disc and narrow grey leaves. |
| [Swan River Daisy](https://samg-coder.github.io/ProcThreeTree/?collection=australia-southwest-woodlands&species=Swan+River+Daisy) | [*Brachyscome iberidifolia*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:185950-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Brachyscome_iberidifolia) | Look for a low spreading patch, finely divided foliage and lavender rays around a small gold disc. |
| [Blackwood](https://samg-coder.github.io/ProcThreeTree/?collection=australia-eastern-forests&species=Blackwood) | [*Acacia melanoxylon*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:470873-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Acacia_melanoxylon) | Compare the fissured dark grey trunk, rounded crown and curved phyllodes with several lengthwise veins. |
| [Common Heath](https://samg-coder.github.io/ProcThreeTree/?collection=australia-eastern-forests&species=Common+Heath) | [*Epacris impressa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:325143-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Epacris_impressa) | Follow the narrow upright shoots with close-set pointed leaves and hanging rose-pink tubes. |
| [Sunshine Wattle](https://samg-coder.github.io/ProcThreeTree/?collection=australia-eastern-forests&species=Sunshine+Wattle) | [*Acacia terminalis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:471643-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Acacia_terminalis) | Look for small pairs of leaflets on opposite side branches and globular pale yellow flower heads. |
| [Spiny Headed Mat Rush](https://samg-coder.github.io/ProcThreeTree/?collection=australia-eastern-forests&species=Spiny+Headed+Mat+Rush) | [*Lomandra longifolia*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:443678-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Lomandra_longifolia) | Compare the fountain of long strap leaves and the interrupted clusters of small yellow flowers on stiff stalks. |
| [Common Tussock Grass](https://samg-coder.github.io/ProcThreeTree/?collection=australia-eastern-forests&species=Common+Tussock+Grass) | [*Poa labillardierei*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:417332-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Poa_labillardierei) | Check the fine blue-green rolled blades, dry outer skirt and open branched panicles. |

</details>

## Japan

[Mountain forest (4)](https://samg-coder.github.io/ProcThreeTree/?collection=japan-mountain-forest&species=Japanese+Hemlock) · [Woodland edge (4)](https://samg-coder.github.io/ProcThreeTree/?collection=japan-woodland-edge&species=Japanese+Rose)

![Japan additions at Full detail](country-japan.webp)

<details>
<summary>Open the 8 models and their references</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Japanese Hemlock](https://samg-coder.github.io/ProcThreeTree/?collection=japan-mountain-forest&species=Japanese+Hemlock) | [*Tsuga sieboldii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:264018-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Tsuga_sieboldii) | Compare the broad, irregularly tiered crown and the short unequal rows of dark needles on drooping tips. |
| [Japanese Fir](https://samg-coder.github.io/ProcThreeTree/?collection=japan-mountain-forest&species=Japanese+Fir) | [*Abies firma*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:261525-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Abies_firma) | Check the straight leader, strong ascending forks and long flat green needles against the grey plate bark. |
| [Japanese Cherry](https://samg-coder.github.io/ProcThreeTree/?collection=japan-mountain-forest&species=Japanese+Cherry) | [*Prunus jamasakura*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:1006782-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Prunus_jamasakura) | Look for a broad open crown, horizontal lines in the reddish bark and white flowers with pink centres. |
| [Japanese Spicebush](https://samg-coder.github.io/ProcThreeTree/?collection=japan-mountain-forest&species=Japanese+Spicebush) | [*Lindera obtusiloba*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:465417-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Lindera_obtusiloba) | Look for the broad three-lobed leaves with tapered points on slender ascending branches. |
| [Japanese Rose](https://samg-coder.github.io/ProcThreeTree/?collection=japan-woodland-edge&species=Japanese+Rose) | [*Rosa rugosa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:927373-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Rosa_rugosa) | Compare the low spreading thicket, textured paired leaflets and solitary deep pink flowers. |
| [Japanese Gentian](https://samg-coder.github.io/ProcThreeTree/?collection=japan-woodland-edge&species=Japanese+Gentian) | [*Gentiana scabra*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:368876-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Gentiana_scabra) | Look for opposite lance-shaped leaves and upright clusters of five-lobed blue trumpets with pale throats. |
| [Japanese Primrose](https://samg-coder.github.io/ProcThreeTree/?collection=japan-woodland-edge&species=Japanese+Primrose) | [*Primula japonica*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:702109-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Primula_japonica) | Trace the bare stalk from the broad basal rosette to three separately spaced rings of pink flowers. |
| [Japanese Silver Sedge](https://samg-coder.github.io/ProcThreeTree/?collection=japan-woodland-edge&species=Japanese+Silver+Sedge) | [*Carex morrowii*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:301072-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Carex_morrowii) | Compare the dark arching blades and the short pale narrow spikes rising from the centre of the tussock. |

</details>

## China

[Central mountain forests (4)](https://samg-coder.github.io/ProcThreeTree/?collection=china-central-mountain-forests&species=Chinese+Fringetree) · [Meadows and scrub (4)](https://samg-coder.github.io/ProcThreeTree/?collection=china-meadows-and-scrub&species=Chinese+Meadow+Rue)

![China additions at Full detail](country-china.webp)

<details>
<summary>Open the 8 models and their references</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Chinese Fringetree](https://samg-coder.github.io/ProcThreeTree/?collection=china-central-mountain-forests&species=Chinese+Fringetree) | [*Chionanthus retusus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:608796-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Chionanthus_retusus) | Check the low spreading crown with white clusters of narrow, strap-like petals against dark oval leaves. |
| [Chinese Wingnut](https://samg-coder.github.io/ProcThreeTree/?collection=china-central-mountain-forests&species=Chinese+Wingnut) | [*Pterocarya stenoptera*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:442489-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pterocarya_stenoptera) | Trace the pinnate leaves along broad limbs and the hanging strings of paired green fruit wings. |
| [Chinese Quince](https://samg-coder.github.io/ProcThreeTree/?collection=china-central-mountain-forests&species=Chinese+Quince) | [*Pseudocydonia sinensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:730448-1) | [Wikipedia](https://en.wikipedia.org/wiki/Pseudocydonia_sinensis) | Check the short forking bole with pale peeling patches and glossy fine-toothed oval foliage. |
| [Chinese Snowball](https://samg-coder.github.io/ProcThreeTree/?collection=china-central-mountain-forests&species=Chinese+Snowball) | [*Viburnum macrocephalum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:149801-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Viburnum_macrocephalum) | Compare the dense globes of white florets and the pairs of broad veined leaves on arching stems. |
| [Chinese Meadow Rue](https://samg-coder.github.io/ProcThreeTree/?collection=china-meadows-and-scrub&species=Chinese+Meadow+Rue) | [*Thalictrum delavayi*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:714372-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Thalictrum_delavayi) | Look for a branched airy panicle of tiny lilac flowers well above the divided foliage. |
| [Chinese Pink](https://samg-coder.github.io/ProcThreeTree/?collection=china-meadows-and-scrub&species=Chinese+Pink) | [*Dianthus chinensis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:153215-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Dianthus_chinensis) | Check each petal for a dark band below a finely cut pink rim and look for narrow opposite leaves. |
| [Golden Bell](https://samg-coder.github.io/ProcThreeTree/?collection=china-meadows-and-scrub&species=Golden+Bell) | [*Forsythia suspensa*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:608900-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Forsythia_suspensa) | Compare the long arching canes and the bright four-lobed yellow flowers spaced along bare twigs. |
| [Chinese Feather Grass](https://samg-coder.github.io/ProcThreeTree/?collection=china-meadows-and-scrub&species=Chinese+Feather+Grass) | [*Stipa grandis*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:423367-1) | [IUCN · Marie Fischborn](https://www.flickr.com/photos/iucnweb/9469241399/) | Check the upright straw-coloured stems, narrow seed spikes and long curling awns over a compact basal tuft. |

</details>

## Colombia

[Andean forest (4)](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-andean-forest&species=Andean+Alder) · [Tropical lowlands (4)](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-tropical-lowlands&species=Trumpet+Tree)

![Colombia additions at Full detail](country-colombia.webp)

<details>
<summary>Open the 8 models and their references</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Andean Alder](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-andean-forest&species=Andean+Alder) | [*Alnus acuminata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:294882-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Alnus_acuminata) | Compare the tall straight grey trunk, narrow upright crown and prominently veined toothed leaves. |
| [Andean Walnut](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-andean-forest&species=Andean+Walnut) | [*Juglans neotropica*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:131772-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Juglans_neotropica) | Check the open high crown, deeply fissured brown-grey bark and long leaves made of pointed paired leaflets. |
| [Andean Fuchsia](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-andean-forest&species=Andean+Fuchsia) | [*Fuchsia venusta*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:612677-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Fuchsia_venusta) | Look for narrow, long scarlet tubes hanging below the arching twigs and ending in four flaring sepals. |
| [Andean Blueberry](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-andean-forest&species=Andean+Blueberry) | [*Vaccinium meridionale*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:859020-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Vaccinium_meridionale) | Compare the clusters of dark purple-black berries with the fine teeth along small leathery oval leaves. |
| [Trumpet Tree](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-tropical-lowlands&species=Trumpet+Tree) | [*Cecropia peltata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:850956-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cecropia_peltata) | Compare the tall pale trunk and sparse elevated forks ending in radial clusters of very large lobed leaves. |
| [Pink Trumpet Tree](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-tropical-lowlands&species=Pink+Trumpet+Tree) | [*Tabebuia rosea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:111027-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Tabebuia_rosea) | Look for masses of pale pink trumpet flowers above a rounded spreading crown and five-part leaves. |
| [Scarlet Sage](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-tropical-lowlands&species=Scarlet+Sage) | [*Salvia coccinea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:455978-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Salvia_coccinea) | Trace the opposite triangular leaves up to narrow gaps between scarlet two-lipped flower clusters. |
| [Blanket Grass](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-tropical-lowlands&species=Blanket+Grass) | [*Axonopus compressus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:392087-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Axonopus_compressus) | Check for wide low blades rooted along surface runners and delicate, forked seed stalks above them. |

</details>

## India

[Deciduous woodland (4)](https://samg-coder.github.io/ProcThreeTree/?collection=india-deciduous-woodland&species=Flame+of+the+Forest) · [Grassland and scrub (4)](https://samg-coder.github.io/ProcThreeTree/?collection=india-grassland-and-scrub&species=Indian+Barberry)

![India additions at Full detail](country-india.webp)

<details>
<summary>Open the 8 models and their references</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Flame of the Forest](https://samg-coder.github.io/ProcThreeTree/?collection=india-deciduous-woodland&species=Flame+of+the+Forest) | [*Butea monosperma*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:482566-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Butea_monosperma) | Compare the crooked trunk, open spreading forks, broad leaves in threes and curved orange flowers. |
| [Indian Gooseberry](https://samg-coder.github.io/ProcThreeTree/?collection=india-deciduous-woodland&species=Indian+Gooseberry) | [*Phyllanthus emblica*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:353838-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Phyllanthus_emblica) | Trace the lines of tiny leaves on slender lateral shoots and look for round green fruit close to the wood. |
| [Arjun Tree](https://samg-coder.github.io/ProcThreeTree/?collection=india-deciduous-woodland&species=Arjun+Tree) | [*Terminalia arjuna*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:170962-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Terminalia_arjuna) | Compare the broad crown, smooth pale bark peeling in irregular patches and narrow, nearly opposite leaves. |
| [Malabar Nut](https://samg-coder.github.io/ProcThreeTree/?collection=india-deciduous-woodland&species=Malabar+Nut) | [*Justicia adhatoda*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:50237-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Justicia_adhatoda) | Check the upright green canes, long pointed leaves and short white flower spikes at their tips. |
| [Indian Barberry](https://samg-coder.github.io/ProcThreeTree/?collection=india-grassland-and-scrub&species=Indian+Barberry) | [*Berberis aristata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:106427-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Berberis_aristata) | Look for leathery toothed leaves in tufts on red-brown stems and small hanging sprays of yellow flowers. |
| [Indian Indigo](https://samg-coder.github.io/ProcThreeTree/?collection=india-grassland-and-scrub&species=Indian+Indigo) | [*Indigofera tinctoria*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:500111-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Indigofera_tinctoria) | Trace the arching pinnate leaves, oval leaflets and short upright pink racemes on the slender green shoots. |
| [Vetiver](https://samg-coder.github.io/ProcThreeTree/?collection=india-grassland-and-scrub&species=Vetiver) | [*Chrysopogon zizanioides*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:396213-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Chrysopogon_zizanioides) | Look for the tight bunch of erect blades and airy reddish-brown seed panicles with fine side branches. |
| [Kans Grass](https://samg-coder.github.io/ProcThreeTree/?collection=india-grassland-and-scrub&species=Kans+Grass) | [*Saccharum spontaneum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:420031-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Saccharum_spontaneum) | Compare the long arching leaves and tall reed stems with loose white silky seed plumes above them. |

</details>

## South Africa

[Cape shrubland (4)](https://samg-coder.github.io/ProcThreeTree/?collection=south-africa-cape-shrubland&species=Silver+Tree) · [Grasslands and woodland (4)](https://samg-coder.github.io/ProcThreeTree/?collection=south-africa-grasslands-and-woodland&species=Tree+Wisteria)

![South Africa additions at Full detail](country-south-africa.webp)

<details>
<summary>Open the 8 models and their references</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Silver Tree](https://samg-coder.github.io/ProcThreeTree/?collection=south-africa-cape-shrubland&species=Silver+Tree) | [*Leucadendron argenteum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:704724-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Leucadendron_argenteum) | Compare the smooth grey stem, upright crown and long silvery leaves pointed upward at the tips. |
| [Pincushion Protea](https://samg-coder.github.io/ProcThreeTree/?collection=south-africa-cape-shrubland&species=Pincushion+Protea) | [*Leucospermum cordifolium*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:705005-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Leucospermum_cordifolium) | Look for a rounded bush with broad leathery leaves and orange pin-like styles curving away from each flower head. |
| [Blushing Bride](https://samg-coder.github.io/ProcThreeTree/?collection=south-africa-cape-shrubland&species=Blushing+Bride) | [*Serruria florida*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:706536-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Serruria_florida) | Compare the fine divided foliage with the overlapping pale pink pointed bracts around a darker central tuft. |
| [Cape Daisy](https://samg-coder.github.io/ProcThreeTree/?collection=south-africa-cape-shrubland&species=Cape+Daisy) | [*Dimorphotheca sinuata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:201489-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Dimorphotheca_sinuata) | Look for low spreading stems and broad orange rays surrounding a dark brown circular disc. |
| [Tree Wisteria](https://samg-coder.github.io/ProcThreeTree/?collection=south-africa-grasslands-and-woodland&species=Tree+Wisteria) | [*Bolusanthus speciosus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:481946-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Bolusanthus_speciosus) | Trace the grey ridged trunks and the pendulous racemes of violet pea flowers through long pinnate leaves. |
| [White Stinkwood](https://samg-coder.github.io/ProcThreeTree/?collection=south-africa-grasslands-and-woodland&species=White+Stinkwood) | [*Celtis africana*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:850978-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Celtis_africana) | Check the broad symmetrical crown, smooth pale grey trunk and toothed leaves with long tapering tips. |
| [Common Bristle Grass](https://samg-coder.github.io/ProcThreeTree/?collection=south-africa-grasslands-and-woodland&species=Common+Bristle+Grass) | [*Setaria sphacelata*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:421814-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Setaria_sphacelata) | Look for a stout bunch, flat arching blades and slender yellow-brown cylindrical seed spikes on tall culms. |
| [Blue Felicia](https://samg-coder.github.io/ProcThreeTree/?collection=south-africa-grasslands-and-woodland&species=Blue+Felicia) | [*Felicia amelloides*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:207656-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Felicia_amelloides) | Compare the low dense cushion, small opposite green leaves and blue rays surrounding a golden disc. |

</details>

## United Kingdom

[Woodland floor (4)](https://samg-coder.github.io/ProcThreeTree/?collection=uk-woodland-floor&species=Bay+Willow) · [Heath and meadow (4)](https://samg-coder.github.io/ProcThreeTree/?collection=uk-heath-and-meadow&species=Bell+Heather)

![United Kingdom additions at Full detail](country-uk.webp)

<details>
<summary>Open the 8 models and their references</summary>

| Model | Botanical name and native range | Reference | What to compare |
| --- | --- | --- | --- |
| [Bay Willow](https://samg-coder.github.io/ProcThreeTree/?collection=uk-woodland-floor&species=Bay+Willow) | [*Salix pentandra*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:312506-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Salix_pentandra) | Look for a broad crown of upright branches with glossy pointed leaves and a strongly ridged mature trunk. |
| [Guelder Rose](https://samg-coder.github.io/ProcThreeTree/?collection=uk-woodland-floor&species=Guelder+Rose) | [*Viburnum opulus*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:326268-2) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Viburnum_opulus) | Compare the three-lobed leaves with flat clusters of small cream flowers surrounded by larger white marginal florets. |
| [Ramsons](https://samg-coder.github.io/ProcThreeTree/?collection=uk-woodland-floor&species=Ramsons) | [*Allium ursinum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:529088-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Allium_ursinum) | Inspect the broad pointed leaves arising in pairs and the loose umbels of white six-pointed stars. |
| [Primrose](https://samg-coder.github.io/ProcThreeTree/?collection=uk-woodland-floor&species=Primrose) | [*Primula vulgaris*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:702779-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Primula_vulgaris) | Look for separate low stems with pale yellow flowers and darker centres above wrinkled basal leaves. |
| [Bell Heather](https://samg-coder.github.io/ProcThreeTree/?collection=uk-heath-and-meadow&species=Bell+Heather) | [*Erica cinerea*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:328424-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Erica_cinerea) | Trace the short upright purple flower clusters interspersed with narrow dark leaves over a spreading woody base. |
| [Common Rock Rose](https://samg-coder.github.io/ProcThreeTree/?collection=uk-heath-and-meadow&species=Common+Rock+Rose) | [*Helianthemum nummularium*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:169032-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Helianthemum_nummularium) | Compare the prostrate stems, small paired oval leaves and open five-petalled yellow flowers. |
| [Meadow Buttercup](https://samg-coder.github.io/ProcThreeTree/?collection=uk-heath-and-meadow&species=Meadow+Buttercup) | [*Ranunculus acris*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:712125-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Ranunculus_acris) | Check the long slender stems, deeply divided leaves and glossy five-petalled yellow cups. |
| [Sweet Vernal Grass](https://samg-coder.github.io/ProcThreeTree/?collection=uk-heath-and-meadow&species=Sweet+Vernal+Grass) | [*Anthoxanthum odoratum*](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:389034-1) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Anthoxanthum_odoratum) | Compare the compact tuft, narrow arching blades and short golden spikes on fine, upright stems. |

</details>

## Range data

Brazil started with 30 tagged plants, Madagascar with five and Ecuador with one before their respective range reviews. The other starting counts refer to [the previous catalogue](https://github.com/SamG-Coder/ProcThreeTree/tree/c4a89c0). The [country index](../src/plants/country-ranges.js) derives country groups and taxon identifiers from R. Govaerts, [World Checklist of Vascular Plants v16](https://doi.org/10.34885/egs6-cp24), Royal Botanic Gardens, Kew (2026), used under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Each record links the preset's botanical name to an accepted species. This does not establish the origin of a cultivar or local form.

Reproduce the index with `node scripts/country-ranges.js <folder> --check` after extracting the two WCVP v16 CSV files into that folder. Omit `--check` to update it. No network connection is required by the editor. The [script](../scripts/country-ranges.js) lists the geographical codes and reviewed synonyms. It excludes introduced, extinct and doubtful records. The US includes the 50 states and DC. Shared areas such as Ireland and the cross-border Himalayan areas are omitted, so some native plants may be missing.

For example, the US scene selection includes Apple Tree. The native filter excludes it. The native filter includes Big Bluestem after a spelling check and leaves out Florida Maple pending a name-authority match. Missing evidence is not a claim that a plant is absent.

```js
import { countryCatalog, countrySource } from './src/index.js'

const { plants, native, target } = countryCatalog.usa
const firstSource = countrySource(native[0].botanicalName)
```

Set the collection minimums in [countryPlans](../src/plants/countries.js). Run `node scripts/country-guide.js` to update the tables after cataloguing new models. Use `--check` to verify the generated entries.
