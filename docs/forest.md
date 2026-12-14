# Forests from tags

[Open a boreal forest](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&seed=734&theme=dark) · [TreeGen Studio](../README.md) · [Species queries](rendering.md#choose-trees-by-tag)

![A winding trail through birch, spruce and pine in TreeGen Studio](forest-studio.webp)

## Tree age and site

[Try a young boreal forest](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&age=18). **Tree growth** applies a shared age and site to the tree models. Mixed stands retain their original shrubs, grasses and flowers. The [growth guide](growth.md) covers the settings and how to use them in `createForest` and `planForest`.

## Camera controls

[Fly above the canopy](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&count=10000&theme=dark) · [Start on the trail](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&count=10000&start=trail&theme=dark) · [Orbit the whole forest](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&count=10000&start=overview&camera=orbit)

**Fly** is the default. Drag to look around. Use **WASD** to move, **Q** to descend and **E** to climb. Scroll to travel along the view direction. Pick a speed from 3 to 100 m/s and hold **Shift** for a 4× boost. On touchscreens use the left stick to move and drag the view to steer. The camera stays above terrain but passes through branches.

Choose **Orbit** for rotation, panning and zoom around a target. Switch modes in the viewport or toggle the panels with **H** while keeping the current view. **F** returns to the selected starting view.

## In the editor

[Open a rocky riverbank](https://samg-coder.github.io/ProcThreeTree/?view=forest&collection=riverbank&seed=734&count=80) to scatter conglomerate boulders among willows, shrubs and grass. **Asset limit** controls how many different presets can appear. Choose **Rocks** in the type filter to generate a rock field.

If a query matches trees as well as smaller plants, the generator picks a tree first and favours species with similar tags. Use the **Groundcover** tag to limit the pool to grasses and flowers.

1. Choose **Forest**. Filter the library with tags, search, type, collections or favourites. The check marks show the species in use. Selecting a card opens that individual species in the tree editor.
2. Use **Grouping** to concentrate relatives in groves. **Variation** controls differences in stature, crown width, foliage colour and orientation. **Variants each** changes how many distinct tree meshes a species can use.
3. Select **Similar** to vary individual trees while keeping the terrain, clearings and species groups. Seeds 700–799 belong to one family. **New layout** advances to another family.
4. Choose **Canopy**, **Trail** or **Overview** to frame the scene. The **Geometry** selector changes the shared models for the whole stand. Set **Instances** by typing an exact count from 1 to 100,000 or use the preset buttons. The editor supports six species and three variants per species.
5. **Save** stores a compact JSON recipe with the eligible species. **Open** restores the recipe. Changing the library filters replaces the saved pool. **Export → Forest scene** saves a textured GLB. **Forest meshlets** downloads geometry, textures and transforms for the trees. **Viewport** saves the rendered view.

[Try 1,000 groundcover plants](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=groundcover&count=1000&theme=dark). Use **Ground cards** to change how grass and flowers are rendered. Grass and flowers use instanced cards and skip the distant atlas bake even when mixed with trees. **Variants each** sets the number of shared seeds per species. The growth variant filter selects a form such as dry grass or peak bloom.

The GLB contains the full stand at the selected geometry quality, including trees drawn as impostors in the preview. It uses `EXT_mesh_gpu_instancing`, so use a viewer that supports this extension. Importers that ignore the custom `_COLOR_0` attribute may show less colour variation between instances.

The central terrain is a separate **Ground** mesh. It retains the hills, tiled surface maps and contact shading, with the trail approximated in vertex colours. Remove it if your scene already has terrain. The camera-following grass, lighting, fog and wind stay in the preview. Grass, wildflowers, crops and ferns chosen from the library appear in both exports.

The meshlet archive includes the site parameters and each tree's ground height. The selected quality controls the source geometry and meshlet export. For over 240 trees the editor automatically switches distant trees to instanced impostors. Try [10,000 trees](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&count=10000) or [100,000 trees](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&count=100000). Larger scenes need more memory to open and export.

## In Three.js

```js
import { createForest, getForestBuffers, forestHeight } from 'threejs-tree-gen'

const forest = createForest(
  { tags: ['europe', 'conifer'], excludeTags: ['wetland'] },
  { seed: 734, count: 160, speciesLimit: 4, variants: 2, grouping: 0.85 }
)
scene.add(forest)
const groundAt = (x, z) => forestHeight(forest.plan.site, x, z)
const buffers = getForestBuffers(forest)
console.log(forest.stats, groundAt(0, 0), buffers.batches.length)

// Optional, before each frame
forest.updateWind(elapsedSeconds, 0.4)

// When leaving this scene
scene.remove(forest)
forest.dispose()
```

Use a lit, Y-up scene in metres. Pass a tag string, an array of required tags or a [species query](rendering.md#choose-trees-by-tag). Unknown or conflicting requirements throw a RangeError. The generator favours shared regions and habitats within the matching set. These are artistic placement rules.

| Option | Default | Range or meaning |
| --- | --- | --- |
| seed | 734 | Integer 0–999999. Each block of 100 shares a layout. |
| count | 96 | 1–100,000 placements |
| speciesLimit | 4 | 1–1,441 assets, capped by matches and count |
| species | All matches | Optional array of allowed species names |
| epiphytes | Off | [Attach plants to branches](ecuador.md#javascript) on each shared tree model |
| variant | Species default | Use a compatible [growth variant](plants.md) |
| planes | Species default | Ground cards use flat, cross, star or hash layouts |
| variants | 2 | 1–8 shared models per species |
| spacing | 1 | 0.6–2 times typical spacing derived from growth parameters |
| grouping | 0.8 | 0–1, from mixed placement to local groups |
| variation | 0.7 | 0–1, individual size and colour variation |
| relief | 0.42 | 0–1. Use 0 for flat ground. |
| trail | true | Reserve a winding opening through the stand |
| detail | 0.12 | Geometry factor above 0 and up to 1. Use 1 for the full source geometry. |
| resolution | 256 | Procedural texture size in pixels per side |
| meshlets | true | false to skip, or an object with maxVertices and maxTriangles |

### Large stands in WebGL2

Pass a standard Three.js WebGLRenderer to get the same distance switching as the editor. For stands with woody plants and more than 240 instances, each shared woody model gets a 5 × 5 atlas of 128 px views with colour, normals and depth. The renderer draws a two-triangle impostor per distant tree and promotes up to 80 nearby trees to the selected mesh quality. Each instance transforms the camera into its own local coordinates. Larger impostors blend up to three depth-corrected views. Small, distant trees sample the closest capture. Turning or zooming the camera updates the visible mesh selection using the transformed crown bounds. A 15% margin limits repeated switching. The shadow pass continues to use the impostors. Transitions use a hard switch and can be visible.

```js
const grove = createForest('boreal', { count: 10000, seed: 734, renderer })
scene.add(grove)

function renderFrame() {
  grove.updateLOD?.(camera)
  renderer.render(scene, camera)
}
```

Without a renderer the library produces regular instanced meshes, which can be expensive to draw at large counts. The meshlet ZIP and `getForestBuffers` keep every placement irrespective of camera position. Impostor atlases used for the forest preview are generated at runtime and excluded from that ZIP.

Generation in the module is synchronous. For large scenes start with a small number of variants and use a worker for model generation. The editor transfers typed arrays from a worker and reuses models as the layout changes. The number of unique variants and the texture size dominate memory use.

### Custom terrain and shared assets

`planForest(query, options)` returns plain data. Its `models` array holds species and seed pairs. Each instance has a model index, group ID, position, yaw in radians, scale along X/Y/Z (width, height, depth) and a linear RGB foliage tint. To use your own terrain, replace instance heights before assembly.

```js
import { planForest, createForestModel, assembleForest } from 'threejs-tree-gen'

const plan = planForest('boreal', { seed: 734, count: 120 })
for (const tree of plan.instances) tree.y = terrainHeight(tree.x, tree.z)
const models = plan.models.map(input => createForestModel(input, { resolution: 128 }))
const stand = assembleForest(plan, models)
scene.add(stand)

// A stand built this way borrows its models.
scene.remove(stand)
stand.dispose()
for (const model of models) model.dispose()
```

Three.js draws instanced bark and foliage. The mesh-only path partitions larger stands into cells for frustum culling. The automatic LOD path batches all distant instances of a model together and updates near instances as you move. The displayed draw count covers the tree batches in one colour pass before culling. Terrain, grass and shadow passes are additional. Meshlet counts include repeated instances.

## Renderer-neutral buffers

`getForestBuffers(forest)` returns borrowed typed arrays without copying vertex or texture data. Keep them attached while Three.js is using them. Use a batch's `model` index to locate its model. Unused model slots can be empty. Each model has a recipe and meshes named `bark` and `leaf`. Each mesh supplies packed attributes with item sizes and normalization flags, a conventional triangle index, an alpha cutoff, textures and optional meshlets.

The editor renders via WebGL2 instancing. It builds meshlets by default and uses their triangle order for indexed rendering. The buffers can also feed a WebGPU compute or indexed pipeline. GPU meshlet culling and indirect draw submission are up to the consuming renderer.

| Array | Layout |
| --- | --- |
| batch.matrices | Float32, 16 values per instance, column-major local transform |
| batch.colours | Float32, linear RGBA per instance. Multiply foliage colour only. |
| meshlets.descriptors | Uint32, four words per meshlet in vertex offset, vertex count, triangle offset, triangle count order |
| meshlets.bounds | Float32, centre XYZ and radius in model space for each meshlet, before wind |
| meshlets.vertices | Uint32, mesh-local vertex indices into the attribute arrays |
| meshlets.triangles | Uint32, one triangle per word, local indices at bits 0–7, 8–15 and 16–23 |
| textures | RGBA8 albedo (sRGB), normal and packed ORM (linear). Alpha carries leaf coverage in albedo and bark height in bark ORM. |

Offsets count elements from the beginning of each mesh part's array. The default limits are 64 vertices and 124 triangles. For WebGPU storage buffers, read tightly packed XYZ attributes as scalar arrays or repack to a 16-byte stride. Expand culling radii for non-uniform scale and wind.

```wgsl
// d is one descriptor. face is relative to this meshlet.
let word = triangles[d.z + face];
let ids = (vec3<u32>(word) >> vec3<u32>(0u, 8u, 16u)) & vec3<u32>(255u);
let a = vertices[d.x + ids.x];
let b = vertices[d.x + ids.y];
let c = vertices[d.x + ids.z];
```

`buildMeshlets(geometry, limits)` accepts indexed triangles with packed XYZ positions. `expandMeshlets(meshlets)` reconstructs an ordinary Uint32 index array. The ZIP stores the same data under `scene.json` with each typed array replaced by a file path, typed-array constructor name, length and byte length. Read the referenced binary files as little-endian on standard browser platforms.


## Forest floor

Choose **Grass and ground** in Forest to edit the [grass tile, dirt material and surface detail](grass.md). Use **Automatic** to return to the generated surface. Ground settings are saved with the layout. Authored forest floor geometry is exported separately in the tile designer.
