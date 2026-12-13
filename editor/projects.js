import { groundSettings } from '../src/ground.js'
import { impostorDefaults, impostorSettings } from '../src/impostor-settings.js'
import { findAssets, assetKind, assetTags, assetCatalog } from '../src/catalog.js'
import { forestSettings } from '../src/forest/plan.js'
import { rules } from '../src/rules.js'
import { resolveSpecies } from '../src/plants/kutch.js'
import { validateLODOptions } from '../src/lod.js'

export const defaults = Object.freeze({
  profile: 'full',
  count: 3,
  system: 'depth',
  hysteresis: 8,
  format: 'glb',
  ...impostorDefaults,
  collision: 'none',
})

export function plantProject(recipe, lod) {
  return { kind: 'treegen-plant', version: 1, ...recipe, ...(lod && { lod }) }
}

function object(input) {
  return !!input && typeof input === 'object' && !Array.isArray(input)
}

function readLOD(data = {}) {
  if (!object(data)) throw Error('Invalid LOD settings.')
  const lod = { ...defaults }
  for (const key of Object.keys(defaults)) if (Object.hasOwn(data, key)) lod[key] = data[key]
  if (data.thresholds !== undefined) lod.thresholds = data.thresholds
  validateLODOptions(lod)
  impostorSettings(lod)
  if (
    ![0, 5, 8, 10, 15, 20, 25, 30].includes(lod.hysteresis) ||
    !['glb', 'gltf', 'obj'].includes(lod.format) ||
    !['none', 'trunk', 'branches'].includes(lod.collision) ||
    !Number.isInteger(lod.grid) ||
    lod.grid < 3 ||
    lod.grid > 13 ||
    ![32, 64, 96, 128, 192, 256, 384, 512, 768, 1024].includes(lod.tile)
  )
    throw Error('Unsupported LOD or atlas settings.')
  return lod
}

// Check a whole file before replacing the current scene or touching the undo stack.
export function readProject(input) {
  if (!object(input)) throw Error('Expected a TreeGen JSON recipe.')
  if (input.version !== undefined && input.version !== 1)
    throw Error('Unsupported recipe version. Open it in the version that saved it.')
  if (input.kind === 'treegen-forest') {
    const { preset, tags, plantKind: kind = '' } = input
    const species = Array.isArray(input.species) && input.species.map(resolveSpecies)
    if (
      input.version !== 1 ||
      !object(input.config) ||
      !Array.isArray(species) ||
      !species.length ||
      species.length > assetCatalog.length ||
      !species.every((s) => typeof s === 'string' && Object.hasOwn(assetKind, s)) ||
      !Array.isArray(tags) ||
      tags.length > assetTags.length ||
      !tags.every((t) => assetTags.includes(t)) ||
      (kind !== '' && !assetCatalog.some((item) => item.kind === kind)) ||
      !['mobile', 'game', 'high'].includes(preset)
    )
      throw Error('Invalid forest recipe or unknown species.')
    const config = forestSettings(input.config)
    if (config.variants > 3 || config.speciesLimit > 6 || config.spacing > 2 || config.spacing < 0.6)
      throw Error('Forest settings exceed editor limits.')
    const available = new Set(findAssets({ tags, kind, variant: config.variant }).map((s) => s.name))
    if (
      !species.some((name) => available.has(name)) ||
      species.some((name) => kind && assetKind[name] !== kind)
    )
      throw Error('No compatible assets in this forest.')
    return {
      kind: input.kind,
      version: 1,
      plantKind: kind,
      tags,
      species,
      config,
      preset,
      ...(input.ground !== undefined && { ground: groundSettings(input.ground) }),
    }
  }
  if (input.kind !== undefined && input.kind !== 'treegen-plant') throw Error('Unknown project type.')
  if (typeof input.species !== 'string' || !Object.hasOwn(assetKind, resolveSpecies(input.species)))
    throw Error('Unknown model.')
  // Legacy unversioned recipes use the same top-level species and seed fields.
  return plantProject(rules(input), readLOD(input.lod))
}

export const maxProjectSize = 65536
export function projectURL(project) {
  const base =
    location.protocol === 'file:'
      ? 'https://samg-coder.github.io/ProcThreeTree/'
      : location.origin + location.pathname
  const data = new TextEncoder().encode(JSON.stringify(project))
  if (data.length > maxProjectSize) throw Error('Project too large for a link. Save JSON instead.')
  return (
    base +
    '#project=' +
    btoa(String.fromCharCode(...data))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
  )
}
export function linkedProject(hash) {
  if (!hash.startsWith('#project=')) return null
  if (hash.length > Math.ceil((maxProjectSize * 4) / 3) + 9) throw Error('Invalid project link.')
  const bytes = atob(hash.slice(9).replaceAll('-', '+').replaceAll('_', '/'))
  return readProject(
    JSON.parse(new TextDecoder().decode(Uint8Array.from(bytes, (c) => c.charCodeAt(0)))),
  )
}
