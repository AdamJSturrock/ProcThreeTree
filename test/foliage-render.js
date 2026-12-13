import * as T from 'three'
import { foliagePass } from '../editor/foliage-pass.js'
import { setLeafOpacity } from '../src/leaf-opacity.js'

// Two tinted cards cross at the middle of a single draw. Their centres
// coincide, so a triangle or card sort cannot get both halves right.
function check(ok, message) {
  if (!ok) throw Error(message)
}
export function checkFoliagePass(renderer) {
  renderer.setSize(96, 64)
  const gl = renderer.getContext()
  const draw = foliagePass(renderer)
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 12)
  camera.position.z = 4
  const scene = new T.Scene()
  const group = new T.Group()
  const geometry = new T.BufferGeometry()
  const vertices = [],
    colours = []
  for (const side of [-1, 1]) {
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      vertices.push(x, y, x * side * 0.6)
      colours.push(...(side === 1 ? [0, 0, 1] : [1, 0, 0]))
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  const red = [0, 1, 2, 0, 2, 3],
    blue = [4, 5, 6, 4, 6, 7]
  geometry.setIndex([...red, ...blue])
  geometry.computeVertexNormals()
  const leaf = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide })
  setLeafOpacity(leaf, 0.6)
  const crown = new T.Mesh(geometry, leaf)
  const wood = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshStandardMaterial({ color: 0x00ff00 }))
  wood.visible = false
  group.add(wood, crown)
  scene.add(new T.AmbientLight(0xffffff, 2), group)
  function frame() {
    const before = crown.onBeforeRender,
      index = geometry.index,
      material = wood.material
    draw(scene, camera, group)
    check(
      index === geometry.index &&
        material === wood.material &&
        leaf === crown.material &&
        before === crown.onBeforeRender &&
        crown.visible &&
        !renderer.getRenderTarget() &&
        scene.children.length === 2,
      'Viewport changed source state',
    )
    const bytes = new Uint8Array(96 * 64 * 4)
    gl.readPixels(0, 0, 96, 64, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    check(gl.getError() === gl.NO_ERROR, 'GL error')
    return bytes
  }
  const pixel = (img, x) => Array.from(img.subarray((32 * 96 + x) * 4, (32 * 96 + x) * 4 + 4))
  const a = frame()
  const l = pixel(a, 20),
    r = pixel(a, 76)
  check(l[0] > l[2] && r[2] > r[0] && Math.abs(l[3] - 214) <= 1, 'Front colour and coverage ' + [l, r])
  geometry.index.array.set([...blue, ...red])
  geometry.index.needsUpdate = true
  const b = frame()
  check(
    a.every((v, i) => Math.abs(v - b[i]) <= 1),
    'Image depends on submission order',
  )
  wood.visible = true
  const c = frame(),
    cl = pixel(c, 20),
    cr = pixel(c, 76)
  check(
    cl[1] > 0 && cl[2] === 0 && cr[1] > 0 && cr[0] === 0 && cl[3] === 255,
    'Wood occlusion ' + [cl, cr],
  )
  wood.position.z = 1
  const blocked = pixel(frame(), 40)
  check(!blocked[0] && blocked[1] > 0 && !blocked[2], 'Front branch ' + blocked)
  // A narrow, sloping twig must not punch holes in a continuous canopy.
  // The default framebuffer uses MSAA, while the accumulation buffer does not.
  wood.scale.x = 0.045
  wood.rotation.z = 0.57
  setLeafOpacity(leaf, 0.9)
  const edge = frame()
  for (let y = 4; y < 60; y++)
    for (let x = 8; x < 88; x++)
      check(edge[(y * 96 + x) * 4 + 3] >= 250, 'Background leaked around the twig')
  wood.visible = false
  geometry.setDrawRange(0, 6)
  for (const alpha of [0.01, 0.25, 0.6, 0.99, 1, 0]) {
    setLeafOpacity(leaf, alpha)
    const sample = pixel(frame(), 32)
    check(
      Math.abs(sample[3] - 255 * alpha) < 2 && !sample[0],
      'Selected range at ' + alpha + ' ' + sample,
    )
  }
  setLeafOpacity(leaf, 0.6)
  renderer.setViewport(0, 0, 48, 64)
  renderer.setScissor(0, 0, 48, 64)
  renderer.setScissorTest(true)
  const split = frame()
  check(Math.abs(pixel(split, 20)[3] - 153) < 2 && !pixel(split, 73)[3], 'Compare viewport')
  renderer.setScissorTest(false)
  geometry.dispose()
  leaf.dispose()
  wood.geometry.dispose()
  wood.material.dispose()
}
