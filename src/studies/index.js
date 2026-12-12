import { assetCatalog } from '../catalog.js'
import { grow } from '../grow.js'
import { rules, plantLimits } from '../rules.js'
import { isPatchMesh } from '../plants/catalog.js'
import { observations } from './observations.js'
import { fieldHeights, gardenReference, context, sources } from './sources.js'
import { measureSpecimen } from './measure.js'

const assets = new Map(assetCatalog.map((a) => [a.name, a]))
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const specialStem = ['multi-stem', 'buttressed', 'prop-roots']
const natural = (p) =>
  !p.growth && (!p.habit || p.habit === 'natural') && (!p.variant || p.variant === 'natural')

function reference(asset) {
  const { name, botanicalName, kind, type } = asset
  const data = observations[botanicalName]
  const field = fieldHeights[name],
    garden = gardenReference(botanicalName)
  const note = context[name]
  const stone = kind === 'rock' && type !== 'Formation'
  const match = data || garden ? 'taxon' : field ? 'managed' : stone ? 'size' : note ? 'context' : 'none'
  const refs = {}
  if (data?.tallo) refs.tallo = sources.tallo
  if (data?.aus) refs.aus = sources.aus
  if (data?.wood) refs.wood = sources.wood
  if (data?.habitat) refs.habitat = sources.habitat
  if (data?.grassMeanM) refs.grasses = sources.grasses
  if (field) refs.fao = sources.fao
  if (garden) refs.garden = garden.source
  if (note) refs[note[0]] = sources[note[0]]
  if (stone) refs.stone = sources.stone
  return {
    species: name,
    botanicalName,
    kind,
    match,
    ...data,
    ...(field && {
      field: { range: [field[0], field[1] ?? field[0]], label: field[2] ?? 'Managed crop' },
    }),
    ...(garden && { garden: garden.range }),
    ...(note && { note: note[1] }),
    ...(stone && { stone: type }),
    sources: refs,
  }
}

export function studyReference(species) {
  const asset = assets.get(species)
  if (!asset) throw new RangeError('Unknown study asset')
  return structuredClone(reference(asset))
}

// Use the final mesh dimensions rather than assuming the slider is a physical measurement.
function read(p, isTree) {
  const g = grow(p)
  try {
    return measureSpecimen(g, isTree)
  } finally {
    g.wood.dispose()
    g.foliage.dispose()
  }
}

function targets(ref, p, m) {
  const { tallo, aus, field, garden, stone } = ref
  const asset = assets.get(p.species)
  const rows = []
  const original = rules({ species: p.species })
  const intact = natural(p) && m.height > 0
  const cards = p.planes && !isPatchMesh(p)
  function add(metric, label, range, source, control, reason = '', cap = 0.2) {
    if (m[metric] == null) return
    if (!intact) reason = 'Only the original growth form is eligible.'
    else if (cards) reason = 'The card envelope includes transparent space.'
    else if (p[control] !== original[control]) reason = 'Custom value retained.'
    rows.push({ metric, label, range, source, control, reason, cap })
  }
  if (tallo) {
    const ratio = m.height / tallo.heightM
    for (const [metric, label, key] of [
      ['diameter', 'Trunk Ø at 1.3 m', 'radius'],
      ['crown', 'Crown radius', 'spread'],
    ]) {
      const stat = tallo[metric]
      if (!stat) continue
      const [q1, , q3] = stat.quartiles
      const cause =
        stat.n < 10 || stat.sites < 2
          ? 'Requires 10 measurements at 2 or more sites.'
          : ratio < 0.75 || ratio > 1.25
            ? 'Outside the sampled height band.'
            : specialStem.some((tag) => asset.tags.includes(tag))
              ? 'Complex trunk or root form.'
              : metric === 'diameter' && p.start * m.height <= 1.3
                ? 'Crown starts below breast height.'
                : ''
      add(metric, label, [q1 * m.height, q3 * m.height], 'tallo', key, cause)
    }
  }
  if (field) add('height', 'Canopy height', field.range, 'fao', 'height')
  else if (garden) add('height', 'Garden height', garden, 'garden', 'height')
  else if (ref.grassMeanM)
    add('height', 'Grass card height', [ref.grassMeanM, ref.grassMeanM], 'grasses', 'height')
  // A crown sprite can encode a whole shoot. Compare a single simple blade only.
  if (
    aus?.lengthMM &&
    aus.compoundness?.values.join() === 'simple' &&
    ['oval', 'lance', 'maple', 'oak'].includes(p.shape) &&
    p.shape === original.shape &&
    p.leafSource === 'native' &&
    p.organ === 'native' &&
    p.leafAge === 1
  ) {
    add(
      'blade',
      'Blade chord (proxy)',
      aus.lengthMM.range.map((n) => n / 1000),
      'aus',
      'leafSize',
      aus.lengthMM.refs.length < 2 ? 'Requires paired length ranges in two datasets.' : '',
      0.12,
    )
  }
  if (stone === 'Pebble' || stone === 'Boulder') {
    add(
      'midAxis',
      'Middle axis (proxy)',
      stone === 'Pebble' ? [0.004, 0.064] : [0.256, null],
      'stone',
      'height',
    )
  }
  return rows
}

