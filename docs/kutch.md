# Kutch plants

[Open the collection](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Babul) · [Try Mobile detail](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Pilu&profile=mobile) · [Download the current offline editor](https://samg-coder.github.io/ProcThreeTree/TreeGen.zip)

Choose **All categories → Regional palettes → Kutch · 13**. Select a plant to inspect its branches, change the seed or export a GLB. Switch to **Details** in the library to compare geometry costs before distributing plants across a scene.

![Four trees, five shrubs, Thor, two grasses and Grey Mangrove with their preset heights](kutch.webp)

Each plant is framed separately. Heights are editable defaults in metres. The models use procedural geometry and textures. The photos linked below guided the shapes and colours. No site measurements were supplied with [the request](https://github.com/SamG-Coder/ProcThreeTree/issues/1).

## Compare the models

Select a name to open the preset. The last two columns give triangle counts for the first mesh in each detail profile at the default seed and settings. Edits to branching, density and card layout can change the counts.

| Model | Photo reference | Features | Game | Mobile |
| --- | --- | --- | ---: | ---: |
| [Babul](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Babul) | [*Vachellia nilotica*](https://paudhshala.com/buy-babul-plant-online.html) | Rounded crown, finely divided foliage, paired pale thorns and yellow flower heads | 40,400 | 9,956 |
| [Khejri](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Khejri) | [*Prosopis cineraria*](https://www.downtoearth.org.in/environment/how-to-read-the-khejri-bachao-protest-in-the-thar) | Open forks with long drooping sprays | 27,674 | 6,784 |
| [Ber Tree](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Ber+Tree) | [*Ziziphus mauritiana*](https://www.growables.org/information/TropicalFruit/JujubeIndian.htm) | Short trunk with a spreading, irregular crown | 26,612 | 7,082 |
| [Hingot](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Hingot) | [*Balanites aegyptiaca*](https://tsammalex.clld.org/parameters/balanitesaegyptiacus) | Spiny branches and paired leaflets | 25,102 | 6,416 |
| [Ber](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Ber) | [*Ziziphus nummularia*](https://www.inaturalist.org/taxa/426391-Ziziphus-nummularia) | Low grey-green mound with zigzag stems and small round leaves | 32,382 | 9,480 |
| [Pilu](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Pilu) | [*Salvadora persica*](https://delhimagic.blogspot.com/2013/07/meswak-at-nizamuddin-basti-delhi.html) | Wide pale-branched shrub with foliage hanging down to the ground | 31,982 | 13,916 |
| [Kerda](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Kerda) | [*Capparis decidua*](https://www.deer.org.in/lets_explore_the_rann.php) | Leafless blue-green twigs with optional red flowers | 46,870 | 9,982 |
| [Gugal](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Gugal) | [*Commiphora wightii*](https://vikalpsangam.org/article/from-abundance-to-endangerment-to-revival-kachchhs-guggal-comes-a-full-circle/) | Crooked spurs, sparse leaves and peeling bark | 3,056 | 1,544 |
| [Aak](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Aak) | [*Calotropis procera*](https://commons.wikimedia.org/wiki/File%3ACalotropis_procera_dans_le_d%C3%A9sert_du_Thar_%28Rajasthan%29_%281%29.jpg) | Broad grey-green leaves with purple and white flowers | 1,760 | 748 |
| [Thor](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Thor) | [*Euphorbia caducifolia*](https://indiaflora-ces.iisc.ac.in/herbsheet.php?cat=13&id=4761) | Clump of upright ribbed stems with curved candelabra forks | 4,740 | 2,400 |
| [Dhaman Grass](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Dhaman+Grass) | [*Cenchrus ciliaris*](https://prota.prota4u.org/protav8.asp?g=pe&p=Cenchrus+ciliaris) | Arching blades and thick bristly seed heads | 6 | 4 |
| [Sevan](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Sevan) | [*Lasiurus scindicus*](https://identify.plantnet.org/k-world-flora/species/Lasiurus%20scindicus%20Henrard/data) | Narrow upright tuft and pale slender seed heads | 6 | 4 |
| [Grey Mangrove](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Grey+Mangrove) | [*Avicennia marina*](https://www.inaturalist.org/taxa/75723-Avicennia-marina) | Low forks and a ring of upright breathing roots (pneumatophores) | 33,706 | 10,812 |

## Use the collection in Three.js

Use the [current package build](https://samg-coder.github.io/ProcThreeTree/threejs-tree-gen-2.8.0.tgz) or build from the main branch. The Kutch collection was added after the v2.8.0 release.

```js
import { createTree, findSpecies, planForest } from 'threejs-tree-gen'

const plants = findSpecies('kutch')
const kerda = createTree({ species: 'Kerda', organ: 'none' })
const scrub = planForest(
  { tags: ['kutch'], excludeTags: ['intertidal'] },
  { count: 160, speciesLimit: 12, seed: 734 }
)
```

- **Khejri** resolves to the existing `Ghaf Tree` preset (ID 98). The library, URLs and new recipes accept `Khejri`. Saved projects retain the original name and seed.
- **Kerda** starts in flower. Use `organ: 'none'` to remove the red flowers while retaining the bare twigs.
- **Grey Mangrove** has the `intertidal` tag. The example excludes it from the dry planting so you can place it separately at the water’s edge.
- **Thor** uses rigid stem geometry. The other 12 models support [skeletal wind](skinning.md). The two grasses use crossed cards at Mobile detail.

See [forest placement](forest.md) for drawing and animating the planting, and [the engine guide](engines.md) for plugin imports.
