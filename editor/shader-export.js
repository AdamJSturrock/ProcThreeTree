import { zipSync, strToU8 } from 'fflate'
import source from '../src/wind.js?raw'
import { glb } from './export.js'

export async function shaderBundle(model, settings) {
  const readme = `# TreeGen shader wind

Load model.glb with Three.js GLTFLoader and a WebGLRenderer. Import wind.js
from the same folder. It uses the same installed three package as your app.

\`\`\`js
import { attachTreeWind } from './wind.js'
const { scene: tree } = await loader.loadAsync('./model.glb')
scene.add(tree)
const wind = attachTreeWind(tree, { height: ${model.parameters.height} })
renderer.setAnimationLoop(ms => {
  wind.update(ms / 1000, ${settings.strength}, ${JSON.stringify({ speed: settings.speed, direction: settings.direction, flutter: settings.flutter, flutterHz: settings.flutterHz })})
  renderer.render(scene, camera)
})
// Call wind.dispose() before releasing the model.
\`\`\`

The GLB is static until the host applies a shader. On generated leaf meshes
_WIND is a normalized four-component vertex attribute. R is the base-to-tip
weight, G is a stable phase in turns, B is flexibility, A is the blade span
in metres capped at one metre. GLTFLoader exposes it as _wind. Keep it in
mesh optimizers and importers. The example displaces tips in the vertex
shader and in shadow passes, with a separate, slower canopy sway.
Direction is in degrees from +X towards +Z. Strength and flutter range
from 0 to 2. Speed scales time. Optional flutterHz sets the primary leaf
frequency before speed scaling (0 keeps the original per-leaf variation).
A second harmonic-like component remains at 1.71 times the primary frequency. Set strength to zero to restore the rest pose.

You can also use this module with a TreeGen skinned GLB. It leaves branch
motion to the skeleton and layers flutter on top of the leaf weights.
`
  return zipSync(
    {
      'model.glb': new Uint8Array(await glb(model)),
      'wind.js': strToU8(source),
      'README.md': strToU8(readme),
    },
    { level: 1 },
  )
}
