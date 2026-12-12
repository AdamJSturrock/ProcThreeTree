# Spruce and pine branching

[Blue Spruce](https://samg-coder.github.io/ProcThreeTree/?species=Blue%20Spruce) · [Scots Pine](https://samg-coder.github.io/ProcThreeTree/?species=Scots%20Pine) · [Branch placement](../src/shoot-layout.js) · [Spruce shoots](../src/spruce.js) · [Pine shoots](../src/pine.js)

![TreeGen WebGL comparison of the same Blue Spruce and Scots Pine seeds, before and after the branching change](conifer-branching.webp)

The left panels show main at `4941933`. Both sides use Balanced detail and 512 px textures. Each close view uses the same fixed camera before and after. The small whole-tree views fit each crown independently.

With **Arrangement → Native**, a leader extends each twig and staggered side shoots follow the local direction of the wood. The previous layout rotated whole sprays around that wood, which made the ends look like rosettes. Individual needles and bundles still spiral around their stems. The editor's explicit arrangement options override the native shoot layout.

The [Colorado spruce description](https://ask.ifas.ufl.edu/publication/ST453) informed the horizontal growth of Blue Spruce. Norway Spruce keeps its [pendant side branches](https://ask.ifas.ufl.edu/publication/ST448). The distinction between the main axis and side shoots follows [research on young Norway spruce crowns](https://bioresources.cnr.ncsu.edu/resources/crown-architecture-and-structural-development-of-young-norway-spruce-trees-picea-abies-karst-a-basis-for-more-realistic-growth-modelling/). TreeGen chooses the spacing, angles and variation procedurally.

## Spruce

The ten spruce presets grow a main twig with staggered side shoots, smaller forks and terminal buds. Individual needles emerge at successive points around each twig. A branchlet can be half a metre long while its needles are only a few centimetres long.

![The ten solid shoots rendered in the editor's WebGL test scene](spruce-shoots.webp)

Each panel frames a single shoot independently. The labels give the nominal length range of one needle. The shoot sizes, angles, density and degree of flattening are modelling choices. The default ranges omit some uncommon extremes in the descriptions linked below.

| Preset | Botanical reference | Needle length |
| --- | --- | ---: |
| Norway | [Picea abies](https://plantdatabase.kpu.ca/PlantPrint/piab) | 10–25 mm |
| Blue | [Picea pungens](https://www.conifers.org/pi/Picea_pungens.php) | 16–30 mm |
| Black | [Picea mariana](https://www.conifers.org/pi/Picea_mariana.php) | 6–15 mm |
| Sitka | [Picea sitchensis](https://www.conifers.org/pi/Picea_sitchensis.php) | 15–25 mm |
| West Himalayan | [Picea smithiana](https://www.conifers.org/pi/Picea_smithiana.php) | 33–55 mm |
| White | [Picea glauca](https://www.conifers.org/pi/Picea_glauca.php) | 15–20 mm |
| Red | [Picea rubens](https://www.conifers.org/pi/Picea_rubens.php) | 8–25 mm |
| Engelmann | [Picea engelmannii](https://www.conifers.org/pi/Picea_engelmannii.php) | 16–30 mm |
| Serbian | [Picea omorika](https://www.conifers.org/pi/Picea_omorika.php) | 8–20 mm |
| Oriental | [Picea orientalis](https://www.conifers.org/pi/Picea_orientalis.php) | 6–8 mm |

## Pine

![Ten pine shoots in the editor with the preset number of needles per bundle](pine-shoots.webp)

All 44 *Pinus* presets, including the Dwarf Stone Pine shrub, use shared needle bases. The [Smithsonian genus description](https://naturalhistory2.si.edu/botany/hawaiianflora/genusdescr.cfm?genus=Pinus) distinguishes long shoots from the small shoots that carry bundles. The generator groups new branches near the end of each growth interval and distributes bundles along them. Longer needles bend along their length. The panels show the default bundle sizes, which can vary in nature.

Radiata carries a group of end shoots and Longleaf a single long tuft. The two bristlecones have a denser brush of short needles, as illustrated by [Colorado bristlecone](https://csfs.colostate.edu/forests-trees/colorados-major-tree-species/). [Dwarf Stone Pine](https://www.efloras.org/florataxon.aspx?flora_id=2&taxon_id=200005352) carries five needles per bundle. Common names such as Norfolk Island Pine and Wollemi Pine keep their own foliage.

## Editing the shoot

Open **Shape → Inspect foliage** for a solid shoot. In the material editor, use **Shoot density** to vary the number of forks and needle sites, **Side bend** to curve the leader and **Needle rise** to change the angle along the twig. The native spruce bundle count is one. Pine defaults use two, three or five. **Bundle count** changes how many needles share a base. Changing leaf size scales the whole shoot, including the needles. For very small trees, the generator limits shoot length to a fraction of tree height.

Selecting a spruce or a pine as the leaf source transfers the shoot layout. The host tree keeps its main branching habit. The generic needle shape and other conifer families keep their own profiles. The editor keeps the existing recipe keys, including `leafPairs` for shoot density. Re-export an existing recipe to update an older model.

## Detail and export

- **Balanced** projects four seeded 3D shoot variants onto folded, transparent cards. The texture records which needles are in front. Fine strokes have a minimum width so they survive downsampling. The card follows its supporting twig.
- **Close-up** replaces selected cards with solid twigs, buds and tapered four-sided needles. The fourth tile holds the detail material. Selection prioritises the inspection point within the existing 64,000-triangle detail budget. Most of the crown still uses cards.
- **Game and Mobile** thin and enlarge the cards. If a supporting twig is simplified or removed, each retained spray moves to its position on the simplified twig or to the parent fork. Individual needles can merge at distance and a card can still look thin edge-on.

## Godot comparison

![Blue Spruce and Scots Pine rendered in Godot with the same light and camera before and after the branch changes](conifer-godot.webp)

Godot 4.8 Forward+ imported the full GLBs for Blue Spruce, Norway Spruce, Scots Pine, Eastern White Pine and Longleaf Pine, plus the Game and Mobile versions of Blue Spruce. Both sides use the same lens, directional light and ambient fill. The scene uses Mesa software Vulkan rendering. Sky lighting alone leaves the undersides much darker.

| Preset | Seed | Full triangles | Game | Mobile |
| --- | ---: | ---: | ---: | ---: |
| Blue Spruce | 755 | 182,888 | 33,110 | 8,790 |
| Norway Spruce | 2203 | 154,376 | 27,842 | 7,408 |
| Scots Pine | 98 | 143,696 | 26,048 | 7,180 |

These three counts are unchanged from the previous build. A few other presets have small differences from branch junctions or from the selection of solid close-up shoots. The catalogue reports the regenerated totals.

Run `node --test test/spruce.test.js test/conifers.test.js` to check orientation, attachment, bundle roots, seeded variation, atlas bounds and the detail budget.
