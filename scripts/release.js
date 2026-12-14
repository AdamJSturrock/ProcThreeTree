import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { zipSync, unzipSync } from 'fflate'
import { spriteProjects } from './sprite-projects.js'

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
const downloads = []
function archive(filename, files) {
  const zipped = zipSync(files)
  const extracted = unzipSync(zipped)
  for (const [path, bytes] of Object.entries(files))
    if (!bytes.equals(extracted[path])) throw Error(filename + ' failed verification at ' + path)
  writeFileSync(join(output, filename), zipped)
  downloads.push(filename)
}
const modelNotices = {
  'tree-prompt/LICENSE-2.0.txt': readFileSync('editor/tree-prompt/LICENSE-2.0.txt'),
  'tree-prompt/NOTICE.md': readFileSync('editor/tree-prompt/NOTICE.md'),
}
if (!html.includes(readFileSync('editor/tree-prompt/english.bin').toString('base64')))
  throw Error('The standalone editor is missing the trained tree model')
archive('TreeGen.zip', {
  'TreeGen.html': html,
  ...modelNotices,
  LICENSE: readFileSync('LICENSE'),
  'Field-references.md': readFileSync('src/studies/NOTICE.md'),
})

const guide = {}
mkdirSync(join(output, 'docs/screens'), { recursive: true })
const shots = readdirSync('docs/screens')
  .filter((file) => /^[a-z-]+\.(?:png|jpg)$/.test(file))
  .sort()
for (const entry of [
  'index.html',
  'treegen.svg',
  'guide.css',
  'guide.js',
  ...shots.map((s) => 'screens/' + s),
]) {
  const path = 'docs/' + entry
  guide[path] = readFileSync(path)
  writeFileSync(join(output, path), guide[path])
}
const readme = { 'README.md': readFileSync('docs/engines.md'), LICENSE: readFileSync('LICENSE') }
archive('TreeGen-Guide.zip', { ...guide, ...readme })

// This kit runs with just Node. Include the four source plugins, never a
// developer's local build products, editor project or Python caches.
await import('./blender-bridge.js')
const kit = {
  'dist/TreeGen.html': html,
  ...modelNotices,
  'scripts/bridge.js': readFileSync('scripts/bridge.js'),
  'package.json': Buffer.from(
    JSON.stringify({ private: true, type: 'module', scripts: { bridge: 'node scripts/bridge.js' } }),
  ),
  ...readme,
}
function include(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = dir + '/' + entry.name
    if (
      entry.isDirectory() &&
      !['__pycache__', 'Binaries', 'Intermediate', 'Saved', '.godot'].includes(entry.name) &&
      !entry.name.startsWith('.')
    )
      include(path)
    else if (
      entry.isFile() &&
      /\.(?:cs|cpp|h|shader|hlsl|asmdef|meta|uplugin|json|gd|gdshader|uid|cfg|py)$/.test(path)
    )
      kit[path] = readFileSync(path)
  }
}
include('plugins')
for (const file of ['generator.cjs', 'species.json', 'NOTICE.txt'])
  kit['dist/blender/' + file] = readFileSync('dist/blender/' + file)
const plugins = {
  Unity: 'unity/package.json',
  Unreal: 'unreal/TreeGen/TreeGen.uplugin',
  Godot: 'godot/addons/treegen/plugin.cfg',
  Blender: 'blender/treegen.py',
}
for (const [platform, entry] of Object.entries(plugins)) {
  if (!kit['plugins/' + entry]) throw Error('Missing plugin entry ' + entry)
  const files = { ...readme }
  for (const [path, bytes] of Object.entries(kit)) {
    if (
      path.startsWith('plugins/' + platform.toLowerCase() + '/') ||
      (platform === 'Blender' && path.startsWith('dist/blender/'))
    )
      files[path] = bytes
  }
  archive('TreeGen-' + platform + '.zip', files)
}
const offlineGuide = guide['docs/index.html']
  .toString()
  .replaceAll('https://samg-coder.github.io/ProcThreeTree/?', '../dist/TreeGen.html?')
archive('TreeGen-Engines.zip', { ...kit, ...guide, 'docs/index.html': Buffer.from(offlineGuide) })

// Generate the same small sample used by the native importer tests.
execFileSync(process.execPath, ['scripts/engine-fixture.js', 'dist/fixtures'], { stdio: 'inherit' })
const sample = { ...readme }
for (const source of ['Oak.json', 'Oak.treegen', 'OakNanite.treegen', 'Oak.ptt', 'Oak.obj', 'Oak.fbx'])
  sample[source] = readFileSync('dist/fixtures/' + source)
archive('TreeGen-Oak.zip', sample)

archive('TreeGen-2D-projects.zip', spriteProjects())

const npm = process.env.npm_execpath ? [process.execPath, process.env.npm_execpath] : ['npm']
const [info] = JSON.parse(
  execFileSync(
    npm[0],
    [...npm.slice(1), 'pack', '--json', '--ignore-scripts', '--pack-destination', output],
    {
      encoding: 'utf8',
    },
  ),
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
    assert.ok(compareStudy({species:'English Oak'}).current.diameter>0)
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
const links = [
  ...guide['docs/index.html'].toString().matchAll(/releases\/download\/v([^/]+)\/([^"]+)"/g),
]
const assets = [...downloads, info.filename]
// The recorded grove is a separate release asset, independent of the Studio build.
const grove = '2.7.0/TreeGen-Grove.zip'
if (
  !links.length ||
  links.some(
    ([, tag, file]) => tag + '/' + file !== grove && (tag !== version || !assets.includes(file)),
  ) ||
  assets.some((file) => !links.some((m) => m[2] === file))
)
  throw Error('Guide downloads do not match the release')
const sums = ['index.html', ...assets, ...Object.keys(guide)]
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
