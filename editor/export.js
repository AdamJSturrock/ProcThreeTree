import { mapNames, unpackAtlasMap } from './atlas-maps.js'
import { gltfGeometry, objSnapshot, skinGeometry, visibleGeometry } from './model-export.js'
import { plantProject } from './projects.js'
import { exportCutout } from './preferences.js'
import { setLeafOpacity } from '../src/leaf-opacity.js'
import { createTreeColliders, createMeshLOD, planTreeLODs } from '../src/index.js'
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { FBXExporter } from '@comfyorg/fbx-exporter-three'
import { PLYExporter } from 'three/addons/exporters/PLYExporter.js'
import { STLExporter } from 'three/addons/exporters/STLExporter.js'
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js'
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
  if (channel === 'orm' || channel === 'height' || channel === 'rgb') {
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
export function exportGroup(tree, collision, canvasTextures = true, cutout = false) {
  // Use ordinary canvas textures for the exporter's channel repacking.
  // A scene keeps skinned meshes and their root bone as siblings.
  const group = tree.skeleton ? new T.Scene() : new T.Group()
  group.name = tree.name
  if (tree.skeleton) {
    const root = tree.skeleton.bones[0]
    group.children.push(root)
  }
  if (collision) group.userData.treegenCollision = collision
  // All pieces of a split mesh share the same textures in the GLB.
  const converted = new Map()
  function convert(material) {
    if (!canvasTextures) return material
    if (converted.has(material)) return converted.get(material)
    const mat = material.clone()
    if (cutout && mat.name === 'leaf') setLeafOpacity(mat, 1)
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
    converted.set(material, mat)
    return mat
  }
  for (const mesh of tree.children) {
    if (!mesh.isMesh || !mesh.geometry.index.count) continue
    const mat = convert(mesh.material)
    // Standard glTF doesn't execute our bark shader or use the joint attribute.
    const geometry = mesh.isSkinnedMesh ? skinGeometry(mesh.geometry) : gltfGeometry(mesh.geometry)
    const copy = mesh.isSkinnedMesh ? new T.SkinnedMesh(geometry, mat) : new T.Mesh(geometry, mat)
    if (mesh.isSkinnedMesh) copy.bind(tree.skeleton, mesh.bindMatrix)
    copy.name = tree.recipe.asset === 'rock' && mesh.name === 'bark' ? 'stone' : mesh.name
    group.add(copy)
  }
  return group
}
export async function glb(tree, binary = true, collision = null, animations = []) {
  const group = exportGroup(tree, collision, true, exportCutout())
  const data = await new GLTFExporter().parseAsync(group, { binary, animations })
  return binary ? data : JSON.stringify(data)
}

// Custom foliage stays instanced in the GLB. Convert only the original
// bark textures, keeping the caller's unit leaf and material untouched.
export async function customLeafGLB(source, leaves) {
  const group = exportGroup({ name: source.name, recipe: source.recipe, children: [source.children[0]] })
  const copy = leaves.clone()
  copy.count = leaves.leafIds.length
  group.add(copy)
  try {
    return await new GLTFExporter().parseAsync(group, { binary: true })
  } finally {
    copy.dispose()
  }
}

export const meshFormats = ['fbx', 'usdz', 'stl', 'ply']
export async function meshFile(tree, format) {
  const group = exportGroup(tree, null, format === 'usdz')
  group.updateMatrixWorld(true)
  switch (format) {
    case 'fbx':
      // FBX base unit is a centimetre. One source unit is a metre.
      return new FBXExporter().parseSync(group, { unitScale: 100 })
    case 'usdz':
      return new USDZExporter().parseAsync(group, { maxTextureSize: 4096 })
    case 'ply':
      return new PLYExporter().parse(group, null, { binary: true, littleEndian: true })
    case 'stl':
      return new STLExporter().parse(group, { binary: true }).buffer
    default:
      throw Error('Unsupported model format')
  }
}
async function textureEntries(tree, separateOpacity = false) {
  const files = { 'recipe.json': strToU8(JSON.stringify(plantProject(tree.recipe), null, 2)) }
  for (const [part, maps] of Object.entries(tree.maps)) {
    if (tree.recipe.asset === 'rock' && part === 'leaf') continue
    if ((tree.recipe.planes || tree.recipe.asset === 'nature') && part === 'bark') continue
    for (const [name, texture] of Object.entries(maps)) {
      // MTL readers multiply map_Kd alpha by map_d, cutting away thin blades twice.
      const rgbOnly = separateOpacity && part === 'leaf' && name === 'albedo'
      const blob = await png(canvasFrom(texture.image, true, rgbOnly ? 'rgb' : name))
      files[(tree.recipe.asset === 'rock' ? 'stone' : part) + '-' + name + '.png'] = new Uint8Array(
        await blob.arrayBuffer(),
      )
    }
  }
  if (tree.recipe.planes || tree.recipe.asset === 'nature') return files
  const height = await png(canvasFrom(tree.maps.bark.orm.image, true, 'height'))
  files[tree.recipe.asset === 'rock' ? 'stone-height.png' : 'bark-height.png'] = new Uint8Array(
    await height.arrayBuffer(),
  )
  return files
}
async function atlasEntries(renderer, atlas, recipe) {
  const { grid, tile, size, radius, center, target } = atlas
  const files = {
    'atlas.json': strToU8(
      JSON.stringify(
        {
          version: 1,
          system: atlas.system,
          settings: atlas.settings,
          ...(atlas.settings?.channels === 'separate' && {
            maps: {
              albedo: 'sRGB',
              normal: 'object-space XYZ',
              coverage: 'linear',
              roughness: 'linear',
              depth: 'linear near 0 far 1',
            },
          }),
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
  if (atlas.settings?.channels === 'separate') {
    const data = new Uint8ClampedArray(size * size * 4)
    for (const name of mapNames) {
      unpackAtlasMap(name, files['colour.rgba'], files['surface.rgba'], data)
      const canvas = canvasFrom({ width: size, height: size, data }, true)
      const blob = await png(canvas)
      files[name + '.png'] = new Uint8Array(await blob.arrayBuffer())
      canvas.width = canvas.height = 1
    }
  }
  return files
}

export async function textures(tree) {
  return zipSync(await textureEntries(tree), { level: 0 })
}
export async function atlasFiles(renderer, atlas, recipe) {
  return zipSync(await atlasEntries(renderer, atlas, recipe), { level: 1 })
}

async function objMaterials(tree) {
  const files = await textureEntries(tree, true)
  if (tree.recipe.asset !== 'rock') {
    const alpha = await png(canvasFrom(tree.maps.leaf.albedo.image, true, 'height'))
    files['leaf-opacity.png'] = new Uint8Array(await alpha.arrayBuffer())
  }
  files['tree.mtl'] = strToU8(
    (tree.recipe.asset === 'rock'
      ? ['stone']
      : tree.recipe.planes || tree.recipe.asset === 'nature'
        ? ['leaf']
        : ['bark', 'leaf']
    )
      .map(
        (part) =>
          `newmtl ${part}
Kd 1 1 1
map_Kd ${part}-albedo.png
norm ${part}-normal.png
${part === 'leaf' ? 'd ' + (tree.recipe.leafOpacity ?? 1) + '\nmap_d leaf-opacity.png' : ''}
`,
      )
      .join('\n'),
  )
  return files
}
export function objMesh(tree, materials = false) {
  const group = new T.Group()
  for (const mesh of tree.children) {
    if (!mesh.geometry.index.count) continue
    // Preserve vertex tints in the single file. Only the archive bakes tint islands.
    const copy = new T.Mesh(visibleGeometry(mesh.geometry), materials ? mesh.material : null)
    copy.name = mesh.name
    group.add(copy)
  }
  return strToU8((materials ? 'mtllib tree.mtl\n' : '') + new OBJExporter().parse(group))
}
function collisionFiles(collision) {
  return collision ? { 'collision.json': strToU8(JSON.stringify(collision, null, 2)) } : {}
}
export async function obj(model, collision = null) {
  const tree = objSnapshot(model)
  return zipSync(
    { ...collisionFiles(collision), ...(await objMaterials(tree)), 'tree.obj': objMesh(tree, true) },
    { level: 1 },
  )
}

// Serialize one level at a time. The editor retains the original tree, and
// each temporary mesh is released before creating the next one.
export async function lodBundle(renderer, tree, atlas, options = {}, progress = () => {}) {
  const plan = planTreeLODs(tree, options)
  const format = options.format ?? 'glb'
  if (!['glb', 'gltf', 'obj'].includes(format)) throw Error('Unsupported mesh format')
  const base = format === 'obj' && plan.levels[0].factor === 1 ? objSnapshot(tree) : tree
  const collision = createTreeColliders(tree, options.collision ?? 'none')
  const files = { ...collisionFiles(collision), ...(format === 'obj' ? await objMaterials(base) : {}) }
  files['recipe.json'] = strToU8(JSON.stringify(plantProject(tree.recipe, options), null, 2))
  for (const level of plan.levels) {
    if (level.impostor) {
      if (!atlas || atlas.system !== level.impostor) throw Error('Missing matching atlas')
      Object.assign(files, await atlasEntries(renderer, atlas, tree.recipe))
      level.file = 'atlas.json'
      continue
    }
    progress(level.level + 1, plan.count)
    const model = level.factor === 1 ? base : createMeshLOD(tree, level.factor)
    try {
      level.file = 'LOD' + level.level + '.' + format
      files[level.file] =
        format === 'obj'
          ? objMesh(model, true)
          : format === 'glb'
            ? new Uint8Array(await glb(model, true, collision))
            : strToU8(await glb(model, false, collision))
    } finally {
      if (model !== base) model.dispose()
    }
  }
  files['lod.json'] = strToU8(
    JSON.stringify(
      {
        version: 1,
        units: 'percent-screen-height',
        ...(collision && { collision: 'collision.json' }),
        format,
        bounds: [...tree.bounds.min, ...tree.bounds.max],
        ...plan,
      },
      null,
      2,
    ),
  )
  return zipSync(files, { level: format === 'glb' ? 0 : 1 })
}
