# Sierra Water notice

The optional **Sierra** water style in the million-tree showcase (`examples/million-tree-forest/sierraWater.js`) adapts MIT-licensed code from [Sierra Water](https://patch.gg/rehan/sierra-water) by Rehan.

Only source code was adapted. No artwork, textures, foliage atlas, boat models, sounds, captures or parts of the original demo environment are included.

## What was adapted

| Sierra source    | Used for                                                                                                                                                             |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lake-optics.js` | RGB spectral absorption `[0.298, 0.058, 0.044]` m⁻¹, beam loss `0.22`, diffuse loss `0.03`, the `lakeOpticalDepth` path model, `refractedSun` and the bed-return fit |
| `lake-swell.js`  | The four incommensurate lake modes (wavenumbers, amplitudes, phases) and bounded per-mode phases                                                                     |
| `shoal.js`       | `fixedFrequency` shoaling (k tanh kh = k₀), the amplitude gain, the 1.48 index cap and the waterline taper                                                           |
| `water.js`       | The procedural periodic surface atlas, the calm-lake ripple taps, the two-phase flow map, contact shading, the shallow-shelf tint and the swash line                 |

## Modifications

- Ported from GLSL/WebGL (three.js r180) to TSL for the showcase's native WebGPU renderer (three.js r187).
- Sierra refracts the scene from a copied colour/depth buffer. The showcase draws water as a transparent overlay on its planet terrain, so the bed transmittance is applied by a multiply pass, and the veil, reflection, glint and foam by a premultiplied pass. Aerial haze is composited so the result equals hazing the combined surface.
- The fixed valley's eikonal delay map is replaced by a local estimate, `(n(h) − 1) × 6 m`, using a closed-form shoaling index (Eckart) and the depth gradient of the procedural terrain. The modes follow the scene wind direction.
- The hydraulic solver, foam history, boats, wakes and stones are not used. River current comes from the showcase's flow field, and suspended sediment from flow, rain and wave-stirred shallows raises the beam loss.
- The water-column veil uses Gordon's irradiance reflectance with Sierra's absorption, with a backscattered share of the beam loss plus molecular water backscatter. The scattering split is an estimate.
- Caustics modulate the bed irradiance using two taps of the Sierra atlas. The capillary wind spectrum is approximated by atlas taps scaled by the ripple and wind controls.
- Clarity divides the optical depth over Sierra's 40–160 % range.

## License

The adapted code keeps the original license:

```
MIT License

Copyright (c) 2026 Rehan and Sierra Water contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
