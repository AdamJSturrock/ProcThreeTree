# Forests from tags

[Open a boreal forest](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&seed=734&theme=dark) · [TreeGen Studio](../README.md) · [Species queries](rendering.md#choose-trees-by-tag)

![A winding trail through birch, spruce and pine in TreeGen Studio](forest-studio.webp)

## In the editor

1. Choose **Forest**. Filter the library with tags, search, type, collections or favourites. The check marks show the species in use. Selecting a card opens that individual species in the tree editor.
2. Use **Grouping** to concentrate relatives in groves. **Variation** controls differences in stature, crown width, foliage colour and orientation. **Variants each** changes how many distinct tree meshes a species can use.
3. Select **Similar** to vary individual trees while keeping the terrain, clearings and species groups. Seeds 700–799 belong to one family. **New layout** advances to another family.
4. Choose **Canopy**, **Trail** or **Overview** to frame the scene. The **Geometry** selector changes the shared models for the whole stand. The editor supports up to 240 trees, six species and three variants per species.
5. **Save** stores a compact JSON recipe with the eligible species. **Open** restores the recipe. Changing the library filters replaces the saved pool. **Export → Forest meshlets** downloads geometry, textures and transforms for the trees. **Viewport** saves the rendered view.

The ground, grass, lights and shadows belong to the preview. The archive includes the site parameters and each tree's ground height. A forest uses a single geometry quality at a time. For per-tree switching, see [screen-size LODs](rendering.md#screen-size-lods).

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
| count | 96 | 1–4096 placements |
| speciesLimit | 4 | 1–100 species, capped by matches and count |
| species | All matches | Optional array of allowed species names |
| variants | 2 | 1–8 shared models per species |
| spacing | 1 | 0.6–2 times typical spacing derived from growth parameters |
| grouping | 0.8 | 0–1, from mixed placement to local groups |
| variation | 0.7 | 0–1, individual size and colour variation |
| relief | 0.42 | 0–1. Use 0 for flat ground. |
| trail | true | Reserve a winding opening through the stand |
| detail | 0.12 | Geometry factor above 0 and up to 1. Use 1 for the full source geometry. |
| resolution | 256 | Procedural texture size in pixels per side |
| meshlets | true | false to skip, or an object with maxVertices and maxTriangles |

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

Three.js draws instanced bark and foliage. Larger stands are partitioned into cells for frustum culling. The displayed draw count covers the tree batches in one colour pass before culling. Terrain, grass and shadow passes are additional. Meshlet counts include repeated instances.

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
