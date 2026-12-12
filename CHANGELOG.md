# TreeGen Studio 1.0.1

[Open the editor](https://samg-coder.github.io/ProcThreeTree/) · [Editor guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.0.1/docs/studio.md) · [Three.js integration](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.0.1/docs/rendering.md)

Generate 186 procedural plant species, grow trees under different site conditions and assemble forests from tagged species. Export meshes, PBR textures, up to six mesh levels and optional relightable impostors.

## Fixed in 1.0.1

- Removing a recent design now preserves changes made in another tab while the Projects dialog was open.
- The Projects and texture preview dialogs now display their close icons correctly.

## New in 1.0.0

- Recover recent plant and forest designs from **Projects**, share a link, or keep a versioned JSON file. Older unversioned plant recipes still open.
- Undo and redo changes to the LOD, atlas and collision settings.
- Add optional trunk or main-limb collision capsules to individual tree exports. The same shapes work across the LOD chain.
- Download the standalone editor and the tested Three.js package from this release.

## Downloads

Extract **TreeGen.zip** and open **TreeGen.html** in a WebGL2 browser. For the library, download **threejs-tree-gen-1.0.1.tgz** and run the following command from your app.

```sh
npm install three@0.187.0 ./threejs-tree-gen-1.0.1.tgz
```

**SHA256SUMS** covers both downloads and the deployed editor. The ZIP contains the same HTML as the site's index.html.

## Compatibility

The editor targets WebGL2. Forest buffers can be consumed by other renderers. Growth and collision are procedural approximations. Your engine must create physics bodies from the exported capsule data. Large forests, high-resolution atlases and path tracing depend on the device's available memory.
