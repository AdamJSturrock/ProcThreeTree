# Field references

The [country guide](countries.md) pairs each new preset with a photographic reference, a feature to check and its native range record. The country tags describe distribution. Model dimensions remain editable estimates.

**Shape → Field references** measures the current model. Edit a model first to see the unedited preset alongside it. Both use the same species, seed, detail, texture resolution, camera, scale and light. Drag to orbit the pair and scroll to zoom. Close the panel to continue editing. Inspection leaves the model and undo history unchanged.

For example, choose English Oak and change the trunk radius. Compare the two diameters at 1.3 m above ground. The radius control describes the base of the trunk. Use **JSON** to save both recipes, measured dimensions, sample sizes, limitations and source links.

## Find a reference

Use the category menu to filter the catalogue. The field data is bundled with the editor, including the offline build. Opening an external source link requires a connection.

| Filter | Assets in this edition | Interpretation |
| --- | ---: | --- |
| Exact taxon | 741 | A scientific name matches a dataset or a horticultural entry. This can provide habitat or wood data alone. |
| Other references | 58 | Crop management, a geological size class, a specific structure or a [field photo](colombia.md) provides context. |
| No reference yet | 194 | The panel shows mesh measurements only. |

Compare the [23 palms, conifers, tree ferns and other trees](evergreen-comparisons.md), [82 broadleaf presets](broadleaf-comparisons.md) and [32 earlier revisions](plant-comparisons.md) with their previous versions. Open the species in Studio and expand **Shape → Field references** for a photo link and a feature to inspect.

A name match can cover different cultivars, ages, climates and stand densities. The reference interval helps assess the scale of a design. The editor never fits geometry to these data.

## Reading the measurements

- **Tree proportions.** [Tallo](https://doi.org/10.5281/zenodo.6637599) gives diameter and crown radius relative to height. We use the middle half of those ratios from trees within 25% of the catalogue height, multiplied by the current mesh height. The trunk measurement interpolates opposing ring points at 1.3 m. Crown radius averages the two horizontal half-spans of foliage. The table flags sparse samples, complex stems and heights outside the band.
- **Foliage.** [AusTraits](https://doi.org/10.5281/zenodo.11188867) provides adult traits, paired leaf length ranges and vegetative maxima. The mesh chord is the median straight-line span of up to 511 simple blade cards. Curvature, transparent margins and petioles limit that comparison. Conflicting descriptions remain visible.
- **Crops and garden plants.** The panel distinguishes [managed crop heights](https://www.fao.org/4/x0490e/x0490e0b.htm), [grass species means](https://doi.org/10.5061/dryad.931zcrjqm) and [garden height ranges](https://plants.ces.ncsu.edu/). Try Maize in Close-up and Balanced to see how a card includes transparent space. The grass designer shows nominal turf and pasture references.
- **Wood and habitat.** [Wood density estimates](https://doi.org/10.5281/zenodo.18262736) distinguish trunks and branches. [European indicator values](https://doi.org/10.5281/zenodo.7427088) are relative habitat ranks. The Growth panel shows [water capacity per metre of soil](https://www.fao.org/4/r4082e/r4082e03.htm) alongside the simulated root-zone store. Conversion requires root depth. These observations leave the simulation and material settings unchanged.
- **Scenery.** A measurement for a single shell, stalk or fruiting body cannot establish the height of a whole patch. Stone size uses the middle bounding-box dimension as an orientation-dependent proxy. See [individual references](../src/studies/sources.js).
- **Wind.** [Shader wind](skinning.md#shader-wind) has a separate, optional primary flutter rate. The default of zero preserves the original variation. Reference links distinguish measured leaf torsion and slower canopy movement.

Dimensions in the JSON are in metres unless the field name gives a different unit. The report measures the base mesh before distance simplification. Unused anchors for lower levels of detail are excluded from the surface bounds.

## Code

```js
import { compareStudy, studyReference } from 'threejs-tree-gen'

const reference = studyReference('English Oak')
const report = compareStudy({ species: 'English Oak', seed: 334, radius: 0.19 })
console.log(reference.sources, report.current, report.baseline)
console.table(report.metrics)
```

`studyReference` returns a copy of the observations. `compareStudy` grows the geometry synchronously and returns the current recipe and same-seed preset. [WebMCP](webmcp.md#inspect-field-references) exposes the same read-only report.

## Rebuild the offline data

Run `python3 scripts/studies/import.py /path/to/data` with the five files below. Python 3.10+ and Node are required. The importer verifies the published checksums. It matches scientific names exactly, excludes flagged outliers and preserves the site split used for the research comparison. A SHA-256 hash of each reported latitude and longitude pair modulo five equal to zero reserves that coordinate for independent checks.

| Archive | File |
| --- | --- |
| [Tallo 1.0.0](https://zenodo.org/records/6637599) | `Tallo.csv` |
| [AusTraits 6.0.0](https://zenodo.org/records/11188867) | `austraits-6.0.0.zip` |
| [Grass traits](https://zenodo.org/records/7738866) | `Master_trait_table_ecography.csv` |
| [Global Wood Density Database 2.2](https://zenodo.org/records/18262736) | `gwddagg_v2.2_species.csv` |
| [European indicator values 2.0](https://zenodo.org/records/7427088) | `Indicator.values-tables-2022-11-07-Zenodo.v2.xlsx` |

See [credits, licences and transformations](../src/studies/NOTICE.md). After building, run `npm run test:studies` for the desktop and mobile checks.
