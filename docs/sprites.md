# 2D sprites and sheets

[Open the sprite exporter](https://samg-coder.github.io/ProcThreeTree/?view=sprites&species=English+Oak&seed=42) · [Download seven example folders and the offline style comparison](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/TreeGen-2D-examples.zip)

Select an individual plant in Studio. Open **Export → Textures & images → Sprite & sheet**. The preview uses the current model, Studio lights and starting camera angles. An orthographic camera keeps the scale and trunk pivot fixed throughout the sheet. The background swatches help you check the silhouette. PNGs always have a transparent background.

![English Oak with autumn foliage in the sprite export panel](screens/sprites.png)

## Make an animated tree

1. Choose the target engine. Use **Universal PNG** for a regular grid.
2. Pick **Single** for a still, **Animation** for a timed loop, or **Directions** to rotate the camera around a stationary pose. Adjust **Yaw** and **Tilt** in degrees. Use **Padding** to leave room around the canopy.
3. Set **Frame size**. Choose **Custom** for different width and height. Select a **Resize filter** and **Style**.
4. For a loop, choose the number of frames, columns and FPS. **Auto** packs the grid, **Strip** puts all frames in one row and **Vertical** puts them in one column. A 16-frame loop at 8 FPS lasts two seconds. The first frame appears once per cycle. Wind frequencies adapt to the loop length.
5. Set wind strength and combine a season, an environment effect and damage. Turn off **Include particles** to keep surface changes without airborne effects or fallen leaves. For snow that moves continuously across the whole game map, add the falling particles in the game.
6. Play, pause or scrub the preview. Click **Sheet** to inspect every cell. **Save PNG** downloads the colour image. **Export ZIP** adds engine files, `IMPORT.txt`, `sprite.json` and optional lighting maps.

The panel starts with the current Studio effects and wind settings. If wind is off, Animation starts at 78% for flexible plants. Set the slider to zero for weather alone. Changes in this panel stay local to the export. The floor, contact shadow, grid, sky, comparison divider and selection overlays stay out of the sprite.

### Example settings

The [animated example](index.html#sprites) uses **English Oak**, seed **42**, **Autumn** at 88% and **Wind** at 78%. Choose **192 × 256**, **Lanczos 3**, **Pixel art**, **2 × 2 px**, **Adaptive**, **24 colours**, **28% dither** and **Outline**. Eight frames at 6 FPS in four columns give a **768 × 512** sheet. The underlying pixel grid is **96 × 128** per frame.

![Eight exported poses of the same autumn English Oak](screens/english-oak-sprite.png)

## Resolution and filtering

Width and height are independent, from **16 to 2048 px** per frame. A sheet can hold up to 64 unique frames and 16,777,216 total pixels, with a maximum of 8192 px on either side. Lighting maps limit the sheet to 4,194,304 pixels. Empty cells in a partial last row count towards these limits.

The selected filter reduces the supersampled colour image in linear light before styling. Colour and coverage are filtered together to avoid dark fringes at leaf edges.

| Filter | Use |
| --- | --- |
| Area | Start here for fine foliage. Averages every sample in the pixel. |
| Nearest | Takes one sample. Preserves a hard edge but can lose fine twigs. |
| Bilinear | Softens the transition between adjacent pixels. |
| Bicubic | Preserves more local contrast with a Catmull–Rom filter. |
| Lanczos 3 | Retains small details. Check high-contrast edges for ringing. |

**Studio** preserves real-time lighting. **Cel shading** groups brightness into bands. **Ink print** uses a dark outline and four tonal levels. **Pixel art** converts the resolved image to a fixed palette and binary alpha. **Adaptive** builds a palette from one pose and reuses it throughout the animation. **Woodland**, **Dusk** and **Frost** use fixed 16-colour ramps. Dithering is anchored to the pixel grid. Pixel size must divide both frame dimensions. Each grid pixel repeats in whole blocks, so a 2 × 2 block doubles the grid resolution on each axis without blurring the edges. Use nearest filtering in the game for pixel art.

## Run the editor examples

[Download the 2D projects](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.1/TreeGen-2D-projects.zip) and extract the archive. [Step-by-step setup](../examples/sprites/README.md)

![A still River Red Gum beside frame two of the wind loop in Construct 3 Preview](screens/construct-preview.jpg)

| Windows editor | What to open | What to check |
| --- | --- | --- |
| GameMaker LTS 2026.1.1.34 | `GameMaker/TreeGenStrip.yyp` | Press **F5**, then **Space** to switch between the IDE sprite and the PNG strip. Regular **Import** split the strip into 16 frames with zero changed RGBA pixels. Set 8 fps and custom origin (149, 213) for this sample. |
| GDevelop 5.6.289 | `GDevelop/game.json` | Preview **Grove**. The **Sway** sprite uses 0.125 seconds per frame. The 16-frame loop takes two seconds. |
| Construct 3 Free | `Construct/TreeGen.c3p` | Preview **Grove**. The counter advances on the right. The left tree stays still. |
| RPG Maker MZ 1.10.0 | Copy the map and PNG into a **new blank project**. | Use **Game → Playtest**. The first oak holds the centre pose. The other two use Stepping at different speeds. The map editor can crop the thumbnail to one tile. |

The project ZIP uses the exported images above. For an existing MZ game, copy only the character PNG and create your own event. Keep your existing map files.

## Import a ZIP

Extract each export to its own folder. Keep the engine filenames together. The colour PNG is ready to display with straight alpha and already includes Studio lighting.

| Target | Steps |
| --- | --- |
| RPG Maker MV / MZ | Copy the PNG in `img/characters/` into the same project folder. Keep the `!$` prefix for a single, ground-aligned map object. Pick the centre pose on an event. Enable **Direction Fix** and **Stepping** for sway, or disable Stepping for a still. The engine controls the playback speed. |
| Godot 4 | Copy the PNG and `.tscn` together. Instantiate the AnimatedSprite2D scene at the planting point. Animation loops automatically. For Directions, set the node's frame index. |
| Unity 6 | For a new asset, copy the PNG and `.png.meta` together into Assets. Expand the imported texture to select the sliced sprites. Drag the frames into an animation and set Samples to the exported FPS. Preserve the original GUID when updating an existing asset. Use the manual pivot in `IMPORT.txt` if your version needs manual slicing. |
| GameMaker | Choose **Import** in the Sprite Editor. Keep the `_stripN.png` suffix for automatic slicing. Set **Custom origin** and **Frames per second** using `IMPORT.txt`. These settings are separate from the PNG. |
| Phaser 3 / PixiJS | Load the PNG and same-name atlas JSON with Phaser's `this.load.atlas`, or load the atlas JSON with PixiJS Assets. Frame names start at `frame_000`. |
| Construct / GDevelop | Import only the PNGs in `frames/` in filename order. Set the origin on every frame. For loops use the exported FPS in Construct and its reciprocal in seconds in GDevelop. |

RPG Maker uses a three-column, four-row event asset. The poses play centre, right, centre, left. All four direction rows repeat the same tree. The metadata describes the first row and gives the row repeat count. Default sizes use multiples of 48 px. **Custom** permits rectangular cells. See the [MV](https://rpgmakerofficial.com/product/MV_Help/page/01_11_01.html) and [MZ](https://rpgmakerofficial.com/product/MZ_help-en/01_11_01.html) image standards.

## Metadata and lighting maps

`sprite.json` contains the recipe, wind, effect strengths, style, image paths, playback order, frame rectangles, capture times and camera angles. Rectangles use a top-left origin in sheet pixels. The pivot is the projected planting point in pixels relative to each cell. Place a frame at `worldPosition - pivot` in a Y-down renderer. For an engine using a bottom-left normalised pivot, use `(pivot.x / frameWidth, 1 - pivot.y / frameHeight)`.

Select **Include lighting maps in ZIP** for a custom 2D shader. The four maps describe the plant surfaces before illustration, outlines and particles. All use the same camera and frame coordinates. The colour image alone is sufficient for a standard sprite.

| File | Channel contents |
| --- | --- |
| `maps/albedo.png` | sRGB base colour with surface effects and geometric coverage in alpha |
| `maps/normal.png` | View-space shading normals. Decode linear RGB to −1…1. X points right, Y up and Z towards the viewer. |
| `maps/depth.png` | R nearest surface, G farthest surface, B material ambient occlusion. Decode R and G separately as `(byte / 255 - 0.5) * 2 * depthRange` metres towards the viewer. |
| `maps/mask.png` | R geometric coverage, G leaf fraction, B roughness |

Import normal, depth and mask as linear data. Use mask R to ignore empty pixels. Depth is the outer span of visible geometry, including possible gaps between leaves. These rasterised maps do not contain ray-traced sky visibility or scene shadows.
