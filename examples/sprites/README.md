# TreeGen 2D projects

Extract the ZIP before opening a project. The examples run locally. Wind, rain and falling leaves are baked into the River Red Gum frames. The left tree holds the first pose. The right tree plays 16 frames at 8 fps, then repeats.

## GameMaker

1. Open `GameMaker/TreeGenStrip.yyp` and press **F5**.
2. Press **Space** to switch between the sprite imported in the IDE and the strip loaded by `sprite_add`. The trunk base should stay fixed.
3. To try another tree, export a GameMaker animation from TreeGen. In a new sprite choose **Import** and keep the `_stripN.png` suffix. Set **Frames per second** and **Custom origin** from `IMPORT.txt`. The comparison project checks the dimensions of the supplied sample at startup.

GameMaker LTS 2026.1.1.34 split the 4096 × 256 PNG into 16 frames automatically. It initially used 30 fps and the top left. The sample sets 8 fps and (149, 213).

## GDevelop

1. Choose **Open → Your computer** and select `GDevelop/game.json`. Keep `frames/` beside the file.
2. Preview **Grove**. The text below the animated tree reports the current frame.
3. Inspect the **Sway** sprite. Looping is enabled and the delay is 0.125 seconds per frame. Each frame uses the same origin, (149, 213).

## Construct 3

1. Open [Construct 3](https://editor.construct.net/) and choose **Open → File**. Select `Construct/TreeGen.c3p`.
2. Preview **Grove**. The **Playback** event sheet displays the current frame.
3. Inspect the **Sway** animation on **RiverRedGum**. It uses **Loop**, speed 8 and the same origin as the GDevelop example.

For either editor, a fresh TreeGen export for **Construct / GDevelop** supplies a numbered PNG sequence. Import only the contents of `frames/` in filename order. The full sheet is a separate image.

## RPG Maker MZ

Use a **new empty MZ project** with the default 48 px tiles and first tileset. The sample supplies a map and character PNG. Your installed editor supplies the engine and default tiles.

1. Create a disposable project in RPG Maker MZ and close it. Leave existing games untouched.
2. Copy the contents of `RPG Maker MZ/` into that new project. Replace only the newly created blank `data/Map001.json`. Keep the exact name `img/characters/!$english-oak-42.png`.
3. Reopen the project. Choose **Game → Playtest** and **New Game**. The editor can crop event thumbnails to one tile. Playtest shows the whole tree.
4. Compare the three English Oaks. The left event holds the centre pose. The centre and right events use **Direction Fix** and **Stepping** with movement speeds 3 and 5. MZ cycles the poses centre, right, centre, left.

To use the tree in an existing project, copy **only the PNG**. Create an event, select the middle pose, and enable Direction Fix and Stepping.

## What was checked

Windows tests used GameMaker LTS 2026.1.1.34 with runtime 2026.1.1.30, GDevelop 5.6.289 Preview, Construct 3 Free in Edge and RPG Maker MZ 1.10.0 Playtest. The examples use the [published TreeGen sprite files](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/TreeGen-2D-examples.zip). For other trees and settings see the [sprite guide](https://github.com/SamG-Coder/ProcThreeTree/blob/main/docs/sprites.md).
