// Keep dev-only imports out of the repository root served by branch-based Pages.
export default {
  root: 'editor',
  base: './',
  build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 100000 },
}
