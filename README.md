<div align="center">
  <img src="docs/treegen.svg" width="54" alt="">
  <h1>TreeGen Studio</h1>
  <p>Procedural vegetation, fungi, reef scenery and rocks with editable PBR materials, game LODs and relightable impostors for Three.js.</p>
  <p>
    <a href="https://samg-coder.github.io/ProcThreeTree/"><strong>Open the editor</strong></a> &nbsp; · &nbsp;
    <a href="https://samg-coder.github.io/ProcThreeTree/TreeGen.zip">Download offline ZIP</a> &nbsp; · &nbsp;
    <a href="https://github.com/SamG-Coder/ProcThreeTree/releases/tag/v2.6.1">v2.6.1 release</a> &nbsp; · &nbsp;
    <a href="docs/studio.md">Editor guide</a> &nbsp; · &nbsp;
    <a href="docs/rendering.md">Three.js integration</a>
  </p>
  <a href="https://github.com/SamG-Coder/ProcThreeTree/actions/workflows/pages.yml"><img alt="Build and deployment status" src="https://github.com/SamG-Coder/ProcThreeTree/actions/workflows/pages.yml/badge.svg?branch=main"></a>
</div>

[![Boreal forest in TreeGen Studio’s dark theme](docs/forest-studio.webp)](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&seed=734&theme=dark)

