# TreeGen Studio 2.12.1

[Download the 2D projects](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.1/TreeGen-2D-projects.zip) · [Setup instructions](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.12.1/examples/sprites/README.md) · [Sprite guide](https://samg-coder.github.io/ProcThreeTree/docs/#sprites) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.1/TreeGen.zip)

## Sprite projects and import settings

The new ZIP includes three River Red Gum projects and a sample English Oak map for RPG Maker MZ. The images come from the [v2.12.0 export examples](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/TreeGen-2D-examples.zip). Playback was tested on Windows in all four editors.

- **GameMaker LTS 2026.1.1.34** split the PNG strip into 16 frames. All 1,048,576 pixels matched the source, including alpha. The project sets 8 fps and a custom origin of (149, 213). Press Space to compare the imported asset with the strip loaded at runtime.
- **GDevelop 5.6.289** and **Construct 3 Free** preview a still tree next to a two-second wind and rain loop. All 16 numbered frames in both projects match the exported PNGs.
- **RPG Maker MZ 1.10.0** displayed three 144 × 192 poses without moving the event anchors. Use the supplied map in a new blank project. For existing games, copy only the character PNG.

New exports include clearer instructions for slicing, pivot placement, frame timing and MZ playtesting in `IMPORT.txt`.

[Changes since 2.12.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.12.0...v2.12.1) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.1/SHA256SUMS)

# TreeGen Studio 2.12.0

