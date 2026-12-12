# Field references and model comparisons

**Research branch, based on [v2.6.1](https://github.com/SamG-Coder/ProcThreeTree/commit/c73c16c245e4813a351aa7bca073c3618a66e9a7).** All adjustments are opt-in. The first question is whether a field measurement describes the same thing as the generated mesh.

[Every before and after pair](studies/gallery/README.md) · [975 catalogue entries](studies/catalogue.csv) · [Decisions by measurement](studies/metrics.csv) · [Reserved field sites](studies/holdout.csv) · [Full summary](studies/summary.json)

![English Oak, Silver Birch, River Red Gum, Lombardy, Maize and Western Sword Fern, each before and after a trial](studies/comparisons.webp)

## Try a comparison

1. [Download this branch’s index.html](https://github.com/SamG-Coder/ProcThreeTree/raw/refs/heads/research/study-comparisons/index.html). Open the saved file in a WebGL2 browser. The public editor runs the released version.
2. Select **English Oak** and open **Shape → Field references** below Texture size. Drag to rotate both specimens and scroll to zoom. The mesh comparison uses one camera, identical lighting and a shared scale. The full base model is measured before any game or mobile simplification.
3. Read the **Current**, **Trial** and **Reference** columns. A proposed change can leave the model outside the reference interval. The **JSON** download includes both recipes, measurements, sources and reasons for keeping a control unchanged.
4. **Apply trial** makes one undoable edit. **Cancel** discards the preview. For a model without an eligible edit, only the original appears. Save an accepted model as a normal project or export it as usual.

Try **Maize** at Close-up and then Balanced. The close-up plant has real geometry, while the balanced card includes transparent margins. Only the first can support an adjustment based on height. **Blue Mussel Bed** illustrates why an individual shell length cannot set the height of the entire bed.

## What changed

The audit checks all **975 assets in 30 categories** plus **nine ground presets**. It uses each catalogue seed plus 42 and 734. Of 2,925 asset and seed combinations, **786** produced suggestions. At the catalogue seed **261** have a proposed edit and **714** keep their original settings. Rice, Watermelon, Beetroot and Autumn Fern cross the adjustment threshold for some seeds only.

| Catalogue filter | Entries | Meaning |
| --- | ---: | --- |
| Exact taxon | 741 | At least one matching scientific name. An entry can have only wood or habitat observations. |
| Other references | 39 | Eight management scenarios, 20 stone size comparisons and 11 contextual references. |
| No reference yet | 195 | No linked source in this research table. The review shows the generated model only. |

The Source column in the catalogue uses the keys from [the reference list](../src/studies/sources.js). The source counts overlap. Each asset appears in only one filter. The filters reflect available evidence, independent of whether a trial is offered. References cover all 32 crops, 472 of 500 trees and 14 of 16 ferns. Only one of eight reef presets has a source. The remaining gaps are visible in the catalogue and listed in [the coverage table](#coverage-by-category).

| Example | Original | Trial | Interpretation |
| --- | ---: | ---: | --- |
| English Oak, trunk diameter at 1.3 m | 68.3 cm | 54.4 cm | Still thicker than the 17.3–30.5 cm field interval at the original height |
| Silver Birch, crown radius | 3.64 m | 3.18 m | Crown spread moves towards the sampled range |
| River Red Gum, leaf chord | 457 mm | 403 mm | The straight mesh chord is only a proxy for blade length |
| Maize, canopy top | 2.24 m | 2.00 m | Field maize grown for grain |
| Western Sword Fern, top | 859 mm | 914 mm | Approaches the lower end of a garden height range |

### How far one trial gets

**Only 24 of 405 numerical adjustments reach their reference interval** at the six-decimal precision of the metrics file. All 405 move closer to the fixed reference used for the trial. A proposal is a limited change from an authored model. Visual review is still needed.

| Measurement | Adjusted | Reached interval | Still outside |
| --- | ---: | ---: | ---: |
| Trunk diameter | 177 | 1 | 176 |
| Crown radius | 126 | 0 | 126 |
| Blade chord | 67 | 1 | 66 |
| Plant height | 35 | 22 | 13 |

Seven additional trials change leaf arrangement. A specimen can receive several edits. Across all 975 default models, 46 change triangle count. The total falls from 91,608,666 to 91,602,862. This is a sum across separate specimens, with no implication for frame rate.

### How the reserved sites scored

A smaller error means the model’s proportions are closer to the median at sites excluded from the trial calculation. Equal weight is given to each species. These tests cover tree proportions only.

| Ratio | Tested species | Better | Unchanged | Worse | Mean error before | Mean error after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Diameter / height | 112 | 112 | 0 | 0 | 1.2372 | 1.0202 |
| Crown radius / height | 82 | 78 | 3 | 1 | 0.8216 | 0.6897 |

The mean errors fell by 17.5% for diameter and 16.0% for crowns. Those percentages refer to error reduction, independent of whether a trial reached the target range.

**Lombardy is the regression.** Its mean absolute log error for crown radius rose from 0.0309 to 0.0340 across the three seeds. The radius and leaf-size edits changed the foliage envelope slightly. Two seeds worsened and one improved. The sample covers *Populus nigra* across sites. It does not identify the columnar cultivar separately. The editor flags this result and the audit keeps it in the totals.

The tests measure distance from reference proportions. They cannot establish whether a silhouette looks better, whether an open-grown garden tree should resemble a forest tree, or whether a particular cultivar is represented. The error remaining after the change is substantial, especially for trunks. The typical multiplicative gap for diameter relative to height is still about 2.77×, calculated as the exponential of the mean absolute log error. The presets remain the default.

## What the generator uses

| Area | Evidence and scope | Behaviour |
| --- | --- | --- |
| Trunks and crowns | [Tallo](https://doi.org/10.5281/zenodo.6637599), 324 taxa with training data | Compare tree height, stem diameter and crown radius. Offer radius and spread changes where the sampled height band is suitable. |
| Adult foliage | [AusTraits](https://doi.org/10.5281/zenodo.11188867), 311 taxa | Show reported maxima, blade dimensions, edge and arrangement records. Limit automatic proposals to eligible simple blades and well-supported opposite pairs. |
| Wood | [Global Wood Density Database](https://doi.org/10.5281/zenodo.18262736), 521 taxa | Show separate species, trunk and branch density estimates in g/cm³. These cannot determine visual bark relief, stiffness or mass of an overlapping mesh. |
| Ecology and growth | [European indicator values](https://doi.org/10.5281/zenodo.7427088), 199 taxa | Show habitat ranks, including zero salinity when reported. Keep water, light and nutrient controls in their existing units. |
| Grass species | [Griffin-Nolan and Sandel](https://doi.org/10.5061/dryad.931zcrjqm), 45 species | Show the species mean in metres. Grass cards are for comparison only. |
| Crops, plantations and turf | [FAO 56, table 12](https://www.fao.org/4/x0490e/x0490e0b.htm) | Keep crop management explicit. Chickpea has conflicting entries. Tea depends on shade. Generic millet is too broad for pearl millet. |
| Garden plants | [NC State Extension](https://plants.ces.ncsu.edu/), 18 matched taxa | Compare the stated horticultural height interval. Each report links to the individual entry. |
| Fungi, moss, liverwort, lichen, orchids, eelgrass, reef, shells and debris | [Individual sources and notes](../src/studies/sources.js) | Keep observations about a cup, stalk, shoot, colony or shell separate from the patch envelope. |
| Stone | [USGS, Wentworth scale](https://pubs.usgs.gov/wsp/2326b/report.pdf#page=30) | Compare the middle axis of the axis-aligned box as a rough size proxy. Treat formations separately. The middle axis depends on orientation. |

### Forests, ground, wind and export

- **Forest → Field references → Try adjustments** tests each distinct model at its generation settings before mesh reduction. The random layout, positions and instance transformations remain fixed. The panel reports adjusted model counts. The project records the opt-in. An actively growing tree keeps its growth model. An individual scaled instance can differ from the reference plant.
- **Grass tiles** displays nominal turf and rotational pasture heights from FAO. Mown lawn starts at 8.2 cm and offers 10 cm. Dry pasture starts at 36 cm and offers the nearest end of 15–30 cm. Individual blades still vary. The other seven tile presets retain their original design.
- **Growth** compares a model’s full rooting water store in mm with [FAO texture ranges](https://www.fao.org/4/r4082e/r4082e03.htm) in mm per metre for sand, loam and clay. Unknown root depth prevents a direct conversion. Peat and rocky soil have no matching row. Site ranks and water references leave the seasonal simulation alone.
- **Scene → Shader wind** reports the rates at the current speed. [One cherry wind-tunnel experiment](https://pmc.ncbi.nlm.nih.gov/articles/PMC6000177/) and [field measurements of Sitka spruce](https://doi.org/10.3732/ajb.93.10.1512) concern different tissues and time scales. The optional primary flutter rate travels with the [shader export example](skinning.md#shader-wind). Zero retains the original variation. This control does not alter skeletal wind clips.
- **Textures, lighting, rigs, collisions, mesh LODs, impostors and export** consume the accepted recipe through existing paths. The studies give no defensible basis for calibrating shader colours, collision margins, bone counts, view counts or simplification thresholds. The paired GLBs show the exported static surfaces.

## Reading the audit files

- [catalogue.csv](studies/catalogue.csv) has one row per preset. Dimensions are in metres, including diameter, crown radius and blade chord. The seed column identifies the rendered example. The changedTrials column counts how many of the three seeds produced any trial. The raw blade column can include a card representing multiple organs. Only the metrics table identifies eligible simple blades.
- [metrics.csv](studies/metrics.csv) lists individual comparisons, fixed reference limits and decisions. Missing limits are empty. The lower limit for a boulder is open-ended above. A row listing a reference without a geometric target means that material, habitat, qualitative or other context is available.
- [holdout.csv](studies/holdout.csv) gives the reserved sample size, site count, median field ratio and before/after errors for each eligible seed. In this file the before/after values are unitless errors. A drop is an improvement.

## Measurement and decision rules

1. Match the catalogue’s scientific name exactly. A matching string may still omit a cultivar, growth stage or provenance. Preserve conflicting qualitative records and missing values. Genus, common-name resemblance and visual similarity never fill a missing observation.
2. Measure height from ground level to the highest surface vertex. Measure width and depth along the horizontal axes. Exclude unused close-up card anchors from the bounds, just as GLB export does. Measure the stem on the first trunk grid by averaging distances between opposing ring points and interpolating at 1.3 m. The base-radius slider is a separate control. Average half the two horizontal foliage spans for crown radius.
3. Filter Tallo on usable heights and coordinates and exclude flagged crown outliers from crown estimates. Group records by the reported latitude and longitude string. A SHA-256 hash of that pair modulo five equal to zero reserves all records at that coordinate for checking. Distinct reported coordinates serve as a proxy for sites. Neighbouring sites and records from the same study can remain correlated.
4. Use the catalogue height ±25% as a fixed band. Compute inclusive quartiles of diameter/height and crown radius/height within it. Multiply the middle-half bounds by the original mesh height. Require at least ten observations and two reported sites for an adjustment, and a generated height in the band. Exclude tagged multi-stem, buttressed and prop-root forms. Suppress diameter changes where the nominal crown starts at or below 1.3 m.
5. For AusTraits, keep adult species-level records. Take a median of per-dataset median reported vegetative maxima. Only combine leaf minima and maxima paired within the same dataset. A blade trial needs two contributing datasets, an eligible native simple leaf and the adult leaf setting. Compare the median centreline chord of up to 511 sampled cards. Curvature, petioles and transparent edges limit this proxy. Opposite pairs require agreement from at least two datasets. Alternate leaves alone do not establish a two-ranked pattern.
6. Leave edited controls, non-natural forms and active growth alone. Skip changes smaller than 2% and move towards the nearest interval boundary. Cap each dimension control at 20% and leaf size at 12%. The caps limit how far an edit can move. They carry no statistical confidence level. Regenerate with the same seed, then reject the whole proposal if an eligible dimension gets further from its fixed range, or an edited dimension fails to improve.
7. For the reserved-site check, require at least five records at two reserved coordinates in addition to trial eligibility. Error is `abs(ln((model dimension / model height) / reserved median ratio))`. Average across seeds within species, then across species. Changes within 0.000001 are ties. This comparison includes eligible dimensions that already fell in range. The reserved table stays outside the runtime and editor.

### Checks outside the individual mesh

The [system checks](studies/systems.json) compared every tree at 35 years on five soils and four terrain types with the baseline. All 10,000 seasonal simulation results matched. For each of the 975 catalogue assets, a 12-instance forest at seed 734 kept its site, placement, tint and scale with model trials enabled. All 24 ground map buffers across six soil materials matched the baseline.

Six specimens also went through Game and Mobile mesh reduction, collision generation, rigging and animation. With the trial disabled, their reduced vertex and index buffers, rig geometry, collision data and wind keyframes matched the baseline. Applying a trial can change geometry counts. For example, Sydney Red Gum gained 132 full-detail triangles, 22 Game triangles and eight Mobile triangles. Its 32-bone test rig still used 31 wind tracks.

## Coverage by category

| Category | Presets | Exact name | Other reference | No match | Proposed edits |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tree | 500 | 472 | 0 | 28 | 220 |
| Shrub | 100 | 72 | 0 | 28 | 6 |
| Grass | 56 | 47 | 0 | 9 | 0 |
| Flower | 58 | 32 | 0 | 26 | 1 |
| Rock | 25 | 0 | 20 | 5 | 0 |
| Crop | 32 | 25 | 7 | 0 | 24 |
| Fern | 16 | 14 | 0 | 2 | 4 |
| Cactus | 12 | 5 | 0 | 7 | 0 |
| Succulent | 12 | 4 | 0 | 8 | 0 |
| Bamboo | 8 | 4 | 0 | 4 | 1 |
| Tropical | 16 | 7 | 0 | 9 | 2 |
| Fungus | 16 | 0 | 1 | 15 | 0 |
| Debris | 14 | 0 | 4 | 10 | 0 |
| Moss | 5 | 0 | 1 | 4 | 0 |
| Scrub | 4 | 4 | 0 | 0 | 0 |
| Herb | 19 | 16 | 0 | 3 | 0 |
| Plantation | 6 | 6 | 0 | 0 | 2 |
| Ornamental | 6 | 5 | 0 | 1 | 0 |
| Landscaping | 4 | 0 | 1 | 3 | 1 |
| Carnivorous | 3 | 2 | 0 | 1 | 0 |
| Marine | 4 | 1 | 0 | 3 | 0 |
| Aquatic | 8 | 8 | 0 | 0 | 0 |
| Climber | 6 | 3 | 0 | 3 | 0 |
| Berry | 8 | 5 | 0 | 3 | 0 |
| Epiphyte | 8 | 1 | 1 | 6 | 0 |
| Liverwort | 1 | 0 | 1 | 0 | 0 |
| Lichen | 4 | 0 | 1 | 3 | 0 |
| Marsh | 8 | 8 | 0 | 0 | 0 |
| Shore | 8 | 0 | 1 | 7 | 0 |
| Reef | 8 | 0 | 1 | 7 | 0 |
| **Total** | **975** | **741** | **39** | **195** | **261** |

## JavaScript and WebMCP

```js
import { compareStudy, createTree, studyReference } from 'threejs-tree-gen'

const reference = studyReference('English Oak')
const trial = compareStudy({ species: 'English Oak', seed: 334, resolution: 256 })
console.table(trial.metrics)
console.log(reference.sources, trial.changes, trial.withheld)

// Use the proposed recipe only after review.
const tree = createTree(trial.recipe)
tree.dispose()
```

The optional second argument to `compareStudy` accepts `{ strength: 0.5 }`. Zero returns the original, and only full strength changes leaf arrangement. `studyReference` retrieves a copy without growing a mesh. `compareStudy` generates geometry synchronously. For a large batch, use a worker. `createForest(query, { study: true })` opts into the same comparison for distinct forest models.

[WebMCP](webmcp.md#inspect-field-references) exposes reference status through `treegen_search`, a read-only comparison through `treegen_state({ study: true })`, the forest option through `treegen_forest` and the primary flutter rate through `treegen_wind`.

## Reproduce the audit

Use Node 24, the pinned Three.js dependency and a Chromium browser with WebGL2. Set `CHROME` to the executable where necessary. Run the following from the repository root. The baseline worktree uses its own installed dependencies.

```sh
npm ci
git worktree add --detach ../treegen-baseline c73c16c245e4813a351aa7bca073c3618a66e9a7
npm ci --prefix ../treegen-baseline
npm test
npm run library:stats -- --check
npm run build:pages
npm run test:studies
npm run study:audit -- ../treegen-baseline
node scripts/studies/systems.js ../treegen-baseline
python3 scripts/studies/gallery.py
```

Run the build first, since Vite empties `dist/`. The audit writes to `dist/studies/`. Omitting the baseline path disables comparison against a second checkout. The optional gallery step uses Python 3.10+ and ImageMagick 7. It exports the two GLBs for every default trial, reloads them, checks triangle counts and dimensions, and rejects blank or identical pairs. Gallery sheets use 256 px maps and the six examples use 512 px maps.

The default comparison uses the catalogue’s full profile, specimen-specific mesh detail and 128 px textures. It checks recipe data, geometry indices, attributes, map bytes and mipmaps, including all nine ground presets. [Default hashes](studies/defaults.sha256) cover catalogue assets. Ground hashes appear in the [summary](studies/summary.json). This checks the tested outputs at a fixed resolution. It cannot guarantee every editable combination or every rendered pixel across GPUs.

### Rebuild the research tables

The editor uses checked-in summaries without network calls. To regenerate them, place the five unmodified files below in a directory and run `python3 scripts/studies/import.py /path/to/data`. The script checks the published MD5s before reading data. The [versioned credits](../src/studies/NOTICE.md) include the resource papers and licences.

| Archive | File |
| --- | --- |
| [Tallo 1.0.0](https://zenodo.org/records/6637599) | `Tallo.csv` |
| [AusTraits 6.0.0](https://zenodo.org/records/11188867) | `austraits-6.0.0.zip` |
| [Grass traits](https://zenodo.org/records/7738866) | `Master_trait_table_ecography.csv` |
| [Global Wood Density Database 2.2](https://zenodo.org/records/18262736) | `gwddagg_v2.2_species.csv` |
| [European indicator values 2.0](https://zenodo.org/records/7427088) | `Indicator.values-tables-2022-11-07-Zenodo.v2.xlsx` |

The field, garden and contextual records are hand-curated in [sources.js](../src/studies/sources.js). Each links to the source of the measurement or size class. Published habitat ranks, maxima, species means, management scenarios and individual structure lengths answer different questions. Keep those distinctions when extending coverage.
