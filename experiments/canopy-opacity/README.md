# Canopy opacity experiment

This standalone viewer tests uniform partial transparency on the entire leaf mesh. It starts with Blue Spruce, seed 755, at 50% opacity. The generator, production editor, default materials and saved recipes are unchanged.

From the repository root with dependencies installed, run the following commands.

```sh
node experiments/canopy-opacity/build.js
node --test experiments/canopy-opacity/foliage.test.js
```

Open `dist/TreeGen-Canopy-Opacity.html` directly in a WebGL 2 browser. It works offline. Use the split handle to compare the same pixels, or hold **B** to switch the entire image to the original. Drag to orbit, scroll to zoom, right-drag to pan and press **R** to reframe. Try the full tree before judging the amount of transparency.

## What changes

The reference keeps the original alpha-tested material. At 0% the viewer hides the leaf mesh and shows the wood. At intermediate values the test material blends against the scene, tests depth against solid wood and leaves depth writes off. The original textures, geometry and the generator's leaf lighting callbacks are reused.

- **Keep needle and leaf outlines** tests texture alpha against the original cutoff before assigning opacity to each surviving fragment. This keeps 25% leaves visible even when the original cutoff is 0.43. Turn this off to multiply opacity by the source texture alpha, including its soft edges.
- **Sort leaves back to front** changes only the preview index buffer. Triangle centres are sorted into 4,096 view-space depth bins. This is approximate. Intersecting triangles can still blend in the wrong order, and moving the camera costs more than drawing opaque foliage.
- **Export GLB** retains the original mesh order and uses standard glTF `BLEND` for partial opacity or `MASK` at 100%. Exporting 0% keeps a fully transparent leaf material. The outline shader and camera sorting are viewer features. Disable both switches to inspect the basic blend in the browser. Importers can choose different depth, shadow and draw-order settings.

## Comparison

The [Godot project](godot/README.md) compares three conifers at the same seed and camera for every treatment. In Godot 4.8 Forward+ the imported Blue Spruce 50% GLB used alpha with a depth prepass. Its canopy capture matched the corresponding material override pixel for pixel. Ordinary alpha blending produced a brighter result. See [Godot material transparency modes](https://docs.godotengine.org/en/stable/classes/class_basematerial3d.html#enum-basematerial3d-transparency).

In 680 × 560 WebGL canopy renders with both switches enabled, the table gives mean output alpha at pixels that were fully opaque at 100%. These pixels include wood. This measures how much background is visible from one angle.

| Tree | Seed | 75% | 50% | 25% |
| --- | ---: | ---: | ---: | ---: |
| Blue Spruce | 755 | 97.5% | 93.0% | 81.7% |
| Scots Pine | 98 | 98.2% | 94.2% | 83.2% |
| Norway Spruce | 2203 | 95.1% | 86.8% | 69.4% |
| English Oak | 334 | 96.4% | 90.4% | 78.7% |

At 50% per leaf, four overlapping opaque texels already produce 93.75% combined opacity. Dense tufts can stay visually solid while isolated tips become faint. The tests used software rendering for image comparison. They do not establish frame rates on consumer GPUs.
