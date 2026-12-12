import * as T from 'three'
import { captureVertex, captureFragment, resolveFragment, viewVertex, viewFragment } from './shaders.js'

const up = new T.Vector3(0, 1, 0)
export const impostorSystems = ['depth', 'nearest', 'ring', 'billboard']
export function captureDirection(i, j, grid, system = 'depth') {
  if (system === 'billboard' || grid === 1) return new T.Vector3(0, 0, 1)
  if (system === 'ring') {
    const angle = (2 * Math.PI * (i + grid * j)) / (grid * grid)
    return new T.Vector3(Math.sin(angle), 0, Math.cos(angle))
  }
  const x = (i + j) / (grid - 1) - 1,
    z = (i - j) / (grid - 1)
  return new T.Vector3(x, Math.max(0, 1 - Math.abs(x) - Math.abs(z)), z).normalize()
}
export function atlasInfo({ grid = 5, tile = 192, system = 'depth' } = {}) {
  if (!impostorSystems.includes(system)) throw RangeError('Unknown impostor system')
  if (system === 'billboard') grid = 1
  if (
    !Number.isInteger(grid) ||
    (grid < 3 && system !== 'billboard') ||
    grid > 13 ||
    !Number.isInteger(tile) ||
    tile < 32 ||
    tile > 1024
  )
    throw RangeError('Choose 3–13 views per axis and 32–1024 pixels per tile')
  const size = grid * tile,
    bytes = size * size * 8
  return { grid, tile, size, system, views: grid * grid, bytes }
}
function captureMaterial(mesh) {
  const m = mesh.material
  return new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    side: T.DoubleSide,
    vertexColors: true,
    uniforms: {
      albedo: { value: m.map },
      normals: { value: m.normalMap },
      orm: { value: m.aoMap },
      leaf: { value: mesh.name === 'leaf' },
    },
    vertexShader: captureVertex,
    fragmentShader: captureFragment,
  })
}
// Render into one reusable supersampled tile. The persistent MRT has no depth attachment.
function beginBake(renderer, tree, options) {
  if (renderer.capabilities.reversedDepthBuffer || renderer.capabilities.logarithmicDepthBuffer)
    throw Error('Use a standard WebGL depth buffer')
  const info = atlasInfo(options),
    { grid, tile, size, bytes } = info
  const ss = options.supersample === 1 ? 1 : 2
  if (size > renderer.capabilities.maxTextureSize || bytes > (options.maxBytes ?? 128 * 1024 * 1024))
    throw RangeError('Atlas exceeds memory or GPU size limit')
  const center = tree.bounds.getCenter(new T.Vector3())
  const pos = new T.Vector3()
  let radius = 0
  const capture = new T.Scene()
  for (const mesh of tree.children) {
    if (!mesh.geometry.index.count) continue
    const attr = mesh.geometry.attributes.position
    for (let i = 0; i < attr.count; i++)
      radius = Math.max(radius, center.distanceToSquared(pos.fromBufferAttribute(attr, i)))
    capture.add(new T.Mesh(mesh.geometry, captureMaterial(mesh)))
  }
  radius = (Math.sqrt(radius) * tile) / (tile - 4)
  const camera = new T.OrthographicCamera(-radius, radius, radius, -radius, radius, 3 * radius)
  const temp = new T.WebGLRenderTarget(tile * ss, tile * ss, {
    count: 2,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  const target = new T.WebGLRenderTarget(size, size, { depthBuffer: false, count: 2 })
  const resolve = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      glslVersion: T.GLSL3,
      defines: { SS: ss },
      depthTest: false,
      depthWrite: false,
      uniforms: { base: { value: temp.textures[0] }, surface: { value: temp.textures[1] } },
      vertexShader: 'out vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: resolveFragment,
    }),
  )
  resolve.frustumCulled = false
  let cursor = 0
  function draw(count) {
    const end = Math.min(info.views, cursor + count)
    const oldTarget = renderer.getRenderTarget(),
      oldFace = renderer.getActiveCubeFace(),
      oldLevel = renderer.getActiveMipmapLevel()
    const auto = renderer.autoClear,
      clear = renderer.getClearColor(new T.Color()),
      alpha = renderer.getClearAlpha(),
      xr = renderer.xr.enabled
    try {
      renderer.xr.enabled = false
      renderer.autoClear = false
      renderer.setClearColor(0, 0)
      for (; cursor < end; cursor++) {
        const i = cursor % grid,
          j = Math.floor(cursor / grid)
        const d = captureDirection(i, j, grid, info.system)
        camera.position.copy(center).addScaledVector(d, 2 * radius)
        camera.up.copy(d.y > 0.99999 ? new T.Vector3(0, 0, -1) : up)
        camera.lookAt(center)
        renderer.setRenderTarget(temp)
        renderer.clear()
        renderer.render(capture, camera)
        target.viewport.set(i * tile, j * tile, tile, tile)
        renderer.setRenderTarget(target)
        renderer.render(resolve, camera)
      }
    } finally {
      renderer.setRenderTarget(oldTarget, oldFace, oldLevel)
      renderer.autoClear = auto
      renderer.setClearColor(clear, alpha)
      renderer.xr.enabled = xr
    }

    return cursor
  }
  function release(complete) {
    for (const mesh of capture.children) mesh.material.dispose()
    resolve.geometry.dispose()
    resolve.material.dispose()
    temp.dispose()
    if (!complete) target.dispose()
  }
  function finish() {
    target.viewport.set(0, 0, size, size)
    return { target, center, radius, ...info, dispose: () => target.dispose() }
  }
  return { draw, release, finish, views: info.views }
}

