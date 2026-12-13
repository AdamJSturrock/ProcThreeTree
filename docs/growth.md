# Tree growth

[Grow an English Oak](https://samg-coder.github.io/ProcThreeTree/?species=English+Oak&age=10) · [Inspect veteran bark](https://samg-coder.github.io/ProcThreeTree/?species=English+Oak&age=180&view=bark) · [Try a young forest](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&age=18)

Switch on **Shape → Tree growth** for any of the 608 trees. Set the age directly, or return to year one and press **Grow**. Choose 1, 5 or 10 years per step. Playback keeps the camera at a fixed scale and waits for the geometry and materials to finish before advancing. **Pause** holds the current year. **Frame plant** fits the result to the viewport.

![The same English Oak at years 2, 10, 30 and 130 with bark samples underneath](growth.webp)

These four GLBs were reopened with the same orthographic camera. The strips show a matching crop of each procedural bark map. All four use the default site and the same seed.

## Compare sites

![Three English Oaks at year 35 with close-up leaf samples](growth-sites.webp)

These trees are framed individually to show their silhouettes. Open the [exposed ridge](https://samg-coder.github.io/ProcThreeTree/?age=35&soil=rocky&water=7&wind=64&terrain=ridge), [open loam](https://samg-coder.github.io/ProcThreeTree/?age=35&water=28) or [sheltered valley](https://samg-coder.github.io/ProcThreeTree/?age=35&sunlight=23&terrain=valley&sunAngle=160) to change the conditions. Select another tree to try the same site with a different species.

| Recipe field | Default | Accepted values and effect |
| --- | --- | --- |
| `age` | 35 | 1–500 years. Drives crown development, trunk thickening and weathering. |
| `soil` | loam | `loam`, `sand`, `clay`, `peat`, `rocky`. Changes water storage, drainage and nutrient availability. |
| `terrain` | level | `level`, `slope`, `ridge`, `valley`. Affects runoff, exposure and lean. Forest terrain relief controls ground geometry separately. |
| `water` | 24 | 0–80 mm per week of combined rainfall and irrigation, averaged over the year. |
| `sunlight` | 85 | 0–100% available sunlight. Controls energy, crown width and leaf colour. |
| `sunAngle` | 30 | 0–360° towards the light, measured from local +X towards +Z. Preview lighting is independent. |
| `fertility` | 80 | 0–100% soil fertility. Affects vigour and the colour of stressed foliage. |
| `wind` | 15 | 0–100% long-term exposure towards local +X. Changes root anchoring and asymmetry independently of animated wind. |

All numeric inputs are integers. The graph shows the simulated height parameter. The final silhouette also depends on the species, growth form, crown, lean and artist adjustments. Hover over the graph for estimated trunk diameter and soil moisture.

## How the simulation works

The seed supplies a repeatable sequence of wet and dry years. Each year advances through four seasons. Soil moisture carries over between seasons, and root establishment, stored reserves and accumulated damage carry over between years. The model uses catalogue habitats and growth groups to vary demand and development. The same seed and site always replay the same history up to the requested age.

The existing generator uses that history to open buds, extend limbs and thicken the trunk. Separate random streams keep existing branches stable as other branches emerge. Fine young bark develops deeper furrows and scars. Local moisture, shade and age affect lichen. Stress changes leaf size, colour and density. Sustained starvation can leave a bare dormant tree.

This is a visual model with approximate growth rates. It does not predict biological age, survival or local climate. Editing a site replays the whole life under those settings. Playback generates a sequence of static meshes, so topology can change at each step.

## Three.js

```js
import { createTree, simulateGrowth, createForest } from 'threejs-tree-gen'

const growth = { age: 18, soil: 'loam', water: 24, sunlight: 70, terrain: 'valley' }
const recipe = { species: 'English Oak', seed: 334, growth }
const tree = createTree(recipe)
scene.add(tree)

const report = simulateGrowth(tree.recipe, { history: true })
console.log(report.stage, report.height, report.radius, report.years)

const forest = createForest('woodland', { seed: 334, count: 96, growth })
```

- Keep `tree.recipe` for editing, serialisation and rebuilding. It retains the original adult dimensions and the optional site. Pass `growth: false` to restore the original generator settings. Shrubs, grasses and flowers ignore this option.
- `tree.parameters` contains the evaluated values used by geometry and materials. Read these for inspection. Feeding them back as a base recipe would apply the simulation twice.
- `simulateGrowth(recipe)` returns the current report without allocating a mesh, or `null` when growth is off. Request `history: true` for annual height, increment and vigour. Recreate the tree when changing age because the material maps also change.
- In **Forest**, enable **Tree growth** in the distribution panel to apply a shared site to tree models. Placement, spacing, non-tree species and instance variation stay intact. Growth is evaluated per distinct model, so thousands of instances can reuse a handful of trees.
- Save the JSON recipe to continue editing. GLB, glTF, OBJ, LOD bundles and impostors capture the current age. They contain a snapshot, without a playback timeline.

Run `npm test` to check the model and `npm run build && npm run test:growth` to exercise playback, history, file import and GLB export in Chromium.
