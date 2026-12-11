# TreeGen Studio guide

[Open the editor](https://samg-coder.github.io/ProcThreeTree/) · [Download for offline use](https://samg-coder.github.io/ProcThreeTree/TreeGen.zip) · [Integration guide](rendering.md) · [Overview](../README.md)

## Species library

Search by common or botanical name, filter by tree type or star a favourite. The grid and list show the same presets. Favourites stay on this device when the browser allows local storage.

### New species

Choose **New species** in the library filter or [open the collection](https://samg-coder.github.io/ProcThreeTree/?collection=global). Each name below opens its preset. The gallery follows the table from left to right, starting with the top row.

![Ten species rendered from their default recipes](global.webp)

| Species | Botanical name | Details to inspect |
| --- | --- | --- |
| [African Baobab](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=African+Baobab) | *Adansonia digitata* | Swollen trunk with finger-like leaflets |
| [Coast Redwood](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Coast+Redwood) | *Sequoia sempervirens* | Tall straight trunk, reddish bark and a tapered crown |
| [Ginkgo](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Ginkgo) | *Ginkgo biloba* | Golden fans with notched rims and radiating veins |
| [Mediterranean Olive](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Mediterranean+Olive) | *Olea europaea* | Twisting, fluted trunk and silvery leaves |
| [Monkey Puzzle](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Monkey+Puzzle) | *Araucaria araucana* | Upturned branches in whorls with overlapping scales |
| [Dragon's Blood Tree](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Dragon%27s+Blood+Tree) | *Dracaena cinnabari* | Repeated forks ending in rosettes of sword-shaped leaves |
| [Indian Banyan](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Indian+Banyan) | *Ficus benghalensis* | Hanging roots and thicker props reaching the ground |
| [Royal Poinciana](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Royal+Poinciana) | *Delonix regia* | Scarlet flowers and green compound leaves in a shared atlas |
| [Bald Cypress](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Bald+Cypress) | *Taxodium distichum* | Flared base, root knees and copper autumn foliage |
| [European Beech](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=European+Beech) | *Fagus sylvatica* | Smooth grey bark and a dense, rounded crown |

### Original species

![The original 16 presets arranged in four rows](species.webp)

| Row | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| 1 | English Oak | Silver Birch | Red Maple | Blue Spruce |
| 2 | Golden Ash | Scots Pine | Cherry Bloom | Lombardy |
| 3 | Weeping Willow | River Red Gum | Flat-top Acacia | Japanese Maple |
| 4 | Coconut Palm | Atlas Cedar | Jacaranda | Italian Cypress |

Compare the curved limbs and hanging shoots of Weeping Willow with the flat crown of Acacia. Coconut Palm grows arching fronds with paired leaflets. Atlas Cedar and Japanese Maple form tiers of branches.

## Shape a specimen

1. Choose **Shape → Randomise** to vary the seed. Keep a seed you like and switch between **Natural**, **Sapling**, **Old growth** and **Windswept** to compare forms.
2. Adjust lean, branch spread, irregularity and density. Height sets the growth scale. In code, read `tree.bounds` for the actual dimensions.
3. Start with **Balanced** and 512 × 512 textures. Switch to **Close-up** for more trunk rings and curved leaves. The default oak retains 38,277 leaves and goes from 211,140 to 384,984 triangles.
4. Use **Save** to keep the editable recipe. **Open** restores it. Version 0.1 recipes still load in 0.2, but the generation rules changed. Keep the original GLB or atlas if you need the exact silhouette.

## Inspect bark and foliage

![Bark close-ups of oak, spruce, birch, gum, palm and beech](bark.webp)

*Top row — English Oak, Blue Spruce and Silver Birch. Bottom row — River Red Gum, Coconut Palm and European Beech.*

[Open an English Oak in the bark view](https://samg-coder.github.io/ProcThreeTree/?view=bark) or select **Material → Bark → Inspect bark** on any tree. The camera centres on the lower trunk. Orbit around it, then lower the sun to see the shadows inside the furrows. Press **F** to frame the whole tree.

| Control | Effect |
| --- | --- |
| Surface | Choose furrows, plates, paper, mottling, palm rings or fine grain. |
| Bark scale | Change the spacing of the pattern and the corresponding trunk ridges while reusing the maps. |
| Weathering | Fade exposed fibres and vary staining around the roots. |
| Lichen | Control the coverage of pale-edged colonies. Set it to zero for clean bark. |
| Branch scars | Increase the number and size of healed sockets. Ringed bark omits these. |
| Bark relief | Adjust the normal strength and apparent depth of cracks at close range. |
| Bark map size | Choose **Auto** to follow the shared texture size, or set 256 to 2048 independently. |

The furrowed and plate finishes use the same seeded ridges for trunk displacement and PBR detail. Smaller chips and pores come from the maps. Other finishes use flatter surfaces with distinct markings. Older recipes render with the updated bark.

![Bark colour and normals followed by leaf colour and normals](maps.webp)

**Material** offers six bark types and 14 foliage profiles. Tune weathering, relief, veins, blemishes and roughness. Each quadrant of the leaf atlas varies shape, colour and wear. Select a map to inspect it and download a PNG. The **Flame** profile dedicates two tiles to compound leaves and two to flowers. Adjust **Leaf colour** and **Flower colour** independently.

**Export → PBR textures** includes the recipe, three maps each for bark and leaves, and a grayscale **bark-height.png**. Bright pixels represent raised bark. Albedo stores colour, normal stores tangent-space detail and ORM packs ambient occlusion, roughness and metallic into red, green and blue. With mipmaps, 2048px bark and 512px foliage use about 68 MiB of GPU memory. Setting both to 2048px uses about 128 MiB before geometry or impostors.

## Preview and export

Open **Lighting** and try Daylight, Sunset or Dark. Change the sun angle and sky intensity to check surface detail. Use **Impostor → Bake & preview** to compare the result with the full mesh. Orbit the camera and move the sun without rebaking. Changing the tree invalidates the bake. Select **Mesh** to return or cancel a bake.

**Export → Tree model** writes a static GLB with standard materials. Bark parallax, wind, additional foliage lighting and impostor shaders run in the module. Use **Export → Viewport** for a transparent PNG.

**Export → Impostor atlas** bakes the current tree if needed and downloads a ZIP. It includes `atlas.json`, `colour.rgba`, `surface.rgba` and two PNG previews. Load the [raw atlas in Three.js](rendering.md#rendering-many-trees) to render distant trees without creating their source meshes.

| Control | Action |
| --- | --- |
| Drag / right drag / scroll | Orbit / pan / zoom |
| **F** | Frame the tree |
| **H** | Toggle the sidebars |
| **Ctrl** or **Cmd** + **Z** | Undo a recipe edit |
| **Ctrl** or **Cmd** + **Shift** + **Z** | Redo |
