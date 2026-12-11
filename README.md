# ProcThreeTree · TreeGen Studio 0.2

**ThreeJSTreeGen** is a procedural tree module for Three.js r187 and a standalone WebGL2 editor. Pick a species, change its seed and shape, edit the PBR materials, then compare the mesh with a relightable two-triangle impostor. All tree geometry and maps are generated locally.

![TreeGen Studio with the new English Oak](docs/english-oak.webp)

## Run the editor

Use Node.js 22.12+ or 24 and a WebGL2 browser. The project pins Three.js 0.187.0 for development.

```sh
git clone https://github.com/SamG-Coder/ProcThreeTree.git
cd ProcThreeTree
npm ci
npm run dev
```

Open the URL Vite prints. For an offline build, run `npm run build` and double-click `dist/TreeGen.html`. Fonts, thumbnails and code are embedded. The regular Vite build is also in `dist/`.

- **Library** contains 16 species. Search by common or botanical name, filter by tree type, switch between grid and list views, or star favourites. Favourites are stored locally when the browser allows it.
- **Shape** includes the seed, growth form, mesh detail, lean, branching, irregularity and density controls. Try Natural, Sapling, Old growth and Windswept on the same seed. Height sets the main growth scale. Use `tree.bounds` for actual dimensions.
- **Material** exposes six bark types, nine foliage profiles, weathering, vein strength, blemishes, relief and roughness. Select any map to inspect the pixels or download a PNG. The four quadrants of the leaf atlas are individually shaded, shaped and weathered variations.
- **Lighting** switches between Daylight, Sunset and a dark background. Move the sun or change sky intensity without invalidating the tree.
- **Impostor** selects the grid, tile size, supersampling and runtime sampling mode. Bake once, orbit and move the sun. Editing the tree invalidates the preview. Switch to **Mesh** to cancel an in-progress bake or return to the full tree.
- Drag to orbit, right drag to pan and scroll to zoom. **F** frames the tree and **H** toggles the sidebars. Ctrl/Cmd + Z undoes recipe changes. Add Shift to redo.
- **Save** and **Open** round-trip the tree recipe JSON. **Export** writes a static GLB, six PBR PNG maps with the recipe, a packed impostor ZIP or a transparent viewport PNG. The GLB contains the geometry and standard materials. Wind, the extra foliage lighting term and impostor shaders run in the module.

## Species and close-ups

![All 16 presets rendered from seed](docs/species.webp)

| First | Second | Third | Fourth |
|---|---|---|---|
| English Oak | Silver Birch | Red Maple | Blue Spruce |
| Golden Ash | Scots Pine | Cherry Bloom | Lombardy |
| Weeping Willow | River Red Gum | Flat-top Acacia | Japanese Maple |
| Coconut Palm | Atlas Cedar | Jacaranda | Italian Cypress |

The palm uses arching fronds with paired leaflets. Willow shoots hang from curved limbs. Acacia branches approach a shared canopy height. Cedar and Japanese Maple use tiered forks. River Red Gum has a pale, mottled surface and hanging lance-shaped leaves.

![Oak bark and foliage from the close-up WebGL fixture](docs/detail.webp)

Choose **Close-up** and 1024² or 2048² textures for nearby specimens. Close-up adds rings around the trunk and a middle row to every leaf, increasing curvature and triangle count. The default oak goes from 211,140 to 384,984 triangles with the same 38,277 leaves. Use **Balanced** and 512² when exploring shapes. Six RGBA8 textures at 2048² use about 128 MiB of GPU memory with mipmaps, before geometry or impostors.

![Generated bark and leaf albedo and tangent-space normals](docs/maps.webp)

## Use the module

