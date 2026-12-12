# Advanced impostors

Open **LODs** and choose **Final impostor**. Pick a preset under **Atlas settings**, then select **Bake & preview**. Orbit the camera at the distance where you intend to switch from a mesh to an impostor. Press **Mesh** to compare at the same angle. **Follow camera** tests the transition while you zoom.

## Starting points

Each preset sets the method, sampling and surface controls together. Editing a control changes the preset label to **Custom**. A saved project keeps the actual settings. **Reset advanced settings** retains the current method, grid, tile size and supersampling.

| Preset | Capture | Grid and tile | Shared textures | Intended use |
| --- | --- | --- | ---: | --- |
| Balanced | Hemispherical | 5 × 5 at 192 px | 7.03 MiB | Starting point for above-ground cameras |
| Mobile | Nearest | 3 × 3 at 96 px | 0.63 MiB | Small, distant models with two texture reads per pixel |
| Dense foliage | Adaptive hemisphere | 7 × 7 at 192 px | 13.78 MiB | Fine leaves with dithered coverage and some back lighting |
| Full orbit | Octahedral sphere | 9 × 9 at 256 px | 40.5 MiB | Views from above and below with four-frame interpolation |
| Ground camera | Blended ring | 5 × 5 at 256 px | 12.5 MiB | 25 azimuths at a 5° elevation around the trunk |
| High detail | Hemisphere | 9 × 9 at 384 px | 91.13 MiB | Quality checks with 3 × 3 supersampling and four parallax steps |

**Memory** depends on grid and tile dimensions. Both textures together need `8 × (grid × tile)²` bytes. Baking reuses a temporary target estimated at `12 × (tile × supersample)²` bytes. The UI checks the renderer's maximum texture dimension, a 128 MiB persistent budget and a 256 MiB combined bake budget. The estimates exclude the source mesh, its maps, editor, driver, CPU copies and export buffers.

**Maximum texture reads** estimates fragment cost per render pass. Each participating frame reads two textures at the starting point and again at every reprojection step. A four-frame blend with four correction steps can take 40 reads. The adaptive path drops to one pair of reads for small instances. Supersampling affects the bake, while parallax and blending affect playback.

## Pick a capture method

| Final impostor | API system | Where it works | Main limitation |
| --- | --- | --- | --- |
| Depth blend · hemi | `depth` | Above-ground or overhead cameras | No underside captures |
| Full sphere · octa | `sphere` | Flying cameras, overhangs, exposed roots | Splits a fixed budget across both hemispheres. Start at 5 × 5 or higher |
| Latitude rows | `latitude` | Regular azimuth and elevation steps including both poles | Each pole repeats across a row |
| Nearest view | `nearest` | Small models seen from above | The image changes abruptly at view boundaries |
| 360° ring · blend | `ringBlend` | Smooth horizontal orbits, including the last-to-first transition | One capture elevation |
| 360° ring | `ring` | Low-cost horizontal orbits | Picks a single angle at a time |
| Single billboard | `billboard` | Distant background objects | One camera-facing silhouette and flat depth |

**Mesh only** skips the bake and excludes the atlas from a bundle. Other methods draw two triangles per model. A billboard always uses a single tile. A ring uses every tile as one successive azimuth.

## Controls

### Capture

With **Impostor** or **Follow camera** active, editing the geometry, maps, capture angles or atlas settings starts a new bake automatically. The current preview stays visible until the latest capture is ready. Rapid edits cancel earlier bakes. **Inspect atlas tiles** and exports wait for the latest capture.

If a new capture would exceed the 256 MiB budget together with the previous preview, select **Mesh** to release the old textures, then choose **Bake & preview**.

A denser grid improves angular sampling. Increasing tile size captures more detail in each direction. The editor offers grids from 3 to 13 and tiles from 32 to 1024 pixels, subject to memory limits.

| Control | API | Range and behaviour |
| --- | --- | --- |
| Supersampling | `supersample` | 1, 2, 3 or 4 samples per axis. The highest setting resolves 16 samples per output pixel |
| Capture centre | `pivot` | `bounds` centres the model. `trunk` keeps the horizontal pivot at the local origin and expands the radius to include the farthest vertex |
| Tile padding | `padding` | 1–12 px per edge. More space protects boundaries and reduces usable tile area |
| Azimuth offset | `yaw` | −180° to 180° around the Y axis |
| Elevation | `pitch` | −85° to 85° on rings and single billboards |
| Leaf alpha cutoff | `captureCutoff` | 0.01–0.99. Lower values retain more cutout foliage during capture |
| Normal strength | `normalStrength` | 0–2. Zero keeps the mesh normals alone |
| Baked occlusion | `occlusion` | 0–1. Scales the influence of the source material's ambient occlusion on colour |
| Views per frame | `viewsPerFrame` | 1–12 in the asynchronous baker. Lower values return control to the browser more often |

