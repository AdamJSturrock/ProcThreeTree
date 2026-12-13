# Custom leaves and leaf transforms

[Open Custom leaves on an English Oak](https://samg-coder.github.io/ProcThreeTree/?species=English+Oak&view=leaves&theme=dark) · [Export formats](engines.md)

## Draw a blade or import a mesh

1. Choose a tree or shrub with foliage. Set **Shape → Mesh detail** and open **Shape → Custom leaves**.
2. Drag from the bottom of the outline to the tip. The editor mirrors the edge, joins the samples and builds a folded mesh with UVs. Adjust **Fold** and **Leaf colour**.
3. To use a model from another application, choose **Import leaf** and select a local OBJ or self-contained GLB. Point the tip along +Y and the width along X. Studio fits the first triangle mesh to the attachment dimensions and centres the bottom edge on the stem. The preview and custom GLBs use **Leaf colour**. Source textures, materials, skinning and animations are omitted.
4. Select a mesh LOD above the preview. Orbit or zoom to inspect the result. The initial selection favours levels below 30,000 foliage attachments. For a dense import, the preview shows how many instances fit its four-million-triangle budget.
5. Save **Leaf · GLB** to reuse the unit blade or **Tree · GLB** for the bark and all replacement instances at the selected level. The tree file uses `EXT_mesh_gpu_instancing`. The receiving application must support this extension. **Transforms · JSON** includes every configured mesh level.

![Custom leaves on English Oak with the mesh level, outline, fold and GLB controls](custom-leaves.webp)

The dialog creates a static replacement canopy. It omits flower and fruit cards and has no wind animation. Closing it discards the drawing and leaves the editable recipe, undo history, ordinary exports and engine packages unchanged. Save the blade before closing to import it again later.

## Read the attachments

**Export → Misc → Leaf transforms** downloads the same `-leaves.json` without opening the drawing tool. The file records `version`, `species`, `seed`, `profile`, coordinate conventions and `levels`. Each level has a zero-based `level`, a mesh reduction `factor` and a `leaves` array. Level 0 follows the selected Full, Game or Mobile profile. A final image impostor has no attachments.

| Field | Meaning |
| --- | --- |
| `id` | Integer slot in the original growth sequence. Match by ID across mesh levels of the same generated tree. Array positions can change. |
| `kind` | `leaf` for a blade, fan or leaflet and `shoot` for a conifer spray. The JavaScript option `includeOrgans: true` also returns `organ` for flower and fruit attachments. |
| `position` | Base `[x, y, z]` in tree-local metres, in the rest pose. Apply the tree's world matrix once when placing in world space. |
| `quaternion` | Unit rotation `[x, y, z, w]` from the blade frame to tree space. Local +Y points along the growth direction, X spans the width and +Z is the face normal. |
| `size` | Nominal `[width, length]` in metres before bending. Scale a unit blade by `[width, length, length]`. |

A distant mesh drops some IDs. Surviving blades can grow larger to maintain coverage and some bases move to a surviving branch. Read the transform for the level being displayed. Changing the seed or rebuilding with different branching, density, growth or detail settings can assign the slots to different leaves.

One record represents one generated attachment. A compound card or conifer spray can depict several leaflets or needles. Bare wood, rocks, whole-plant cards and ground patches have no individual leaf records.

## Use your own geometry in Three.js

This example runs from a current source checkout with the dependencies installed. In an existing lit scene, pass its `scene` to `addOak`. Use the package name `threejs-tree-gen` as the import path if you installed a package built from this source.

```js
import * as THREE from 'three'
import { createTree, createLeafInstances, getLeafTransforms } from './src/index.js'

export function addOak(scene) {
  const tree = createTree({ species: 'English Oak', seed: 334, resolution: 256 })
  const records = new Map(getLeafTransforms(tree).map(row => [row.id, row]))

  // The base is (0, 0, 0), the tip is one unit up and the width is one unit.
  const blade = new THREE.BufferGeometry()
  blade.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0,  0.5, 0.45, 0.1,  0, 1, 0,  -0.5, 0.45, 0.1,
  ], 3))
  blade.setIndex([0, 1, 2, 0, 2, 3])
  blade.computeVertexNormals()
  const material = new THREE.MeshStandardMaterial({ color: 0x58853a, side: THREE.DoubleSide })
  const leaves = createLeafInstances(tree, blade, material)
  tree.getObjectByName('leaf').visible = false

  const group = new THREE.Group()
  group.add(tree, leaves)
  scene.add(group)
  return {
    group,
    leaves,
    recordForHit: hit => records.get(leaves.leafIds[hit.instanceId]),
    dispose() {
      group.removeFromParent()
      leaves.dispose()
      blade.dispose()
      material.dispose()
      tree.dispose()
    },
  }
}
```

Pass a raycast hit from `leaves` to `recordForHit`. To work with a reduced tree, call `createMeshLOD(tree, factor)` on the full tree and pass its result to both helpers. Dispose reduced levels before disposing the original. Keep shared geometry and materials alive until all instances using them have been removed.

`getLeafTransforms` also accepts the result of `grow(recipe)` or `createTreeRig(tree)`. It returns independent arrays, so editing a snapshot does not change the generator. The editor bridge command `treegen_export` with `{ format: 'leafTransforms' }` opens **Misc** and focuses the download.