[Open the sprite exporter](https://samg-coder.github.io/ProcThreeTree/?view=sprites&species=English+Oak&seed=42) · [Animated guide](https://samg-coder.github.io/ProcThreeTree/docs/#sprites) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/TreeGen-Engines.zip)

## 2D sprites and animation sheets

Select an individual model and open **Export → Sprite & sheet**. Export a transparent PNG, a wind loop or a series of camera directions. The camera scale and planting point stay fixed between frames.

- Combine wind with season, environment and damage effects. Include or hide particles. Preview playback, scrub frames or inspect the complete sheet.
- Choose Studio, pixel art, cel shading or ink print. Pixel art supports a shared palette, dithering, outlines and adjustable pixel blocks.
- Set width and height independently from 16 to 2048 pixels per frame. Choose Nearest, Area, Bilinear, Bicubic or Lanczos 3. Pack up to 64 frames as a grid or strip.
- Export a ZIP for the recipe, frame rectangles, timing and pivot. Optional maps include albedo, normals, front and back depth, ambient occlusion, leaf coverage and roughness.

[View the export panel](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.12.0/docs/screens/sprites.png) · [Import instructions](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.12.0/docs/sprites.md)

## Engine examples

[Download the 2D examples](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/TreeGen-2D-examples.zip) and open **TreeGen-Sprite-Preview.html** to compare four animated styles and five resize filters offline. Each engine folder includes import instructions.

- **RPG Maker MV / MZ** exports one map object with three poses and four matching rows. Keep the filename prefix and enable Stepping and Direction Fix.
- **Godot 4** includes an AnimatedSprite2D scene. **Unity 6** includes importer metadata for pre-sliced frames. Keep the original GUID when updating an existing asset.
- **GameMaker** uses a horizontal strip. **Phaser 3 / PixiJS** use a JSON atlas. **Construct / GDevelop** use numbered PNG frames.

Import checks covered Godot 4.8, Unity 6000.6.7f1, Phaser 3.90 and PixiJS 8.23. RPG Maker MV checks used CoreScript's image classification, slicing and stepping functions. For MZ, GameMaker, Construct and GDevelop, validation covered the file format or image data only.

[Changes since 2.11.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.11.0...v2.12.0) · [Build checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/SHA256SUMS) · [2D examples checksum](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/TreeGen-2D-examples.zip.sha256)

# TreeGen Studio 2.11.0

[Open Studio](https://samg-coder.github.io/ProcThreeTree/) · [Offline editor](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.11.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.11.0/TreeGen-Engines.zip) · [Illustrated guide](https://samg-coder.github.io/ProcThreeTree/docs/#roots)

## Australian trees

- Revised 67 presets, including 48 eucalypts. Compare the low stems of [Red Mallee](https://samg-coder.github.io/ProcThreeTree/?species=Red+Mallee), the spreading forks of [River Red Gum](https://samg-coder.github.io/ProcThreeTree/?species=River+Red+Gum) and the clear trunk of [Mountain Ash Eucalypt](https://samg-coder.github.io/ProcThreeTree/?species=Mountain+Ash+Eucalypt).
- Updated shedding bark patterns, leaf orientation and flower placement. Red Flowering Gum and Coral Gum now have individual stamens in close-up meshes.
- The revised presets use the existing catalogue IDs. Regenerating an older recipe with the same seed can produce a different silhouette.

[Compare six trees before and after](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.11.0/docs/screens/australian-trees.png)

## Surface roots

- Open [Moreton Bay Fig](https://samg-coder.github.io/ProcThreeTree/?species=Moreton+Bay+Fig&view=roots&surfaceRoots=0.84) and use **Shape → Roots**. Adjust **Root flare** and **Surface roots** separately. **Inspect roots** frames the generated spread.
- Compact and exposed roots now share the same ground-level base across 628 tree presets. Adjusting root spread preserves the branches, foliage and attached plants. Specialised root systems retain their own geometry.
- Reduced meshes retain the point where each exposed root forks. Roots stay pinned in the wind rig. The generator assumes flat ground at Y = 0.

[Compare root geometry](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.11.0/docs/screens/surface-roots.png) · [Changes since 2.10.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.10.0...v2.11.0) · [Archive checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.11.0/SHA256SUMS)

# TreeGen Studio 2.10.0

[Open Studio](https://samg-coder.github.io/ProcThreeTree/) · [Offline editor](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.10.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.10.0/TreeGen-Engines.zip) · [Tutorial](https://samg-coder.github.io/ProcThreeTree/docs/#describe)

## Describe a tree

In **Asset library → Describe a tree**, enter “A 12 m English Oak with Silver Birch bark and Japanese Maple leaves, seed 42”. Review the sources before generating. Edit the result, save the JSON recipe or export the mesh.

- The English model recognises tree parts and predicts shape and material settings. It runs in JavaScript on the CPU. The 654,694-byte weights are embedded in the editor, including the offline build.
- Combine named sources or describe a silhouette and colours. Try “a volcanic tree with a mushroom shaped crown”. TreeGen builds the geometry and texture maps locally.
- **Bark source** now carries species-specific patterns and relief independently of the host tree. The inspector shows both bark and foliage sources for mixed trees.

## Training and licences

The [training pipeline](https://github.com/SamG-Coder/ProcThreeTree/tree/v2.10.0/scripts/tree-prompt) uses 216,000 generated English examples. TreeGen code uses the [MIT licence](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.10.0/LICENSE). The modified Google BERT-Tiny weights use [Apache 2.0](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.10.0/editor/tree-prompt/LICENSE-2.0.txt). Both editor archives include the [model notice](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.10.0/editor/tree-prompt/NOTICE.md).

[Changes since 2.9.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.9.0...v2.10.0) · [Archive checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.10.0/SHA256SUMS)

# TreeGen Studio 2.9.0

[Open Studio](https://samg-coder.github.io/ProcThreeTree/) · [Offline editor](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.9.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.9.0/TreeGen-Engines.zip) · [Plugin downloads and tutorials](https://samg-coder.github.io/ProcThreeTree/docs/#downloads)

## Asset library and editor

- Search, sorting and favourites reuse the existing cards and statistics across 1,441 assets. Studio loads thumbnails as they approach the visible area.
- On small screens, remove individual filters while the filter panel is collapsed. The Export menu groups models, rigging, engine formats and textures. Use the arrow keys to move through the options and Escape to close the menu.
- The preview stops requesting frames when idle. Wind, camera movement and other active previews resume drawing on demand. Leaf rim lighting preserves more of the foliage colour.

## Trees and forests

- On [English Oak](https://samg-coder.github.io/ProcThreeTree/?species=English+Oak&seed=413), adjust **Material → Foliage → Autumn progress** and **Late colour**. The change follows the seed and exports through the leaf texture and vertex colours.
- [Inspect surface roots](https://samg-coder.github.io/ProcThreeTree/?view=roots&species=English+Oak&seed=413) and adjust **Shape → Trunk → Surface roots**. The roots share the bark mesh and carry through the LODs.
- Open a [boreal forest](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&seed=734&count=100) and choose **Export → Forest scene** to save the full stand and a separate ground mesh in one GLB. The importer must support `EXT_mesh_gpu_instancing`. [Forest export details](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.9.0/docs/forest.md).

Thanks to [maxliebscher](https://github.com/maxliebscher) for the autumn foliage, surface roots, forest export, idle rendering and leaf lighting contributions.

[Full changes since 2.8.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.8.0...v2.9.0) · [Archive checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.9.0/SHA256SUMS)

# TreeGen Studio 2.8.0

[Open Studio](https://samg-coder.github.io/ProcThreeTree/) · [Offline editor](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.8.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.8.0/TreeGen-Engines.zip) · [Installation and downloads](https://samg-coder.github.io/ProcThreeTree/docs/#downloads)

## Country collections

- Browse 1,362 plant presets, 54 scenery assets and 25 rocks. The [country guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.8.0/docs/countries.md) covers 448 additions across 13 countries and 67 groups, with model comparisons, reference photos and native ranges.
- Filter by [Brazilian biome](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.8.0/docs/brazil.md), [Madagascar collections](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.8.0/docs/madagascar.md) or [mainland Ecuador and Galápagos](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.8.0/docs/ecuador.md).
- Includes the Kutch and Colombian additions since 2.7.0, revised bark and foliage on older models, and updated grass, palm, conifer and broadleaf geometry.

## Branch attachments

Open [Polylepis with nine bromeliads](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador&species=Polylepis+reticulata&epiphytes=Guzmania+conifera&epiphyteScale=1.32&epiphyteDensity=0.75&epiphyteMaxAngle=63). Under **Shape → Epiphytes**, choose a plant or mix and adjust density, height, angle and scale. Attachments follow the branch through mesh reduction and rigging. The [tutorial](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.8.0/docs/ecuador.md#attach-plants-to-a-tree) includes the editable recipe and a forest example.

## Export changes

- Pine foliage defaults to 100% opacity with alpha cutout. Saved foliage preferences let you override opacity for game exports.
- **Export → Misc → Leaf transforms** provides per-leaf base positions, rotations, scale and stable IDs for replacing the foliage on reduced meshes. See the [export guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.8.0/docs/exports.md).
- Download the combined kit or individual Unity, Unreal, Godot and Blender plugins. The Unreal plugin includes C++ source for compilation in your editor. The [sample oak](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.8.0/TreeGen-Oak.zip) includes conventional and Nanite import examples.

The release includes the Three.js library archive, offline tutorials and `SHA256SUMS`. The [recorded grove](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.7.0/TreeGen-Grove.zip) used in the video tutorials remains available with 2.7.0.

# TreeGen Studio 2.7.0

[Open Studio](https://samg-coder.github.io/ProcThreeTree/) · [Illustrated tutorials](https://samg-coder.github.io/ProcThreeTree/docs/) · [All four plugins and live bridge](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.7.0/TreeGen-Engines.zip) · [Example oak](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.7.0/TreeGen-Oak.zip)

## Take a tree into your engine

1. Extract `TreeGen-Engines.zip` and follow the [Unity](https://samg-coder.github.io/ProcThreeTree/docs/#unity), [Unreal Engine](https://samg-coder.github.io/ProcThreeTree/docs/#unreal), [Godot](https://samg-coder.github.io/ProcThreeTree/docs/#godot) or [Blender](https://samg-coder.github.io/ProcThreeTree/docs/#blender) installation steps.
2. Use **Export → Engine plugins** or open `Oak.treegen` from the sample. File import works offline. For live editing, start `node scripts/bridge.js` in the extracted kit and open Studio from the plugin.
3. For Nanite, use **Export → Unreal Nanite** or import `OakNanite.treegen`. The Unreal plugin builds the native Static Mesh from the full source. Save the mesh, materials, textures and wind collection together.

## What changed

- Unity imports LODGroups, collision capsules, foliage materials and WindZone motion. Built-in, URP and HDRP support Terrain tree instances. Linear tint and leaf underside handling improve colour matching.
- Unreal builds conventional mesh LODs or Nanite meshes with explicit tangents, masked foliage, collision and wind on individual and instanced trees. The release includes C++ plugin source for compiling against your editor.
- Godot imports PackedScenes with camera-driven mesh levels, Area3D wind and capsule collision. Blender keeps the mesh editable, with packed maps and wind attributes for authoring.
- Added standalone OBJ, FBX, USDZ, PLY, STL, PTT1 and engine exports. The OBJ ZIP still includes materials and textures. Single-model links now respect the requested seed.
- Since 2.6.1, Studio also gained field-reference comparisons, adjustable leaf opacity and flutter rate, updated conifer shoots and improved rendering of overlapping transparent foliage.

## Downloads and checks

Use the individual platform ZIPs for file importing, `TreeGen-Guide.zip` for offline tutorials, `TreeGen.zip` for the standalone browser editor or `threejs-tree-gen-2.7.0.tgz` for the Three.js library. [Download guide and formats](https://samg-coder.github.io/ProcThreeTree/docs/#downloads).

The oak was tested on Windows in Unity 6000.6.7f1, Unreal 5.9, Godot 4.8 and Blender 5.2.1. See the [test instructions](https://github.com/SamG-Coder/ProcThreeTree/blob/main/docs/engines.md#verification-from-a-checkout) for the tested workflows and limits.

---

# TreeGen Studio 2.6.1

[Open TreeGen](https://samg-coder.github.io/ProcThreeTree/?v=2.6.1) · [WebMCP guide](https://github.com/SamG-Coder/ProcThreeTree/blob/main/docs/webmcp.md) · [Grass tiles](https://samg-coder.github.io/ProcThreeTree/?view=grass&v=2.6.1) · [New bushes](https://samg-coder.github.io/ProcThreeTree/?collection=bushes&v=2.6.1)

Extract `TreeGen.zip` to open the offline editor. The Three.js library is available in `threejs-tree-gen-2.6.1.tgz`.

## New in 2.6.1

- Trail view now lowers the camera for dwarf plantings and leaves room for spreading shrubs along the path.
- Automatic grass scales with the plants. Fine soil detail keeps the path visible up close.

## New in 2.6.0

- Compatible browser agents can use 17 WebMCP tools to search, generate and edit assets, simulate growth, configure wind, bake impostors, build forests and prepare exports. Open Workspace or Projects to inspect the tools. The same commands are available through the local JavaScript API.
- Create seeded grass tiles from nine presets with six soil materials, three geometry budgets and adjustable variation. Export the GLB, five seamless maps and a reloadable recipe. Forests use instanced grass near the camera.
- Added 40 bushes across five collections and six new shrub growth forms. The catalogue now contains 975 assets, including 500 trees and 100 shrubs. Existing IDs remain stable.
- Preview leaf flutter with wind strength, speed and direction controls. Export GLB leaf weights and the matching Three.js shader.
- Changing impostor methods clears the previous capture immediately. A cancelled or failed bake cannot leave an old impostor on screen.
- Search dropdowns from a keyboard or touchscreen. Alpine, Ember, Lagoon and Orchid bring the editor to 12 themes plus Follow system.

## New in 2.5.0

- Browse 295 additional trees, including 24 material studies. The catalogue now has 500 trees and 935 assets. Existing asset IDs remain stable.
- Select from 25 procedural bark surfaces. Adjust the grain, furrows, rough base and young bark. Raised strips follow the trunk during skeletal animation.
- Transfer foliage between 560 trees and shrubs. Edit leaf outlines, veins, margins, spacing, curvature and growth. Add flowers, fruit or cones and set leaf roughness independently of bark.
- Choose eight editor themes from the palette button. Hover or use the keyboard to preview them, or follow the system setting. Preferences stay on your device.
- Windswept trees in a mixed stand now face a common prevailing wind. Existing recipes still load. Retuned procedural surfaces may change the appearance of older designs.

## New in 2.4.0

- **Export → Skeletal mesh** creates a skinned GLB or glTF for 531 trees and flexible plants. Choose a bone budget and optionally include a looping wind animation.
- Preview one, three or nine instances. Drag a branch to bend it and watch it settle. Check joint placement, wind strength, speed, direction and contact radius before export.
- The Three.js module now provides `createTreeRig`, `createWindClip` and `createSkinnedInstances`. Load the exported model or generate a rig from a recipe. The runtime shares geometry and uses a separate GPU skinning palette for each instance.

## New in 2.3.0

- Choose **Export → Roblox Studio** on any individual model. Rotate the preview and check its height in studs before downloading.
- **Textured mesh** creates a GLB with embedded textures, vertex colours and up to 20,000 triangles per MeshPart. Choose Game or Mobile for fewer triangles.
- **Editable blocks** creates a native RBXMX model of anchored, coloured parts. Pick one of five grid sizes, check the part count and optionally turn on collisions.

## New in 2.2.0

- Browse 72 new models across nine collections, from Wollemi Pine and Australian Boab to orchids, shell beds and reef scenery. The original 568 asset IDs stay the same.
- Open **Asset library → All categories** to find the original trees, shrubs, grasses and wildflowers. All 640 models now belong to a collection.
- Search across names and tags with phrases such as **Australia orchid** and **red fan**. The **Fern** tree category now shows just the two tree ferns.
- Compare the new models in **Details** for measured triangle counts at default, Game and Mobile quality.

## New in 2.1.0

- Open [**Effects**](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.1.0/docs/studio.md#model-effects) beside **Compare**. Layer one season, one environment and one damage effect. Each has its own strength control.
- Pause the motion, toggle the original or drag the split to compare both sides from the same camera. Adjust the view while the test runs.
- All 12 effects are temporary. They start off and stay out of projects, shared links, undo history, model and image exports, and impostor bakes.

## New in 2.0.1

- Keep the current impostor visible while changing methods, presets, capture settings or the model itself. The preview updates automatically once the new tiles are ready.
- Keep **Follow camera** active when editing LOD switches. Select **Mesh** to cancel a pending bake.
- Atlas inspection and exports wait for the latest capture. If a bake exceeds the memory limit, the last successful preview stays on screen.

## New in 2.0.0

- [Browse 140 new models](https://samg-coder.github.io/ProcThreeTree/?collection=nature), including cacti, bamboo, fungi, fallen timber, aquatic plants and rock formations. The original 428 preset IDs stay the same.
- [Compare ten tree conditions](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.0.0/docs/nature.md#tree-conditions) on all 197 trees. Choose **Shape → Growth form** and switch back to Natural to restore the original tree.
- Choose **LODs → Advanced impostors** to adjust capture angles, edge quality, frame blending, parallax and lighting. [Compare the six presets](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.0.0/docs/impostors.md), inspect individual atlas tiles and export five separate PNG channels.
- Project links, saved recipes, atlas metadata and LOD bundles retain the new settings. Existing v1 recipes and atlases keep their defaults.

## New in 1.7.1

- [Compare the fern materials](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.7.1/docs/ferns.md#fern-materials). All 16 species have softer highlights, varied pigment, branching veins and fine edge wear.
- Broad blades have integrated tapered midribs. Sword and Boston ferns have slimmer leaflets, while maidenhairs have rounded, scalloped fans.
- Adjust **Vein strength** and **Blemishes** under **Material**. Distant views now pick up leaf colour and roughness from the same procedural surfaces.

## New in 1.7.0

- [Browse 16 new ferns](https://samg-coder.github.io/ProcThreeTree/?collection=ferns) in four collections. Filter by region, habitat and growth variant or plant a fern understorey in Forest.
- Inspect a single 3D frond. Tune its width, arch and unfurling, then compare the result with [the photo guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.7.0/docs/ferns.md).
- Generate lightweight fern cards from the same seeded geometry for mobile and distance LODs. Existing asset IDs are unchanged.

## New in 1.6.2

- Keep lower grain leaves above ground and connect cabbage, lettuce and strawberry crowns to the soil. Check root height across all 160 crop and growth variant combinations.

## New in 1.6.1

- [Review all 32 crop models with their photo references](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.6.1/docs/crops.md#photo-review). Grain heads, fruit clusters, runners, wrapper leaves and root crowns have new geometry.
- Compare leaf veins, skin texture and surface roughness in the closer, more elevated crop view.
- Distant cards now project the crop mesh from multiple angles with depth testing. The first three views match across Close-up and Balanced.

## New in 1.6.0

- [Browse 32 crops](https://samg-coder.github.io/ProcThreeTree/?collection=crops) across four collections. Inspect 3D plants up close and use procedural cards in the distance.
- [Filter by Edible](https://samg-coder.github.io/ProcThreeTree/?tags=edible) across crops, trees and shrubs.
- Choose **Compare** and pick a second asset. Inspect both models together with linked cameras, individual framing or true scale. Portrait layouts stack the views.

## New in 1.5.1

- Keep the four bracts separate across the entire canopy of [Flowering Dogwood](https://samg-coder.github.io/ProcThreeTree/?species=Flowering%20Dogwood) and [Kousa Dogwood](https://samg-coder.github.io/ProcThreeTree/?species=Kousa%20Dogwood). The outer blooms now retain the notched or pointed tips visible in the close-up.

## New in 1.5.0

- [Browse 100 new plants](https://samg-coder.github.io/ProcThreeTree/?collection=flora) in ten field collections. Each collection includes four trees, two shrubs, two grasses and two wildflowers.
- Compare four-bracted dogwoods, longleaf pine tufts, berry clusters, bottlebrush spikes and the seed heads of Blue Grama and Northern Sea Oats.
- Inspect 3D flowers including Wild Columbine, Common Snowdrop, Wild Daffodil, Great White Trillium and African Lily. Distant LODs use matching procedural cutouts.
- Filter forests by regional tags such as `great-lakes` and `eastern-australia`. Existing asset IDs and preset seeds are preserved.

[Species gallery and modelling notes](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.5.0/docs/field.md)

## New in 1.4.1

- Choose Fit or seven fixed world spans beside Perspective in Mesh, Path trace, Impostor and Forest, including on mobile.
- Compare plants and rocks at the same scale across selections. Forest keeps its own scale and Fit returns to Overview.

## New in 1.4.0

- [Explore 50 new species](https://samg-coder.github.io/ProcThreeTree/?collection=regions) in ten regional palettes. The library now has 146 trees, 40 shrubs, 36 grasses, 38 wildflowers and 20 rocks.
- Switch back to recent models faster with a bounded cache for generated geometry and textures. The existing 230 asset IDs stay unchanged.
- Control the rim light and ground fill in Mesh. Leaf backlighting follows shadow visibility.
- [Path trace](https://samg-coder.github.io/ProcThreeTree/?view=path) starts at native viewport resolution, 128 samples and four bounces. Early denoising fades out at 16 samples. Lower the resolution cap on slower GPUs.
- Adjust indirect light and leaf transmission. The tracer now follows glossy reflections, filters sunlight through foliage and supports up to eight bounces.

## New in 1.3.1

- [Compare the rock surfaces](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.3.1/docs/rocks.md#surface-comparison). All 20 presets have new shapes, irregular fractures, mineral detail and 1024 × 1024 maps by default. Existing project files keep their chosen texture size.
- Rocks open with a fixed 4 m view. Choose a span from 15 cm to 60 m, opt into Fit or press **F** to frame one model.
- Selecting a different model keeps manual zoom, pan and orbit. Inspection views follow the corresponding feature when available.

## New in 1.3.0

- [Browse 20 rocks](https://samg-coder.github.io/ProcThreeTree/?collection=rocks) including eight boulders, six stones and six pebbles. Choose natural, worn, fractured or polished finishes.
- Edit dimensions, erosion, pores, mineral colours and surface relief. Export one visible mesh with PBR textures, game LODs and optional impostors.
- [Sort all 230 models by date](https://samg-coder.github.io/ProcThreeTree/?library=details&sort=updated-desc). Details shows Created and Last updated in local time on desktop and mobile.
- Try a [rocky riverbank](https://samg-coder.github.io/ProcThreeTree/?collection=riverbank&view=forest&count=80&seed=734). Existing plant IDs and plant-only catalogue queries are preserved.

## New in 1.2.0

- [Browse 24 new species](https://samg-coder.github.io/ProcThreeTree/?collection=landscapes) across six regions. The catalogue now includes 126 trees, 30 shrubs, 26 grasses and 28 wildflowers. Existing species keep their IDs.
- Choose a **Landscape palette** in the category menu to generate mixed prairie, heathland, dune, savanna, montane or floodplain scenes.
- Inspect Coast Banksia spikes, paired Mopane leaflets and six new 3D wildflowers. Grass cards include paired seed heads, radiating spinifex heads and bamboo leaves with pale margins.
- Compare the new presets by their default, Game and Mobile triangle counts. [View the gallery and references](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.2.0/docs/landscapes.md).

## New in 1.1.0

- Float, resize, dock, collapse and swap the plant library and inspector. The editor remembers your layout on the device.
- Choose **Workspace → Compare species** or **Plant library → Details** to compare presets and sort by category, region, botanical name, height, foliage or default, Game and Mobile triangle counts.
- Resize mobile drawers by touch, swipe the title bar out to dismiss them and use the filter button to make more room for results.
- Geometry counts use the default presets. Sorting and layout changes avoid regenerating meshes. The status bar continues to report the current model.

## Fixed in 1.0.1

- Removing a recent design now preserves changes made in another tab while the Projects dialog was open.
- The Projects and texture preview dialogs now display their close icons correctly.

## New in 1.0.0

- Recover recent plant and forest designs from **Projects**, share a link, or keep a versioned JSON file. Older unversioned plant recipes still open.
- Undo and redo changes to the LOD, atlas and collision settings.
- Add optional trunk or main-limb collision capsules to individual tree exports. The same shapes work across the LOD chain.
- Download the standalone editor and the tested Three.js package from this release.

## Downloads

Extract **TreeGen.zip** and open **TreeGen.html** in a WebGL2 browser. For the library, download **threejs-tree-gen-2.5.0.tgz** and run the following command from your app.

```sh
npm install three@0.187.0 ./threejs-tree-gen-2.5.0.tgz
```

**SHA256SUMS** covers both downloads and the deployed editor. The ZIP contains the same HTML as the site's index.html.

## Compatibility

The editor targets WebGL2. Forest buffers can be consumed by other renderers. Growth and collision are procedural approximations. Your engine must create physics bodies from the exported capsule data. Large forests, high-resolution atlases and path tracing depend on the device's available memory.
