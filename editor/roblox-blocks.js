import { Box3, Color, RepeatWrapping, Vector3 } from 'three'
import { robloxPartName, studsPerMetre } from './roblox-mesh.js'

const linear = Float32Array.from({ length: 256 }, (_, i) => new Color(i * 0x010101).r)
const clamp = (i, n) => Math.max(0, Math.min(n - 1, i))
function texel(x, n, wrap) {
  return Math.floor(n * (wrap === RepeatWrapping ? x - Math.floor(x) : x))
}

// Resample the actual indexed surfaces, including the alpha masks on foliage
// cards. A single sample per cell or per face misses fine blades and twigs.
function sample(mesh, region, grid) {
  const { geometry, material } = mesh
  const { array: indices } = geometry.index
  const { position, uv, color } = geometry.attributes
  const { width, height, data } = material.map.image
  const { origin, step, n, cells } = grid
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  for (let k = 0; k < indices.length; k += 3) {
    const i = indices[k],
      j = indices[k + 1],
      l = indices[k + 2]
    a.fromBufferAttribute(position, i).sub(origin).divideScalar(step)
    b.fromBufferAttribute(position, j).sub(origin).divideScalar(step)
    c.fromBufferAttribute(position, l).sub(origin).divideScalar(step)
    const longest = Math.max(a.distanceToSquared(b), a.distanceToSquared(c), b.distanceToSquared(c))
    const divisions = Math.max(1, Math.ceil(Math.sqrt(longest) * 2.25))
    for (let row = 0; row < divisions; row++) {
      const v = (row + 1 / 3) / divisions
      for (let col = 0; col < divisions - row; col++) {
        const u = (col + 1 / 3) / divisions,
          w = 1 - u - v
        const tx = w * uv.getX(i) + u * uv.getX(j) + v * uv.getX(l)
        const ty = w * uv.getY(i) + u * uv.getY(j) + v * uv.getY(l)
        const x = clamp(texel(tx, width, material.map.wrapS), width)
        const y = clamp(texel(ty, height, material.map.wrapT), height)
        const t = 4 * (y * width + x)
        if (data[t + 3] < material.alphaTest * 255) continue
        const gx = clamp(Math.floor(w * a.x + u * b.x + v * c.x), n)
        const gy = clamp(Math.floor(w * a.y + u * b.y + v * c.y), n)
        const gz = clamp(Math.floor(w * a.z + u * b.z + v * c.z), n)
        const id = gx + n * (gz + n * gy)
        const cell = (cells[id] ??= { region, count: 0, r: 0, g: 0, b: 0 })
        if (cell.region !== region) continue
        cell.count++
        cell.r += linear[data[t]] * (w * color.getX(i) + u * color.getX(j) + v * color.getX(l))
        cell.g += linear[data[t + 1]] * (w * color.getY(i) + u * color.getY(j) + v * color.getY(l))
        cell.b += linear[data[t + 2]] * (w * color.getZ(i) + u * color.getZ(j) + v * color.getZ(l))
      }
    }
  }
}

