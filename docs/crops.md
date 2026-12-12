# Crops

[Open all 32 crops](https://samg-coder.github.io/ProcThreeTree/?collection=crops) · [Browse Edible](https://samg-coder.github.io/ProcThreeTree/?tags=edible) · [Start with a strawberry](https://samg-coder.github.io/ProcThreeTree/?species=Garden+Strawberry)

![Four rows of eight crops in the order listed below](crops.webp)

Each thumbnail shows a separate fitted view. Use **Compare → True scale** in the editor to see the size difference between two models.

| Collection | Models from left to right |
| --- | --- |
| [Grains](https://samg-coder.github.io/ProcThreeTree/?collection=grains) | Bread wheat, barley, oats, rice, grain sorghum, maize, pearl millet, rye |
| [Pulses and oilseeds](https://samg-coder.github.io/ProcThreeTree/?collection=pulses) | Common sunflower, rapeseed, peanut, soybean, garden pea, common bean, lentil, chickpea |
| [Fruiting crops](https://samg-coder.github.io/ProcThreeTree/?collection=fruiting) | Tomato, aubergine, bell pepper, pumpkin, cucumber, garden strawberry, watermelon, courgette |
| [Leaf and root crops](https://samg-coder.github.io/ProcThreeTree/?collection=vegetables) | Cabbage, lettuce, beetroot, carrot, onion, leek, radish, potato |

## Filtering and detail

Choose **Asset type → Crops** for a field or kitchen garden. **Add tag → Edible** also includes selected trees and shrubs. Clear the Crops filter to see apple trees, blueberries and other food plants. Edible is a scene design tag only. It makes no claim about the safety of any plant or plant part.

**Close-up · 3D** builds the stems, leaves and reproductive structures as geometry. Try barley beside oats to compare awns and branching seed heads. Switch from pumpkin to courgette to see a ground runner beside a compact plant. A cereal preset can represent several tillers. Height, spread, density, seed, lean and colour are editable.

**Balanced**, **Game** and **Mobile** use flat, crossed, star or hash cards (2, 4, 6 or 8 triangles). The same procedural shapes feed both paths. An atlas with three silhouettes and one surface quadrant lets a close-up model switch to cards without loading new maps.

```js
import { createTree, findSpecies, planForest } from 'threejs-tree-gen'

const foods = findSpecies('edible')
const grains = findSpecies({ kind: 'crop', tags: ['grain'] })
const plant = createTree({ species: 'Tomato', seed: 411, detail: 'closeup' })
const field = planForest(
  { kind: 'crop', tags: ['grain'] },
  { seed: 123, count: 400, planes: 'cross', variant: 'ripe' },
)
```

## Model scope

The growth variants are visual presets. They do not simulate agricultural yields, underground root systems or the timing of harvest. Regions are suggestions for scene composition. Each preset was reviewed against a reference image. Cultivar, maturity, fruit set and planting density vary. The models are procedural approximations.

Selected reference photographs from the NC State Extension Plant Toolbox include [maize](https://plants.ces.ncsu.edu/plants/zea-mays/), [peanut](https://plants.ces.ncsu.edu/plants/arachis-hypogaea/), [pumpkin](https://plants.ces.ncsu.edu/plants/cucurbita-maxima/) and [cabbage](https://plants.ces.ncsu.edu/plants/brassica-oleracea/).


## Photo review

Each row links to a live model and the page that supplied a visual reference. The source photos stay on their publishers’ sites. The editor generates the geometry and material maps locally.

| Open model | Feature reviewed | Photo source |
| --- | --- | --- |
| [Bread Wheat](https://samg-coder.github.io/ProcThreeTree/?species=Bread+Wheat) | Short, upright ears with closely spaced kernels | [agriland.ie](https://www.agriland.ie/farming-news/good-prospects-for-20152016-world-cereal-harvest/) |
| [Barley](https://samg-coder.github.io/ProcThreeTree/?species=Barley) | Nodding ears with long awns | [countryfile.com](https://www.countryfile.com/farming/arable-farming-crops) |
| [Oats](https://samg-coder.github.io/ProcThreeTree/?species=Oats) | Open panicles and hanging spikelets | [limitlessgrowth.co](https://www.limitlessgrowth.co/oats-growing-guide) |
| [Rice](https://samg-coder.github.io/ProcThreeTree/?species=Rice) | Arching panicles above narrow leaves | [phys.org](https://phys.org/news/2014-12-arsenic-accumulation-rice-grains.html) |
| [Grain Sorghum](https://samg-coder.github.io/ProcThreeTree/?species=Grain+Sorghum) | Compact, branched red seed heads | [cropwatch.unl.edu](https://cropwatch.unl.edu/2019/sorghum-growers-variety-results/) |
| [Maize](https://samg-coder.github.io/ProcThreeTree/?species=Maize) | Husk, silks, terminal tassel and alternating leaves | [bachainong.com](https://bachainong.com/hat-giong-bap-my) |
| [Pearl Millet](https://samg-coder.github.io/ProcThreeTree/?species=Pearl+Millet) | Thick cylindrical heads | [anh-academy.org](https://www.anh-academy.org/community/news/how-bio-accessible-is-the-iron-in-soil-contaminated-pearl-millet-flour) |
| [Rye](https://samg-coder.github.io/ProcThreeTree/?species=Rye) | Long, slender ears on tall culms | [terramatergardens.com](https://www.terramatergardens.com/products/cereal-rye) |
| [Common Sunflower](https://samg-coder.github.io/ProcThreeTree/?species=Common+Sunflower) | Single disk with ray florets and broad leaves below | [plantingseason.com.au](https://www.plantingseason.com.au/grow/guides/how-to-grow-sunflower/) |
| [Rapeseed](https://samg-coder.github.io/ProcThreeTree/?species=Rapeseed) | Lower lobed leaves and upright shoots | [picturethisai.com](https://www.picturethisai.com/ko/flower-problems/Brassica_napus.html) |
| [Peanut](https://samg-coder.github.io/ProcThreeTree/?species=Peanut) | Paired oval leaflets and low yellow flowers | [casa.umcomo.com.br](https://casa.umcomo.com.br/artigo/como-plantar-amendoim-18926.html) |
| [Soybean](https://samg-coder.github.io/ProcThreeTree/?species=Soybean) | Short, clustered pods and three leaflets | [tygodnik-rolniczy.pl](https://www.tygodnik-rolniczy.pl/uprawa/soja-lista-odmian-zalecanych-na-2022-rok-2387555) |
| [Garden Pea](https://samg-coder.github.io/ProcThreeTree/?species=Garden+Pea) | Curled tendrils, paired leaflets and green pods | [dengarden.com](https://dengarden.com/news/diy-garden-pea-trellis) |
| [Common Bean](https://samg-coder.github.io/ProcThreeTree/?species=Common+Bean) | Long pendulous pods under a bush canopy | [homestead-acres.com](https://www.homestead-acres.com/how-to-grow-green-bush-beans/) |
| [Lentil](https://samg-coder.github.io/ProcThreeTree/?species=Lentil) | Slender shoots with small paired leaflets | [revivalseeds.ca](https://revivalseeds.ca/products/black-beluga-lentil) |
| [Chickpea](https://samg-coder.github.io/ProcThreeTree/?species=Chickpea) | Inflated pods beside compound leaves | [odoo.terrepromise.ca](https://odoo.terrepromise.ca/shop/071-pois-chiche-cicer-arietinum-1119) |
| [Tomato](https://samg-coder.github.io/ProcThreeTree/?species=Tomato) | Separate trusses with different stages of ripeness | [seedsofplenty.com.au](https://seedsofplenty.com.au/products/tomato-totem) |
| [Aubergine](https://samg-coder.github.io/ProcThreeTree/?species=Aubergine) | Heavy, dark fruit narrowing into green calyces | [plantes-avenue.fr](https://plantes-avenue.fr/plants-potagers/100001525-plant-d-aubergine-marfa-3565421291033.html) |
| [Bell Pepper](https://samg-coder.github.io/ProcThreeTree/?species=Bell+Pepper) | Blocky, lobed fruit under pointed foliage | [naturehills.com](https://naturehills.com/products/better-belle-pepper-plant) |
| [Pumpkin](https://samg-coder.github.io/ProcThreeTree/?species=Pumpkin) | Ribbed squash at ground level along runners | [growvegukstyle.com](https://www.growvegukstyle.com/grow-vegetables/why-pumpkins-dont-grow-and-how-to-fix-it) |
| [Cucumber](https://samg-coder.github.io/ProcThreeTree/?species=Cucumber) | Elongated fruit, yellow flowers and coiled tendrils | [meine-ernte.de](https://www.meine-ernte.de/gemuese-abc/landgurke/) |
| [Garden Strawberry](https://samg-coder.github.io/ProcThreeTree/?species=Garden+Strawberry) | Serrated three-part leaves and low clusters of fruit | [mrfothergills.com.au](https://www.mrfothergills.com.au/blogs/all/post-growing-strawberries) |
| [Watermelon](https://samg-coder.github.io/ProcThreeTree/?species=Watermelon) | Striped rind and deeply divided leaves | [diggers.com.au](https://www.diggers.com.au/blogs/learn/garden-guide-january-warm-region) |
| [Courgette](https://samg-coder.github.io/ProcThreeTree/?species=Courgette) | Long squash radiating from a compact crown | [nurserynearme.com.au](https://nurserynearme.com.au/products/zucchini-black-beauty-cucurbita-pepo) |
| [Cabbage](https://samg-coder.github.io/ProcThreeTree/?species=Cabbage) | Cupped wrapper leaves around a head | [takii.co.jp](https://www.takii.co.jp/CGI/tsk/shohin/shohin.cgi?breed_seq=00000017) |
| [Lettuce](https://samg-coder.github.io/ProcThreeTree/?species=Lettuce) | Ruffled blades arranged in a loose rosette | [harrisseeds.com](https://www.harrisseeds.com/products/00540-lettuce-green-salad-bowl) |
| [Beetroot](https://samg-coder.github.io/ProcThreeTree/?species=Beetroot) | Red stems and contrasting midribs | [plantingseason.com.au](https://www.plantingseason.com.au/grow/guides/how-to-grow-beetroot/) |
| [Carrot](https://samg-coder.github.io/ProcThreeTree/?species=Carrot) | Feathery divided foliage above the crown | [themarthablog.com](https://www.themarthablog.com/2023/06/everything-is-growing-beautifully-in-my-new-vegetable-garden.html) |
| [Onion](https://samg-coder.github.io/ProcThreeTree/?species=Onion) | Hollow-looking tapered leaves and exposed bulb shoulders | [natureiscalling.co.uk](https://natureiscalling.co.uk/guide/When-to-Stop-Watering-Onions-Before-Harvest-UK%3A-Perfect-Timing-for-Storage-Success) |
| [Leek](https://samg-coder.github.io/ProcThreeTree/?species=Leek) | Wide folded blades emerging in a fan | [charlesdowding.co.uk](https://charlesdowding.co.uk/products/leeks-growing-guide) |
| [Radish](https://samg-coder.github.io/ProcThreeTree/?species=Radish) | Small root shoulders at the soil line | [zesemen.cz](https://www.zesemen.cz/bio-redkvicka-cervena-sora-bio-semena-redkvicky-raphanus-sativus-40-ks) |
| [Potato](https://samg-coder.github.io/ProcThreeTree/?species=Potato) | Compound leaves and clusters of star-shaped flowers | [priekulukartupeli.lv](https://www.priekulukartupeli.lv/zinatne-selekcija-un-audzesana/kas-ir-kartupeli/) |
