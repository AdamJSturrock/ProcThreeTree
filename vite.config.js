// Keep dev-only imports out of the repository root served by branch-based Pages.
import { readFileSync } from 'node:fs'
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)))
export default {
  plugins: [
    {
      name: 'studio-version',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          return html.replaceAll('TREEGEN_VERSION_TOKEN', version)
        },
      },
    },
  ],
  root: 'editor',
  base: './',
  build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 100000 },
}
