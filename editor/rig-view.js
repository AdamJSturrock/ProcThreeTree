import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createSkinnedInstances } from '../src/skin-motion.js'
import { lights } from './studio.js'
import { createFrameLoop } from './frame-loop.js'

function layout(rig, count) {
  const size = rig.bounds.getSize(new T.Vector3())
  const spacing = Math.max(size.x, size.z, size.y * 0.45) * 1.05
  const matrices = Array.from({ length: count }, (_, i) => {
    const x = count === 1 ? 0 : (i % 3) - 1,
      z = count === 9 ? Math.floor(i / 3) - 1 : 0
    return new T.Matrix4()
      .makeRotationY((i - Math.floor(count / 2)) * 2.4)
      .setPosition(x * spacing, 0, z * spacing)
  })
  const bounds = new T.Box3()
  for (const m of matrices) bounds.union(rig.bounds.clone().applyMatrix4(m))
  return { matrices, bounds, height: size.y }
}

// Draw the actual flexing segments instead of connecting distant pivots at forks.
function skeleton(batch) {
  const g = new T.BufferGeometry()
  const p = new T.BufferAttribute(new Float32Array(batch.boneCount * batch.count * 6), 3)
  g.setAttribute('position', p.setUsage(T.DynamicDrawUsage))
  const group = new T.Group()
  const overlay = { transparent: true, depthTest: false, depthWrite: false }
  const lines = new T.LineSegments(g, new T.LineBasicMaterial({ ...overlay, color: 0xffdf81 }))
  const dots = new T.Points(
    g,
    new T.PointsMaterial({
      ...overlay,
      color: 0xfffae5,
      size: batch.count === 1 ? 4 : 2,
      sizeAttenuation: false,
    }),
  )
  for (const obj of [lines, dots]) {
    obj.frustumCulled = false
    obj.renderOrder = obj === dots ? 3 : 2
    group.add(obj)
  }
  const a = new T.Vector3(),
    b = new T.Vector3()
  return {
    group,
    update() {
      let offset = 0
      for (let i = 0; i < batch.count; i++)
        for (let j = 0; j < batch.boneCount; j++) {
          batch.getSegmentAt(i, j, a, b)
          a.toArray(p.array, offset)
          b.toArray(p.array, offset + 3)
          offset += 6
        }
      p.needsUpdate = true
    },
    dispose() {
      g.dispose()
      dots.material.dispose()
      lines.material.dispose()
    },
  }
}

