# Skeletal meshes, wind and contact

[Open a rigged oak](https://samg-coder.github.io/ProcThreeTree/?view=rig&species=English+Oak&profile=game&v=2.12.1) · [Download the Three.js module](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.1/threejs-tree-gen-2.12.1.tgz) · [Editor guide](studio.md)

![A 64-bone oak with the skeleton visible in the export preview](rig.webp)

## Export a model

1. Choose a tree or flexible plant and open **Export → Skeletal mesh**. The mesh detail starts at the current editor setting. Choose **Game** or **Mobile** to preview a smaller mesh.
2. Set the **Bone budget** for trees and shrubs. Start with 64. Try 16 or 32 for a stand of trees, or 128 or 256 for finer control near the camera. The count includes the fixed root. A small model may need fewer bones.
3. Use **Bones** to inspect the joints. Switch to three or nine instances and drag a branch, or press **Push** to move the centre plant. The ring shows the contact radius as a fraction of plant height. Drag empty space to orbit. Hold Shift while dragging to orbit from anywhere.
4. Adjust wind strength, speed and direction. At 1× the loop lasts six seconds. Set strength to zero to isolate contact. Pause to inspect a pose and resume to watch the branch settle.
5. Download a binary **GLB** or a self-contained **glTF**. Leave **Include wind loop** checked to add a standard quaternion animation named `Wind`. Clear it to export just the rigged model in its bind pose.

Each file contains **one model** with embedded materials, joint hierarchy, inverse bind matrices and up to four normalised weights per vertex. An importer can play the wind clip or drive the bones directly. The instance layout, contact indicator and live pushes belong to the preview. Your game supplies contact events and instancing at runtime. The usual **3D model**, **Roblox Studio** and **LOD bundle** exports remain static.

### How the weights work

The generator records the parent and attachment point as it grows each limb. The trunk and major branches get joints first. Smaller twigs inherit their parent’s weights. Branch collars blend into their parent, and foliage, fruit and blossoms follow their own shoots even where the crown overlaps. Base roots stay fixed. TreeGen builds the hierarchy before reducing mesh detail, so changing the export profile on the same tree preserves the joints.

Other flexible plants use one six-bone stem for the plant or patch. Flat cards gain five vertical sections so their centres can bend. A clump shares one response across its stems. The current catalogue supports 1,286 of 1,441 models. The control is disabled for rigid assets such as rocks, debris, mosses and cacti.

## Instance an exported GLB with Three.js

Use Three.js r187 and the [TreeGen package](../README.md#add-a-tree-to-threejs) in a lit WebGL2 scene. Save the download as `oak.glb` alongside your app. This example creates three trees and pushes the middle one at a known point on its trunk.

```js
import { Matrix4, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createSkinnedInstances } from 'threejs-tree-gen'

const { scene: model } = await new GLTFLoader().loadAsync('./oak.glb')
const transforms = [-14, 0, 14].map(x => new Matrix4().makeTranslation(x, 0, 0))
const trees = createSkinnedInstances(model, transforms)
scene.add(trees)

const start = new Vector3()
const tip = new Vector3()
trees.getSegmentAt(1, 4, start, tip)
trees.push(1, tip, new Vector3(0.8, 0, 0), 1.5)

const epoch = performance.now()
renderer.setAnimationLoop(now => {
  const seconds = Math.max(0, (now - epoch) / 1000)
  trees.updateWind(seconds, 0.7, { speed: 1, direction: 0 })
  renderer.render(scene, camera)
})
```

Pass the scene returned by `GLTFLoader` directly to `createSkinnedInstances`. Keep the original bone order and `extras.treegen` metadata if you process the file elsewhere. Standard skeletal animation still works if a conversion strips the extra metadata. TreeGen’s procedural motion needs the per-joint tips and flexibility stored there.

| Call | Behaviour |
| --- | --- |
| `createSkinnedInstances(model, matrices)` | Copies 1–2,048 local `Matrix4` transforms. Use translation, rotation and positive uniform scale. Each instance gets a different wind phase. |
| `trees.updateWind(seconds, strength, options)` | Call once per frame with increasing elapsed seconds. Strength ranges from 0 to 2 and speed from 0.1 to 4. Direction is in degrees, from world +X towards +Z. Moving time backwards clears active contacts. |
| `trees.push(index, point, impulse, radius)` | Supply the instance index, world-space contact position and impulse as `Vector3` values, and a positive radius in world units. Returns the number of affected segments. The impulse magnitude controls bend strength. Nearby joints spring back over two seconds. |
| `trees.getSegmentAt(index, bone, start, end)` | Writes the current world endpoints into two vectors. Bone 0 is the fixed root. Use the segments to find contacts from your character or physics system. |
| `trees.setMatrixAt(index, matrix)` | Moves all parts of one plant. Apply changes before the next wind update. |

For a real contact, pass the point from your game and an impulse directed away from the player. Apply a push when contact begins. Repeated calls add to the current bend. The preview and module use a damped response. Collision detection and rigid-body simulation remain with the host game.

## Generate a rig from a recipe

```js
import { createTree, createTreeRig, createWindClip } from 'threejs-tree-gen'
import { AnimationMixer } from 'three'

const source = createTree({ species: 'Apple Tree', detail: 'closeup', seed: 334 })
const rig = createTreeRig(source, { maxBones: 64, profile: 'game' })
scene.add(rig)
const mixer = new AnimationMixer(rig)
mixer.clipAction(createWindClip(rig, { strength: 0.6, speed: 1, direction: 45 })).play()
// Call mixer.update(deltaSeconds) in your render loop.
```

For multiple copies, pass `rig` directly as the first argument of `createSkinnedInstances` and add the resulting batch to the scene. The batch evaluates its own motion from the bind pose. It needs no mixer. Build from the original `createTree` result before reducing detail. The API accepts `maxBones` from 8 to 256 and `profile` of `full`, `game` or `mobile`. Rebuild the rig when you regenerate the source.

## Performance and ownership

The CPU evaluates joint poses and updates one floating-point texture. The GPU skins positions, normals and tangents, including the directional and point-light shadow passes. Each populated mesh part uses one instanced draw per pass. An oak with separate bark and foliage uses two main draws. The optional skeleton overlay and shadow passes add draws.

The pose texture takes 64 bytes per bone per instance. With 64 bones and 256 trees it uses 1 MiB. Lower bone counts reduce pose work and uploads. Mesh detail determines vertex cost. Use small spatial batches for culling, and switch distant trees to [impostors](rendering.md#rendering-many-trees). The Forest editor continues to use its existing renderer.

When removing a batch, call `scene.remove(trees)` and `trees.dispose()`. The batch borrows geometry and maps. Keep the model alive until all its batches are gone. For generated rigs, remove any displayed rig, stop its mixer, call `rig.dispose()` and finally `source.dispose()`. For loaded files, dispose of the loaded scene’s geometries, materials, skeletons and textures when no users remain.


## Shader wind

Use **Scene → Shader wind** on a flexible model. Adjust strength, speed, direction and leaf flutter. A low-frequency sway moves the canopy. A second, faster component bends the tips of individual leaves, with stable phase and flexibility per leaf. Its weight is zero at the stem. This works without adding bones for each leaf.

**Flutter rate** sets the primary leaf frequency before the speed multiplier. The default of 0 keeps per-leaf variation. A value of 6 with speed 1 produces a 6 Hz primary wave plus the secondary wave at 1.71 times that frequency. [Tadrist et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC6000177/) measured torsion on one young cherry tree in a wind tunnel. This is a comparison point for motion. A shader displacing vertices cannot reproduce the measured forces.

**Export → Shader wind** downloads a ZIP with a GLB, the standalone `wind.js` module and an example. A regular GLB is static unless the receiving renderer runs a compatible shader or skeletal animation. TreeGen writes the custom `_WIND` semantic for compatible meshes. Importers and mesh optimisers must retain this attribute. GLTFLoader exposes the name as `_wind`.

| Normalised byte channel | Meaning |
| --- | --- |
| R | Base-to-tip weight |
| G | Phase in turns |
| B | Flexibility |
| A | Blade span in metres, capped at one metre |

The Three.js adapter uses WebGL material hooks. Colour, depth and distance passes share the deformation. On skinned models it leaves the main sway to the skeleton. The GPU instancing helper applies the same local flutter to rigged leaf meshes, with variation between instances. A crossed grass card moves as a patch. A baked impostor has no individual leaf vertices.

```js
import { attachTreeWind } from 'threejs-tree-gen'

const { scene: tree } = await loader.loadAsync('model.glb')
scene.add(tree)
const wind = attachTreeWind(tree)
renderer.setAnimationLoop(ms => {
  wind.update(ms / 1000, 0.8, { direction: 45, speed: 1, flutter: 1.2 })
  renderer.render(scene, camera)
})
// On teardown call wind.dispose()
```

For a generated tree use `tree.updateWind(seconds, strength, options)` directly. Direction is measured in degrees from +X towards +Z. Strength and flutter each range from 0 to 2. Set strength to zero to return to rest. Existing two-argument calls still work. Set `options.flutterHz` between 0 and 12 to use the same control as the editor.
