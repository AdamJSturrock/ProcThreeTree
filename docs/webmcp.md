# WebMCP in TreeGen Studio

The [editor bridges](engines.md#local-calls) expose the same registry on loopback. For `treegen_export`, use `objFile` for one OBJ or `obj` for a ZIP with materials. In Forest view, use `forestGLB` for the instanced stand and terrain or `forestBuffers` for the meshlet archive. Other model formats include `fbx`, `engine` and `nanite`. The tool opens **Export → Misc** automatically for `leafTransforms`, `usdz`, `ply`, `stl` and `ptt`. [Leaf transforms](custom-leaves.md) is available for trees and shrubs with procedural foliage. Use `treegen_pack` or `treegen_nanite` through the bridge for direct binary transfers.

Open the [tool panel](https://samg-coder.github.io/ProcThreeTree/?view=webmcp&v=2.11.0) directly or choose **Workspace → WebMCP tools**. On a phone use **Projects → WebMCP**. The panel shows registration status and lets you search tool names, descriptions and input schemas. Close the panel before asking an agent to edit a model.

A browser with WebMCP and a compatible agent can call these tools while the editor tab is open. Try asking the agent to “Find Bearberry, grow a vase-shaped bush 0.8 metres high with seed 42, then bake an eight-view ring impostor and prepare the GLB.”

Studio registers with [the browser's WebMCP API](https://developer.chrome.com/docs/ai/webmcp/updates). It detects `document.modelContext` and supports older implementations with `navigator.modelContext`. The enable switch unregisters this page's tools and remembers the choice on this device where storage permits. A browser without the API still runs the editor and its local JavaScript interface. TreeGen does not run a remote MCP server, listen on a port or install a ChatGPT connector.

## Using the tools

| Tool | What it does |
| --- | --- |
| `treegen_search` | Find common names, botanical names and tags. Filter by kind and paginate with offset and limit. Each asset includes its reference status. |
| `treegen_select` | Open a result by its stable numeric ID with an optional seed. |
| `treegen_state` | Inspect the current model, view, wind, LOD, forest or grass settings and busy state. Pass `study: true` for measurements and a same-seed preset comparison. |
| `treegen_controls` | Read the available parameters and bounds for the active species. |
| `treegen_edit` | Change a group of recipe fields as one undoable edit. Use metres and hex colours. |
| `treegen_growth` | Simulate age, water, soil, sunlight, terrain, fertility and prevailing wind. |
| `treegen_wind` | Preview sway and leaf flutter on a flexible mesh. Optional `flutterHz` sets a primary rate from 0 to 12 Hz. |
| `treegen_lod` | Set the LOD profile, level count, collision type and bundle format. |
| `treegen_impostor` | Choose a capture method, grid, tile size, sampling, parallax and lighting. Waits for the bake. |
| `treegen_preview` | Show the mesh or impostor. Return to the mesh before starting a new design. |
| `treegen_history` | Undo or redo one model change. |
| `treegen_forest` | Start a seeded stand using a catalogue search or the current species. Check the busy state before exporting. |
| `treegen_grass` | Design a grass tile, inspect dirt and grass settings or apply them to a loaded forest with `applyToForest`. |
| `treegen_project` | Read an editable recipe and a shareable project URL. An open grass tile returns its ground settings. |
| `treegen_export` | Focus the requested export in the editor for the user to confirm. |
| `treegen_themes` | List the theme IDs and current preference. |
| `treegen_set_theme` | Set the editor appearance. |

Only use a trusted browser agent. A connected agent can read the current recipe and change the visible editor. A project URL embeds the recipe in its fragment. Treat the link like the recipe when sharing it. The tools have no arbitrary script, filesystem, network request or message-sending command. File downloads require the user's final click. Normal editor recovery and storage still apply.

## Local integration

The hosted and offline builds expose the same validated operations to scripts running in the page. Try this in the editor's developer console.

```js
const { list, call } = window.treeGenStudio
console.table(list().map(({ name, description }) => ({ name, description })))
const { assets } = await call('treegen_search', { kind: 'shrub', search: 'Bearberry' })
await call('treegen_select', { id: assets[0].id, seed: 42 })
await call('treegen_edit', { height: 0.8, variant: 'vase' })
await call('treegen_impostor', { system: 'ring', grid: 8, tile: 128 })
const { project, url } = await call('treegen_project')
await call('treegen_export', { format: 'glb' })
```

Call operations sequentially. Unknown tools and invalid parameters reject the promise. Native tool executions return JSON text. Local calls return structured values. The local interface is independent of browser registration.

### Inspect field references

```js
const { study } = await window.treeGenStudio.call('treegen_state', { study: true })
console.table(study.metrics)
console.log(study.reference.sources, study.current, study.baseline)
```

The call measures the individual base model, including when another view is open. It leaves the editor untouched. The [field reference guide](studies.md) explains source matching and measurement limits.

## Register a tool in your own Three.js application

The npm module exports a reusable registry. It validates flat objects of strings, booleans, integers and finite numbers. Supported constraints include required fields, enumerations, numeric bounds, string length limits and patterns. Unknown fields are rejected. Pass a signal to cancel before dispatch or forward it from a handler to cancellable work.

```js
import { createToolRegistry, findAssets } from 'threejs-tree-gen'

const tools = createToolRegistry([{
  name: 'find_plants',
  description: 'Find up to ten plants by name or habitat.',
  properties: { search: { type: 'string', maxLength: 100 } },
  required: ['search'],
  readOnly: true,
  run: ({ search }) => findAssets({ search }).slice(0, 10).map(a => a.name)
}])
const unregister = await tools.register()
const names = await tools.call('find_plants', { search: 'alpine' })
// When your application unmounts
unregister?.()
```
