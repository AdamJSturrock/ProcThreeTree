import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createTree, createMeshLOD } from '../src/index.js'
import { enginePack, ptt } from '../editor/engine-pack.js'
import { meshFile, objMesh } from '../editor/export.js'
import { plantProject } from '../editor/projects.js'
const path = process.argv[2] ?? 'dist/fixtures'
mkdirSync(path, { recursive: true })
const tree = createTree({
  species: 'English Oak',
  seed: 413,
  resolution: 128,
  height: 9.3,
  radius: 0.33,
})
const model = createMeshLOD(tree, 0.028)
const lod = { profile: 'mobile', count: 3, system: 'none', collision: 'branches' }
const pack = enginePack(tree, lod, { flutterHz: 3 })
const meta = JSON.parse(
  new TextDecoder().decode(pack.subarray(8, 8 + new DataView(pack.buffer).getUint32(4, true))),
)
writeFileSync(join(path, 'Oak.json'), JSON.stringify(plantProject(tree.recipe, lod), null, 2))
writeFileSync(join(path, 'Oak.treegen'), pack)
writeFileSync(join(path, 'OakNanite.treegen'), enginePack(tree, { nanite: true, collision: 'branches' }))
writeFileSync(join(path, 'Oak.ptt'), ptt(model, 'mobile'))
writeFileSync(join(path, 'Oak.obj'), objMesh(model))
writeFileSync(join(path, 'Oak.fbx'), new Uint8Array(await meshFile(model, 'fbx')))
console.log({
  height: meta.height,
  triangles: meta.levels.map((l) => l.parts.reduce((sum, p) => sum + p.i / 3, 0)),
  capsules: meta.capsules.length,
})
model.dispose()
tree.dispose()
