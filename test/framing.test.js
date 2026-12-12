import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, PerspectiveCamera, Vector3 } from 'three'
import { frame } from '../editor/studio.js'
import { referenceFrame, relativePose, restorePose } from '../editor/framing.js'
import { rockPresets } from '../src/index.js'

function specimen(recipe) {
  const { height: h, width: w, depth: d } = recipe
  const bounds = new Box3(
    new Vector3((-w * h) / 2, 0, (-d * h) / 2),
    new Vector3((w * h) / 2, h, (d * h) / 2),
  )
  return { bounds, recipe }
}
test('fixed viewport span stays constant across all 25 rock presets in portrait and landscape', () => {
  const camera = new PerspectiveCamera(28)
  for (const aspect of [0.48, 1, 1.92]) {
    for (const recipe of Object.values(rockPresets)) {
      const rock = specimen(recipe)
      const origin = frame(rock, camera, aspect, 4)
      const distance = origin.distanceTo(camera.position)
      const span = 2 * distance * Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, aspect)
      assert.ok(Math.abs(span - 4) < 1e-6)
      assert.ok(camera.near > 0 && camera.near < distance && camera.far > distance)
    }
  }
})
test('orbit, pan and absolute dolly distance survive repeated selection changes', () => {
  const camera = new PerspectiveCamera(28)
  const controls = {
    target: new Vector3(),
    getDistance() {
      return this.target.distanceTo(camera.position)
    },
    update() {
      camera.lookAt(this.target)
    },
  }
  function view(recipe) {
    controls.target.copy(frame(specimen(recipe), camera, 1, 4))
    return referenceFrame(camera, controls, 'model')
  }
  let ref = view(rockPresets['River Basalt'])
  const pan = new Vector3(0.2, -0.1, 0.4),
    eye = new Vector3(-1, 1.5, 3.06)
  controls.target.add(pan)
  camera.position.copy(controls.target).add(eye)
  for (const recipe of Object.values(rockPresets)) {
    const pose = relativePose(camera, controls, ref)
    ref = view(recipe)
    assert.ok(restorePose(camera, controls, ref, pose))
    assert.ok(controls.target.clone().sub(ref.origin).distanceTo(pan) < 1e-9)
    assert.ok(camera.position.clone().sub(controls.target).distanceTo(eye) < 1e-9)
    assert.ok(!restorePose(camera, controls, { ...ref, mode: 'bark' }, pose))
  }
})

test('world spans measure the short axis across camera fields of view', () => {
  for (const fov of [28, 48, 60, 68]) {
    const camera = new PerspectiveCamera(fov)
    for (const aspect of [0.48, 1.92])
      for (const span of [0.15, 0.75, 2, 4, 10, 25, 60]) {
        const target = frame(specimen({ height: 29, width: 0.38, depth: 0.35 }), camera, aspect, span)
        const distance = target.distanceTo(camera.position)
        assert.ok(
          Math.abs(distance * 2 * Math.tan((fov * Math.PI) / 360) * Math.min(1, aspect) - span) < 1e-6,
        )
      }
  }
})
