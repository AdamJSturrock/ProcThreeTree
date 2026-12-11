import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import * as T from 'three'
import { zipSync, strToU8 } from 'fflate'

export function canvasFrom({ data, width, height }, flip = false, channel = '') {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(width, height)
  if (flip) {
    for (let y = 0; y < height; y++)
      image.data.set(data.subarray(y * width * 4, (y + 1) * width * 4), (height - 1 - y) * width * 4)
  } else image.data.set(data)
  // Separate the packed height before the canvas premultiplies its pixels.
  if (channel === 'orm' || channel === 'height') {
    const bytes = image.data
    for (let i = 0; i < bytes.length; i += 4) {
      if (channel === 'height') bytes[i] = bytes[i + 1] = bytes[i + 2] = bytes[i + 3]
      bytes[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}
export const png = (canvas) =>
  new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('Image encoding failed')))),
  )
export function download(data, file) {
  const a = document.createElement('a')
  a.download = file
  a.href = URL.createObjectURL(new Blob([data]))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export async function glb(tree) {
  // Use ordinary canvas textures for the exporter's channel repacking.
  const group = new T.Group()
  group.name = tree.name
  for (const mesh of tree.children) {
    if (!mesh.geometry.index.count) continue
    const mat = mesh.material.clone()
    for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap']) {
      const src = mat[k],
        map = new T.CanvasTexture(
          canvasFrom(src.image, false, k === 'aoMap' || k === 'roughnessMap' ? 'orm' : ''),
        )
      map.flipY = false
      map.wrapS = src.wrapS
      map.wrapT = src.wrapT
      map.colorSpace = src.colorSpace
      mat[k] = map
    }
    mat.wireframe = false
    const copy = new T.Mesh(mesh.geometry, mat)
    copy.name = mesh.name
    group.add(copy)
  }
  return new GLTFExporter().parseAsync(group, { binary: true })
}
export async function textures(tree) {
  const files = { 'recipe.json': strToU8(JSON.stringify(tree.recipe, null, 2)) }
  for (const [part, maps] of Object.entries(tree.maps))
    for (const [name, texture] of Object.entries(maps)) {
      const blob = await png(canvasFrom(texture.image, true, name))
      files[part + '-' + name + '.png'] = new Uint8Array(await blob.arrayBuffer())
    }
  const height = await png(canvasFrom(tree.maps.bark.orm.image, true, 'height'))
  files['bark-height.png'] = new Uint8Array(await height.arrayBuffer())
  return zipSync(files, { level: 0 })
}
export async function atlasFiles(renderer, atlas, recipe) {
  const { grid, tile, size, radius, center, target } = atlas
  const files = {
    'atlas.json': strToU8(
      JSON.stringify(
        {
          version: 1,
          grid,
          tile,
          size,
          radius,
          center: center.toArray(),
          origin: 'bottom-left',
          recipe,
        },
        null,
        2,
      ),
    ),
  }
  for (let i = 0; i < 2; i++) {
    // Raw bytes allow exact reuse without browser alpha premultiplication.
    const data = new Uint8Array(size * size * 4)
    renderer.readRenderTargetPixels(target, 0, 0, size, size, data, 0, i)
    const name = i ? 'surface' : 'colour'
    files[name + '.rgba'] = data
    const view = data.slice()
    for (let j = 3; j < view.length; j += 4) view[j] = 255
    const blob = await png(canvasFrom({ data: view, width: size, height: size }, true))
    files[name + '-preview.png'] = new Uint8Array(await blob.arrayBuffer())
  }
  return zipSync(files, { level: 1 })
}