**TreeGen Studio** runs in a WebGL2 browser. Choose from [896 plant presets](docs/studio.md#species-library), [54 scenery assets](docs/collections.md) and [25 rocks and formations](docs/rocks.md). Change the seed for a new shape and edit its material. The editor generates the geometry and textures locally. For offline use, extract the ZIP and open `TreeGen.html`.

**ThreeJSTreeGen** is the module behind the editor. Load a saved recipe into your own scene, use a full mesh near the camera and switch to a two-triangle impostor in the distance.

Set **Shape → Mesh detail** to **Mobile · low poly**, **Game**, **Balanced** or **Close-up**. Choose the texture size directly below it. [Compare the first 101 leaf profiles and their botanical references](docs/foliage.md).

Use [**Projects**](docs/studio.md#save-recover-and-share) to recover a recent design, copy a shareable link or save a recipe. For game physics, choose **LODs → Collision** to export [capsules fitted to the trunk and main limbs](docs/rendering.md#tree-collision).

## Field references

Use **Shape → Field references** to inspect measurements and sources for a model. Edit a model to see it beside the original preset with the same seed, lighting and scale. Filter the catalogue by available evidence, review wood density and habitat indicators, or download the measurements as JSON. [How to read the comparisons](docs/studies.md) · [Optional shader flutter rate](docs/skinning.md#shader-wind)

## New in 2.6

[Explore the 17 WebMCP tools](docs/webmcp.md) · [Open Grass tiles](https://samg-coder.github.io/ProcThreeTree/?view=grass&v=2.6.1) · [Browse 40 new bushes](https://samg-coder.github.io/ProcThreeTree/?collection=bushes&v=2.6.1) · [Export shader wind](docs/skinning.md#shader-wind)

Use a compatible browser agent to find, generate and edit plants, simulate growth, build a forest, bake impostors and prepare downloads. Open **Workspace → WebMCP tools** to inspect the commands. **Projects** also provides access on mobile. [See the local JavaScript interface and reusable tool registry](docs/webmcp.md).

[![Grass tile designer with a procedural meadow](docs/grass-tiles.webp)](docs/grass.md)

Create [seamless grass and soil materials](docs/grass.md) with nine presets, six ground surfaces and three mesh budgets. Export a tile as a GLB or download its maps and editable settings. Set density to zero for bare ground.

The library now has 100 bushes and shrubs. Try the six additional growth forms. Accessible search pickers work across the editor and export dialogs, and changing impostor methods clears the previous capture immediately.

## Tree and material library

[Browse 295 new trees](https://samg-coder.github.io/ProcThreeTree/?collection=arboretum&v=2.6.1) · [Explore 24 bark and leaf studies](docs/arboretum.md) · [Change the editor theme](docs/studio.md#theme-and-forests)

Open [Manna Gum](https://samg-coder.github.io/ProcThreeTree/?collection=specimens&species=Manna+Gum&view=bark&v=2.6.1) and choose **Material → Bark structure**. Adjust the rough base, lift the peeling ribbons and smooth the young limbs. Under **Foliage → Leaf source**, borrow a leaf from any of 500 trees or 100 shrubs. Edit the blade, arrangement and veins, then add flowers, fruit or cones.

[![TreeGen Studio with the Midnight theme and eight workspace previews](docs/themes.webp)](docs/studio.md#theme-and-forests)

## Skeletal meshes and GPU instancing

[Open the skeletal preview](https://samg-coder.github.io/ProcThreeTree/?view=rig&species=English+Oak&profile=game&v=2.6.1) and drag a branch. Change the instance count to see one tree react while its neighbours keep swaying. Choose **Export → Skeletal mesh** on any of 866 flexible models to download a rig with an optional wind loop.

[![An oak with its generated trunk and branch joints visible](docs/rig.webp)](docs/skinning.md)

[Use the exported GLB for wind and player contact in Three.js →](docs/skinning.md#instance-an-exported-glb-with-threejs)

## New in 2.2.0

[Browse the 72 new models](https://samg-coder.github.io/ProcThreeTree/?collection=expansion) or open a collection directly. Try [Australian Boab](https://samg-coder.github.io/ProcThreeTree/?collection=landmarkTrees&species=Australian+Boab), [Cooktown Orchid](https://samg-coder.github.io/ProcThreeTree/?collection=epiphytes&species=Cooktown+Orchid) or [Brain Coral](https://samg-coder.github.io/ProcThreeTree/?collection=reef&species=Brain+Coral). Every model now belongs to a named collection. Search can combine words from names and tags.

[![The nine new collections, from landmark trees to reef scenery](docs/collections.webp)](docs/collections.md)

## New in 2.1.0

Try [**Effects**](https://samg-coder.github.io/ProcThreeTree/?view=effects) beside **Compare** in the model viewport. Combine a season, environment and damage, then drag the **Split view** divider to compare with the untouched original. The effects are temporary. Your model, recipes, atlases and exports stay unchanged.

[![One English oak in twelve tests, from spring blossom to fire damage](docs/model-effects.webp)](docs/studio.md#model-effects)

## New in 2.0.1

[Impostor previews](docs/impostors.md) stay visible as you change settings. Capture edits bake in the background and replace the preview when ready. Select **Mesh** to cancel.

## New in 2.0.0

Select **Asset library → All categories → All nature collections** to [browse 140 new models](https://samg-coder.github.io/ProcThreeTree/?collection=nature). Switch **Shape → Growth form** on a tree to inspect a winter crown, storm damage, moss, snow or exposed roots. The original 428 preset IDs remain stable.

[![The new nature collections in catalogue order](docs/nature.webp)](docs/nature.md)

Open [**LODs**](https://samg-coder.github.io/ProcThreeTree/?view=lod) and expand **Advanced impostors** for full-sphere capture, live parallax and lighting, tile inspection and channel export. [Choose a camera layout and estimate GPU cost](docs/impostors.md).

## Compare assets and arrange the editor

Open one model, click **Compare** beside the scale menu, then select a second model. Orbit and zoom both views together. **Fit each** compares shape and **True scale** compares size. Use **Pin B** to keep the current model as the new reference.

[![Garden Strawberry and Bell Pepper rendered in two linked viewports](docs/compare.webp)](docs/studio.md#compare-presets)

Open [**Details**](https://samg-coder.github.io/ProcThreeTree/?library=details&sort=updated-desc) to sort 975 models by creation time, last update, category, region, height, foliage or triangle counts. On desktop, **Workspace → Compare statistics** expands the table. Drag a panel by its title bar to move it, or drag its edge to resize it. On mobile, tap the tree or sliders icon to open a resizable drawer. [Workspace controls and preset measurements](docs/studio.md#arrange-your-workspace)

## Grow a tree over time

[Start with a ten-year-old oak](https://samg-coder.github.io/ProcThreeTree/?species=English+Oak&age=10) and press **Grow** under **Shape → Tree growth**. Change the soil, weekly water, sunlight, terrain, fertility and wind exposure. The same seed develops from a sapling into an older tree with thicker limbs, weathered bark and a changing canopy. [Compare sites and use the Three.js API](docs/growth.md).

[![One English Oak at four ages with the corresponding procedural bark](docs/growth.webp)](https://samg-coder.github.io/ProcThreeTree/?species=English+Oak&age=10)

## Generate a forest

[Open Forest](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&seed=734&theme=dark) and combine library tags to choose a species pool. **Similar** keeps the same groves and trail while changing individual trees. **New layout** changes the distribution. Use the sun or moon in the toolbar to switch themes.

```js
import { createForest, getForestBuffers } from 'threejs-tree-gen'

const forest = createForest('boreal', { seed: 734, count: 96, grouping: 0.8 })
scene.add(forest)
const { models, batches } = getForestBuffers(forest)
```

[Fly through the forest](https://samg-coder.github.io/ProcThreeTree/?view=forest&count=10000&tags=boreal&start=trail&theme=dark) with **WASD**, drag to look, use **Q/E** to descend or climb and hold **Shift** to boost. Switch to **Orbit** at the top left of the viewport.

Type a tree count or choose a preset up to [100,000 trees](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&count=100000&theme=dark). Above 240 trees, the editor automatically uses impostors for distant trees. The export keeps the complete layout, renderer-neutral meshlet buffers, PBR textures and transforms. [Forest controls, custom terrain and WebGPU buffer layouts](docs/forest.md)

## Find species for a scene

Combine tags in the editor or query them from Three.js. Try [European conifers](https://samg-coder.github.io/ProcThreeTree/?tags=europe,conifer&sort=height-desc), [North American autumn trees](https://samg-coder.github.io/ProcThreeTree/?tags=north-america,autumn) or [tropical coastal trees](https://samg-coder.github.io/ProcThreeTree/?tags=tropical,coastal).

```js
import { createSpeciesPicker, createTree, findSpecies } from 'threejs-tree-gen'

const tags = ['north-america', 'conifer']
const candidates = findSpecies({ tags, sort: 'height-desc' })
const next = createSpeciesPicker(tags, 42)
const tree = createTree(next())
scene.add(tree)
```

Each call to `next()` returns a species name and a tree seed. [See the query API and guidance for large forests](docs/rendering.md#choose-trees-by-tag).

## Path-traced preview

[![A bristlecone pine on snow under a clear sky, on sand at golden hour and on earth at blue hour](docs/path.webp)](https://samg-coder.github.io/ProcThreeTree/?view=path&species=Great+Basin+Bristlecone+Pine)

[Open Path trace](https://samg-coder.github.io/ProcThreeTree/?view=path) and choose a skybox and ground in **Scene**. Try snow under a clear sky, sand at golden hour or earth at blue hour. The ground casts reflected light onto the trunk and leaves. Use a built-in sky or drop in an equirectangular panorama with **Load panorama**.

Path tracing opens at native viewport resolution with 128 samples per pixel and four bounces. Adjust **Indirect light** to see colour transfer, or **Leaf transmission** to control how much sunlight passes through foliage. The regular mesh preview has separate rim light and ground bounce sliders.

[Compare early leaf detail](docs/rendering.md#early-trace-detail). Orbit the tree, then hold still as the image refines. Click the sample counter to pause and use **Export → Viewport** to save a PNG. [Lighting and quality controls](docs/studio.md#path-tracing)

## 25 rocks, stones and formations

[Open the rock collection](https://samg-coder.github.io/ProcThreeTree/?collection=rocks) · [Try a rocky riverbank](https://samg-coder.github.io/ProcThreeTree/?collection=riverbank&view=forest&count=80&seed=734) · [Material controls and Three.js API](docs/rocks.md)

[![Twenty procedural rock presets rendered in Three.js](docs/rocks.webp)](docs/rocks.md)

[Compare the new rock surfaces](docs/rocks.md#surface-comparison). The original 20 rocks open at a fixed 4 m scale. Formations start framed to fit. Use the scale menu for smaller specimens or press **F** to frame one.

Choose a finish, cut fractures into the surface, adjust the mineral colours and inspect the normal and height maps. Each rock uses one visible mesh and one draw call. The original 20 stones use 588 triangles at the first Mobile level. Formations have individual mesh budgets.

## 896 plant presets

[Browse 16 ferns](https://samg-coder.github.io/ProcThreeTree/?collection=ferns) · [Inspect a frond](https://samg-coder.github.io/ProcThreeTree/?species=Autumn+Fern&focus=frond) · [Fern guide and photo references](docs/ferns.md)

[![Sixteen procedural ferns grouped by frond structure](docs/ferns.webp)](docs/ferns.md)

[Browse 32 crops](https://samg-coder.github.io/ProcThreeTree/?collection=crops) · [Filter by Edible](https://samg-coder.github.io/ProcThreeTree/?tags=edible) · [Crop guide and code](docs/crops.md)

[![Grains, pulses and oilseeds, fruiting crops, and leaf and root crops](docs/crops.webp)](docs/crops.md)

[Browse 100 field plants](https://samg-coder.github.io/ProcThreeTree/?collection=flora) · [Full list and botanical references](docs/field.md) · [Inspect a Wild Daffodil](https://samg-coder.github.io/ProcThreeTree/?species=Wild%20Daffodil&focus=flower)

[![Ten field collections, each with four trees, two shrubs, two grasses and two wildflowers](docs/field.webp)](docs/field.md)

Select **Field collections** to explore the Great Lakes, Himalayan slopes, Eastern Australia and seven other regions. For a narrower mix, [combine Eastern Australia and woodland](https://samg-coder.github.io/ProcThreeTree/?tags=eastern-australia,woodland).

[Browse 50 regional plants](https://samg-coder.github.io/ProcThreeTree/?collection=regions) · [Gallery and species list](docs/regions.md) · [Open a box–gum woodland](https://samg-coder.github.io/ProcThreeTree/?collection=boxGum&view=forest&count=80)

Select **Regional palettes** to load one of ten mixes. Each includes two trees, a shrub, a grass and a wildflower.

[Browse 24 landscape plants](https://samg-coder.github.io/ProcThreeTree/?collection=landscapes) · [Gallery and botanical references](docs/landscapes.md) · [Try an Australian dune scene](https://samg-coder.github.io/ProcThreeTree/?collection=duneMix&view=forest&count=80&seed=734)

Under **All categories → Landscape palettes**, choose prairie, heathland, dunes, savanna, montane woodland or floodplain. Each palette pairs a tree and shrub with a grass and a wildflower. Switch to **Forest** to scatter the filtered mix.

[Explore Understorey](https://samg-coder.github.io/ProcThreeTree/?collection=understorey) · [15 shrubs, grasses and wildflowers by region](docs/understorey.md)

[![English Bluebell, Crown Anemone, Desert Five-spot, Japanese Trout Lily and Red Hot Poker](docs/understorey-blooms.webp)](https://samg-coder.github.io/ProcThreeTree/?collection=understorey&kind=flower)

[Open the 15 woodland trees](https://samg-coder.github.io/ProcThreeTree/?collection=woodlands) · [Compare their crowns and foliage](docs/woodlands.md)

[Inspect a 3D iris](https://samg-coder.github.io/ProcThreeTree/?species=Yellow%20Flag%20Iris&focus=flower) · [View 17 close-ups and photo checks for 35 species](docs/flowers.md)

The editor opens all 58 wildflowers as full 3D patches with petals, leaves and stems. **Shape → Inspect bloom** moves the camera to one bloom. Distant levels use cards that share the material. The editor preserves more of the thin foliage as the plant gets smaller on screen.

[Explore the 25 habitat additions](https://samg-coder.github.io/ProcThreeTree/?collection=habitats&theme=dark) · [Gallery and quality review](docs/habitats.md)

The library contains **500 trees, 100 shrubs, 56 grasses, 58 wildflowers, 32 crops, 16 ferns and 134 additional botanical presets**. Filter by plant type, region, habitat and growth variant. Shrubs grow multiple stems. Grass and flowers use procedural cutouts on flat, crossed, star or hash layouts, from 2 to 8 triangles per clump.

[Browse shrubs](https://samg-coder.github.io/ProcThreeTree/?kind=shrub) · [Try crossed grass](https://samg-coder.github.io/ProcThreeTree/?kind=grass&variant=seeded&planes=cross) · [See peak bloom](https://samg-coder.github.io/ProcThreeTree/?kind=flower&variant=peak&planes=hash) · [Fly through a meadow](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=groundcover&count=1000&theme=dark) · [Gallery and reference guide](docs/plants.md)

[![A meadow of procedural grass and wildflowers in the editor](docs/meadow.webp)](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=groundcover&count=1000&theme=dark)

### Trees

Adjust **Leaf opacity** under **Shape → Foliage** or **Material → Foliage** on every tree. Pines start at 60%, all other trees at 100%. Try [Wollemi Pine](https://samg-coder.github.io/ProcThreeTree/?species=Wollemi%20Pine&focus=foliage) or [Japanese Umbrella Pine](https://samg-coder.github.io/ProcThreeTree/?species=Japanese%20Umbrella%20Pine&focus=foliage) to inspect their new shoots. [See the foliage and export settings](docs/spruce.md#foliage-opacity).

The 10 spruces and 44 true pines now follow their supporting branches. Spruces carry individual needles. Pines carry bundles along shoots that grow from buds near the branch tips. [Inspect Blue Spruce](https://samg-coder.github.io/ProcThreeTree/?species=Blue%20Spruce&focus=foliage), [inspect Scots Pine](https://samg-coder.github.io/ProcThreeTree/?species=Scots%20Pine&focus=foliage) or [compare the branches in WebGL and Godot](docs/spruce.md).

[![Procedural oak, spruce, acacia, ginkgo and palm foliage with cherry, magnolia, pōhutukawa, wattle and apple details](docs/shoots-highlights-preview.webp)](docs/shoots.md)

The flowering trees, [Apple Tree](https://samg-coder.github.io/ProcThreeTree/?species=Apple%20Tree) and Sweet Orange open with 3D blossoms or fruit throughout the crown. Use **Shape → Inspect foliage** on any of the 500 trees. Orbit a [spruce shoot](https://samg-coder.github.io/ProcThreeTree/?species=Blue%20Spruce&focus=foliage), open a [cherry blossom](https://samg-coder.github.io/ProcThreeTree/?species=Cherry%20Bloom&focus=bloom) or inspect an [apple](https://samg-coder.github.io/ProcThreeTree/?species=Apple%20Tree&focus=fruit). Turn off **Isolate selection** to see the branch. [Browse the first 105 foliage renders, 15 blooms, two fruits and reference notes](docs/shoots.md).

[Monterey Cypress](https://samg-coder.github.io/ProcThreeTree/?species=Monterey%20Cypress) has its own [coastal growth controls](docs/studio.md#monterey-cypress). Hold the seed constant and change exposure to compare upright growth with sweeping, wind-pruned limbs.

[![The fourteen new trees, from Great Basin Bristlecone Pine to Mexican Weeping Pine](docs/century.webp)](https://samg-coder.github.io/ProcThreeTree/?collection=century)

[Centenary collection](https://samg-coder.github.io/ProcThreeTree/?collection=century) · [Biome collection](https://samg-coder.github.io/ProcThreeTree/?collection=biomes) · [Full catalogue](docs/studio.md#species-library)

Build a high-elevation scene with [alpine trees](https://samg-coder.github.io/ProcThreeTree/?tags=alpine), fill an [orchard](https://samg-coder.github.io/ProcThreeTree/?tags=orchard) with apples and oranges or try the two opposing rows of paddle leaves on the [Traveller’s Tree](https://samg-coder.github.io/ProcThreeTree/?species=Traveller%E2%80%99s+Tree).

## Branch collars

[![Same oak fork before and after adding the procedural collar](docs/junction.webp)](https://samg-coder.github.io/ProcThreeTree/?view=join)

*Same English Oak and camera. The previous branch intersection is on the left. On the right, the wood flares out of the trunk and the grain turns into the limb.*

[Inspect the join](https://samg-coder.github.io/ProcThreeTree/?view=join) and orbit around the branch. The generator fits extra rings to the existing trunk triangles and blends normals and bark coordinates across the collar. The wood stays in a single draw call. This is a visual blend with overlapping surfaces, so it does not produce a watertight mesh.

## Levels of detail

[![LOD panel showing the triangle counts and screen-height switches for an English Oak](docs/lods.webp)](https://samg-coder.github.io/ProcThreeTree/?view=lod)

[Try the Mobile preset](https://samg-coder.github.io/ProcThreeTree/?view=lod&profile=mobile&theme=dark). **Game** and **Mobile** reduce the first mesh as well as the distant levels. On the default English Oak, the base mesh goes from 216,196 triangles at full detail to 39,006 for Game or 11,488 for Mobile. Counts vary by species and recipe.

[Open the LOD panel](https://samg-coder.github.io/ProcThreeTree/?view=lod) to generate one to six meshes from the same tree. Choose **Auto balance** or set each switch as a percentage of viewport height. Preview individual levels or use **Follow camera** and zoom out. Finish with the last mesh or one of [seven impostor methods](docs/impostors.md).

[Editor controls and export formats](docs/studio.md#preview-and-export) · [Runtime example](docs/rendering.md#screen-size-lods)

## Procedural bark

[![Previous and current English Oak bark rendered under the same side light](docs/bark-comparison.webp)](https://samg-coder.github.io/ProcThreeTree/?view=bark)

*English Oak under the same side light, with the previous bark on the left and the current bark on the right.*

[Inspect bark up close](https://samg-coder.github.io/ProcThreeTree/?view=bark) and move the sun across the trunk. The grain bends around old branch scars, chipped ridges catch the light and lichen grows in patches. Every detail comes from the seed and material controls. Increase bark resolution independently of the foliage and export the height map for use in another renderer.

## From specimen to asset

Try **River Red Gum** with the **Windswept** growth form, or switch an **English Oak** to **Old growth**. Keep the seed fixed while adjusting the shape. In **Material**, [compare the 25 bark finishes](docs/studio.md#inspect-bark-and-foliage) and adjust bark scale, weathering, relief or leaf veins. All surfaces are procedural, with no scanned assets.

![Close-up views of generated English Oak bark and foliage](docs/detail.webp)

| What you need | Editor action | Output |
| --- | --- | --- |
| An editable tree | **Save** | JSON recipe with seed and parameters |
| A static model | **Export → Wavefront mesh**, **Model + materials** or another model format | OBJ, OBJ + MTL ZIP, GLB, glTF, FBX, USDZ, PLY or STL |
| [Unity, Unreal or Godot](docs/engines.md) | **Export → Engine plugins** | Mesh LODs, PBR maps, wind and optional collision in a `.treegen` file |
| [Unreal Nanite](docs/engines.md#unreal) | **Export → Unreal Nanite** | Full source for the Unreal plugin to build a Nanite Static Mesh |
| [Blender and BlenderCLI](docs/engines.md#blender) | **Engine plugins** or **BlenderCLI** | Editable meshes and packed materials via `.treegen` or `.ptt` |
| [A skinned model](docs/skinning.md) | **Export → Skeletal mesh** | GLB or embedded glTF with bones, weights and an optional wind loop |
| [A Roblox model](docs/exports.md#roblox-studio) | [**Export → Roblox Studio**](https://samg-coder.github.io/ProcThreeTree/?view=roblox&species=English+Oak) | Textured GLB in studs or editable RBXMX blocks |
| A complete LOD set | **Export → LOD bundle** | Mesh files, thresholds, recipe and optional impostor atlas |
| Textures for another renderer | **Export → PBR textures** | Seven PNGs including bark height, plus the recipe |
| Trees for a distant forest | **Export → Impostor atlas** | Colour and surface data, previews and metadata |
| A rendered image | **Export → Viewport** | Transparent mesh PNG or path-traced scene PNG |

For the complete 3D specimen, select **Close-up · 3D** and export GLB. [Compare the source mesh with the reloaded GLB, glTF and OBJ files](docs/exports.md).

## Add a tree to Three.js

Install the [2.6.1 library archive](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.6.1/threejs-tree-gen-2.6.1.tgz) alongside Three.js r187.

```sh
npm install three@0.187.0 https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.6.1/threejs-tree-gen-2.6.1.tgz
```

In an existing, lit Three.js scene, pass a recipe object or the JSON saved by the editor.

```js
import { ThreeJSTreeGen } from 'threejs-tree-gen'

const tree = new ThreeJSTreeGen({
  species: 'English Oak',
  seed: 334,
  height: 10,
  detail: 'balanced',
  resolution: 512
})

scene.add(tree)
```

Call `tree.updateWind(elapsedSeconds, 0.5)` in your animation loop for wind. When removing a tree permanently, call `scene.remove(tree)` and `tree.dispose()`.

## Render a forest

![Full mesh, depth-blended impostor and one batch of 100 trees](docs/comparison.webp)

*Left to right — the original mesh, its depth-blended impostor and 100 instances using nearest-view sampling.*

A 5 × 5 bake at 192 pixels per view stores **25 views in 7.03 MiB** of shared GPU textures. The shader uses colour, coverage, normals, depth and roughness to respond to the camera and lighting. Thin leaves and hidden branches can disappear at some angles, so keep the mesh for close views.

[Set up distance switching, load exported atlases and instance a forest →](docs/rendering.md)

## Run locally

Use Node.js 22.12+ or 24 and a browser with WebGL2.

```sh
git clone https://github.com/SamG-Coder/ProcThreeTree.git
cd ProcThreeTree
npm ci
npm run dev
```

Open the local URL printed by Vite. The editable entry point is `editor/index.html`. The root `index.html` is a generated [Pages fallback](docs/rendering.md#branch-publishing-fallback). Run `npm run build` for the static site in `dist/` and the standalone `dist/TreeGen.html`.

The [GitHub Actions workflow](.github/workflows/pages.yml) tests pull requests and publishes successful builds of `main` to [GitHub Pages](https://samg-coder.github.io/ProcThreeTree/). See [testing and deployment](docs/rendering.md#testing-and-deployment) for the browser checks and publishing setup.

## Licence

TreeGen Studio and ThreeJSTreeGen are available under the [MIT License](LICENSE). Bundled dependencies retain their own licences and notices. See the [data credits and licences](src/studies/NOTICE.md) for the field reference tables.