### Blend and surface

These controls update an existing preview without changing the baked pixels. Available choices depend on the method.

- **Frame blending** selects the nearest view, three triangular neighbours, four bilinear neighbours or an adaptive one-to-three-frame blend. The blended ring uses the two surrounding angles.
- **Parallax** can be off, single step or iterative. Iterative mode follows the eye ray through the captured depth field for 2–6 steps, stopping on convergence or empty pixels. Lower **Parallax strength** from 1 toward 0 if edges double. Values up to 1.5 exaggerate relief.
- **Depth writing** selects reconstructed surface depth or flat card depth. Reconstructed depth helps when a model intersects nearby geometry. The single billboard uses flat depth.
- **Alpha edges** offers cutout or a 4 × 4 ordered dither. **Coverage cutoff** controls which pixels survive the final blend. **Dither width** spreads the threshold over a wider interval. The shadow pass uses the same settings.
- **Brightness** covers 0.1–2, **Saturation** 0–2, **Back lighting** 0–1, **Specular** 0–3 and **Roughness bias** −0.75 to 0.75. Back lighting also affects wood and rocks because the packed atlas does not distinguish materials.

### Inspection and output

Choose **Diagnostic** for the lit image, albedo, coverage, object normals, depth, roughness or frame weights. Frame colours show the mixture of adjacent tiles. This is a preview setting and stays out of exports.

**Inspect atlas tiles** opens the decoded atlas. Select a channel, click any tile or drag the frame slider to inspect one direction. The reader displays its azimuth and elevation, with view 1 in the lower-left corner. **All views** restores the grid. **Download PNG** saves the displayed channel at the original resolution.

**Output → Export maps** can add five opaque PNGs alongside the standard raw data and preview images. Albedo is sRGB. Normals use object-space XYZ encoded into RGB. Coverage, depth and roughness are linear, with a separate mask to avoid premultiplication errors. Depth zero is near the capture camera. Use the exact raw RGBA buffers and `atlas.json` with [loadAtlas](rendering.md#rendering-many-trees). The PNGs use the conventional top-left image origin. The raw buffers start at bottom left.

## Three.js example

```js
import { bakeImpostorAsync, createImpostor, atlasInfo } from 'threejs-tree-gen'

const options = {
  system: 'sphere', grid: 7, tile: 192, supersample: 2,
  yaw: 15, padding: 3, pivot: 'trunk', viewsPerFrame: 2,
  blend: 'bilinear', parallax: 'iterative', iterations: 3,
  alphaMode: 'dither', cutoff: 0.34, softness: 0.18,
  depthMode: 'surface', backlight: 0.15, channels: 'separate'
}
const cost = atlasInfo(options)
console.log(cost.views, cost.bytes, cost.peakBytes)
const atlas = await bakeImpostorAsync(renderer, tree, options)
const mesh = createImpostor(atlas, { castShadow: true })
scene.add(mesh)

// Supply the current live settings each time. Use 'lit' for normal rendering.
mesh.updateImpostor({ ...options, parallaxScale: 0.85 }, 'depth')
mesh.updateImpostor({ ...options, parallaxScale: 0.85 }, 'lit')

// After the last frame using this atlas
scene.remove(mesh)
mesh.dispose()
atlas.dispose()
```

Use this with Three.js WebGLRenderer and standard depth. Keep the original mesh for close views. A single captured depth per pixel cannot recover all the branches hidden behind other leaves. A camera far outside a ring's elevation can expose gaps. Always check the actual target device, especially for large atlas exports.

## Further reading

- [Epic Games, Impostor Baker](https://dev.epicgames.com/documentation/unreal-engine/impostor-baker-plugin-in-unreal-engine) covers sphere capture, pivot alignment, presets and parallax choices.
- [Amplify Creations, Impostors manual](https://wiki.amplify.pt/index.php?title=Unity_Products%3AAmplify_Impostors%2FManual) explains angular layouts, blending, depth writing and material maps.
- [Unity, SpeedTree Cutout Editor](https://docs.unity.com/en-us/speedtree-modeler/10/cutout-editor) discusses fitting geometry to silhouettes. TreeGen keeps a two-triangle card.
