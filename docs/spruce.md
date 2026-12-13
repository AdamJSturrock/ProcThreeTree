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

## Foliage opacity

Open **Shape → Foliage → Leaf opacity** or **Material → Foliage → Leaf opacity**. The slider changes the whole canopy in one-percent steps. Set it to 0% to inspect the wood or 100% to restore the original cutout material. The control is independent of leaf density and lighting transmission.

All trees start at **100%**. GLB and glTF exports use `MASK` with an alpha cutoff of `0.43`. This keeps the needle silhouette while letting foliage write to the depth buffer. Values below 100% use `BLEND` and depend on the engine's handling of transparent surfaces.

1. Open [Settings](https://samg-coder.github.io/ProcThreeTree/?species=Scots+Pine&view=settings) from **Workspace → Settings** or **Export → Foliage settings**.
2. Set separate percentages for **Pines** and **Other trees**, then choose **Save settings**. Studio stores them in this browser and applies them when you select or reset a tree. The Pines group covers the 44 *Pinus* presets plus the five pine-named conifers below. Borrowing a leaf profile preserves the host's opacity.
3. To export a saved 60% pine as a cutout, enable **Always export leaves at 100% (MASK)** and save. This applies to GLB, glTF and engine plugin files, including the live bridge. It leaves the preview and source project unchanged.

The Three.js API defaults to `leafOpacity: 1`. Saved projects with an explicit `leafOpacity` keep their value on load. To return to the initial browser settings choose **Restore defaults** and **Save settings**.

```js
const pine = createTree({ species: 'Scots Pine' }) // 100%, MASK
const spruce = createTree({ species: 'Blue Spruce', leafOpacity: 0.6 })
const oak = createTree({ species: 'English Oak', leafOpacity: 0.85 })
```

Studio uses weighted blended order-independent transparency in the Mesh and Compare views. Each pixel combines the leaves in front of the nearest opaque branch. The blend gives nearer samples more weight using their depth after wind and other effects. This prevents intersecting cards from swapping order when the camera moves. The colour is an approximation. Coverage uses the combined transparency of the visible layers.

On devices without renderable half-float textures, the viewer falls back to sorting triangles by their centres. The standalone Three.js mesh uses the same fallback. A forest batch shares geometry across instances and keeps the original triangle order. Shadows, path tracing and impostor capture use sampled coverage. Depth overlap matters. Three overlapping leaves at 60% opacity block about 94% of the background.

Godot 4.8 imported the default Game GLBs for Scots Pine, Douglas Fir, Western Redcedar and Western Larch with **Alpha Scissor** at `0.43`. A Scots Pine saved at 60% imported with alpha blending and a depth prepass. Enabling the export override on that same model restored Alpha Scissor. The OBJ material uses `d` together with the cutout texture.

![Godot rendering of the same Scots Pine at 60% BLEND on the left and 100% MASK on the right](godot-pine-opacity.webp)

The two views use the same Game mesh, seed, camera and directional light in Godot 4.8 Forward+. Only the foliage material changes. On the left, 60% `BLEND` exposes more of the inner branches. On the right, 100% `MASK` retains the texture cutouts and the shaded areas between sprays.

## Douglas Fir, Western Redcedar and Western Larch

![Isolated solid shoots above their Game meshes with triangle counts](conifer-shoots.webp)

| Inspect in Studio | Shoot construction | Reference |
| --- | --- | --- |
| [Douglas Fir](https://samg-coder.github.io/ProcThreeTree/?species=Douglas+Fir&focus=foliage) | Single flat needles on opposite sides of the twig with terminal buds | [Oregon State University](https://landscapeplants.oregonstate.edu/plants/pseudotsuga-menziesii) |
| [Western Redcedar](https://samg-coder.github.io/ProcThreeTree/?species=Western+Redcedar&focus=foliage) | Flattened, drooping fans with overlapping pairs of scales | [Oregon State University](https://landscapeplants.oregonstate.edu/plants/thuja-plicata) |
| [Western Larch](https://samg-coder.github.io/ProcThreeTree/?species=Western+Larch&focus=foliage) | Clusters of 18 needles on short woody spurs, single needles on young tips | [Oregon State University](https://landscapeplants.oregonstate.edu/plants/larix-occidentalis) |

Re-export existing projects to use the new geometry. Choose **Close-up** to include solid shoots near the inspection point. **Balanced**, **Game** and **Mobile** use folded cards with cutouts projected from the same 3D shoots. The image shows a separate close-up and the default Game mesh for each species.

![Douglas Fir, Western Redcedar and Western Larch Game GLBs rendered in Godot 4.8 Forward+](godot-shoots.webp)

From left to right, Godot shows Douglas Fir, Western Redcedar and Western Larch at Game detail. Each tree is framed to fit its height.

## Other pine and cedar shoots

![Five pine-named conifers and three cedars shown in the generator](other-pine-shoots.webp)

The [branchlet generator](../src/branchlet.js) shares a seeded layout across texture projection and solid inspection geometry. These branch and blade sizes are procedural approximations.

| Preset | Arrangement | Botanical reference |
| --- | --- | --- |
| Norfolk Island Pine | Short incurved leaves on spreading branchlets | [Araucaria heterophylla](https://www.conifers.org/ar/Araucaria_heterophylla.php) |
| Paraná Pine | Pointed overlapping leaves on terminal sprays of the high crown | [Araucaria angustifolia](https://www.conifers.org/ar/Araucaria_angustifolia.php) |
| Bunya Pine | Broad, stiff leaves around the branchlets, using the mature sun-leaf form | [Araucaria bidwillii](https://www.conifers.org/ar/Araucaria_bidwillii.php) |
| Wollemi Pine | Four ranks of flat leaves on mature sprays, two on juvenile sprays | [Australian National Botanic Gardens](https://www.anbg.gov.au/gardens/visiting/exploring/walks/conifers/introduction.html) |
| Japanese Umbrella Pine | Long green blades radiating from nodes in groups of 10–30 | [Sciadopitys verticillata](https://www.conifers.org/sc/Sciadopityaceae.php) |
| Atlas Cedar, Deodar Cedar and Cedar of Lebanon | Rosettes on short spurs, single needles on growing tips | [Cedrus](https://www.conifers.org/pi/Cedrus.php) |

## Editing the shoot

Open **Shape → Inspect foliage** for a solid shoot. In the material editor, use **Shoot density** to vary the number of forks and needle sites, **Side bend** to curve the leader and **Needle rise** to change the angle along the twig. The native spruce bundle count is one. Pine defaults use two, three or five. **Bundle count** changes how many needles share a base. Changing leaf size scales the whole shoot, including the needles. For very small trees, the generator limits shoot length to a fraction of tree height.

Selecting a spruce or a pine as the leaf source transfers the shoot layout. The host tree keeps its main branching habit. The generic needle shape and other conifer families keep their own profiles. The editor keeps the existing recipe keys, including `leafPairs` for shoot density. Re-export an existing recipe to update an older model.

## Detail and export

- **Balanced** projects four seeded 3D shoot variants onto folded, transparent cards. The texture records which needles are in front. Fine strokes have a minimum width so they survive downsampling. The card follows its supporting twig.
- **Close-up** replaces selected cards with solid twigs, buds and tapered four-sided needles. The fourth tile holds the detail material. Selection prioritises the inspection point within the existing 64,000-triangle detail budget. Most of the crown still uses cards.
- **Game and Mobile** thin and enlarge the cards. If a supporting twig is simplified or removed, each retained spray moves to its position on the simplified twig or to the parent fork. Individual needles can merge at distance and a card can still look thin edge-on.

## Godot comparison at 100% opacity

![Blue Spruce and Scots Pine rendered in Godot with the same light and camera before and after the branch changes](conifer-godot.webp)

Godot 4.8 Forward+ imported the full GLBs for Blue Spruce, Norway Spruce, Scots Pine, Eastern White Pine and Longleaf Pine, plus the Game and Mobile versions of Blue Spruce. Both sides use the same lens, directional light and ambient fill. The scene uses Mesa software Vulkan rendering. Sky lighting alone leaves the undersides much darker.

| Preset | Seed | Full triangles | Game | Mobile |
| --- | ---: | ---: | ---: | ---: |
| Blue Spruce | 755 | 182,888 | 33,110 | 8,790 |
| Norway Spruce | 2203 | 154,376 | 27,842 | 7,408 |
| Scots Pine | 98 | 143,696 | 26,048 | 7,180 |

These three counts are unchanged from the previous build. A few other presets have small differences from branch junctions or from the selection of solid close-up shoots. The catalogue reports the regenerated totals.

Run `node --test test/spruce.test.js test/conifers.test.js test/branchlets.test.js test/leaf-opacity.test.js` to check orientation, attachment, bundle roots, seeded variation, atlas bounds and the detail budget.