function distance(value, [lo, hi]) {
  return Math.abs(Math.log(value / clamp(value, lo, hi ?? Infinity)))
}
function adjustments(rows, p, m, strength) {
  const edits = {}
  for (const { metric, control, reason, range, cap } of rows) {
    if (reason || !(m[metric] > 0)) continue
    const target = clamp(m[metric], range[0], range[1] ?? Infinity)
    const ratio = target / m[metric]
    // Ignore tiny differences and approach the nearest edge, never the most extreme record.
    if (Math.abs(ratio - 1) < 0.02) continue
    const factor = 1 + clamp(ratio - 1, -cap, cap) * strength
    let value = clamp(p[control] * factor, ...plantLimits(p.species, control))
    // A threshold in grow() selects a different branching habit.
    if (control === 'spread') value = p.spread < 0.2 ? Math.min(0.19999, value) : Math.max(0.2, value)
    if (value !== p[control]) edits[control] = value
  }
  return edits
}

// Preview is pure. No new recipe field, background calibration or persistent override.
export function compareStudy(input, { strength = 1 } = {}) {
  if (!Number.isFinite(strength) || strength < 0 || strength > 1)
    throw new RangeError('Invalid study strength')
  const ref = studyReference(input?.species)
  const recipe = rules(input),
    tree = ref.kind === 'tree'
  const before = read(recipe, tree)
  const rows = targets(ref, recipe, before)
  const edits = adjustments(rows, recipe, before, strength)
  const phyllotaxis = ref.aus?.phyllotaxis
  // Alternate does not necessarily mean two-ranked. Do not force that conversion.
  if (
    strength === 1 &&
    natural(recipe) &&
    recipe.organ === 'native' &&
    recipe.arrangement === 'native' &&
    recipe.leafSource === 'native' &&
    recipe.shape === rules({ species: recipe.species }).shape &&
    recipe.leafAge === 1 &&
    phyllotaxis?.values.join() === 'opposite' &&
    phyllotaxis.refs.length >= 2 &&
    before.leaves
  ) {
    edits.arrangement = 'opposite'
  }
  let proposed = recipe,
    after = before
  const withheld = []
  if (Object.keys(edits).length) {
    const trial = rules({ ...recipe, ...edits })
    const measured = read(trial, tree)
    // Edits interact. Check the regenerated geometry against the same fixed targets.
    // Discard the trial if one of the eligible dimensions moves further away.
    for (const row of rows) {
      const { metric, range, reason, control } = row
      if (reason) continue
      const prior = distance(before[metric], range)
      const next = distance(measured[metric], range)
      if (!Number.isFinite(next) || next > prior + 1e-5 || (control in edits && next >= prior - 1e-6))
        withheld.push(row.label)
    }
    if (!withheld.length) {
      proposed = trial
      after = measured
    }
  }
  const changes = Object.keys(edits).filter((k) => recipe[k] !== proposed[k])
  return {
    reference: ref,
    original: recipe,
    recipe: proposed,
    before,
    after,
    changes,
    withheld,
    metrics: rows.map(({ metric, label, range, source, control, reason }) => ({
      metric,
      label,
      range,
      source,
      control,
      reason,
      before: before[metric],
      after: after[metric],
    })),
  }
}
