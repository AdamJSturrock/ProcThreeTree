# Rocks, stones and pebbles

[Open the collection](https://samg-coder.github.io/ProcThreeTree/?collection=rocks) · [Compare all 25](https://samg-coder.github.io/ProcThreeTree/?collection=rocks&library=details&sort=height-desc) · [Try a mixed riverbank](https://samg-coder.github.io/ProcThreeTree/?collection=riverbank&view=forest&count=80&seed=734)

![Four columns of rock presets rendered in Three.js, listed below in row order](rocks.webp)

## Surface comparison

The left column shows 1.3.0 and the right shows 1.3.1. Each pair uses the same seed, lighting and camera direction in Three.js. The rows show granite, red sandstone, limestone and scoria. The comparison frames each specimen individually.

![Before and after WebGL renders of granite, sandstone, limestone and scoria](stone-comparison.webp)

## Working with stone

The **4 m** menu next to Perspective sets the world span along the shorter viewport edge at the orbit target. Choose **15 cm** for pebbles or **75 cm** for stones. To compare actual sizes, keep the same span across selections. Press **F** to frame a single specimen, or choose **Fit** to frame every new selection.

The new presets generate 1024 × 1024 texture maps by default. The larger maps cost about four times the pixels of the previous 512 × 512 maps. Choose 512 or 256 for lower memory use. Reopening an older recipe uses the revised generator, so the appearance may change even with the same seed.

Choose **Asset type → Rocks** and select a category or tag. Boulders, stones and pebbles group assets by scene scale. The [five formations](nature.md) add cliffs, arches, cave features and scree. The family and habitat tags are artistic guides. These procedural models use no scans or photo textures.

- **Shape** controls height in metres, width and depth relative to height, roundness, fractures, layering and porosity. Switch between natural, fractured, worn and polished finishes with the same seed to compare the results.
- **Material** sets matrix and mineral colours, grain frequency, relief, roughness and lichen. Click a map to inspect it. The exported texture ZIP contains stone albedo, tangent-space normals, ORM and a separate height image. ORM packs occlusion, roughness and metalness into RGB.
- **LODs** supports one to six levels and optional impostors. For the original 20 rocks, Balanced has 23,232 triangles, Close-up has 110,592, Game starts at 2,700 and Mobile at 588. Each preset renders in one draw call.
- **Forest** scatters rocks using shared seeds, meshlets and instance transforms. Rock bases sit slightly below the terrain. The editor provides no per-rock collision hulls or physical erosion simulation.

| Open model | Category | Family | Default height |
| --- | --- | --- | ---: |
| [Granite Boulder](https://samg-coder.github.io/ProcThreeTree/?species=Granite%20Boulder) | Boulder | Igneous | 1.45 m |
| [Columnar Basalt](https://samg-coder.github.io/ProcThreeTree/?species=Columnar%20Basalt) | Boulder | Igneous | 2.18 m |
| [Red Sandstone](https://samg-coder.github.io/ProcThreeTree/?species=Red%20Sandstone) | Boulder | Sedimentary | 1.32 m |
| [Limestone Outcrop](https://samg-coder.github.io/ProcThreeTree/?species=Limestone%20Outcrop) | Boulder | Sedimentary | 1.58 m |
| [Banded Gneiss](https://samg-coder.github.io/ProcThreeTree/?species=Banded%20Gneiss) | Boulder | Metamorphic | 1.16 m |
| [Glacial Erratic](https://samg-coder.github.io/ProcThreeTree/?species=Glacial%20Erratic) | Boulder | Igneous | 1.92 m |
| [Volcanic Scoria](https://samg-coder.github.io/ProcThreeTree/?species=Volcanic%20Scoria) | Boulder | Igneous | 0.74 m |
| [Conglomerate Boulder](https://samg-coder.github.io/ProcThreeTree/?species=Conglomerate%20Boulder) | Boulder | Sedimentary | 0.96 m |
| [Slate Slab](https://samg-coder.github.io/ProcThreeTree/?species=Slate%20Slab) | Stone | Metamorphic | 0.096 m |
| [White Marble](https://samg-coder.github.io/ProcThreeTree/?species=White%20Marble) | Stone | Metamorphic | 0.31 m |
| [Desert Ironstone](https://samg-coder.github.io/ProcThreeTree/?species=Desert%20Ironstone) | Stone | Sedimentary | 0.29 m |
| [Pumice Stone](https://samg-coder.github.io/ProcThreeTree/?species=Pumice%20Stone) | Stone | Igneous | 0.128 m |
| [Obsidian Shard](https://samg-coder.github.io/ProcThreeTree/?species=Obsidian%20Shard) | Stone | Igneous | 0.23 m |
| [Quartz Vein Schist](https://samg-coder.github.io/ProcThreeTree/?species=Quartz%20Vein%20Schist) | Stone | Metamorphic | 0.156 m |
| [River Basalt](https://samg-coder.github.io/ProcThreeTree/?species=River%20Basalt) | Pebble | Igneous | 0.035 m |
| [Rose Quartzite](https://samg-coder.github.io/ProcThreeTree/?species=Rose%20Quartzite) | Pebble | Metamorphic | 0.048 m |
| [Banded Chert](https://samg-coder.github.io/ProcThreeTree/?species=Banded%20Chert) | Pebble | Sedimentary | 0.032 m |
| [Sea Flint](https://samg-coder.github.io/ProcThreeTree/?species=Sea%20Flint) | Pebble | Sedimentary | 0.041 m |
| [Speckled Diorite](https://samg-coder.github.io/ProcThreeTree/?species=Speckled%20Diorite) | Pebble | Igneous | 0.051 m |
| [Green Serpentinite](https://samg-coder.github.io/ProcThreeTree/?species=Green%20Serpentinite) | Pebble | Metamorphic | 0.027 m |

## Three.js

```js
import { createRock, findAssets, findRocks, planForest } from 'threejs-tree-gen'

const pebbles = findRocks({ tags: ['pebble', 'riverbed'] })
const recent = findAssets({ sort: 'updated-desc' })
const stone = createRock({
  species: 'Red Sandstone',
  seed: 485,
  variant: 'worn',
  height: 0.75,
  layers: 0.8,
  resolution: 1024,
})
scene.add(stone)

const bank = planForest('riverbed', {
  species: pebbles.map(item => item.name),
  count: 64,
  seed: 734,
})

// When removing the model, call scene.remove(stone) and stone.dispose().
```

The library shares its two material slots across assets. The solid occupies the first slot, accessible as `stone.maps.bark`. Its material and exported textures are named `stone`. The second slot stays empty and submits no draw. Six padded UV charts sample the same 3D field as the mesh. The renderer uses standard PBR maps, including on the reduced meshes.

## Model history

`assetCatalog` combines all presets. `speciesCatalog` and `findSpecies` remain plant-only. Each record exposes `createdAt` and `updatedAt` in UTC. Sort with `created`, `created-desc`, `updated` or `updated-desc`. The editor uses the viewer’s time zone.

Plant dates were reconstructed from the first catalogue appearance and subsequent changes to stored preset data, foliage profiles, crown definitions, tags or thumbnails in Git. Rocks start at catalogue creation. Run `npm run library:stats` after changing presets or thumbnails. It compares content fingerprints, retains creation times and updates the revision time for changed models. Shared renderer changes and personal projects do not change those timestamps.

## Reference reading

[Australian Museum on metamorphic rocks](https://australian.museum/learn/minerals/shaping-earth/metamorphic-rocks/) · [Australian Museum on sedimentary rock classification](https://australian.museum/learn/minerals/shaping-earth/classification-of-sedimentary-rocks/)
