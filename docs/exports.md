# Comparing the editor mesh with an exported plant

[Apple Tree](https://samg-coder.github.io/ProcThreeTree/?species=Apple%20Tree) · [Yellow Flag Iris](https://samg-coder.github.io/ProcThreeTree/?kind=flower&species=Yellow%20Flag%20Iris) · [Cherry Bloom](https://samg-coder.github.io/ProcThreeTree/?species=Cherry%20Bloom) · [Wood Millet](https://samg-coder.github.io/ProcThreeTree/?species=Wood%20Millet)

Choose **Shape → Mesh detail → Close-up · 3D** for full geometry. The editor selects this by default for flowering trees, fruit trees and wildflowers in the full profile. **Inspect** moves the camera. **Isolate selection** hides surrounding geometry in the viewport and PNG capture. Model exports keep the complete plant at the selected profile’s LOD 0.

![Full Apple Tree and Yellow Flag Iris patch in the editor with inspection off](specimens.webp)

## Round-trip renders

Each row shows the original Three.js mesh followed by the three exported files reopened in Three.js under the same lights and camera. All use the default seed and 256 px maps. The tree views show a branch in context. The iris and grass views show the entire patch.

![Source and reloaded GLB, glTF and OBJ models for Apple Tree, Yellow Flag Iris, Cherry Bloom and Wood Millet](exports.webp)

| Plant | Triangles in each model | GLB silhouette overlap | glTF | OBJ + MTL |
| --- | ---: | ---: | ---: | ---: |
| Apple Tree | 309,786 | 99.7% | 99.7% | 99.7% |
| Yellow Flag Iris | 13,356 | 99.8% | 99.8% | 99.4% |
| Cherry Bloom | 381,626 | 100.0% | 100.0% | 100.0% |
| Wood Millet | 6 | 98.5% | 98.5% | 98.5% |

Overlap measures the intersection of nontransparent pixels divided by their union, rounded to one decimal place. It checks coverage in these views. Lighting, colour and fine edges can still differ.

## Import settings

- **GLB or glTF** preserves vertex colours and standard materials. Keep vertex colours and alpha masking enabled. GLB is the easiest single file to move between tools.
- **OBJ** needs the MTL and PNG files beside the OBJ. Use `leaf-opacity.png` as the sole opacity mask. The diffuse texture has no transparency so readers that multiply the two maps preserve thin blades. The exporter bakes approximate tints for the 3D surfaces into the texture so importers can ignore vertex colours. Small gradients and fine texture detail can be lost. Set the foliage to double-sided with alpha clipping if your importer defaults to blended or opaque faces. The comparison uses a cutoff of 0.43.
- **Mobile, Game and distant LODs** use simplified geometry, including cards. Use the LOD bundle to take several levels together. Wind, the custom bark shader and the editor lighting are runtime effects. Use **Export → Viewport** for a still of the current view.

## Reproduce the checks

Run `npm run test:exports` with Chromium available as `chromium` or set `CHROME` to its executable. The first check reopens each format, compares triangle counts, silhouette coverage and RGB differences, and writes the comparison frames to `dist/test/check*.png`. The second reopens GLBs for all 58 wildflowers, the original two fruit trees, Cherry Bloom, Golden Wattle, both dogwoods, Coast Banksia, the crops, ferns, original rocks and every new nature preset and formation. The editor smoke test separately checks the downloaded GLB while inspecting a shoot or bloom.
