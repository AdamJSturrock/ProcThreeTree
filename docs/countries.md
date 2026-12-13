# Country collections

Open **All categories → Countries** to browse scene presets, including crops and introduced plants. **Native range · Kew** limits the selection to botanical species with a native distribution record. Each selection works with the existing search, plant type, habitat filters and forest tool. Use a narrower habitat before planting a grove. Species from one country can live in very different conditions.

The first milestone sets a minimum for each country, counting a botanical preset once in each applicable country. Variants, materials, levels of detail, rocks and debris do not count. The numbers are scene-building goals. They do not measure the proportion of a country's flora represented.

| Country | Starting collection | First target |
| --- | ---: | ---: |
| United States | 213 | 300 |
| Canada | 95 | 170 |
| Mexico | 49 | 155 |
| Australia | 116 | 145 |
| Japan | 62 | 125 |
| China | 62 | 190 |
| Colombia | 52 | 60 |
| India | 41 | 90 |
| South Africa | 40 | 75 |
| United Kingdom | 34 | 105 |

## Range data

The starting counts refer to [the previous catalogue](https://github.com/SamG-Coder/ProcThreeTree/tree/c4a89c0). The [country index](../src/plants/country-ranges.js) derives country groups and taxon identifiers from R. Govaerts, [World Checklist of Vascular Plants v16](https://doi.org/10.34885/egs6-cp24), Royal Botanic Gardens, Kew (2026), used under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Each record links the preset's botanical name to an accepted species. This does not establish the origin of a cultivar or local form.

Reproduce the index with `node scripts/country-ranges.js <folder> --check` after extracting the two WCVP v16 CSV files into that folder. Omit `--check` to update it. No network connection is required by the editor. The [script](../scripts/country-ranges.js) lists the geographical codes and reviewed synonyms. It excludes introduced, extinct and doubtful records. The US includes the 50 states and DC. Shared areas such as Ireland and the cross-border Himalayan areas are omitted, so some native plants may be missing.

For example, the US scene selection includes Apple Tree. The native filter excludes it. The native filter includes Big Bluestem after a spelling check and leaves out Florida Maple pending a name-authority match. Missing evidence is not a claim that a plant is absent.

```js
import { countryCatalog, countrySource } from './src/index.js'

const { plants, native, target } = countryCatalog.usa
const firstSource = countrySource(native[0].botanicalName)
```