The package entry point is `src/index.js`. The library imports Three.js only. The UI and workers live in the editor directory. Install directly from GitHub in a project with Three.js.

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
// When finished, remove the LOD and dispose its resources:
// scene.remove(lod)
// lod.levels[1].object.dispose()
// tree.dispose()
// atlas.dispose()
```

`createTree(recipe)` returns the same group. `rules(input)` resolves defaults, clamps numeric parameters to `limits` and validates colours. `grow(recipe)` returns indexed wood and foliage geometries without materials. `generateMaps(recipe, 'bark' | 'leaf')` returns albedo, normal and ORM DataTextures. Dispose manually when using those lower-level functions. `tree.rebuildGeometry({ spread: 0.56 })` reuses materials and requires a new atlas. Create a new tree for seed or material changes.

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

The design draws on [SmartImposter](https://github.com/SamG-Coder/SmartImposter). The bake rasterises the exact procedural mesh with its UVs, vertex colours, normals, roughness and leaf cutouts into a hemi-octahedral grid. It reuses one temporary tile with 2×2 supersampling by default. A resolve pass stores two coverage-weighted RGBA8 textures with no persistent depth attachment or mip chain.

| Texture | R | G | B | A |
| --- | --- | --- | --- | --- |
| Colour | Square-root linear red | Square-root linear green | Square-root linear blue | Coverage |
| Surface | Oct normal X | Oct normal Y | Orthographic depth | Roughness |

Colour includes an approximation of canopy occlusion. The three colour channels and all four surface channels are premultiplied by coverage. Raw files start at the lower-left pixel. The PNGs in the atlas ZIP are inspection previews. Use the raw bytes for loading. In the separate PBR ZIP, ORM packs ambient occlusion, roughness and metallic in RGB.

The default shader blends three angular neighbours, estimates the hit in each capture plane, reprojects along the viewing ray and writes corrected fragment depth. Ambient, hemisphere and directional lights are evaluated at runtime. Optional directional shadow casting uses the same coverage and depth. The nearest mode uses one view and two atlas fetches, skipping the correction and blend. It trades smoother rotation for lower fragment cost.

| Grid | Tile | Views | Shared GPU textures |
| --- | ---: | ---: | ---: |
| 3 × 3 | 96 | 9 | 0.63 MiB |
| 5 × 5 | 128 | 25 | 3.13 MiB |
| 5 × 5 | 192 | 25 | 7.03 MiB |
| 7 × 7 | 256 | 49 | 24.50 MiB |

Persistent atlas bytes are `8 * (grid * tile) ** 2`. This excludes the source tree, CPU data, scratch tile, shadow map and driver allocations. The default bake limit is 128 MiB. Configure `maxBytes` for smaller devices. The full tree can be disposed after baking for distant-only use.

## Checks and limits

![Mesh, depth-blended impostor and 100 instanced trees](docs/comparison.webp)

Left to right are the mesh, depth-blended impostor and nearest-view forest. Run `npm test` for deterministic geometry, map and atlas checks. Run `npm run test:gpu` and, after building, `npm run test:editor` with Chromium on PATH or set the CHROME environment variable to its executable. Tests render into a temporary browser profile using SwiftShader. Render outputs go to `dist/test/`.

The default oak has 38,277 leaf cards and 211,140 triangles. At four nominal tree heights in a 256² framebuffer, five views gave silhouette intersection-over-union of 0.749–0.903 and mean absolute RGB differences of 13.2–19.8 on the 0–255 scale over overlapping pixels. The fixture also checks an intersecting plane, sun changes, atlas reload, LOD transitions and one 200-triangle draw for 100 instances. These are correctness checks on one specimen. Hardware timing and quality comparisons with SmartImposter remain unmeasured.

- Target WebGLRenderer with standard depth, a Y-up scene and above-ground cameras. WebGPU, reverse/log depth, point-light shadows and receiving scene shadows on the impostor are unsupported.
- All surfaces are procedural approximations. No scanned assets are included. Branch junctions overlap. Leaf clusters and simplified lighting can look different at close range. Wind is a mesh preview and the atlas captures the rest pose.
- Each view stores one depth layer. Hidden surfaces, glancing angles and thin leaves can soften, pop or reveal holes. Keep the mesh near the camera. No hardware ray tracing, reconstruction or BC texture compression is required.
- The library constructor and the synchronous baking API run on the calling thread. Cache repeated variants. Large atlas readbacks and GLB/ZIP exports can still stall the editor.
