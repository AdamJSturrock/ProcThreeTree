import { findSpecies, rockCatalog, assetCatalog } from '../src/index.js'

// Keep the original screenshot IDs stable, including when collecting just one
// shard. Interleaving distributes expensive close-up crowns across runners.
export function exportCases(shard = '1/1') {
  if (!/^[1-9]\d*\/[1-9]\d*$/.test(shard)) throw Error('Invalid export shard')
  const [batch, count] = shard.split('/').map(Number)
  const plants = [
    // Later additions already appear in the final block in ID order.
    ...findSpecies({ kind: 'flower' })
      .filter((s) => s.id < 993)
      .map((s) => s.name),
    'Apple Tree',
    'Sweet Orange',
    'Cherry Bloom',
    'Golden Wattle',
    'Flowering Dogwood',
    'Kousa Dogwood',
    'Coast Banksia',
    ...rockCatalog.map((s) => s.name),
    ...assetCatalog
      .slice(428, 975)
      .filter((s) => s.kind !== 'rock')
      .map((s) => s.name),
    ...findSpecies({ kind: 'crop' }).map((s) => s.name),
    ...findSpecies({ kind: 'fern' }).map((s) => s.name),
    ...assetCatalog.slice(975).map((s) => s.name),
  ]
  if (batch > count || count > plants.length) throw Error('Invalid export shard')
  return [...plants.entries()].filter(([id]) => id % count === batch - 1)
}
