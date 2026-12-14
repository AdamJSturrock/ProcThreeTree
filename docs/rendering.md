# ThreeJSTreeGen integration

[Overview](../README.md) · [Editor guide](studio.md) · [Module source](../src/index.js)

## Skeletal meshes

[Generate a skeleton, load a skinned GLB and push individual branches](skinning.md). The Three.js WebGL2 batch shares geometry and skins each instance on the GPU. Pass an instance index and world-space contact point from your game to bend one plant.

## Bark and leaf recipes

```js
import { createTree, options, rules, foliageProfile } from 'threejs-tree-gen'

const recipe = rules({
  species: 'Manna Gum', barkType: 'ribbon', barkTransition: 0.3,
  peelAmount: 0.7, peelLift: 1.1, roughness: 0.88,
  leafSource: 'Japanese Maple', leafLobes: 7, lobeDepth: 0.78,
  arrangement: 'opposite', leafRoughness: 0.46, organ: 'none'
})
const tree = createTree(recipe)
console.log(options.barkType, options.leafSource, foliageProfile(recipe))
```

Build a fresh recipe from the species and source when changing donors. Explicit blade parameters override the source. A null dimension such as `leafLobes` inherits its profile value. The inspector resets blade overrides when you pick a new source. See [the control ranges and options](../src/designer.js).

For trees and shrubs, `roughness` controls bark and `leafRoughness` controls leaves. Full 2.4 recipes without a leaf setting inherit the previous roughness mapping. The live foliage shader applies `underside`, `undersideMix` and `transmission`. Recreate these effects in your target shader if you need them after export.

## Simulate growth

