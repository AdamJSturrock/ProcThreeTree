import * as T from 'three'
import { isFlowerMesh } from '../src/plants/catalog.js'
import { grow } from '../src/grow.js'
import { generateMaps, createMaps } from '../src/maps.js'

// Dependency lists are also the cache keys. A change to a colour that influences
// vertex tint must invalidate geometry as well as the corresponding texture.
const fields = {
  geometry:
    'species seed habit variant planes coastalExposure windAngle detail barkType barkScale scars height radius bend lean flare branches start spread lift twist forks irregularity density leafSize droop shape leaf tips variation weathering',
  bark: 'seed resolution barkResolution bark barkType ridges roughness weathering lichen scars',
  leaf: 'species seed resolution shape leaf tips roughness spots veins',
}
export const parts = Object.keys(fields)
export function partKey(part, recipe) {
  if (part === 'bark' && recipe.planes) return 'cutout'
  const keys = fields[part] + (part === 'leaf' && recipe.planes ? ' variant density variation' : '')
  return (keys + (part === 'leaf' && isFlowerMesh(recipe) ? ' detail' : ''))
    .split(' ')
    .map((k) =>
      part === 'bark' && k === 'resolution' ? recipe.barkResolution || recipe.resolution : recipe[k],
    )
    .join('|')
}

export function packGeometry(g, transfer) {
  g.computeBoundingBox()
  const { min, max } = g.boundingBox
  return {
    meshlets:
      g.meshlets && Object.fromEntries(Object.entries(g.meshlets).map(([key, a]) => [key, transfer(a)])),
    bounds: [...min, ...max],
    lodGrids: g.lodGrids && transfer(g.lodGrids),
    bloomFocus: g.userData.bloomFocus,
    forkFocus: g.userData.forkFocus,
    barkFocus: g.userData.barkFocus,
    index: transfer(g.index.array),
    attribs: Object.entries(g.attributes).map(([name, a]) => [name, transfer(a.array), a.itemSize]),
  }
}

export function packMaps(maps, transfer) {
  const data = {}
  for (const [name, texture] of Object.entries(maps)) data[name] = transfer(texture.image.data)
  if (maps.albedo.mipmaps.length)
    data.mips = maps.albedo.mipmaps.slice(1).map((mip) => transfer(mip.data))
  return data
}

export function prepare(part, recipe) {
  const buffers = []
  const transfer = (a) => {
    buffers.push(a.buffer)
    return a
  }
  if (part === 'geometry') {
    const { wood, foliage, leaves } = grow(recipe)
    return {
      data: { wood: packGeometry(wood, transfer), foliage: packGeometry(foliage, transfer), leaves },
      buffers,
    }
  }
  const maps = generateMaps(recipe, part)
  return { data: packMaps(maps, transfer), buffers }
}

export function hydrate(part, recipe, data) {
  if (part !== 'geometry') return createMaps(data, Math.sqrt(data.albedo.length / 4), part)
  function unpack({ bounds, index, attribs, meshlets, bloomFocus, barkFocus, forkFocus, lodGrids }) {
    const g = new T.BufferGeometry()
    for (const [name, array, n] of attribs) g.setAttribute(name, new T.BufferAttribute(array, n))
    if (meshlets) g.meshlets = meshlets
    if (lodGrids) g.lodGrids = lodGrids
    if (bloomFocus) g.userData.bloomFocus = bloomFocus
    if (forkFocus) g.userData.forkFocus = forkFocus
    if (barkFocus) g.userData.barkFocus = barkFocus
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
