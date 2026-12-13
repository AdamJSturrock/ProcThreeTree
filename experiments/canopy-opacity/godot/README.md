# TreeGen canopy opacity in Godot

Unzip the project and open `project.godot` in Godot 4.8. Let the editor finish importing the three models, then press F5. The first view is Blue Spruce with 50% leaf opacity. Press **B** to compare it with the original without moving the camera.

| Key | Action |
| --- | --- |
| 1 | Imported alpha cutout |
| 2 / 3 / 4 | GLB blend with a depth prepass at 75% / 50% / 25% |
| 5 / 6 / 7 | Alpha hash at 75% / 50% / 25% |
| 8 / 9 / 0 | Plain alpha blending at 75% / 50% / 25% |
| B | Toggle the selected treatment and the original |
| ← / → | Blue Spruce, Scots Pine or Norway Spruce |
| V / C | Cycle views or return to the canopy |
| Drag / wheel | Orbit and move vertically / zoom |
| R / H | Reset the camera / toggle the overlay |
| Space / Esc | Next treatment / exit |

The GLBs are the unmodified TreeGen exports. Only the material named `leaf` gets an override. Each treatment uses the same camera, lights and geometry. The GLB mode uses the depth prepass selected by the Godot 4.8 importer for glTF BLEND. Plain alpha disables shadow casting. Both can expose the mesh's draw order. Hashing uses a stippled pattern and can look noisy. The orange capsule is 1.8 m tall.

## Reproduce the captures

After importing, run `godot --path . -- --capture` with a graphics display. By default the images go into the project's Godot user data folder under `renders`. Optional environment variables select a subset.

| Variable | Accepted values |
| --- | --- |
| `CAPTURE_OUT` | Absolute output directory |
| `MODELS` | `blue,scots,spruce` |
| `VIEWS` | `detail,whole,eye` |
| `MODES` | `stock,d75,d50,d25,h75,h50,h25,a75,a50,a25` |

This experiment uses main revision `e460832`, Balanced geometry and 512 px maps. To run from a source checkout, export the following trees at 100% opacity in the companion viewer and save them in a new `models` directory next to this file.

| Model | Seed | Filename |
| --- | ---: | --- |
| Blue Spruce | 755 | `blue.glb` |
| Scots Pine | 98 | `scots.glb` |
| Norway Spruce | 2203 | `spruce.glb` |
