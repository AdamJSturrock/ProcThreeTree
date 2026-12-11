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

Under **Material → Bark**, set **Surface** first. **Bark scale** changes the size of the pattern on the tree. It updates the UVs and trunk geometry while reusing the maps. **Bark relief** changes the strength of the normal map. **Weathering** adds broken lichen patches and colour near the roots. Try **Close-up** with 1024 × 1024 textures and move the sun across the trunk to see the relief.

The furrowed and plate finishes use the same seeded ridges for trunk displacement and PBR detail. Smaller chips and pores come from the maps. Other finishes use flatter surfaces with distinct markings. The bark generator changed, so older recipes render with the updated bark.

![Bark colour and normals followed by leaf colour and normals](maps.webp)

**Material** offers six bark types and 14 foliage profiles. Tune weathering, relief, veins, blemishes and roughness. Each quadrant of the leaf atlas varies shape, colour and wear. Select a map to inspect it and download a PNG. The **Flame** profile dedicates two tiles to compound leaves and two to flowers. Adjust **Leaf colour** and **Flower colour** independently.

**Export → PBR textures** includes the recipe and three maps each for bark and leaves. Albedo stores colour, normal stores tangent-space detail and ORM packs ambient occlusion, roughness and metallic into red, green and blue. At 2048 × 2048, six RGBA8 maps with mipmaps use about 128 MiB of GPU memory before geometry or impostors.

## Preview and export

Open **Lighting** and try Daylight, Sunset or Dark. Change the sun angle and sky intensity to check surface detail. Use **Impostor → Bake & preview** to compare the result with the full mesh. Orbit the camera and move the sun without rebaking. Changing the tree invalidates the bake. Select **Mesh** to return or cancel a bake.

**Export → Tree model** writes a static GLB with standard materials. Wind, additional foliage lighting and impostor shaders run in the module. Use **Export → Viewport** for a transparent PNG.

**Export → Impostor atlas** bakes the current tree if needed and downloads a ZIP. It includes `atlas.json`, `colour.rgba`, `surface.rgba` and two PNG previews. Load the [raw atlas in Three.js](rendering.md#rendering-many-trees) to render distant trees without creating their source meshes.

| Control | Action |
| --- | --- |
| Drag / right drag / scroll | Orbit / pan / zoom |
| **F** | Frame the tree |
| **H** | Toggle the sidebars |
| **Ctrl** or **Cmd** + **Z** | Undo a recipe edit |
| **Ctrl** or **Cmd** + **Shift** + **Z** | Redo |
