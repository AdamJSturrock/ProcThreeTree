// Run from repository root. An optional unmodified checkout independently verifies the defaults.
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import assert from 'node:assert/strict'
import * as api from '../../src/index.js'
import { visibleGeometry } from '../../editor/model-export.js'
import { specimenDetail } from '../../editor/detail.js'
import { holdout } from './holdout.js'

const workers = Math.min(4, availableParallelism())
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length
const output = 'dist/studies'
const round = (v) => (typeof v === 'number' ? Number(v.toFixed(6)) : (v ?? ''))
function digest(model) {
  const hash = createHash('sha256').update(JSON.stringify(model.recipe ?? model.userData.treegenGround))
  for (const { geometry: g } of model.children) {
    const count = g.attributes.position.count
    assert.equal(g.index.count % 3, 0)
    const indices = g.index.array
    for (let j = 0; j < indices.length; j++) if (indices[j] >= count) throw Error('Index outside mesh')
    for (const attr of [g.index, ...Object.values(g.attributes)]) {
      if (attr.array instanceof Float32Array) {
        const a = attr.array
        for (let i = 0; i < a.length; i++)
          if (!Number.isFinite(a[i])) throw Error('Non-finite mesh attribute')
      }
      hash.update(attr.array)
    }
  }
  const sets = model.recipe ? Object.values(model.maps) : [model.maps]
  for (const maps of sets)
    for (const t of Object.values(maps)) {
      hash.update(t.image.data)
      for (const mip of t.mipmaps) hash.update(mip.data)
    }
  const id = hash.digest('hex')
  model.dispose()
  return id
}

function audit({ id, name: species, kind, botanicalName }, base) {
  const input = { species, resolution: 128, detail: specimenDetail(species) }
  const original = digest(api.createTree(input))
  if (base) assert.equal(original, digest(base.createTree(input)), species + ' default drift')
  const trials = [],
    checks = []
  for (const seed of [undefined, 42, 734]) {
    const r = api.compareStudy({ ...input, seed })
    assert.equal(r.original.seed, r.recipe.seed)
    assert.equal(r.recipe.species, species)
    assert.deepEqual(api.rules(r.recipe), r.recipe)
    for (const side of [r.before, r.after]) {
      assert.ok(side.triangles > 0 && side.height > 0, species)
      assert.ok(Object.values(side).every((v) => v == null || Number.isFinite(v)))
    }
    const changed = r.changes.length > 0
    if (changed) {
      const model = api.createTree(r.recipe)
      assert.equal(model.stats.triangles, r.after.triangles)
      // Check against the independently compacted buffers used for model export.
      let top = -Infinity
      for (const mesh of model.children) {
        if (!mesh.geometry.index.count) continue
        const geometry = visibleGeometry(mesh.geometry)
        geometry.computeBoundingBox()
        top = Math.max(top, geometry.boundingBox.max.y)
        geometry.dispose()
      }
      assert.ok(Math.abs(top - r.after.height) < 1e-5, species + ' mesh height')
      const result = digest(model)
      if (seed === undefined) assert.notEqual(original, result)
    } else assert.deepEqual(r.before, r.after)
    for (const row of r.metrics) {
      const key = row.metric,
        test = holdout[botanicalName]?.[key]
      if (row.reason || !test || test.n < 5 || test.sites < 2) continue
      const error = (m) => Math.abs(Math.log(m[key] / m.height / test.quartiles[1]))
      checks.push({
        key,
        species,
        seed: r.original.seed,
        n: test.n,
        sites: test.sites,
        median: test.quartiles[1],
        before: error(r.before),
        after: error(r.after),
      })
    }
    trials.push(r)
  }
  const r = trials[0]
  return {
    id,
    species,
    kind,
    botanicalName,
    match: r.reference.match,
    source: Object.keys(r.reference.sources).join(' '),
    changes: r.changes.join(' '),
    withheld: r.withheld.join(' '),
    seed: r.original.seed,
    detail: input.detail,
    before: r.before,
    after: r.after,
    metrics: r.metrics,
    original,
    checks,
    changedTrials: trials.filter((t) => t.changes.length).length,
    withheldTrials: trials.filter((t) => t.withheld.length).length,
  }
}

function writeCSV(file, rows) {
  const columns = Object.keys(rows[0])
  const quote = (x) => '"' + String(round(x)).replaceAll('"', '""') + '"'
  const data = [columns.join(','), ...rows.map((row) => columns.map((c) => quote(row[c])).join(','))]
  writeFileSync(output + '/' + file + '.csv', data.join('\n') + '\n')
}

