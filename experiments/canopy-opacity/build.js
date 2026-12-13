import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const dir = 'experiments/canopy-opacity/'
const read = (file) => readFileSync(file, 'utf8')
const result = await build({
  entryPoints: [dir + 'app.js'],
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  target: 'es2022',
})
const font = readFileSync(
  'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
).toString('base64')
const styles = read(dir + 'style.css').replace('__INTER__', font)
const notices = [
  'LICENSE',
  'src/studies/NOTICE.md',
  ...['three', 'fflate', '@fontsource-variable/inter'].map(
    (name) => 'node_modules/' + name + '/LICENSE',
  ),
]
  .map((path) => path + '\n' + read(path))
  .join('\n')
  .replaceAll('--', '- -')
const html = read(dir + 'index.html')
  .replace('/* CSS */', () => styles)
  .replace('/* JS */', () => result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
mkdirSync('dist', { recursive: true })
writeFileSync('dist/TreeGen-Canopy-Opacity.html', html + '\n<!--\n' + notices + '\n-->\n')
