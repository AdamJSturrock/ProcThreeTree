// Keep only the packed CPU arrays of recently replaced parts. The old Three.js
// resources are still disposed immediately, including their GPU allocations.
export function partCache(budget) {
  const entries = new Map()
  let used = 0
  function remove(key) {
    const item = entries.get(key)
    if (item) {
      used -= item.bytes
      entries.delete(key)
    }
  }
  return {
    get bytes() {
      return used
    },
    get(key) {
      return entries.get(key)?.data
    },
    remove,
    put(key, data) {
      remove(key)
      const bytes = byteLength(data)
      if (!bytes || bytes > budget) return
      while (used + bytes > budget) remove(entries.keys().next().value)
      entries.set(key, { data, bytes })
      used += bytes
    },
  }
}

function byteLength(data) {
  if (ArrayBuffer.isView(data)) return data.buffer.byteLength
  if (!data || typeof data !== 'object') return 0
  let size = 0
  for (const value of Object.values(data)) size += byteLength(value)
  return size
}
