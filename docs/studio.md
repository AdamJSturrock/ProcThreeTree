# TreeGen Studio guide

Start with the [illustrated English Oak tutorial](https://samg-coder.github.io/ProcThreeTree/docs/) or go directly to the [engine plugins and downloads](https://samg-coder.github.io/ProcThreeTree/docs/#engines).

[Open the editor](https://samg-coder.github.io/ProcThreeTree/) · [Download for offline use](https://samg-coder.github.io/ProcThreeTree/TreeGen.zip) · [Integration guide](rendering.md) · [Overview](../README.md)

## Arrange your workspace

On desktop, drag **Asset library** or **Inspector** by its title bar to float the panel. Drop it on either screen edge to dock it. Double-click the title bar to switch between docked and floating. Press **Esc** to cancel a drag.

- Resize from the inner edge of a docked panel or the bottom-right corner of a floating one. Double-click the divider to reset its width. With a divider focused, use the arrow keys to resize it. Hold Shift for larger steps.
- Close a panel with its header button. Reopen it from the viewport edge or the **Workspace** menu beside Undo and Redo. Use **H** for an unobstructed view.
- **Workspace → Compare statistics** widens the library and switches to Details. **Swap sides** docks the panels on opposite sides. **Reset layout** restores the default panel positions without changing the plant.
- On phones and smaller tablets, use the tree and sliders icons above the viewport. Drag a drawer's inside edge to resize it. Swipe the title bar towards the outer edge or tap **×** to close. The funnel beside Search shows the extra filters.

The browser remembers panel sizes, positions, visibility, library view and sort order locally when storage is available. Drawer widths are independent of the desktop arrangement.

## Viewport scale

Manual zoom, orbit angle and pan carry across model selections. If the next object is outside the view, use **Frame** or **F**. In a detail view the camera follows the corresponding feature when available.

The scale menu beside **Perspective** is available in Mesh, Path trace, Impostor and Forest. Plants, scenery and formations start on **Fit**. Individual rocks start at **4 m**. Choose **Fit** to frame each new selection or **15 cm**, **75 cm**, **2 m**, **4 m**, **10 m**, **25 m** or **60 m** to compare models at the same scale. The number measures the shorter viewport axis at the orbit target. An explicit choice carries across plant and rock selections. **F** frames the current specimen once. In Forest, **Fit** returns to Overview and scale is independent of the individual model. Viewport scale leaves export dimensions unchanged.

## Compare presets

Open any asset and select **Compare** next to the scale menu or **Workspace → Compare assets**. The editor pins a snapshot in A. Pick another asset in the library or edit its recipe to update B. Each pane shows the seed, measured height and triangle count. On portrait screens A appears above B.

Orbit, pan and zoom affect both panes. **Fit each** frames each shape independently. **True scale** uses a common camera distance. Select a metre span to lock both views to a particular scale. **Pin B** replaces the reference. Press Escape or use the close button to return to the current asset. Comparison shows the base meshes. Model exports use the editable asset.

[Browse ferns](ferns.md) and choose **Shape → Inspect frond** to study the leaflets. Tune **Unfurl**, **Frond arch** and **Frond width** on the whole plant.

[Try the crop library](crops.md) or select **Add tag → Edible** to include fruit trees and berry shrubs in the same search.

![Comparing tree geometry and mobile triangle counts in the expanded library](workspace.webp)

Choose **Grid** for thumbnails, **List** for common and botanical names or **Details** to compare preset measurements. In Details, click a column heading to sort, then click again to reverse. On narrower panels the values stack below the model name. The sort menu above the view buttons offers all fields in every layout.

| Field | Meaning |
| --- | --- |
| Category / Asset type | The category distinguishes conifers, broadleaf trees, palms and other groups. Asset type includes botanical, scenery and geological groups. |
| Region | First listed region. A + number indicates additional regions. Use tags to search all regions. |
| Height | Height parameter of the preset, in metres. |
| Tris | Triangle count at the preset seed and default inspection detail. |
| Game / Mobile | Triangle counts for the first mesh level when opening the preset with each quality profile. |
| Foliage | Leaf count for woody plants, stems for flowers and crops, fronds for ferns, planes for cards and surface counts for the new continuous meshes. |
| Created | First introduction of the preset. |
| Last updated | Last revision of that preset's recipe, profile, catalogue metadata or thumbnail. |

Click **Created** or **Last updated** to sort from oldest to newest. Click again to reverse. The editor shows local dates and times and sorts by the full UTC timestamp. Opening a model, editing a seed or saving a personal project leaves these catalogue timestamps unchanged. Use **Projects** for personal saves.

[Explore the nature collections and tree conditions](nature.md) or [set up advanced impostor baking](impostors.md).

[Browse the 25 rocks and formations](rocks.md) or [open the most recently changed models](https://samg-coder.github.io/ProcThreeTree/?library=details&sort=updated-desc).

Counts are precomputed. Changing the view or sort order does not rebuild the scene. A different seed, growth settings, card layout or material detail can change the result. Check the status bar for the actual model on screen.

## Save, recover and share

Open **Projects** in the status bar. The browser keeps the last successful edits for up to six designs. Edits to the same species or forest in one session update its entry. Select a row to restore it or use the cross to remove that local copy. Browser cleanup and private browsing can erase recent designs.

- **Save JSON** downloads a versioned recipe. Use **Ctrl+S** to save and **Ctrl+O** to open, or **Cmd** on macOS. The editor accepts older unversioned plant recipes and version 1 forests. Each file is limited to 64 KiB.
- **Copy link** puts the recipe in the URL fragment. Anyone with the link can read the settings. If clipboard access is unavailable, copy the selected text. Links made offline open the hosted editor.
- A plant recipe keeps the seed, shape, growth, materials and LOD settings. A forest recipe keeps the species pool and layout settings. Camera position, lighting, uploaded panoramas and generated meshes are excluded. Keep the release ZIP with the JSON if you need to reproduce a design with the same generator version.

## Tree collision

Open **LODs → Collision** on an individual tree. Choose **Trunk** for ground movement or **Trunk + limbs** for a few major branches. Use the capsule button to download just the JSON. The same settings apply to GLB, glTF, OBJ ZIP and the LOD bundle. Collision is off by default. See [the capsule format](rendering.md#tree-collision) for engine integration.

## Tree growth

[Open the age controls](https://samg-coder.github.io/ProcThreeTree/?age=12). Turn on **Shape → Tree growth**, select a site and press **Grow**. Pause to edit or export a particular year. Switch growth off to return to your original settings. [See the controls, site comparisons and limits](growth.md).

## Surface roots

Choose a tree, open **Shape → Roots** and select **Inspect roots**. **Root flare** controls the widening at the foot of the trunk. **Surface roots** sets how far the roots extend along the ground. Start at zero to see the compact base, then increase it to 0.8 to see the same roots spread and fork. The seed determines which roots stay nearly flush with the ground. **Frame tree** returns to the full tree.

Compare **River Red Gum** (0.27) with **Moreton Bay Fig** (0.84) to see how root spread and buttresses interact. To open a specific inspection, append `?species=River+Red+Gum&view=roots&surfaceRoots=0.27` to the editor URL. With no value supplied, the roots view uses 0.8.

The recipe saves both settings. Roots share the bark mesh, stay pinned in the wind rig and carry through to mesh LODs and exports. The geometry assumes a flat ground plane at Y = 0. It does not sample terrain. Specialised forms such as palms, tree ferns, mangroves and uprooted trees retain their own root systems.

## Browser agents and searchable controls

Open **Workspace → WebMCP tools** or **Projects → WebMCP** to inspect the [17 browser commands](webmcp.md). Open a dropdown and type part of a label or group name. Use the arrow keys and Enter, or tap a result. Escape dismisses the picker. The phone layout fits the space above the on-screen keyboard.

[Grass tiles](grass.md) opens from Workspace, Projects, a grass species or the forest inspector. A forest recipe keeps custom soil and grass settings. The individual tile export includes a separate ground recipe.

## Theme and forests

Open the **palette** in the top toolbar. Hover over a swatch or use Tab and the arrow keys to preview it. Click, tap or press Enter to keep it. Escape cancels the preview. **Follow system** switches between Grove and Pine as your device changes appearance.

The editor remembers the choice in your browser when local storage is available. A link such as [Midnight](https://samg-coder.github.io/ProcThreeTree/?theme=midnight&species=Manna+Gum) previews a theme without saving it. The URL values are `system`, `light` (Grove), `dark` (Pine), `coast`, `midnight`, `sandstone`, `graphite`, `plum`, `alpine`, `ember`, `lagoon`, `orchid` and `contrast`. The default viewport backdrop follows light or dark mode. Choosing a backdrop explicitly keeps it fixed. Themes leave lighting, models, recipes and downloads alone.

![Midnight workspace with the theme picker open](themes.webp)

[Forest mode](forest.md) uses the current library filters to grow groups of related trees. Save a recipe, export the meshlet buffers or frame a view from the trail.

## Species library

When the filter panel is collapsed, the active filters appear below Search. Select the × on a filter to remove just that condition, or choose **Clear filters** to reset the search and all filters. Favourites stay saved when you clear the filter.

Use [country collections](countries.md) to narrow the library. **All categories → Countries** shows every tagged plant, including crops. **Native range · Kew** shows plants with a native record for that country. **Country additions** shows one of 67 groups from 448 new models. **Ecuador** has [mainland and Galápagos filters](ecuador.md). Select a tree and open **Shape → Epiphytes** to [attach plants to its branches](ecuador.md#attach-plants-to-a-tree). **Madagascar** has [separate filters](madagascar.md) for the six native baobabs and for species recorded as native only in Madagascar. **Brazil biomes** filters [Brazil](brazil.md) by six recorded phytogeographic domains. The number beside each menu item is the unfiltered count. Search and tags can reduce it further.

Under **All categories → Regional palettes**, choose [Colombian mountain forest](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-forest&species=Quind%C3%ADo+Wax+Palm) or [Colombian páramo](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-paramo&species=Frailej%C3%B3n) to browse three mountain forest presets or eight páramo presets. Choose [Colombia](https://samg-coder.github.io/ProcThreeTree/?collection=colombia&species=Red+Mangrove) to see all 194 presets. [Compare the original six additions with the field photos](colombia.md).

Choose **All categories → Regional palettes → Kutch · 13** to browse [Kutch plants](kutch.md). Search for `Khejri` to find the existing *Prosopis cineraria* preset. Saved projects keep the name `Ghaf Tree`.

[Browse new bushes](https://samg-coder.github.io/ProcThreeTree/?collection=bushes). Australian scrub, garden and hedge, woodland margins, arid scrub, and dwarf and trailing shrubs each add eight models. Choose **Bushes & shrubs** to see all 105. Fountain, columnar, vase, prostrate, layered and cushion growth change the cane structure, branching and outline.

**Scene → Shader wind** previews branch sway and leaf flutter. [Export the GLB with a Three.js shader](skinning.md#shader-wind).

Choose **All categories → All new trees · 295** to browse the [arboretum](arboretum.md). Start with the 24 material studies or choose a regional collection. The original 640 asset IDs are unchanged.

Open **All categories → Nature expansion · 72** to browse the [nine new collections](collections.md). They include trees, berries, kitchen herbs, orchids, air plants, mosses, liverworts, lichens, fungi, marsh plants, shells, timber, corals and sponges. Every one of the 1,441 assets is in a named collection.

For the earliest models, choose **First 101 trees**, **Original trees**, **Original shrubs**, **Original grasses** or **Original wildflowers** in the same menu. Under **Tree categories**, **Fern** shows the two tree ferns. The **Ferns** asset type lists the 16 ground ferns.

Choose **Wild landscapes · 24** under **All categories** to browse six habitat groups. The **Landscape palettes** group lets you isolate four presets for one region. Select **Forest** to use that selection as the species pool. [Compare the six palettes and open example scenes](landscapes.md).

Click the **TreeGen Studio** logo or title to return to the default editor, clearing the current view and filters. Save any edits you want to keep first.

[Open Understorey](https://samg-coder.github.io/ProcThreeTree/?collection=understorey) to browse five regional trios of shrubs, grasses and wildflowers. [See the gallery and botanical references](understorey.md).

[Open Woodlands](https://samg-coder.github.io/ProcThreeTree/?collection=woodlands) to browse 15 additional trees. [Compare the silhouettes and leaves](woodlands.md).

Choose **Wildflowers** and select **Inspect bloom** under **Shape** to move the camera to an open flower. **Frame plant** returns to the whole patch. [View the comparison gallery](flowers.md).

Choose **All categories → Habitats · 25** to [browse regional plants](habitats.md). Switching plant type clears an incompatible tree category and keeps any compatible growth variant.

Open [Field collections](field.md) for 100 plants in ten regional groups. Choose one from the category menu, then narrow it by growth form or habitat. **Fit** keeps the whole specimen in view as you compare a flower with a tree.

Select **Trees**, **Bushes & shrubs**, **Grasses**, **Wildflowers**, **Crops** or **Ferns** in the plant library. Choose a growth variant to filter compatible species and apply it when you select a thumbnail. [Compare shrubs, grass and flower presets](plants.md) and learn how to switch between card layouts.

Search by common or botanical name, filter by category or star a favourite. Combine words from names and tags in any order. Try **Australia orchid**, **red fan** or **purple kitchen**. Grid, List and Details use the same filters. Favourites stay on this device when the browser allows local storage.

Use **Add tag** to combine regions, habitats, tree types, visible traits, bark and foliage. Every selected tag must match. The tags below the current species name are clickable. Select **+** to reveal the remaining tags, remove an active tag with **×**, or choose **Clear filters** to return to all 1,441 assets. Sort by name, preset height, type, category, first region or geometry statistics. Filtering leaves the current tree in the viewport until you select another.

Open [European conifers, tallest first](https://samg-coder.github.io/ProcThreeTree/?tags=europe,conifer&sort=height-desc) for a worked example. Locations and habitats are suggestions for scene design. A species can have several regions and the tags do not describe its entire range.

### Regional palettes

[Browse the 50 regional species](regions.md) or choose a region from **All categories → Regional palettes**. Each region filters the library to two trees, a shrub, a grass and a wildflower. Set the forest species limit to at least five to use all five together.

### Monterey Cypress

[Open the sheltered tree](https://samg-coder.github.io/ProcThreeTree/?species=Monterey%20Cypress&exposure=0) · [Open the exposed tree](https://samg-coder.github.io/ProcThreeTree/?species=Monterey%20Cypress&exposure=0.85)

![Seed 831 in shelter on the left and under coastal exposure on the right](monterey.webp)

Both trees use seed 831. Under **Shape → Coastal growth**, move **Exposure** from 0 to 1 to lower the crown, reduce windward foliage and extend the leeward branches. **Wind direction** sets the direction of growth downwind. Zero points along +X, 90° along +Z. The Wind toolbar button controls temporary animation independently.

The model approximates long-term coastal pruning. It does not simulate salt deposition or wind loads. See the [Gymnosperm Database description](https://s3.lite.msu.edu/res/msu/botonl/b_online/earle/cu/cup/macrocarpa.htm) and [Royal Botanic Gardens Victoria](https://hortflora.rbg.vic.gov.au/taxon/ad8abc98-5340-11e7-b82b-005056b0018f). In the module, try the following recipe.

```js
const tree = createTree({ species: 'Monterey Cypress', seed: 831, coastalExposure: 0.85, windAngle: 0 })
```

[Open a coastal cypress grove](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=california,coastal,windswept&count=1000). The trees share a prevailing wind with small variations in orientation.

### Centenary collection

[Open the 14 presets](https://samg-coder.github.io/ProcThreeTree/?collection=century). The gallery follows the table by row. In **Material**, use **Fruit colour** for Apple Tree and Sweet Orange. Their fruit uses crossed cutout cards in the same atlas as the leaves.

![Fourteen new tree presets](century.webp)

| Species | Botanical name | Details to inspect |
| --- | --- | --- |
| [Great Basin Bristlecone Pine](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Great+Basin+Bristlecone+Pine) | *Pinus longaeva* | Gnarled trunk and exposed windward snags |
| [Swiss Stone Pine](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Swiss+Stone+Pine) | *Pinus cembra* | Dense, tapering crown of alpine pine needles |
| [Himalayan Rhododendron](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Himalayan+Rhododendron) | *Rhododendron arboreum* | Scarlet flower heads and narrow leaves |
| [Mountain Birch](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Mountain+Birch) | *Betula pubescens subsp. czerepanovii* | Low, leaning clump with pale stems |
| [Andean Polylepis](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Andean+Polylepis) | *Polylepis tarapacana* | Multiple twisted leaders with copper-coloured bark |
| [Silver Tree Fern](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Silver+Tree+Fern) | *Cyathea dealbata* | Tall fibrous trunk and spreading fronds |
| [Chilean Wine Palm](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Chilean+Wine+Palm) | *Jubaea chilensis* | Thick column with a dense feathered crown |
| [Traveller’s Tree](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Traveller%E2%80%99s+Tree) | *Ravenala madagascariensis* | Opposing ranks of paddle leaves with split edges |
| [Sea Grape](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Sea+Grape) | *Coccoloba uvifera* | Round leaves with strongly coloured veins |
| [Argan Tree](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Argan+Tree) | *Sideroxylon spinosum* | Rugged low trunk and broad, open canopy |
| [Sweet Orange](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Sweet+Orange) | *Citrus × sinensis* | Rounded crown and orange fruit clusters |
| [Apple Tree](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Apple+Tree) | *Malus domestica* | Spreading crown and red fruit clusters |
| [Ghaf Tree](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Ghaf+Tree) | *Prosopis cineraria* | Fine compound foliage hanging from a wide crown |
| [Mexican Weeping Pine](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Mexican+Weeping+Pine) | *Pinus patula* | High tiers of descending needle sprays |

### Biome collection

[Browse the 20 biome presets](https://samg-coder.github.io/ProcThreeTree/?collection=biomes). The gallery follows the table from left to right. Each species link opens its editable preset.

![Twenty procedural trees for cold, dry, wet and tropical scenes](biomes.webp)

| Species | Botanical name | Details to inspect |
| --- | --- | --- |
| [Cuban Royal Palm](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Cuban+Royal+Palm) | *Roystonea regia* | Pale swollen stem with a green crownshaft |
| [Tamarack](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Tamarack) | *Larix laricina* | Gold needles on a narrow boreal crown |
| [Golden Wattle](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Golden+Wattle) | *Acacia pycnantha* | Golden sprays among blue-green phyllodes |
| [Quiver Tree](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Quiver+Tree) | *Aloidendron dichotomum* | Repeated forks topped with succulent rosettes |
| [Brazil Nut Tree](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Brazil+Nut+Tree) | *Bertholletia excelsa* | High crown above a long exposed bole |
| [Tasmanian Tree Fern](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Tasmanian+Tree+Fern) | *Dicksonia antarctica* | Arching fronds divided into paired pinnae |
| [Chilean Firebush](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Chilean+Firebush) | *Embothrium coccineum* | Scarlet flowers among dark leaves |
| [Doum Palm](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Doum+Palm) | *Hyphaene thebaica* | Forking stems with pleated fans |
| [Snow Gum](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Snow+Gum) | *Eucalyptus pauciflora* | Pale, leaning stems in a loose clump |
| [Siberian Fir](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Siberian+Fir) | *Abies sibirica* | Dense evergreen spire |
| [Guanacaste](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Guanacaste) | *Enterolobium cyclocarpum* | Low spreading umbrella crown |
| [Açaí Palm](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=A%C3%A7a%C3%AD+Palm) | *Euterpe oleracea* | Several slender stems sharing a base |
| [Desert Ironwood](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Desert+Ironwood) | *Olneya tesota* | Small lavender flowers on a dryland crown |
| [Kauri](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Kauri) | *Agathis australis* | Massive columnar trunk |
| [Lenga Beech](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Lenga+Beech) | *Nothofagus pumilio* | Wind-shaped red autumn canopy |
| [Loop-root Mangrove](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Loop-root+Mangrove) | *Rhizophora mucronata* | Arched stilt roots and descending braces |
| [Date Palm](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Date+Palm) | *Phoenix dactylifera* | Dense silver-green fountain of fronds |
| [Jack Pine](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Jack+Pine) | *Pinus banksiana* | Irregular tiers of needles |
| [Black Alder](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Black+Alder) | *Alnus glutinosa* | Several stems rising from wet ground |
| [Tualang](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Tualang) | *Koompassia excelsa* | Tall buttresses and an elevated crown |

### Canopy collection

[Open the ten canopy presets](https://samg-coder.github.io/ProcThreeTree/?collection=canopy). The gallery follows the table from left to right, starting with the top row. Search accepts names with or without accents and apostrophes, including `pohutukawa` and `parana`.

![The canopy collection rendered from their default recipes](canopy.webp)

| Species | Botanical name | Details to inspect |
| --- | --- | --- |
| [Pōhutukawa](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=P%C5%8Dhutukawa) | *Metrosideros excelsa* | Scarlet brush flowers on a low, leaning crown |
| [Norfolk Island Pine](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Norfolk+Island+Pine) | *Araucaria heterophylla* | Regular whorls of fine sprays on a narrow cone |
| [Grandidier’s Baobab](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Grandidier%E2%80%99s+Baobab) | *Adansonia grandidieri* | A tall, thick trunk with a short crown of palmate leaves |
| [Himalayan Birch](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Himalayan+Birch) | *Betula utilis* | Three white stems growing from a shared base |
| [Blue Palo Verde](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Blue+Palo+Verde) | *Parkinsonia florida* | Green bark and yellow flowers among fine leaflets |
| [Paraná Pine](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Paran%C3%A1+Pine) | *Araucaria angustifolia* | Long bare limbs with upward branches and terminal scales |
| [Persian Silk Tree](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Persian+Silk+Tree) | *Albizia julibrissin* | Pale pink flower clusters above a broad canopy |
| [Windmill Palm](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Windmill+Palm) | *Trachycarpus fortunei* | Pleated fans on a slender, fibrous trunk |
| [Fever Tree](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Fever+Tree) | *Vachellia xanthophloea* | Yellow-green bark and airy compound foliage |
| [American Tulip Tree](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=American+Tulip+Tree) | *Liriodendron tulipifera* | Gold leaves with four lobes and a notched tip |

### Forest collection

[Open the 20 presets](https://samg-coder.github.io/ProcThreeTree/?collection=forest). The gallery follows the table from left to right, starting with the top row.

![Forest collection rendered from the default recipes](forest.webp)

| Species | Botanical name | Selected tags |
| --- | --- | --- |
| [Norway Spruce](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Norway+Spruce) | *Picea abies* | temperate · boreal · mountain · evergreen · conical · drooping |
| [Douglas Fir](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Douglas+Fir) | *Pseudotsuga menziesii* | temperate · mountain · coastal · rainforest · evergreen · conical |
| [Black Spruce](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Black+Spruce) | *Picea mariana* | boreal · wetland · evergreen · columnar |
| [Eastern White Pine](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Eastern+White+Pine) | *Pinus strobus* | temperate · mountain · evergreen · tiered |
| [Japanese Black Pine](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Japanese+Black+Pine) | *Pinus thunbergii* | temperate · coastal · evergreen · windswept · tiered |
| [Deodar Cedar](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Deodar+Cedar) | *Cedrus deodara* | temperate · mountain · evergreen · tiered · drooping |
| [Canary Island Date Palm](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Canary+Island+Date+Palm) | *Phoenix canariensis* | subtropical · coastal · dry · evergreen · arching |
| [California Fan Palm](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=California+Fan+Palm) | *Washingtonia filifera* | desert · dry · riparian · evergreen · fan-shaped |
| [Cabbage Tree](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Cabbage+Tree) | *Cordyline australis* | temperate · coastal · wetland · evergreen · rosette |
| [Sugar Maple](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Sugar+Maple) | *Acer saccharum* | temperate · woodland · deciduous · autumn · orange · rounded |
| [American Sycamore](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=American+Sycamore) | *Platanus occidentalis* | temperate · riparian · woodland · deciduous · spreading |
| [Northern Red Oak](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Northern+Red+Oak) | *Quercus rubra* | temperate · woodland · deciduous · autumn · red · spreading |
| [Sweetgum](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Sweetgum) | *Liquidambar styraciflua* | temperate · subtropical · wetland · deciduous · autumn · red · conical |
| [European Hornbeam](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=European+Hornbeam) | *Carpinus betulus* | temperate · woodland · deciduous · rounded |
| [Southern Magnolia](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Southern+Magnolia) | *Magnolia grandiflora* | temperate · subtropical · woodland · evergreen · white · rounded |
| [Golden Trumpet Tree](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Golden+Trumpet+Tree) | *Handroanthus chrysotrichus* | tropical · subtropical · woodland · deciduous · yellow · spreading |
| [Silk Floss Tree](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Silk+Floss+Tree) | *Ceiba speciosa* | tropical · subtropical · dry · deciduous · pink · spreading |
| [Cork Oak](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Cork+Oak) | *Quercus suber* | mediterranean · dry · woodland · evergreen · spreading |
| [Marula](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Marula) | *Sclerocarya birrea* | savanna · dry · woodland · deciduous · spreading |
| [Moreton Bay Fig](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Moreton+Bay+Fig) | *Ficus macrophylla* | subtropical · rainforest · coastal · evergreen · spreading · buttressed |

### World collection

[Open the 10 presets](https://samg-coder.github.io/ProcThreeTree/?collection=latest). The gallery follows the table from left to right, starting with the top row.

![World collection rendered from the default recipes](latest.webp)

| Species | Botanical name | Details to inspect |
| --- | --- | --- |
| [Italian Stone Pine](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Italian+Stone+Pine) | *Pinus pinea* | A high, spreading umbrella of dark needles above a bare trunk |
| [Eastern Redbud](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Eastern+Redbud) | *Cercis canadensis* | Pink blossom clusters along the wood and heart-shaped spring leaves |
| [Joshua Tree](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Joshua+Tree) | *Yucca brevifolia* | Elbowed arms with dense, spiky rosettes at their tips |
| [Red Mangrove](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Red+Mangrove) | *Rhizophora mangle* | Arching prop roots that fork before they reach the ground |
| [Bismarck Palm](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Bismarck+Palm) | *Bismarckia nobilis* | Silver-blue pleated fans on long stalks around a stout stem |
| [European Larch](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=European+Larch) | *Larix decidua* | Gold autumn needles on drooping side shoots with upturned tips |
| [Rainbow Eucalyptus](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Rainbow+Eucalyptus) | *Eucalyptus deglupta* | Long strips of peeling green, ochre and mauve bark beneath a high crown |
| [Quaking Aspen](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Quaking+Aspen) | *Populus tremuloides* | Pale trunk with dark scars and rounded, toothed yellow leaves |
| [Golden Chain Tree](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Golden+Chain+Tree) | *Laburnum anagyroides* | Pendent yellow flower clusters among three-part leaves |
| [Kapok](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Kapok) | *Ceiba pentandra* | Tall buttresses, palm-like leaflets and a broad, tiered canopy |

### Global collection

[Open the global collection](https://samg-coder.github.io/ProcThreeTree/?collection=global).

![Ten species rendered from their default recipes](global.webp)

| Species | Botanical name | Details to inspect |
| --- | --- | --- |
| [African Baobab](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=African+Baobab) | *Adansonia digitata* | Swollen trunk with finger-like leaflets |
| [Coast Redwood](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Coast+Redwood) | *Sequoia sempervirens* | Tall straight trunk, reddish bark and a tapered crown |
| [Ginkgo](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Ginkgo) | *Ginkgo biloba* | Golden fans with notched rims and radiating veins |
| [Mediterranean Olive](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Mediterranean+Olive) | *Olea europaea* | Twisting, fluted trunk and silvery leaves |
| [Monkey Puzzle](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Monkey+Puzzle) | *Araucaria araucana* | Upturned branches in whorls with overlapping scales |
| [Dragon's Blood Tree](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Dragon%27s+Blood+Tree) | *Dracaena cinnabari* | Repeated forks ending in rosettes of sword-shaped leaves |
| [Indian Banyan](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Indian+Banyan) | *Ficus benghalensis* | Hanging roots and thicker props reaching the ground |
| [Royal Poinciana](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Royal+Poinciana) | *Delonix regia* | Scarlet flowers and green compound leaves in a shared atlas |
| [Bald Cypress](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Bald+Cypress) | *Taxodium distichum* | Flared base, root knees and copper autumn foliage |
| [European Beech](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=European+Beech) | *Fagus sylvatica* | Smooth grey bark and a dense, rounded crown |

### Original species

![The original 16 presets arranged in four rows](species.webp)

| Row | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| 1 | English Oak | Silver Birch | Red Maple | Blue Spruce |
| 2 | Golden Ash | Scots Pine | Cherry Bloom | Lombardy |
| 3 | Weeping Willow | River Red Gum | Flat-top Acacia | Japanese Maple |
| 4 | Coconut Palm | Atlas Cedar | Jacaranda | Italian Cypress |

Compare the curved limbs and hanging shoots of Weeping Willow with the flat crown of Acacia. Coconut Palm grows arching fronds with paired leaflets. Atlas Cedar and Japanese Maple form tiers of branches.

## Shape a specimen

1. Choose **Shape → Randomise** to vary the seed. Keep a seed you like and switch between **Natural**, **Sapling**, **Old growth** and **Windswept** to compare forms.
2. Adjust lean, branch spread, irregularity and density. Height sets the growth scale. In code, read `tree.bounds` for the actual dimensions.
3. Use **Shape → Inspect foliage** for a [close-up of any tree](shoots.md). Use **Inspect bloom** or **Inspect fruit** where available. Uncheck **Isolate selection** for branch context or press **F** to frame the whole tree. Under **Shape → Mesh detail** choose **Mobile · low poly**, **Game**, **Balanced** or **Close-up**. Mobile and Game set the matching LOD preset and preview the reduced base mesh. Balanced and Close-up restore full geometry. Set **Texture size** separately, from 128 to 2048 pixels. A manual **Material → Bark structure → Bark map size** overrides this for bark.
4. Use **Save** to keep the editable recipe. **Open** restores it. Version 0.1 recipes still load in 0.2, but the generation rules changed. Keep the original GLB or atlas if you need the exact silhouette.

## Inspect bark and foliage

[Compare the first 101 procedural leaf shapes and botanical references](foliage.md). Tree presets include species-specific leaf card proportions, margins and venation. Older saved recipes retain their own colours.

![Bark close-ups of oak, spruce, birch, gum, palm and beech](bark.webp)

*Top row — English Oak, Blue Spruce and Silver Birch. Bottom row — River Red Gum, Coconut Palm and European Beech.*

[Open an English Oak in the bark view](https://samg-coder.github.io/ProcThreeTree/?view=bark) or select **Material → Bark → Inspect bark** on any tree. The camera centres on the lower trunk. Orbit around it, then lower the sun to see the shadows inside the furrows. Press **F** to frame the whole tree.

| Control | Effect |
| --- | --- |
| Surface | Choose one of 25 patterns, from smooth bark to ironbark. |
| Bark scale | Change the spacing of the pattern and the corresponding trunk ridges while reusing the maps. |
| Pattern scale and groove depth | Control the size of the pattern and the depth of ridges on supported surfaces. |
| Grain lean | Slant the grain around a stem. |
| Loose strips and peel lift | Add attached strips of bark and change how far their tips stand out on peeling surfaces. |
| Rough base | Set the fraction of the trunk that retains mature bark. Use 1 to carry it to the top. |
| Young bark and twig smoothness | Tint new growth and soften the surface of small branches. |
| Weathering | Fade exposed fibres and vary staining around the roots. |
| Lichen | Control the coverage of pale-edged colonies. Set it to zero for clean bark. |
| Branch scars | Increase the number and size of healed sockets. Ringed bark omits these. |
| Bark relief | Adjust the normal strength and apparent depth of cracks at close range. |
| Bark map size | Choose **Auto** to follow the shared texture size, or set 256 to 2048 independently. |

The furrowed and plate finishes use the same seeded ridges for trunk displacement and PBR detail. Smaller chips and pores come from the maps. The [Rainbow Eucalyptus](https://samg-coder.github.io/ProcThreeTree/?view=bark&species=Rainbow+Eucalyptus) adds vertical bands of colour as successive bark layers peel away. Older recipes render with the updated bark.

![Twenty-five generated bark colour maps at a shared seed](bark-families.webp)

Open **Material → Bark structure** to adjust the controls supported by the selected surface. **Restore species bark** keeps your leaf edits. For an example with raised strips, inspect [Paperbark Maple](https://samg-coder.github.io/ProcThreeTree/?view=bark&species=Paperbark+Maple).

### Leaf designer

For autumn foliage, open **Material → Foliage** on an English Oak and set **Autumn progress** to 60%. The upper and outer leaves turn gold in patches before taking on the **Late colour**. Lower it to 0% to restore the original leaves. The same seed keeps the branches, leaf positions and wind unchanged.

These controls are available on broadleaf profiles. Save a recipe or export a GLB to keep the result. The leaf texture gets paler as the colour moves into the mesh, so import both the texture and vertex colours. An OBJ reader that ignores vertex colours will miss the patchwork. The seasonal preview under **Effects** stays temporary.

Open [Workspace → Settings](https://samg-coder.github.io/ProcThreeTree/?view=settings) or **Export → Foliage settings** to store default opacity for pines and other trees. Both start at 100%. For existing projects with blended leaves, turn on **Always export leaves at 100% (MASK)** to force cutout foliage in GLB, glTF and engine plugin files. [Foliage settings and Godot import results](spruce.md#foliage-opacity)

1. Open **Material → Foliage** and choose a **Leaf source** from the 612 trees and shrubs, or choose a general **Profile**. The tree keeps its branching, leaf colour and bark. **Restore native leaf profile** returns the blade and arrangement to the original species.
2. Expand **Leaf shape and edge**. Try lobes on Japanese Maple, paired leaflets on Silver Wattle or needle bundles on Radiata Pine. Available sliders follow the profile.
3. Under **Arrangement and growth**, change the spacing and choose alternate, opposite, whorled or spiral growth. Curl, twist, folding and cupping affect the mesh. Try **Leaf maturity** on Lancewood.
4. Under **Veins and finish**, change vein direction and width, colour variation or blemishes. Bark and leaf roughness are independent. Underside tint and transmission use the live shader and do not bake into ordinary PBR maps.
5. Choose **Flowers, fruit and cones → Growth** for a separate accent. Adjust colour, frequency and size. Choose **Leaves only** to remove the accent or **As grown** to return to the preset.

![Bark colour and normals followed by leaf colour and normals](maps.webp)

**Material** offers 25 bark types and 33 foliage profiles. Tune weathering, relief, veins, blemishes and roughness. Each quadrant of the leaf atlas varies shape, colour and wear. Select a map to inspect it and download a PNG. The **Flame**, **Redbud**, **Raceme**, **Magnolia**, **Floss**, **Brush** and **Silk** profiles share the atlas between foliage and flowers. Adjust **Leaf colour** and **Flower colour** independently.

**Export → PBR textures** includes the recipe, three maps each for bark and leaves, and a grayscale **bark-height.png**. Bright pixels represent raised bark. Albedo stores colour, normal stores tangent-space detail and ORM packs ambient occlusion, roughness and metallic into red, green and blue. With mipmaps, 2048px bark and 512px foliage use about 68 MiB of GPU memory. Setting both to 2048px uses about 128 MiB before geometry or impostors.

## Path tracing

In **Mesh**, use the lighting button to adjust **Rim light** and **Ground bounce**. The rim separates the silhouette from the background. Ground bounce controls a warm fill from below. Switch to **Path trace** to calculate light transfer between surfaces.

[Open the path-traced editor](https://samg-coder.github.io/ProcThreeTree/?view=path&species=Great+Basin+Bristlecone+Pine). Choose **Path trace** above the viewport. Use the **Scene** tab or sun icon to open the controls. On a narrow screen, open the inspector first. The preview traces the full tree, including alpha-cutout leaves and bark detail.

![Clear sky with snow, golden hour with sand and blue hour with earth](path.webp)

| Control | What changes |
| --- | --- |
| Skybox | Clear sky, Overcast, Golden hour, Blue hour or Softbox studio. Each preset sets the sun elevation, power, radius and sky brightness. |
| Load panorama | Choose a 2:1 equirectangular Radiance HDR, JPEG or PNG on your device. Loading a panorama switches off the separate sun. Increase **Intensity** to add one. |
| Ground | Studio matte, Grass, Earth, Sand or Snow. **Off** leaves the sky visible below the horizon. |
| Ground reflectance | Changes how much light the ground reflects. Try grass and snow with the same camera and sun. |
| Sky rotation | Turns the sky around the tree. **Sun direction** sets the direct light independently. |
| Sun radius | Larger angles produce softer shadow edges. |
| Exposure | Brightens or darkens the image without restarting the render. |
| Indirect light | Scales the light returned from secondary paths once. At zero only the direct sun and visible environment remain. |
| Leaf transmission | Adjusts the proportion of light scattered through thin foliage, including the colour of filtered sunlight. |
| Samples | 8–512 paths per pixel. The default is 128. Raise the limit for cleaner shadows. |
| Bounces | Up to eight indirect scattering steps, with four by default. More bounces can bring light deeper into the canopy. |
| Resolution cap | **Native** follows the viewport drawing buffer by default. Optional caps from 256 to 4096 pixels limit its longest edge. Use 512 or 768 for faster iteration. The sample counter shows the actual trace dimensions. |
| Denoise preview | Applies a light edge-aware filter that fades to zero at 16 samples. Toggle it without losing samples. |

The editor shows the regular mesh while you move, then progressively refines the image once the camera settles. Changing the camera, geometry, light or environment starts a fresh image. Wind, wireframe, grid and turntable controls are disabled in this mode. Click the **spp** counter after one sample to pause or resume. **Export → Viewport** saves the current scene, including the background and display adjustments. The scene settings and any imported panorama stay local to this editor session. Mesh files, recipes and impostor bakes contain no path-traced lighting.

Rendering speed depends on the GPU, resolution, canopy complexity and bounce count. Early samples can be noisy. If the browser lacks floating-point render targets or the tree is too large, use **Mesh** or reduce the mesh detail and leaf density. [Technical details](rendering.md#progressive-path-tracing)

## Model effects

Open [**Effects**](https://samg-coder.github.io/ProcThreeTree/?view=effects) beside **Compare** in the model viewport. On narrow screens, tap the sparkles icon. Try **Autumn**, **Rain** and **Storm** together, then press **Split view** and drag the handle across the crown. The original stays on the left and the test stays on the right. Orbit and zoom to check both sides at the same scale.

![Twelve previews of a single English oak in the order shown in the Effects dropdown](model-effects.webp)

| Layer | Choices | What to look for |
| --- | --- | --- |
| Season | Spring, Summer, Autumn, Winter | New growth and petals, summer greens and pollen, turning and falling leaves, then frost and leaf loss on deciduous trees. Evergreens retain their needles. |
| Environment | Rain, Snow, Mist, Moss | Wet highlights and puddles, powder on upward surfaces, fog close to the ground and moss on sheltered bark or stone. |
| Damage | Drought, Insects, Storm, Fire | Drying leaves, bite holes, windward foliage loss and soot with glowing cracks. Use **Inspect foliage** for a closer look at insect damage. |

Choose one tile per row. Move its slider to adjust strength. Select the same tile again to remove that layer. The eye button shows the original without clearing the test. **Pause** freezes effect motion while you inspect a detail. Motion starts paused if your device requests reduced motion. Use the arrow keys on the split handle to move it or press **Escape** there to return to a single view. **Clear** removes all three layers.

[Export → Sprite & sheet](sprites.md) can bake the selected layers into the sprite. Effects leave the recipe, project link, undo history, mesh, PBR maps, viewport PNG and impostor atlas unchanged. Reloading clears the test. For a condition stored in the recipe, choose **Shape → Growth form**.

Effects run on real-time meshes, LOD previews and lit impostors. Forest, Compare, Path trace and impostor diagnostic views suspend them. An impostor uses its captured colours, normals and depth to estimate leaf coverage. It cannot reveal branches hidden by the foliage when it was baked. Use Mesh to inspect individual leaves and branches.

## Preview and export

For 2D games, open **Export → Textures & images → Sprite & sheet**. Choose a single image, wind animation or directional views. Set the frame resolution, resize filter, style and target engine. [Preview and import the exported sheet](sprites.md).

For wind and interaction, choose [**Export → Skeletal mesh**](https://samg-coder.github.io/ProcThreeTree/?view=rig&species=English+Oak&profile=game&v=2.12.1). Switch to three instances, push one branch and compare it with the others. The download contains one skinned model and an optional wind clip. [Read the skeletal mesh guide](skinning.md).

Use [**Export → Roblox Studio**](https://samg-coder.github.io/ProcThreeTree/?view=roblox&species=English+Oak) for an individual model. Choose a textured GLB or a blocky RBXMX with editable parts, then check the size in studs in the preview. [See both import workflows](exports.md#roblox-studio).

Open **Lighting** and try Daylight, Sunset or Dark. Change the sun angle and sky intensity to check surface detail. Use **LODs → Bake & preview** to compare the result with the full mesh. Orbit the camera and move the sun without rebaking. Changing the model or its capture settings automatically refreshes an active impostor preview. The previous capture stays visible while the new one bakes. Select **Mesh** to return or cancel a bake.

[Inspect join](https://samg-coder.github.io/ProcThreeTree/?view=join) in **Material** frames the first fitted branch collar. The control is available on trees that have an eligible main limb. Try moving the sun to a low angle, then compare **Balanced** and **Close-up**.

### Build a set of levels

1. Open [LODs](https://samg-coder.github.io/ProcThreeTree/?view=lod). Pick **Full detail**, **Game** or **Mobile · low poly** under **Geometry preset**. The preset determines the base mesh in both single-model and bundle exports. **Mesh levels** includes LOD 0. Pick one to six. **Final impostor** is optional and adds one extra level.
2. Choose one of the [seven impostor methods](impostors.md) or **Mesh only**. **Full sphere** and **Latitude rows** support cameras below a model. **Advanced impostors** contains the capture, blend, lighting and map export controls.
3. Click any level to preview its geometry. **Below** is the projected tree height as a percentage of the viewport. For example, 20% on a 1080p screen means 216 pixels. Enter descending values or click **Auto balance** to derive switches from the tree's triangle count and number of levels. Editing a value keeps it fixed across tree changes.
4. Enable **Follow camera** and zoom out. **Switch buffer** adds hysteresis to avoid repeated swaps near a boundary. With a 20% switch and an 8% buffer, the higher level returns at 21.6%. Switching is discrete.
5. Choose **Bundle format** and **Export LOD bundle**. The ZIP contains one file per mesh, `lod.json` with screen thresholds, bounds and triangle counts, `recipe.json` with the editor settings, and the selected atlas if enabled. Import the recipe to edit again. Use the [runtime example](rendering.md#screen-size-lods) to switch levels in Three.js.

### Export a single asset

Focus **Export** and press the down arrow to open the menu. Use the up and down arrows to move between actions, Enter to select one and Escape to return to **Export**. Expand **Misc** for the additional file formats.

**Export → Misc → Leaf transforms** downloads a JSON file of the current tree’s attachment IDs and transforms for each mesh LOD. **Shape → Custom leaves** previews a drawn blade or an imported GLB or OBJ. [Read the custom leaves guide](custom-leaves.md) for coordinates, sizing and GLB export.

**Export → Wavefront mesh** writes a single OBJ with normals, UVs and vertex colours. **Model + materials** writes an OBJ ZIP with an MTL, colour and normal textures, leaf opacity and PBR maps. Keep the unzipped files together. OBJ support for vertex colours and transparency varies by importer. **3D model · Binary** writes a GLB and **3D model · JSON** writes a self-contained glTF. FBX and the **Misc** formats USDZ, PLY and STL also use the selected profile’s LOD 0. Use **Export → Viewport** in mesh mode for a transparent PNG.

For an animated tree in Unity, Unreal or Godot, choose **Engine plugins**. For a full source mesh with Nanite enabled on import, choose **Unreal Nanite**. Both actions write `.treegen` files. The Blender add-on also accepts the **Misc → BlenderCLI** `.ptt` format. See [engine setup, wind controls and format limits](engines.md).

For fruit, blossoms or whole wildflower patches, export **Close-up · 3D**. [See reloaded models and importer settings](exports.md). Isolating a shoot changes the viewport and its PNG capture. The model export keeps the full plant.

**Export → Impostor atlas** bakes the current tree if needed and downloads a ZIP. It includes `atlas.json`, `colour.rgba`, `surface.rgba` and two PNG previews. Choose **Output → Packed + PNGs** for individual maps. Load the [raw atlas in Three.js](rendering.md#rendering-many-trees) to render distant trees without creating their source meshes.

| Control | Action |
| --- | --- |
| Drag / right drag / scroll | Orbit / pan / zoom |
| **F** | Frame the tree |
| **H** | Toggle the sidebars |
| **Ctrl** or **Cmd** + **Z** | Undo a recipe edit |
| **Ctrl** or **Cmd** + **Shift** + **Z** | Redo |
