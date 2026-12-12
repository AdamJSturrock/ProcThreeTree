import { BufferAttribute, PerspectiveCamera, Scene, Vector2, Vector3 } from 'three'
import { ThreeJSTreeGen } from '../src/index.js'
import { studioLights, floor, frame } from './studio.js'
import { spanDistance } from './framing.js'
import './compare.css'

// The worker reuses the editable instance and releases old GPU resources.
// A snapshot owns its GPU handles but can share the immutable CPU buffers.
export function snapshot(tree, recipe = tree.recipe, generated) {
  const geometry = (mesh) => {
    const source = mesh.geometry
    const result = new source.constructor()
    for (const [key, attr] of Object.entries(source.attributes))
      result.setAttribute(key, new BufferAttribute(attr.array, attr.itemSize, attr.normalized))
    result.setIndex(new BufferAttribute(source.index.array, 1))
    return result
  }
  const maps = (kind) =>
    Object.fromEntries(Object.entries(tree.maps[kind]).map(([k, texture]) => [k, texture.clone()]))
  return new ThreeJSTreeGen(recipe, {
    geometry: generated ?? {
      wood: geometry(tree.children[0]),
      foliage: geometry(tree.children[1]),
      leaves: tree.stats.leaves,
    },
    bark: maps('bark'),
    leaf: maps('leaf'),
  })
}

const $ = (id) => document.getElementById(id)
export function comparison(renderer, camera, controls, scene, ground, redraw) {
  const split = new PerspectiveCamera()
  const size = new Vector2(),
    pan = new Vector3()
  const left = new Scene()
  const lights = studioLights(left)
  let floorA,
    pinned,
    metric = false,
    cache
  const label = (id, model) => {
    const { species, seed } = model.recipe
    const height = model.bounds.getSize(new Vector3()).y
    $(id).querySelector('strong').textContent = species
    $(id).querySelector('small').textContent =
      '#' +
      seed +
      ' · ' +
      height.toFixed(2) +
      ' m · ' +
      model.stats.triangles.toLocaleString('en') +
      ' tris'
  }
  function pin(model) {
    const next = snapshot(model)
    if (pinned) {
      left.remove(pinned)
      pinned.dispose()
    }
    pinned = next
    left.add(pinned)
    floorA ??= floor(left, lights.sun, renderer)
    label('pinLabel', model)
    $('compare').setAttribute('aria-pressed', 'true')
    $('comparison').hidden = false
    cache = null
    redraw()
  }
  function close() {
    if (!pinned) return
    left.remove(pinned)
    pinned.dispose()
    lights.sun.shadow.dispose()
    lights.sun.shadow.map = null
    pinned = null
    cache = null
    $('comparison').hidden = true
    $('compare').setAttribute('aria-pressed', 'false')
    renderer.shadowMap.needsUpdate = true
    redraw()
  }
  function scale(shared) {
    metric = shared
    $('trueScale').setAttribute('aria-pressed', String(shared))
    $('fitPair').setAttribute('aria-pressed', String(!shared))
    redraw()
  }
  // Measure the silhouette only when a model or pane changes, never on orbit.
  function measure(model, aspect) {
    const center = frame(model, split, aspect)
    return { center, distance: split.position.distanceTo(center) }
  }
  function render(model, light, reference, span) {
    renderer.getSize(size)
    const { x: w, y: h } = size
    const stacked = w < h * 0.87
    const mid = Math.floor((stacked ? h : w) / 2)
    const aspect = stacked ? w / mid : mid / h
    if (
      !cache ||
      cache.reference !== reference ||
      cache.model !== model.children[1].geometry ||
      cache.w !== w ||
      cache.h !== h
    ) {
      split.fov = camera.fov
      cache = {
        reference,
        model: model.children[1].geometry,
        w,
        h,
        a: measure(pinned, aspect),
        b: measure(model, aspect),
      }
      $('comparison').classList.toggle('stacked', stacked)
      label('liveLabel', model)
      $('pickAsset').hidden =
        pinned.name !== model.name || JSON.stringify(pinned.recipe) !== JSON.stringify(model.recipe)
    }
    lights.update(light, $('stage').dataset.env)
    floorA.grid.visible = ground.grid.visible
    for (const child of pinned.children) child.material.wireframe = model.children[0].material.wireframe
    const updateShadow = renderer.shadowMap.needsUpdate
    if (updateShadow || !lights.sun.shadow.map) floorA.adjust(pinned, light.angle, light.elevation)
    const zoom = controls.getDistance() / reference.distance
    const shared = span
      ? spanDistance(camera, aspect, span)
      : Math.max(cache.a.distance, cache.b.distance)
    const pane = (root, fit, x, y, width, height) => {
      const distance = (metric ? shared : fit.distance) * zoom
      pan.subVectors(controls.target, reference.origin).multiplyScalar(distance / controls.getDistance())
      split.position
        .copy(camera.position)
        .sub(controls.target)
        .setLength(distance)
        .add(fit.center)
        .add(pan)
      split.quaternion.copy(camera.quaternion)
      split.aspect = width / height
      split.near = Math.max(0.00001, distance * 0.001)
      split.far = Math.max(distance * 20, fit.distance * 4)
      split.updateProjectionMatrix()
      renderer.setViewport(x, y, width, height)
      renderer.setScissor(x, y, width, height)
      renderer.render(root, split)
    }
    renderer.setScissorTest(true)
    try {
      pane(left, cache.a, 0, stacked ? h - mid : 0, stacked ? w : mid, stacked ? mid : h)
      renderer.shadowMap.needsUpdate = updateShadow
      pane(scene, cache.b, stacked ? 0 : mid, 0, stacked ? w : w - mid, stacked ? h - mid : h)
    } finally {
      renderer.setScissorTest(false)
      renderer.setViewport(0, 0, w, h)
      renderer.setScissor(0, 0, w, h)
    }
  }
  return {
    pin,
    close,
    scale,
    render,
    get active() {
      return !!pinned
    },
  }
}
