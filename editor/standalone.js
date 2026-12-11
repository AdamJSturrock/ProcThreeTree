import { readFileSync, writeFileSync } from 'node:fs'
const read = (path) => readFileSync(path, 'utf8')
const result = read('dist/index.html')
  .replace(
    /<link rel="stylesheet" crossorigin href="([^"]+)">/,
    (_, path) => '<style>' + read('dist/' + path) + '</style>',
  )
  .replace(
    /<script type="module" crossorigin src="([^"]+)"><\/script>/,
    (_, path) =>
      '<script type="module">' + read('dist/' + path).replace(/<\/script/gi, '<\\/script') + '</script>',
  )
const licenses = ['three', 'lucide', 'fflate', '@fontsource-variable/inter', '@fontsource/ibm-plex-mono']
  .map((name) => name + '\n' + read('node_modules/' + name + '/LICENSE'))
  .join('\n')
writeFileSync('dist/TreeGen.html', result + '\n<!--\n' + licenses.replaceAll('--', '- -') + '\n-->')
