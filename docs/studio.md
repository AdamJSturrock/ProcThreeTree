# TreeGen Studio guide

[Open the editor](https://samg-coder.github.io/ProcThreeTree/) · [Download for offline use](https://samg-coder.github.io/ProcThreeTree/TreeGen.zip) · [Integration guide](rendering.md) · [Overview](../README.md)

## Species library

Search by common or botanical name, filter by tree type or star a favourite. The grid and list show the same presets. Favourites stay on this device when the browser allows local storage.

![The 16 species presets arranged in four rows](species.webp)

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

![Bark colour and normals followed by leaf colour and normals](maps.webp)

**Material** offers six bark types and nine foliage profiles. Tune weathering, relief, veins, blemishes and roughness. Each quadrant of the leaf atlas varies shape, colour and wear. Select a map to inspect it and download a PNG.

**Export → PBR textures** includes the recipe and three maps each for bark and leaves. Albedo stores colour, normal stores tangent-space detail and ORM packs ambient occlusion, roughness and metallic into red, green and blue. At 2048 × 2048, six RGBA8 maps with mipmaps use about 128 MiB of GPU memory before geometry or impostors.

## Preview and export

Open **Lighting** and try Daylight, Sunset or Dark. Change the sun angle and sky intensity to check surface detail. Use **Impostor → Bake & preview** to compare the result with the full mesh. Orbit the camera and move the sun without rebaking. Changing the tree invalidates the bake. Select **Mesh** to return or cancel a bake.

**Export → Tree model** writes a static GLB with standard materials. Wind, additional foliage lighting and impostor shaders run in the module. Use the [impostor ZIP](rendering.md#rendering-many-trees) for distant trees or **Export → Viewport** for a transparent PNG.

| Control | Action |
| --- | --- |
| Drag / right drag / scroll | Orbit / pan / zoom |
| **F** | Frame the tree |
| **H** | Toggle the sidebars |
| **Ctrl** or **Cmd** + **Z** | Undo a recipe edit |
| **Ctrl** or **Cmd** + **Shift** + **Z** | Redo |
