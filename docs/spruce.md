# Spruce shoots

[Inspect Norway spruce](https://samg-coder.github.io/ProcThreeTree/?species=Norway%20Spruce&focus=foliage) · [Inspect Blue spruce](https://samg-coder.github.io/ProcThreeTree/?species=Blue%20Spruce&focus=foliage) · [Generator](../src/spruce.js)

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

## Editing the shoot

Open **Shape → Inspect foliage** for a solid shoot. In the material editor, use **Shoot density** to vary the number of forks and needle sites, **Side bend** to curve the leader and **Needle rise** to change the angle along the twig. The native bundle count is one. Changing leaf size scales the whole shoot, including the needles. For very small trees, the generator limits shoot length to a fraction of tree height.

Selecting a spruce as the leaf source gives another tree this structure. The generic needle shape and other conifer families keep their own profiles. The editor keeps the existing recipe keys, including `leafPairs` for shoot density. Re-export an existing recipe to update an older model.

## Detail and export

- **Balanced** projects four seeded 3D shoot variants onto folded, transparent cards. The texture records which needles are in front. Fine strokes have a minimum width so they survive downsampling. The card follows its supporting twig.
- **Close-up** replaces selected cards with solid twigs, buds and tapered four-sided needles. The fourth tile holds the detail material. Selection prioritises the inspection point within the existing 64,000-triangle detail budget. Most of the crown still uses cards.
- **Game and Mobile** thin and enlarge the cards. If a supporting twig is simplified or removed, each retained spray moves to its position on the simplified twig or to the parent fork. Individual needles can merge at distance and a card can still look thin edge-on.

## Godot comparison

![Same-camera Godot comparison of Norway and Blue spruce before and after the foliage change](spruce-godot.webp)

The original exports came from `ec3d715` on main. The next commit, `f5002e4`, only changed an editor test. Both sides use 512 px textures, the same seed, camera, directional sun, ambient fill and 1.8 m height marker. The comparison uses the standard GLB import in Godot 4.8 Forward+ on a software Vulkan renderer. It measures appearance and geometry counts. It does not measure graphics card performance.

All ten full exports and the Norway Game and Mobile exports were imported with bark and foliage surfaces. Norway retained 154,376 triangles in Full and 27,842 in Game. The Mobile export has 7,408 triangles. Blue retained 182,888 triangles in Full. The default catalogue triangle counts are unchanged.

Run `node --test test/spruce.test.js` to check branching, default needle lengths, deterministic variants, the close-up budget and reduced mesh attachments.