// Greedily merge neighbouring samples with similar colour on all three axes.
// Never bridge a hole in the silhouette or merge wood with leaves.
function merge({ cells, n, origin, step }, scale) {
  const parts = []
  const colour = new Color()
  for (const cell of cells) {
    if (!cell) continue
    colour
      .setRGB(cell.r, cell.g, cell.b)
      .multiplyScalar(1 / cell.count)
      .convertLinearToSRGB()
    cell.r = Math.min(255, Math.round(colour.r * 255))
    cell.g = Math.min(255, Math.round(colour.g * 255))
    cell.b = Math.min(255, Math.round(colour.b * 255))
  }
  const unit = studsPerMetre * scale
  const at = (x, y, z) => x + n * (z + n * y)
  for (let y = 0; y < n; y++)
    for (let z = 0; z < n; z++)
      for (let x = 0; x < n; x++) {
        const first = cells[at(x, y, z)]
        if (!first) continue
        function match(i, j, k) {
          const cell = cells[at(i, j, k)]
          return (
            cell?.region === first.region &&
            Math.abs(cell.r - first.r) <= 20 &&
            Math.abs(cell.g - first.g) <= 20 &&
            Math.abs(cell.b - first.b) <= 20
          )
        }
        let endX = x + 1,
          endZ = z + 1,
          endY = y + 1
        while (endX < n && match(endX, y, z)) endX++
        depth: for (; endZ < n; endZ++)
          for (let i = x; i < endX; i++) if (!match(i, y, endZ)) break depth
        height: for (; endY < n; endY++)
          for (let k = z; k < endZ; k++)
            for (let i = x; i < endX; i++) if (!match(i, endY, k)) break height
        let r = 0,
          g = 0,
          b = 0,
          count = 0
        for (let j = y; j < endY; j++)
          for (let k = z; k < endZ; k++)
            for (let i = x; i < endX; i++) {
              const id = at(i, j, k),
                cell = cells[id]
              r += cell.r
              g += cell.g
              b += cell.b
              count++
              cells[id] = null
            }
        const size = new Vector3(endX - x, endY - y, endZ - z).multiplyScalar(step * unit)
        const center = new Vector3(x, y, z)
          .multiplyScalar(step)
          .add(origin)
          .multiplyScalar(unit)
          .addScaledVector(size, 0.5)
        parts.push({
          name: first.region,
          center,
          size,
          color: Math.round(r / count) * 65536 + Math.round(g / count) * 256 + Math.round(b / count),
        })
      }
  return parts
}

export function robloxBlocks(model, n = 24, scale = 1) {
  if (!(scale > 0 && Number.isFinite(scale))) throw RangeError('Choose a positive model scale.')
  if (!Number.isInteger(n) || n < 8 || n > 48) throw RangeError('Choose a grid from 8 to 48 cells.')
  const bounds = new Box3(),
    point = new Vector3()
  for (const { geometry } of model.children) {
    for (const i of geometry.index.array)
      bounds.expandByPoint(point.fromBufferAttribute(geometry.attributes.position, i))
  }
  if (bounds.isEmpty()) throw Error('The model is empty. Increase density and try again.')
  const extent = bounds.getSize(point)
  const step = Math.max(extent.x, extent.y, extent.z) / n
  if (!(step > 0 && step * studsPerMetre * scale >= 0.001))
    throw Error('Increase the scale or choose a coarser grid.')
  const grid = { n, step, origin: bounds.min, cells: new Array(n ** 3) }
  // The outside of a crown should win over the twigs within it.
  for (const mesh of [...model.children].reverse()) sample(mesh, robloxPartName(model, mesh.name), grid)
  const parts = merge(grid, scale)
  if (!parts.length) throw Error('No opaque surfaces found. Increase density and try again.')
  return parts
}

const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const xyz = ({ x, y, z }) => `<X>${+x.toFixed(6)}</X><Y>${+y.toFixed(6)}</Y><Z>${+z.toFixed(6)}</Z>`
const rotation =
  '<R00>1</R00><R01>0</R01><R02>0</R02><R10>0</R10><R11>1</R11><R12>0</R12><R20>0</R20><R21>0</R21><R22>1</R22>'

// Roblox XML v4. Plain Parts need no cloud IDs, plugin or scripts. Preserve
// the generator's pivot even when the bounds are asymmetric about the trunk.
export function rbxmx(name, parts, collide = false) {
  return `<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" version="4">
<External>null</External><External>nil</External>
<Item class="Model" referent="RBX0">
<Properties>
<string name="Name">${escape(name)}</string>
<OptionalCoordinateFrame name="WorldPivotData"><CFrame><X>0</X><Y>0</Y><Z>0</Z>${rotation}</CFrame></OptionalCoordinateFrame>
</Properties>
${parts
  .map(
    ({ name, center, size, color }, i) => `<Item class="Part" referent="RBX${i + 1}"><Properties>
<string name="Name">${escape(name)}</string>
<bool name="Anchored">true</bool><bool name="CanCollide">${collide}</bool>
<token name="shape">1</token><token name="Material">272</token>
<token name="TopSurface">0</token><token name="BottomSurface">0</token>
<Color3uint8 name="Color3uint8">${0xff000000 + color}</Color3uint8>
<CoordinateFrame name="CFrame">${xyz(center)}${rotation}</CoordinateFrame>
<Vector3 name="size">${xyz(size)}</Vector3>
</Properties></Item>`,
  )
  .join('\n')}
</Item>
</roblox>`
}
