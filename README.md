<div align="center">
  <img src="docs/treegen.svg" width="54" alt="">
  <h1>TreeGen Studio</h1>
  <p>Procedural trees, editable PBR materials and relightable impostors for Three.js.</p>
  <p>
    <a href="https://samg-coder.github.io/ProcThreeTree/"><strong>Open the editor</strong></a> &nbsp; · &nbsp;
    <a href="https://samg-coder.github.io/ProcThreeTree/TreeGen.zip">Download offline ZIP</a> &nbsp; · &nbsp;
    <a href="docs/studio.md">Editor guide</a> &nbsp; · &nbsp;
    <a href="docs/rendering.md">Three.js integration</a>
  </p>
  <a href="https://github.com/SamG-Coder/ProcThreeTree/actions/workflows/pages.yml"><img alt="Build and deployment status" src="https://github.com/SamG-Coder/ProcThreeTree/actions/workflows/pages.yml/badge.svg?branch=main"></a>
</div>

[![TreeGen Studio filtering European conifers by height](docs/filters.webp)](https://samg-coder.github.io/ProcThreeTree/?tags=europe,conifer&sort=height-desc)

**TreeGen Studio** runs in a WebGL2 browser. Start with one of [86 species](docs/studio.md#species-library), change the seed to grow a new specimen, then adjust its branches, bark and foliage. The editor generates the geometry and textures locally. For offline use, extract the ZIP and open `TreeGen.html`.

**ThreeJSTreeGen** is the module behind the editor. Load a saved recipe into your own scene, use a full mesh near the camera and switch to a two-triangle impostor in the distance.

## Find species for a scene

Combine tags in the editor or query them from Three.js. Try [European conifers](https://samg-coder.github.io/ProcThreeTree/?tags=europe,conifer&sort=height-desc), [North American autumn trees](https://samg-coder.github.io/ProcThreeTree/?tags=north-america,autumn) or [tropical coastal trees](https://samg-coder.github.io/ProcThreeTree/?tags=tropical,coastal).

```js
import { createSpeciesPicker, createTree, findSpecies } from 'threejs-tree-gen'

const tags = ['north-america', 'conifer']
const candidates = findSpecies({ tags, sort: 'height-desc' })
const next = createSpeciesPicker(tags, 42)
const tree = createTree(next())
scene.add(tree)
```

Each call to `next()` returns a species name and a tree seed. [See the query API and guidance for large forests](docs/rendering.md#choose-trees-by-tag).

## Twenty new species

[![Twenty trees including Tamarack, Golden Wattle, Quiver Tree and Açaí Palm](docs/biomes.webp)](https://samg-coder.github.io/ProcThreeTree/?collection=biomes)

[Open the new collection](https://samg-coder.github.io/ProcThreeTree/?collection=biomes) · [Browse all 86 species](docs/studio.md#species-library)

Try the forked [Doum Palm](https://samg-coder.github.io/ProcThreeTree/?species=Doum+Palm) in a dry riverbed or the [Tasmanian Tree Fern](https://samg-coder.github.io/ProcThreeTree/?species=Tasmanian+Tree+Fern) under a rainforest canopy. For boreal scenes, mix the gold of Tamarack with Jack Pine and Siberian Fir.

## Branch collars

[![Same oak fork before and after adding the procedural collar](docs/junction.webp)](https://samg-coder.github.io/ProcThreeTree/?view=join)

*Same English Oak and camera. The previous branch intersection is on the left. On the right, the wood flares out of the trunk and the grain turns into the limb.*

[Inspect the join](https://samg-coder.github.io/ProcThreeTree/?view=join) and orbit around the branch. The generator fits extra rings to the existing trunk triangles and blends normals and bark coordinates across the collar. The wood stays in a single draw call. This is a visual blend with overlapping surfaces, so it does not produce a watertight mesh.

## Levels of detail

[![LOD panel showing the triangle counts and screen-height switches for an English Oak](docs/lods.webp)](https://samg-coder.github.io/ProcThreeTree/?view=lod)

[Open the LOD panel](https://samg-coder.github.io/ProcThreeTree/?view=lod) to generate one to six meshes from the same tree. Choose **Auto balance** or set each switch as a percentage of viewport height. Preview individual levels or use **Follow camera** and zoom out. Finish with a depth-blended impostor, nearest view, a horizon ring, a single billboard or the last mesh.

[Editor controls and export formats](docs/studio.md#preview-and-export) · [Runtime example](docs/rendering.md#screen-size-lods)

## Procedural bark

[![Previous and current English Oak bark rendered under the same side light](docs/bark-comparison.webp)](https://samg-coder.github.io/ProcThreeTree/?view=bark)

*English Oak under the same side light, with the previous bark on the left and the current bark on the right.*

[Inspect bark up close](https://samg-coder.github.io/ProcThreeTree/?view=bark) and move the sun across the trunk. The grain bends around old branch scars, chipped ridges catch the light and lichen grows in patches. Every detail comes from the seed and material controls. Increase bark resolution independently of the foliage and export the height map for use in another renderer.

## From specimen to asset

Try **River Red Gum** with the **Windswept** growth form, or switch an **English Oak** to **Old growth**. Keep the seed fixed while adjusting the shape. In **Material**, [compare the seven bark finishes](docs/studio.md#inspect-bark-and-foliage) and adjust bark scale, weathering, relief or leaf veins. All surfaces are procedural, with no scanned assets.

![Close-up views of generated English Oak bark and foliage](docs/detail.webp)

| What you need | Editor action | Output |
| --- | --- | --- |
| An editable tree | **Save** | JSON recipe with seed and parameters |
| A static model | **Export → Tree model** or **Model + materials** | GLB, embedded glTF or zipped OBJ with MTL and maps |
| A complete LOD set | **Export → LOD bundle** | Mesh files, thresholds, recipe and optional impostor atlas |
| Textures for another renderer | **Export → PBR textures** | Seven PNGs including bark height, plus the recipe |
| Trees for a distant forest | **Export → Impostor atlas** | Colour and surface data, previews and metadata |
| An image with transparency | **Export → Viewport** | PNG |

## Add a tree to Three.js

Install the module directly from GitHub alongside Three.js r187.

```sh
npm install three@0.187.0 github:SamG-Coder/ProcThreeTree
```

In an existing, lit Three.js scene, pass a recipe object or the JSON saved by the editor.

```js
import { ThreeJSTreeGen } from 'threejs-tree-gen'

const tree = new ThreeJSTreeGen({
  species: 'English Oak',
  seed: 334,
  height: 10,
  detail: 'balanced',
  resolution: 512
})

scene.add(tree)
```

Call `tree.updateWind(elapsedSeconds, 0.5)` in your animation loop for wind. When removing a tree permanently, call `scene.remove(tree)` and `tree.dispose()`.

## Render a forest

![Full mesh, depth-blended impostor and one batch of 100 trees](docs/comparison.webp)

*Left to right — the original mesh, its depth-blended impostor and 100 instances using nearest-view sampling.*

A 5 × 5 bake at 192 pixels per view stores **25 views in 7.03 MiB** of shared GPU textures. The shader uses colour, coverage, normals, depth and roughness to respond to the camera and lighting. Thin leaves and hidden branches can disappear at some angles, so keep the mesh for close views.

[Set up distance switching, load exported atlases and instance a forest →](docs/rendering.md)

## Run locally

Use Node.js 22.12+ or 24 and a browser with WebGL2.

```sh
git clone https://github.com/SamG-Coder/ProcThreeTree.git
cd ProcThreeTree
npm ci
npm run dev
```

Open the local URL printed by Vite. Run `npm run build` for the static site in `dist/` and the standalone `dist/TreeGen.html`.

The [GitHub Actions workflow](.github/workflows/pages.yml) tests pull requests and publishes successful builds of `main` to [GitHub Pages](https://samg-coder.github.io/ProcThreeTree/). See [testing and deployment](docs/rendering.md#testing-and-deployment) for the browser checks and publishing setup.

## Licence

TreeGen Studio and ThreeJSTreeGen are available under the [MIT License](LICENSE). Bundled dependencies retain their own licences and notices.
