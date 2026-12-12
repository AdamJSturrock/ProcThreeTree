import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { assetCatalog } from '../src/index.js'
import { exportCases } from './export-cases.js'

test('browser export jobs cover every original case and new tree or shrub once with stable IDs', () => {
  const { scripts } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
  const shards = Object.entries(scripts).filter(([name]) => name.startsWith('test:models-'))
  const combined = shards.flatMap(([name, command]) => {
    assert.ok(scripts['test:exports'].includes(name))
    return exportCases(command.match(/--shard=(\S+)/)[1])
  })
  assert.deepEqual(
    combined.sort(([a], [b]) => a - b),
    exportCases(),
  )
  const names = new Set(combined.map(([, name]) => name))
  assert.equal(names.size, combined.length)
  for (const tree of assetCatalog.slice(640)) assert.ok(names.has(tree.name), tree.name)
  for (const invalid of ['0/2', '2/1', '1/0', 'bad']) assert.throws(() => exportCases(invalid))
})
