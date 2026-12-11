# ProcThreeTree

**ThreeJSTreeGen** is a procedural tree module for Three.js r187 and a standalone WebGL2 editor. Pick a species, change its seed and shape, edit the PBR materials, then compare the mesh with a relightable two-triangle impostor. All tree geometry and maps are generated locally.

![English Oak rendered in the editor](docs/english-oak.webp)

## Run the editor

Use Node.js 22.12+ or 24 and a WebGL2 browser. The project pins Three.js 0.187.0 for development.

```sh
git clone https://github.com/SamG-Coder/ProcThreeTree.git
cd ProcThreeTree
npm ci
npm run dev
```

Open the URL Vite prints. For an offline build, run `npm run build` and double-click `dist/TreeGen.html`. Fonts, thumbnails and code are embedded. The regular Vite build is also in `dist/`.

- **Library** offers English Oak, Silver Birch, Red Maple, Blue Spruce, Golden Ash, Scots Pine, Cherry Bloom and Lombardy. Shuffle the seed for a new specimen.
- **Shape** changes the trunk, root flare, branching, crown profile and foliage. Shape edits reuse existing texture data. The height sets the main growth scale. Shoots and leaves can extend above it. Use `tree.bounds` for exact dimensions.
- **Material** exposes the bark and leaf maps, colours, relief, roughness, vein strength, colour variation and texture resolution up to 1024².
- **Impostor** selects the grid, tile size, supersampling and runtime sampling mode. Bake once, orbit and move the sun. Editing the tree invalidates the preview. Switch back to **Mesh** for close work.
- Drag to orbit, right drag to pan and scroll to zoom. **F** frames the tree and **H** toggles the sidebars. Ctrl/Cmd + Z undoes recipe changes. Add Shift to redo.
- **Save** and **Open** round-trip the tree recipe JSON. **Export** writes a static GLB, six PBR PNG maps with the recipe, a packed impostor ZIP or a transparent viewport PNG. The GLB contains the geometry and standard materials. Wind, the extra foliage lighting term and impostor shaders run in the module.

![Generated bark and leaf albedo and tangent-space normals](docs/maps.webp)

## Use the module

The package entry point is `src/index.js`. The editor has no runtime dependencies in the library. Install directly from GitHub in a project with Three.js.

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
  species: 'English Oak', seed: 4217, height: 10,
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

The default oak has 21,120 leaf cards and 120,264 triangles. At four nominal tree heights in a 256² framebuffer, five views gave silhouette intersection-over-union of 0.783–0.872 and mean absolute RGB differences of 14.1–19.9 on the 0–255 scale over overlapping pixels. The fixture also checks an intersecting plane, sun changes, atlas reload, LOD transitions and one 200-triangle draw for 100 instances. These are correctness checks on one specimen. Hardware timing and quality comparisons with SmartImposter remain unmeasured.

- Target WebGLRenderer with standard depth, a Y-up scene and above-ground cameras. WebGPU, reverse/log depth, point-light shadows and receiving scene shadows on the impostor are unsupported.
- The mesh uses procedural approximations of species and bark. Branch junctions overlap. Leaf clusters and simplified lighting can look different at close range. Wind is a mesh preview and the atlas captures the rest pose.
- Each view stores one depth layer. Hidden surfaces, glancing angles and thin leaves can soften, pop or reveal holes. Keep the mesh near the camera. No hardware ray tracing, reconstruction or BC texture compression is required.
- Generation and baking are synchronous. Cache repeated variants and avoid baking during a gameplay frame.
