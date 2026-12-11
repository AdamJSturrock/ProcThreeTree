import * as T from 'three'
import { grow } from '../src/grow.js'
import { generateMaps, createMaps } from '../src/maps.js'

// Dependency lists are also the cache keys. A change to a colour that influences
// vertex tint must invalidate geometry as well as the corresponding texture.
const fields = {
  geometry:
    'species seed habit detail barkType barkScale height radius bend lean flare branches start spread lift twist forks irregularity density leafSize droop shape leaf tips variation weathering',
  bark: 'seed resolution bark barkType ridges roughness weathering',
  leaf: 'seed resolution shape leaf tips roughness spots veins',
}
export const parts = Object.keys(fields)
export function partKey(part, recipe) {
  return fields[part]
    .split(' ')
    .map((k) => recipe[k])
    .join('|')
}

export function prepare(part, recipe) {
  const buffers = []
  const transfer = (a) => {
    buffers.push(a.buffer)
    return a
  }
  function pack(g) {
    g.computeBoundingBox()
    const { min, max } = g.boundingBox
    return {
      bounds: [...min, ...max],
      index: transfer(g.index.array),
      attribs: Object.entries(g.attributes).map(([name, a]) => [name, transfer(a.array), a.itemSize]),
    }
  }
  if (part === 'geometry') {
    const { wood, foliage, leaves } = grow(recipe)
    return { data: { wood: pack(wood), foliage: pack(foliage), leaves }, buffers }
  }
  const maps = generateMaps(recipe, part)
  const data = {}
  for (const [name, texture] of Object.entries(maps)) data[name] = transfer(texture.image.data)
  return { data, buffers }
}

export function hydrate(part, recipe, data) {
  if (part !== 'geometry') return createMaps(data, recipe.resolution, part)
  function unpack({ bounds, index, attribs }) {
    const g = new T.BufferGeometry()
    for (const [name, array, n] of attribs) g.setAttribute(name, new T.BufferAttribute(array, n))
    g.setIndex(new T.BufferAttribute(index, 1))
    g.boundingBox = new T.Box3(new T.Vector3().fromArray(bounds), new T.Vector3().fromArray(bounds, 3))
    g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere())
    return g
  }
  const wood = unpack(data.wood),
    foliage = unpack(data.foliage)
  return {
    wood,
    foliage,
    leaves: data.leaves,
    bounds: wood.boundingBox.clone().union(foliage.boundingBox),
  }
}
