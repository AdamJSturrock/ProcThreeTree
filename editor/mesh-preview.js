import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { lights } from './studio.js'

// A separate orbit camera keeps the editor camera, effects, active impostor
// and path-tracing samples untouched. Draw only on change while open.
export function meshPreview(host) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  host.replaceChildren(renderer.domElement)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32)
  lights(scene)
  const orbit = new OrbitControls(camera, renderer.domElement)
  orbit.enablePan = false
  const render = () => renderer.render(scene, camera)
  let bounds, object
  function fit() {
    if (!bounds || !host.clientWidth || !host.clientHeight) return
    const w = host.clientWidth,
      h = host.clientHeight
    renderer.setSize(w, h, false)
    const size = bounds.getSize(new T.Vector3())
    const direction = camera.position.clone().sub(orbit.target).normalize()
    orbit.target.copy(bounds.getCenter(new T.Vector3()))
    camera.aspect = w / h
    const distance = Math.max(size.x / camera.aspect, size.y, size.z / camera.aspect) * 2.4
    camera.near = distance * 0.002
    camera.far = distance * 12
    orbit.minDistance = distance * 0.22
    orbit.maxDistance = distance * 4
    camera.position.copy(orbit.target).addScaledVector(direction, distance)
    camera.updateProjectionMatrix()
    orbit.update()
    render()
  }
  orbit.addEventListener('change', render)
  const observer = new ResizeObserver(fit)
  observer.observe(host)
  return {
    show(model) {
      if (object) scene.remove(object)
      if (!model) {
        bounds = object = null
        renderer.clear()
        return
      }
      if (!object) {
        const size = model.bounds.getSize(new T.Vector3())
        const low = size.y * 1.5 < Math.max(size.x, size.z)
        camera.position.copy(orbit.target).add(new T.Vector3(0.58, low ? 0.87 : 0.32, 1))
      }
      object = model.object
      bounds = model.bounds
      scene.add(object)
      fit()
    },
    render,
    dispose() {
      observer.disconnect()
      orbit.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      host.replaceChildren()
    },
  }
}
