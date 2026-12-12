import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { zipSync, unzipSync } from 'fflate'

const { name, version } = JSON.parse(readFileSync('package.json'))
const output = resolve('dist/site')
const html = readFileSync('dist/TreeGen.html')
if (
  !html.includes('v' + version) ||
  /<(script[^>]* src=|link rel="stylesheet")/i.test(html.toString().split('<script type="module">')[0])
)
  throw Error('Run npm run build before packaging the current version')
rmSync(output, { recursive: true, force: true })
mkdirSync(output, { recursive: true })
writeFileSync(join(output, 'index.html'), html)
const archive = zipSync({
  'TreeGen.html': html,
  LICENSE: readFileSync('LICENSE'),
  'Field-references.md': readFileSync('src/studies/NOTICE.md'),
})
if (!html.equals(unzipSync(archive)['TreeGen.html'])) throw Error('Offline ZIP failed verification')
writeFileSync(join(output, 'TreeGen.zip'), archive)

const [info] = JSON.parse(
  execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', output], {
    encoding: 'utf8',
  }),
)
if (info.filename !== name + '-' + version + '.tgz') throw Error('Unexpected package name')
// Run outside the source package scope so that a bare import cannot resolve
// through the working copy's package.json instead of the actual tarball.
const temp = mkdtempSync('dist/verify-')
try {
  writeFileSync(join(temp, 'package.json'), '{"type":"module"}')
  const dest = join(temp, 'node_modules', name)
  mkdirSync(dest, { recursive: true })
  execFileSync('tar', ['-xzf', join(output, info.filename), '-C', dest, '--strip-components=1'])
  writeFileSync(
    join(temp, 'verify.js'),
    `
    import {studyReference,compareStudy,createTree,createMeshLOD,createTreeColliders,createTreeRig,createSkinnedInstances,createWindClip} from 'threejs-tree-gen'
    import {Matrix4} from 'three'
    import assert from 'node:assert/strict'
    assert.equal(studyReference('English Oak').botanicalName, 'Quercus robur')
    assert.ok(compareStudy({species:'English Oak'}).changes.includes('radius'))
    const tree = createTree({resolution:128,growth:{age:12}})
    const lod = createMeshLOD(tree,0.12)
    assert.ok(createTreeColliders(tree).capsules.length)
    assert.ok(lod.stats.triangles>0 && tree.stats.triangles>lod.stats.triangles)
    lod.dispose()
    const rig = createTreeRig(tree,{profile:'mobile', maxBones:32})
    const batch = createSkinnedInstances(rig,[new Matrix4(), new Matrix4().makeTranslation(10,0,0)])
    batch.updateWind(1)
    assert.ok(createWindClip(rig).tracks.length && batch.boneTexture.image.data.every(Number.isFinite))
    batch.dispose()
    rig.dispose()
    tree.dispose()
  `,
  )
  execFileSync(process.execPath, [join(temp, 'verify.js')], { stdio: 'inherit' })
} finally {
  rmSync(temp, { recursive: true, force: true })
}
const sums = ['index.html', 'TreeGen.zip', info.filename]
  .map(
    (file) =>
      createHash('sha256')
        .update(readFileSync(join(output, file)))
        .digest('hex') +
      '  ' +
      file +
      '\n',
  )
  .join('')
writeFileSync(join(output, 'SHA256SUMS'), sums)
console.log(sums)