Pass an optional `growth` object to `createTree`, `createTreeByTag` or `createForest`. [Tree growth](growth.md#threejs) covers the input ranges, annual history and the difference between the saved recipe and evaluated dimensions.

## Choose trees by tag

```js
import {
  createSpeciesPicker, createTreeByTag, findSpecies, speciesCatalog, speciesTags, tagGroups
} from 'threejs-tree-gen'

const query = {
  tags: ['north-america', 'conifer'],
  anyTags: ['mountain', 'coastal', 'boreal'],
  excludeTags: ['wetland'],
  sort: 'height-desc'
}

const candidates = findSpecies(query)
console.table(candidates.map(({ name, height }) => ({ name, height })))
const pick = createSpeciesPicker(query, 712)
const recipes = Array.from({ length: 12 }, pick)
const tree = createTreeByTag(['europe', 'conifer'], { seed: 123, resolution: 512 })
scene.add(tree)
```

| Export | Use |
| --- | --- |
| `assetCatalog`, `findAssets(query)` | All 1,441 presets, including ISO timestamps `createdAt` and `updatedAt`. Sort by `created`, `created-desc`, `updated` or `updated-desc`. |
| `sceneryCatalog` | 54 scenery records, including wood, fungi, landscaping, lichens, shoreline and reef models. Use `findAssets` to include these in searches. |
| `rockCatalog`, `findRocks(query)`, `createRock(input)` | [Rock metadata, filters and generation](rocks.md). |
| `speciesCatalog` | All 1,362 plant records with name, botanical name, kind, isTree, variants, type, regions, habitats, traits, preset height in metres, leaf shape, bark type and tags. |
| `madagascarCollections` | [Native baobabs and plants with native records only in Madagascar](madagascar.md#range-data). |
| `brazilBiomes`, `brazilSource(botanicalName)` | [Six overlapping Brazil biome filters and national flora records](brazil.md). |
| `countryCatalog`, `nativeCountries(botanicalName)`, `countrySource(botanicalName)` | [Country targets, all plants, native subset and Kew links](countries.md). |
| `speciesTags`, `tagGroups` | All available tag strings and their groups for a custom selector. |
| `findSpecies(query)` | Filter and sort metadata without generating any geometry or maps. A single string or an array is shorthand for required tags. |
| `createTreeByTag(query, options)` | Build one tree. The seed selects a species and sets the tree seed. The default selection seed is zero. |
| `createSpeciesPicker(query, seed)` | Filter once, then draw a uniformly random matching species and specimen seed per call. Pass the returned `{ species, seed }` directly to `createTree`. |

Use `findSpecies({ kind: 'fern' })` for [ferns](ferns.md) or combine the kind with regional and habitat tags.

Use [crop filters](crops.md) to restrict a selection to `kind: 'crop'` or use `findSpecies('edible')` across plant types.

All `tags` must match. At least one of `anyTags` must match when supplied. Any match in `excludeTags` removes a candidate. Tag matching ignores case and treats spaces and underscores like hyphens. Use `search` for partial common names, botanical names or tags. Searches ignore accents and apostrophes. Sort with `default`, `name`, `name-desc`, `height`, `height-desc`, `kind` or `type`. Height is the recipe value before growth and foliage. Region and habitat labels are curated for scene building.

An empty query matches all species. An empty result gives `[]` from `findSpecies` and a `RangeError` from either generator. The same ordered candidates and forest seed produce the same sequence. Save the recipes to preserve a stand when the catalogue changes. Use `kind` to select trees, shrubs, grass or flowers. A `variant` query filters compatible records and adds the matching growth form to generated recipes. [See the plant guide](plants.md). Your scene controls their positions, spacing and relative abundance.

For automatic placement, [generate a forest from tags](forest.md) and use the instanced group or its meshlet buffers. For a large forest, generate a small pool of variants. Bake one atlas per variant and reuse it across [many instance transforms](#rendering-many-trees). Creating a unique mesh and texture set for every tree can exhaust GPU memory.

## Mesh and distance switching

Use a Y-up scene and a Three.js WebGLRenderer with standard depth. Only the editor depends on the UI and worker code. The module imports Three.js directly.

```sh
npm install three@0.187.0 github:SamG-Coder/ProcThreeTree
```

```js
import * as THREE from 'three'
import { ThreeJSTreeGen, bakeImpostor, createTreeLOD } from 'threejs-tree-gen'

// Use an existing THREE.WebGLRenderer and scene with standard depth.
const sun = new THREE.DirectionalLight(0xfff1d1, 3.28)
sun.position.set(-6, 10, 5)
scene.add(sun, new THREE.HemisphereLight(0xe3efff, 0xffdec2, 1.52))

const tree = new ThreeJSTreeGen({
  species: 'English Oak', seed: 334, height: 10, habit: 'natural', detail: 'balanced',
  leaf: '#71963a', tips: '#bdd74e', bark: '#84634b'
})
const atlas = bakeImpostor(renderer, tree, { grid: 5, tile: 192 })
const lod = createTreeLOD(tree, atlas, 60, { castShadow: true })
scene.add(lod)
// Animate the mesh in your render loop with tree.updateWind(elapsedSeconds, 0.5).
// Call this after the last frame that uses this tree and atlas.
function removeTree() {
  scene.remove(lod)
  lod.levels[1].object.dispose()
  tree.dispose()
  atlas.dispose()
}
```

`createTree(recipe)` returns the same group. `rules(input)` resolves defaults, clamps numeric parameters to `limits` and validates colours. `grow(recipe)` returns indexed wood and foliage geometries without materials. `generateMaps(recipe, 'bark' | 'leaf')` returns albedo, normal and ORM DataTextures. Dispose manually when using those lower-level functions. `tree.rebuildGeometry({ spread: 0.56 })` reuses materials and requires a new atlas. Create a new tree for seed or material changes.

## Screen-size LODs

Use the settings from an editor recipe or pass them directly. The original two-level `createTreeLOD` API above still uses distance.

```js
import { createTree, bakeImpostorAsync, createTreeLODChain } from 'threejs-tree-gen'

const tree = createTree(recipe)
const settings = recipe.lod ?? {
  count: 3, system: 'depth', grid: 5, tile: 192,
  thresholds: [55, 18, 6], hysteresis: 8
}
const atlas = settings.system === 'none'
  ? null
  : await bakeImpostorAsync(renderer, tree, settings)
const chain = createTreeLODChain(tree, atlas, settings)
scene.add(chain)

// After moving the camera and before rendering each frame
chain.update(camera)
renderer.render(scene, camera)

// When removing the tree
function release() {
  scene.remove(chain)
  chain.dispose()
  tree.dispose()
  atlas?.dispose()
}
```

Pass an untransformed source tree. Move, rotate and uniformly scale the chain. The default profile uses the original tree as LOD 0. Set `profile: 'game'` or `profile: 'mobile'` to generate a reduced base mesh. The latter removes fine shoots and reduces the cross-section of branches. Use `planTreeLODs` to check actual counts before generating the chain. The reduced meshes share its materials and wind uniforms. Rebuild the chain after changing geometry. Disposing the chain releases its generated meshes and impostor, leaving the source tree and shared atlas to the caller.

- `planTreeLODs(tree, settings)` counts triangles and leaves before allocating reduced geometry. `count` selects 1–6 meshes. Leave out `thresholds` for Auto balance. Manual percentages must descend by at least one percentage point per transition, including the optional impostor. `hysteresis` is a relative percentage from 0 to 30.
- `createMeshLOD(tree, factor)` samples the original ring and blade grids. It keeps the endpoints and texture seams, thins the canopy deterministically and enlarges retained cards. The detail factor is between 0 and 1 and does not directly specify triangle ratio. Dispose the result when done.
- `chain.showLevel(index)` selects a fixed level until the next update. `chain.currentLevel` gives the active index. The selection uses the projected reference height at the centre of the bounds, supporting perspective and orthographic cameras.
- To use a ZIP in another loader, read `lod.json` and load the mesh files listed in `levels`. The files are separate assets, with no embedded engine-specific switching logic. Call `selectTreeLOD(manifest, heightPercent, previousIndex)` for the same switching behaviour. For the final atlas use `loadAtlas` below. GLB and glTF embed textures per mesh. OBJ levels refer to shared external files.

### Impostor options

[See the advanced controls, example recipes, map packing and trade-offs](impostors.md).

| `system` | Capture and sampling | Suitable camera |
| --- | --- | --- |
| `depth` | Hemisphere, three-view depth reprojection | Orbit and elevated views |
| `sphere` | Full octahedron with both hemispheres | Flying and below-canopy views |
| `latitude` | Rows of elevation angles from pole to pole | Regular azimuth steps |
| `ringBlend` | Two adjacent azimuths with wraparound | Smooth ground-level orbits |
| `nearest` | Same hemisphere, one closest tile | Distant scenes |
| `ring` | Evenly spaced azimuths around the horizon, one closest tile | Ground level |
| `billboard` | One frontal tile, camera-facing plane with relit normals | Distant background |
| `none` | No atlas, meshes only | Any |

Pass the same system to the bake and the chain. A billboard forces a 1 × 1 atlas. At 192 pixels per tile it needs 288 KiB for its two textures. A ring uses all grid² tiles at a single elevation. Older atlas metadata without a system loads as `depth`.

## Bark at close range

```js
const oak = createTree({
  species: 'English Oak', detail: 'closeup',
  resolution: 512, barkResolution: 1024,
  barkScale: 1, ridges: 1.2, weathering: 0.62, scars: 0.45, lichen: 0.3
})
```

Use `barkResolution: 0` to follow `resolution`. The bark ORM texture stores occlusion, roughness and metallic in RGB. Its alpha channel holds linear 8-bit height, from low (0) to high (255). This reuses the same six GPU textures for the tree. The PBR ZIP separates height into an opaque grayscale PNG and writes opaque ORM files. Height is relative to the surface. Set the displacement scale in the receiving renderer.

The WebGL2 bark material traces up to 13 height samples per close pixel for parallax occlusion and up to five more toward the first directional light for self-shadowing. The effect fades as each pixel covers more of the texture. The surface still uses its normal map and baked cavity occlusion at distance. Only mesh displacement changes the silhouette. The repeated pattern can be visible on large trunks.

[Inspect a fork](https://samg-coder.github.io/ProcThreeTree/?view=join). Eligible primary branches use five extra rings at the socket. For each side the generator samples the corresponding trunk triangle and fits a cubic curve out to the first clear branch ring. The shader blends trunk and limb coordinates across this strip for colour, packed material channels and normal detail. No extra texture set or draw call is needed. Near-parallel forks, very thin limbs and stems with insufficient clearance keep the ordinary overlapping tubes.

GLB exports retain mesh relief and standard PBR materials. The impostor bake captures mesh depth and mapped normals. Neither format runs the close-range height trace.

## Keeping edits responsive

The editor runs geometry, bark and foliage generation in separate inline workers with transferable buffers. Each worker keeps one active build and one replaceable pending request. Only the latest revision can update the preview. Material programs, unchanged geometry and unaffected textures are reused. If the browser blocks workers the editor falls back to synchronous computation. The footer measures build time through scene update, excluding final GPU drawing.

The editor batches impostor captures across frames. Use `await bakeImpostorAsync(renderer, tree, { viewsPerFrame: 2, signal, onProgress })` in a browser to do the same. Pass an AbortSignal to cancel and a callback receiving completed and total view counts for progress. Keep the source mesh and maps alive until the promise settles. The original synchronous `bakeImpostor` remains available.

Recipes from 0.1 still load, but the updated rules produce different trees for old seeds. Keep original GLBs or atlases if an exact silhouette matters.

## Rendering many trees

Bake on a loading screen or export in the editor. To skip mesh generation at runtime, extract the impostor ZIP into a served directory. Cache the result by recipe and bake settings. Each instance needs a 64-byte transform on the GPU in addition to shared geometry, textures and driver overhead.

```js
import * as THREE from 'three'
import { loadAtlas, createImpostor } from 'threejs-tree-gen'

async function bytes(path) {
  const response = await fetch(path)
  if (!response.ok) throw Error(path)
  return new Uint8Array(await response.arrayBuffer())
}
const atlas = loadAtlas(
  await (await fetch('/oak/atlas.json')).json(),
  await bytes('/oak/colour.rgba'),
  await bytes('/oak/surface.rgba')
)
const matrices = Array.from({ length: 100 }, (_, i) =>
  new THREE.Matrix4().makeRotationY(i * 2.4)
    .setPosition((i % 10) * 10, 0, Math.floor(i / 10) * 10)
)
const group = createImpostor(atlas, { matrices, fast: false })
scene.add(group)
// Remove and dispose group when done. Dispose atlas after its last user.
```

Use uniform positive scale, rotation and translation. Split large forests into spatial batches for frustum culling. The LOD helper switches a single tree with 10% hysteresis. For an instanced forest, the host chooses which transforms belong in each distance band.

## Bake and runtime

The design draws on [SmartImposter](https://github.com/SamG-Coder/SmartImposter). The bake rasterises the exact procedural mesh with its UVs, vertex colours, normals, roughness and leaf cutouts into a hemi-octahedral grid by default. It reuses one temporary tile with 2×2 supersampling by default. A resolve pass stores two coverage-weighted RGBA8 textures with no persistent depth attachment or mip chain.

| Texture | R | G | B | A |
| --- | --- | --- | --- | --- |
| Colour | Square-root linear red | Square-root linear green | Square-root linear blue | Coverage |
| Surface | Oct normal X | Oct normal Y | Orthographic depth | Roughness |

Colour includes an approximation of canopy occlusion. The three colour channels and all four surface channels are premultiplied by coverage. Raw files start at the lower-left pixel. Files ending in `-preview.png` are inspection previews. Optional separate PNGs contain decoded channel data. Use the raw bytes for loading. In the separate PBR ZIP, ORM packs ambient occlusion, roughness and metallic in RGB.

The default shader blends three angular neighbours, estimates the hit in each capture plane, reprojects along the viewing ray and writes corrected fragment depth. Ambient, hemisphere and directional lights are evaluated at runtime. Optional directional shadow casting uses the same coverage and depth. The nearest mode uses one view and two atlas fetches, skipping the correction and blend. It trades smoother rotation for lower fragment cost.

| Grid | Tile | Views | Shared GPU textures |
| --- | ---: | ---: | ---: |
| 3 × 3 | 96 | 9 | 0.63 MiB |
| 5 × 5 | 128 | 25 | 3.13 MiB |
| 5 × 5 | 192 | 25 | 7.03 MiB |
| 7 × 7 | 256 | 49 | 24.50 MiB |

Persistent atlas bytes are `8 * (grid * tile) ** 2`. This excludes the source tree, CPU data, scratch tile, shadow map and driver allocations. The default bake limit is 128 MiB. Configure `maxBytes` for smaller devices. The full tree can be disposed after baking for distant-only use.

## Interactive generation

The editor reuses worker output for recently replaced geometry and material maps. The cache holds up to 48 MiB of packed arrays, reduced to 16 MiB for coarse pointers and devices reporting at most 4 GiB of memory. This limit excludes active resources and in-flight jobs. Replaced GPU resources are disposed immediately. A first visit or an evicted part still requires generation.

## Progressive path tracing

The [editor preview](https://samg-coder.github.io/ProcThreeTree/?view=path) uses the existing WebGL2 context. An inline worker partitions indexed wood and foliage triangles into a bounding volume hierarchy (BVH). Each node stores its bounds and a forward escape address. The fragment shader skips entire subtrees on misses and tests the leaf alpha mask on both camera and shadow rays. Geometry edits rebuild the hierarchy. Lighting, camera and texture edits reuse it.

The first camera ray goes through the pixel centre. Subsequent samples use a low-discrepancy sequence with a per-pixel shift. The renderer connects hits to the finite sun, traces diffuse and GGX glossy bounces, and samples the procedural sky or imported environment on misses. Ground reflectance and surface colours affect the returning light. The indirect gain applies once per path.

Thin foliage splits light between reflection, backlighting and forward transmission. Shadow rays multiply coloured transmission through covered leaf texels until a solid blocker or negligible throughput. This is an approximation for thin surfaces. The tracer omits volumetric scattering and the raster bark parallax effect.

The renderer accumulates linear colour and the sample count in an RGBA16F target, submitting strips of pixels between GPU fences. A separate display pass handles exposure, highlight rolloff and optional filtering. The default balanced oak uses about 23 MiB of packed tracing buffers, plus the source geometry, textures, worker memory and accumulation target. The editor limits a trace to 1.5 million triangles and 2 million vertices, subject to the GPU texture size. The regular mesh and impostor views release the tracing buffers.

### Early trace detail

![Matching crops of the same oak after two samples per pixel, old settings on the left and native rendering on the right](trace-detail.webp)

Both images are 1:1 crops from a 960 × 640 viewport after two samples per pixel. The left side uses the 1.3.1 defaults with a 768 px cap. The right side uses 1.4.0 at native resolution. The lighter filter preserves small leaf edges and leaves more visible noise while the image converges. Native rendering also increases the number of rays per pass on larger displays.

## Tree collision

```js
import { createTree, createTreeColliders } from 'threejs-tree-gen'

const tree = createTree({ species: 'English Oak', seed: 42 })
const collision = createTreeColliders(tree, 'branches')
```

Call this on the original tree before reducing the mesh. The default mode, `trunk`, follows the trunk with up to six capsules. `branches` also samples up to eight primary limbs with up to two capsules each. `none` and non-tree species return `null`. Keep this single set of shapes when the LOD changes.

The version 1 object has `mode`, `units` (metres), `space` (local), `up` (Y) and `capsules`. Each capsule has a `part` (trunk or branch), `radius`, and two XYZ arrays, `start` and `end`, at the hemisphere centres. Use their midpoint for the body position, their difference for the axis and half their separation for the cylindrical half-height. Apply the tree transform and uniform scale once. These are approximate blockers. Check the fit for unusual trees and custom scales.

GLB and glTF store the data in the root node's `extras.treegenCollision` field. Three.js GLTFLoader exposes that field in node.userData. OBJ and LOD archives include `collision.json` when enabled. The LOD manifest gives its filename under `collision`. Physics integration is up to the application.

## Testing and deployment

![Mesh, depth-blended impostor and 100 instanced trees](comparison.webp)

Use Chromium on PATH or set the `CHROME` environment variable to its executable. Browser tests use a temporary profile with SwiftShader and write images to `dist/test/`.

| Command | Coverage |
| --- | --- |
| `npm run library:stats` | Refresh preset geometry counts after changing a generator or species. CI checks the committed index with `-- --check`. |
| `npm test` | Deterministic geometry, materials, atlas allocation and worker behaviour |
| `ENTRY=test/bark-light.js npm run test:gpu` | Render the same oak under three light directions and check the response |
| `npm run test:gpu` | PBR channel export, mesh and impostor comparison, depth, lighting, LOD, instancing, seven atlas methods and bundle round trips |
| `npm run build` then `npm run test:trace` | WebGL2 path tracing, sky and ground changes, HDR import, pause, PNG and species switching |
| `npm run build` then `npm run test:editor` | Desktop workspace, mobile drawers, library sorting, rapid edits, exports and impostor baking |
| `npm run build` then `npm run test:sprites` | Desktop and mobile sprite previews, RPG Maker sheets, wind loops, lighting maps, directional strips and frame sequences |
| `npm run build` then `npm run test:forest` | Forest filters, model reuse, meshlet ZIP, recipe loading, theme and Mobile preview |
| `npm run build` then `npm run test:exports` | Round-trip mesh exports and whole-plant geometry. Run `test:formats` or one of `test:models-1`, `test:models-2` and `test:models-3` to repeat a single browser job. |
| `npm run build` then `npm run test:bridge` | Four local editor channels, Studio downloads and binary transfers |
| `npm run build` then `npm run guide:shots` | Capture the current Shape, LOD and Export screens with Chrome in `docs/screens` |
| `npm run build` then `npm run release:pack` | Package smoke test, plugin kits, sample oak, offline guide and SHA-256 checksums in `dist/site/` |
| `npm run test:guide` after packaging | Check the published guide layout, navigation, images, comparisons and API examples in Chromium |

For GitHub Pages, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The [workflow](../.github/workflows/pages.yml) runs the unit and editor checks on pull requests and pushes to `main`. The workflow publishes a successful build on `main`. To redeploy, select **Actions → TreeGen Studio → Run workflow** on `main`. The site includes a self-contained editor, offline ZIP, module archive and checksums. After deployment the workflow downloads the public files and checks their SHA-256 hashes against the build. Browser test images stay out of the deployment.

For a release, update the package version, lockfile, README links and release notes in `CHANGELOG.md`. Refresh the fallback with `npm run build:pages`. A push to main with the exact commit subject `Release vX.Y.Z` matching the package version creates a GitHub release after the public files pass verification. Regular pushes and manual deployments only update Pages.

### Branch publishing fallback

The development entry point is `editor/index.html`. Use `npm run dev` for local edits. The root `index.html` is a generated, self-contained snapshot. It lets Pages serve a working editor even if the repository is configured to publish directly from the root of `main` while the workflow runs. Run `npm run build:pages` to refresh the snapshot for a release. The Pages workflow always publishes its fresh build. Choosing **GitHub Actions** as the only source prevents competing deployments and keeps the offline ZIP available through updates.

## Rendering limits

The default oak has 38,277 leaf cards and 216,196 triangles. At four nominal tree heights in a 256² framebuffer, five views gave silhouette intersection-over-union of 0.750–0.903 and mean absolute RGB differences of 13.0–19.2 on the 0–255 scale over overlapping pixels. The fixture also checks an intersecting plane, sun changes, atlas reload, LOD transitions and one 200-triangle draw for 100 instances. These are correctness checks on one specimen. Hardware timing and quality comparisons with SmartImposter remain unmeasured.

- Target WebGLRenderer with standard depth, a Y-up scene and a camera matching the selected capture layout. Use `sphere` or `latitude` below the horizon. WebGPU, reverse/log depth, point-light shadows and receiving scene shadows on the impostor are unsupported.
- All surfaces are procedural approximations. No scanned assets are included. The fitted collars overlap the trunk and are not watertight unions. Leaf clusters and simplified lighting can look different at close range. Wind is a mesh preview and the atlas captures the rest pose.
- Each view stores one depth layer. Hidden surfaces, glancing angles and thin leaves can soften, pop or reveal holes. Keep the mesh near the camera. No hardware ray tracing, reconstruction or BC texture compression is required.
- The library constructor and the synchronous baking API run on the calling thread. Cache repeated variants. Large atlas readbacks and GLB/ZIP exports can still stall the editor.
