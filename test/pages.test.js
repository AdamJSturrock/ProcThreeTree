import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('branch Pages entry ships the compiled editor without external JS or stylesheets', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /<style>[^<]+/)
  assert.match(html, /<script type="module">[\s\S]{10000}/)
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc=|<link\b[^>]*rel="stylesheet"/i)
})