export function bakeImpostor(renderer, tree, options = {}) {
  const job = beginBake(renderer, tree, options)
  let result
  try {
    job.draw(job.views)
    return (result = job.finish())
  } finally {
    job.release(!!result)
  }
}

// Restore all renderer state before yielding. A cancelled or failed bake frees
// both the scratch target and the partially drawn atlas.
export async function bakeImpostorAsync(renderer, tree, options = {}) {
  const job = beginBake(renderer, tree, options)
  const batch = Math.max(1, Math.min(job.views, Math.floor(options.viewsPerFrame) || 2))
  let result
  try {
    let done = 0
    while (done < job.views) {
      options.signal?.throwIfAborted()
      done = job.draw(batch)
      options.onProgress?.(done, job.views)
      if (done < job.views) await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    options.signal?.throwIfAborted()
    return (result = job.finish())
  } finally {
    job.release(!!result)
  }
}

// The same textures serve every placement. Transforms may use different scale factors along each axis.
export function createImpostor(
  atlas,
  { matrices, fast = false, castShadow = false, adaptive = false } = {},
) {
  const { center, radius, target, grid, tile } = atlas
  const geometry = new T.PlaneGeometry(2 * radius, 2 * radius)
  geometry.boundingSphere = new T.Sphere(center.clone(), radius * 1.08)
  geometry.boundingBox = geometry.boundingSphere.getBoundingBox(new T.Box3())
  const material = new T.ShaderMaterial({
    lights: true,
    fog: true,
    defines: {
      ...((fast || (atlas.system && atlas.system !== 'depth')) && { FAST_VIEW: 1 }),
      ...(adaptive && !fast && atlas.system === 'depth' && { ADAPTIVE_VIEW: 1 }),
      ...(atlas.system === 'billboard' && { SINGLE_VIEW: 1 }),
      ...(atlas.system === 'ring' && { RING_VIEW: 1 }),
    },
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.lights),
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      pigment: { value: target.textures[0] },
      details: { value: target.textures[1] },
      center: { value: center },
      radius: { value: radius },
      grid: { value: grid },
      tile: { value: tile },
    },
    vertexShader: viewVertex,
    fragmentShader: viewFragment,
  })
  const packed = matrices instanceof Float32Array
  const mesh = matrices
    ? new T.InstancedMesh(geometry, material, packed ? matrices.length / 16 : matrices.length)
    : new T.Mesh(geometry, material)
  if (matrices) {
    if (packed) mesh.instanceMatrix.array = matrices
    else matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.instanceMatrix.needsUpdate = true
  }
  mesh.name = 'Tree impostor'
  material.shadowSide = T.DoubleSide
  mesh.castShadow = castShadow
  mesh.customDepthMaterial = new T.ShaderMaterial({
    uniforms: material.uniforms,
    defines: { ...material.defines, DEPTH_ONLY: 1 },
    vertexShader: viewVertex,
    fragmentShader: viewFragment,
  })
  const release = mesh.dispose?.bind(mesh)
  mesh.dispose = () => {
    geometry.dispose()
    material.dispose()
    mesh.customDepthMaterial.dispose()
    release?.()
  }
  return mesh
}
export function createTreeLOD(
  tree,
  atlas,
  distance = (tree.parameters ?? tree.recipe).height * 6,
  options = {},
) {
  const lod = new T.LOD()
  lod.addLevel(tree, 0)
  lod.addLevel(createImpostor(atlas, options), distance, 0.1)
  return lod
}

// Reuse editor exports in a forest without generating or retaining the source mesh.
export function loadAtlas(metadata, colour, surface) {
  const info = atlasInfo(metadata)
  if (
    metadata.version !== 1 ||
    !Number.isFinite(metadata.radius) ||
    metadata.radius <= 0 ||
    !Array.isArray(metadata.center) ||
    metadata.center.length !== 3 ||
    !metadata.center.every(Number.isFinite)
  )
    throw Error('Invalid atlas metadata')
  const textures = [colour, surface].map((data) => {
    if (!(data instanceof Uint8Array) || data.byteLength !== info.bytes / 2)
      throw Error('Invalid atlas byte length')
    const texture = new T.DataTexture(data, info.size, info.size)
    texture.minFilter = texture.magFilter = T.LinearFilter
    texture.needsUpdate = true
    return texture
  })
  return {
    ...info,
    target: { textures },
    center: new T.Vector3().fromArray(metadata.center),
    radius: metadata.radius,
    dispose: () => textures.forEach((t) => t.dispose()),
  }
}