export function rigView(host, options) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  const canvas = renderer.domElement
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  host.replaceChildren(canvas)
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera()
  lights(scene)
  const contactRing = new T.Mesh(
    new T.RingGeometry(0.985, 1, 96),
    new T.MeshBasicMaterial({ color: 0x15d5bb, transparent: true, depthWrite: false, depthTest: false }),
  )
  contactRing.renderOrder = 4
  let lastPush = -Infinity
  scene.add(contactRing)
  const orbit = new OrbitControls(camera, canvas)
  orbit.enablePan = false
  orbit.minZoom = 0.45
  orbit.maxZoom = 6
  let batch,
    bones,
    bounds,
    height,
    drag,
    clock = 0,
    dirty = true
  const frameLoop = createFrameLoop(render)
  const invalidate = () => {
    dirty = true
    frameLoop.invalidate()
  }
  orbit.addEventListener('change', invalidate)
  function fit() {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!bounds || !w || !h) return
    renderer.setSize(w, h, false)
    const size = bounds.getSize(new T.Vector3())
    const aspect = w / h
    const vertical =
      Math.max(size.y + size.z * (batch.count === 9 ? 0.62 : 0.15), (size.x + size.z * 0.1) / aspect) *
      0.54
    camera.left = -vertical * aspect
    camera.right = vertical * aspect
    camera.top = vertical
    camera.bottom = -vertical
    camera.near = 0.001
    camera.far = size.length() * 10
    camera.updateProjectionMatrix()
    orbit.update()
    invalidate()
  }
  const observer = new ResizeObserver(fit)
  observer.observe(host)
  function render(_now, delta) {
    const { paused, strength, speed, direction, showBones } = options
    // A branch push still needs to settle when the wind is off.
    const moving = !paused && (strength > 0 || clock - lastPush < 2)
    if (batch && (moving || dirty)) {
      if (moving) clock += delta
      batch.updateWind(clock, strength, { speed, direction })
      bones.group.visible = showBones
      if (showBones) bones.update()
      contactRing.visible = clock - lastPush < 0.6
      if (contactRing.visible) {
        contactRing.quaternion.copy(camera.quaternion)
        contactRing.material.opacity = 0.9 * (1 - (clock - lastPush) / 0.6)
      }
      renderer.render(scene, camera)
      dirty = false
    }
    return !!(batch && moving)
  }

  const raycaster = new T.Raycaster()
  const a = new T.Vector3(),
    b = new T.Vector3(),
    hit = new T.Vector3()
  function contact(x, y) {
    const rect = canvas.getBoundingClientRect()
    raycaster.setFromCamera(
      { x: (2 * (x - rect.left)) / rect.width - 1, y: 1 - (2 * (y - rect.top)) / rect.height },
      camera,
    )
    let best = height * Math.min(0.18, options.radius),
      result
    for (let i = 0; i < batch.count; i++)
      for (let j = 1; j < batch.boneCount; j++) {
        batch.getSegmentAt(i, j, a, b)
        const distance = Math.sqrt(raycaster.ray.distanceSqToSegment(a, b, null, hit))
        if (distance >= best) continue
        best = distance
        const along = new T.Line3(a, b).closestPointToPointParameter(hit, true)
        result = { i, j, point: hit.clone(), along: Number.isFinite(along) ? along : 0 }
      }
    return result
  }
  function push(target, x, y) {
    const force = new T.Vector3()
      .setFromMatrixColumn(camera.matrixWorld, 0)
      .multiplyScalar(x)
      .addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), -y)
      .clampLength(0, 1.1)
    const radius = height * options.radius
    if (batch.push(target.i, target.point, force, radius)) {
      contactRing.position.copy(target.point)
      contactRing.scale.setScalar(radius)
      lastPush = clock
      invalidate()
    }
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!batch || !e.isPrimary || e.button !== 0 || e.shiftKey) return
      const target = contact(e.clientX, e.clientY)
      if (!target) return
      drag = { ...target, id: e.pointerId, x: e.clientX, y: e.clientY }
      orbit.enabled = false
      canvas.setPointerCapture(e.pointerId)
      push(drag, 0.45, 0)
    },
    true,
  )
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== drag?.id) return
    batch.getSegmentAt(drag.i, drag.j, a, b)
    drag.point.lerpVectors(a, b, drag.along)
    push(drag, (e.clientX - drag.x) * 0.022, (e.clientY - drag.y) * 0.022)
    drag.x = e.clientX
    drag.y = e.clientY
  })
  canvas.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === drag?.id) {
      drag = null
      orbit.enabled = true
    }
  })
  function clear() {
    if (!batch) return
    lastPush = -Infinity
    scene.remove(batch, bones.group)
    batch.dispose()
    bones.dispose()
    batch = bounds = bones = drag = null
    orbit.enabled = true
    renderer.clear()
  }
  return {
    invalidate,
    clear,
    show(rig, count) {
      const group = layout(rig, count)
      const reset = !batch || batch.count !== count
      clear()
      bounds = group.bounds
      height = group.height
      batch = createSkinnedInstances(rig, group.matrices)
      bones = skeleton(batch)
      scene.add(batch, bones.group)
      const direction = camera.position.clone().sub(orbit.target)
      if (reset) {
        direction.set(
          count === 9 ? 0.35 : 0.08,
          count === 9 ? 0.74 : height < bounds.getSize(a).z * 0.6 ? 0.42 : 0.17,
          1,
        )
        camera.zoom = 1
      }
      bounds.getCenter(orbit.target)
      camera.position
        .copy(orbit.target)
        .addScaledVector(direction.normalize(), bounds.getSize(a).length() * 3)
      fit()
    },
    push() {
      if (!batch) return
      const i = Math.floor(batch.count / 2),
        j = Math.min(4, batch.boneCount - 1)
      batch.getSegmentAt(i, j, a, b)
      push({ i, point: b }, 1, 0)
    },
    dispose() {
      frameLoop.dispose()
      observer.disconnect()
      clear()
      contactRing.geometry.dispose()
      contactRing.material.dispose()
      orbit.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      host.replaceChildren()
    },
  }
}
