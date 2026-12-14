# Grass tiles and ground

[Open the tile designer](https://samg-coder.github.io/ProcThreeTree/?view=grass&v=2.11.0) from **Workspace**, **Projects**, the Shape or Material panel of a grass species, or the Grass and ground panel of a forest. Starting from a species uses its seed, height, colours and variation. Existing grass cards remain available for low-poly placement.

![Meadow in the tile designer](grass-tiles.webp)

Start with a lawn, meadow, dry pasture, tussock, prairie, sedge, woodland, alpine or bare dirt preset. Then choose dirt, dune sand, cracked clay, stony ground, leaf litter or wet mud. Set density to zero to author a soil-only surface.

Drag to orbit, zoom to inspect a blade and choose **3 × 3** to check the repeated surface. The count shows the contents of one tile. Increasing bare patches reveals soil. Dryness changes the mixture of green growth and straw. The seed, moisture and vigour fields control both the material and the blades. Wind runs in the vertex shader. The geometry stays fixed between edits.

## Export

**GLB** downloads a static tile with a textured ground plane and a single indexed grass mesh where blades are present. Preserve vertex colours. Repeat the plane by translating along X and Z by the tile size in metres. Adjacent tufts can lean over the edges. The UV channels on the blades store tuft phase and the root-to-tip wind weight.

**Tile + maps** also includes a reloadable `ground.json` and five seamless PNG textures at 256, 512 or 1024 pixels per side. Use **Load JSON** to reopen a design.

| Map | Interpretation |
| --- | --- |
| albedo | sRGB base colour |
| normal | Linear tangent-space normal, +Y |
| orm | Linear occlusion, roughness and metalness |
| height | Linear greyscale relief |
| mask | Linear cover, dryness and vigour |

## Runtime cost

| Detail | Maximum candidate tufts | Maximum blade triangles per tile |
| --- | ---: | ---: |
| Mobile | 1,200 | 14,400 |
| Balanced | 3,200 | 96,000 |
| High | 6,400 | 358,400 |

The ground adds two triangles and a draw. Even when repeated in the designer, the blades take one additional draw. The density is a target. Patch holes, grid rounding and geometry budgets reduce the realised count.

In Forest, pick **Edit grass tile and soil → Use in forest** to change the terrain without rebuilding the trees. The forest samples two instanced bands around the camera. It skips the trail and fades the outer blades into the ground texture. Saved forest projects keep authored settings. Automatic terrain chooses bare soil in stands of grass cards and stony ground for rock-only scenes. Terrain is a preview layer in Forest. Use the tile export to take the ground into a game.

```js
import { createGrassTile } from 'threejs-tree-gen'

const tile = createGrassTile({ preset: 'tussock', soil: 'sand', size: 4, seed: 42 }, 512)
scene.add(tile)
renderer.setAnimationLoop(ms => {
  tile.updateWind(ms / 1000, 0.6)
  renderer.render(scene, camera)
})
// On teardown
scene.remove(tile)
tile.dispose()
```

The tuft, ground and distance concepts were informed by [SmartCore's SmartGrass](https://github.com/SamG-Coder/SmartCore/tree/main/src/SmartGrass). The TreeGen implementation targets WebGL2.