function save(results) {
  const rows = results.flat().sort((a, b) => a.id - b.id)
  assert.equal(new Set(rows.map((row) => row.id)).size, api.assetCatalog.length)
  const ground = []
  const baseCheck = Boolean(process.argv[2])
  const byKind = Object.groupBy(rows, (r) => r.kind)
  const score = Object.entries(
    Object.groupBy(
      rows.flatMap((r) => r.checks),
      (r) => r.key,
    ),
  ).map(([metric, checks]) => {
    const values = Object.values(Object.groupBy(checks, (r) => r.species)).map((rs) => ({
      before: mean(rs.map((r) => r.before)),
      after: mean(rs.map((r) => r.after)),
    }))
    return {
      metric,
      species: values.length,
      better: values.filter((r) => r.after < r.before - 1e-6).length,
      worse: values.filter((r) => r.after > r.before + 1e-6).length,
      before: round(mean(values.map((r) => r.before))),
      after: round(mean(values.map((r) => r.after))),
    }
  })
  const count = (a) => ({
    total: a.length,
    references: a.filter((r) => r.match !== 'none').length,
    matchedTaxa: a.filter((r) => r.match === 'taxon').length,
    changed: a.filter((r) => r.changes).length,
    withheld: a.filter((r) => r.withheld).length,
  })
  const sources = rows.flatMap((r) => r.source.split(' ').filter(Boolean))
  const summary = {
    baselineChecked: baseCheck,
    ...count(rows),
    trials: 3 * rows.length,
    bySource: Object.fromEntries(
      Object.entries(Object.groupBy(sources, (x) => x)).map(([k, v]) => [k, v.length]),
    ),
    byMatch: Object.fromEntries(
      Object.entries(Object.groupBy(rows, (r) => r.match)).map(([k, v]) => [k, v.length]),
    ),
    changedTrials: rows.reduce((s, r) => s + r.changedTrials, 0),
    withheldTrials: rows.reduce((s, r) => s + r.withheldTrials, 0),
    holdout: score,
    byKind: Object.fromEntries(Object.entries(byKind).map(([k, a]) => [k, count(a)])),
    ground,
  }
  writeCSV(
    'catalogue',
    rows.map(
      ({
        id,
        species,
        kind,
        botanicalName,
        match,
        source,
        seed,
        detail,
        changes,
        withheld,
        before,
        after,
        changedTrials,
        metrics,
      }) => ({
        id,
        species,
        kind,
        botanicalName,
        match,
        source,
        seed,
        detail,
        changes,
        withheld,
        changedTrials,
        ...Object.fromEntries(
          [
            'height',
            'width',
            'depth',
            'diameter',
            'crown',
            'blade',
            'midAxis',
            'triangles',
            'leaves',
          ].flatMap((k) => [
            [k + '_before', before[k]],
            [k + '_after', after[k]],
          ]),
        ),
        restrictions: [...new Set(metrics.map((m) => m.reason).filter(Boolean))].join(' '),
      }),
    ),
  )
  writeCSV(
    'metrics',
    rows.flatMap((r) => {
      const metrics = r.metrics.map((m) => ({
        id: r.id,
        species: r.species,
        source: m.source,
        metric: m.metric,
        control: m.control,
        before: m.before,
        after: m.after,
        lower: m.range[0],
        upper: m.range[1],
        decision:
          m.reason ||
          (r.withheld
            ? 'Withheld after remeasurement'
            : r.changes.split(' ').includes(m.control)
              ? 'Trial'
              : m.before >= m.range[0] && m.before <= (m.range[1] ?? Infinity)
                ? 'In range'
                : 'Below tolerance or at control limit'),
      }))
      if (r.changes.includes('arrangement'))
        metrics.push({
          id: r.id,
          species: r.species,
          source: 'aus',
          metric: 'phyllotaxis',
          control: 'arrangement',
          before: 'native',
          after: 'opposite',
          decision: 'Trial',
        })
      if (!metrics.length)
        metrics.push({
          id: r.id,
          species: r.species,
          source: r.source,
          decision: r.match === 'none' ? 'No match' : 'No comparable mesh target',
        })
      return metrics
    }),
  )
  writeCSV(
    'holdout',
    rows.flatMap((r) => r.checks),
  )
  writeFileSync(
    output + '/defaults.sha256',
    rows.map((r) => r.original + '  ' + r.species).join('\n') + '\n',
  )
  return summary
}
if (isMainThread) {
  mkdirSync(output, { recursive: true })
  const summary = save(
    await Promise.all(
      Array.from(
        { length: workers },
        (_, i) =>
          new Promise((ok, fail) => {
            const w = new Worker(new URL(import.meta.url), {
              workerData: { i, workers, base: process.argv[2] },
            })
            w.once('message', ok).once('error', fail)
          }),
      ),
    ),
  )
  const base = process.argv[2] && (await import(pathToFileURL(resolve(process.argv[2], 'src/index.js'))))
  for (const preset of Object.keys(api.grassPresets)) {
    const tile = api.createGrassTile({ preset }, 128)
    const hash = digest(tile)
    if (base)
      assert.equal(hash, digest(base.createGrassTile({ preset }, 128)), preset + ' default drift')
    summary.ground.push({ preset, ...tile.stats, hash })
  }
  writeFileSync(output + '/summary.json', JSON.stringify(summary, null, 2) + '\n')
  console.log(summary)
} else {
  const { i, workers, base } = workerData
  const original = base && (await import(pathToFileURL(resolve(base, 'src/index.js'))))
  const rows = []
  for (const item of api.assetCatalog.filter((a) => a.id % workers === i)) {
    rows.push(audit(item, original))
    if (!i && rows.length % 25 === 0) console.log('Worker 1 checked', rows.length)
  }
  parentPort.postMessage(rows)
}
