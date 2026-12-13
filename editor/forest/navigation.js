import { Euler, MathUtils, Vector3 } from 'three'
import { forestHeight } from '../../src/forest/plan.js'

const $ = (id) => document.getElementById(id)
const bindings = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight'])

export function forestNavigation(camera, orbit, canvas, redraw) {
  const keys = new Set()
  const angles = new Euler(0, 0, 0, 'YXZ')
  const forward = new Vector3(),
    right = new Vector3(),
    movement = new Vector3()
  const speed = $('flySpeed'),
    stick = $('flyStick')
  const polarLimit = orbit.maxPolarAngle
  let site,
    flying = false,
    drag,
    thumb,
    strafe = 0,
    thrust = 0,
    lastTime,
    focusDistance

  function centreStick() {
    thumb = null
    strafe = thrust = 0
    stick.firstElementChild.style.transform = ''
  }
  function stop() {
    keys.clear()
    drag = lastTime = null
    centreStick()
  }
  function sync() {
    angles.setFromQuaternion(camera.quaternion)
    focusDistance = orbit.getDistance()
    stop()
  }
  function moving() {
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b))
    return (
      axis('KeyW', 'KeyS') !== 0 ||
      axis('KeyD', 'KeyA') !== 0 ||
      axis('KeyE', 'KeyQ') !== 0 ||
      (!!thumb && (strafe !== 0 || thrust !== 0))
    )
  }
  function setMode(fly) {
    if (fly === flying) return
    flying = fly
    orbit.enabled = !fly
    if (fly) {
      if (orbit.autoRotate) $('spin').click()
      // Consume the remaining orbit damping without moving the saved viewpoint.
      const eye = camera.position.clone(),
        target = orbit.target.clone()
      orbit.enableDamping = false
      orbit.update()
      orbit.enableDamping = true
      camera.position.copy(eye)
      orbit.target.copy(target)
      camera.lookAt(target)
    }
    sync()
    document.body.classList.toggle('flying', fly)
    $('flyMode').setAttribute('aria-pressed', String(fly))
    $('orbitMode').setAttribute('aria-pressed', String(!fly))
    redraw()
  }
  function follow() {
    const p = camera.position
    p.y = Math.max(p.y, forestHeight(site, p.x, p.z) + Math.min(0.65, site.spacing * 0.55))
    camera.getWorldDirection(forward)
    orbit.target.copy(p).addScaledVector(forward, focusDistance)
    redraw()
  }
  function update(time) {
    if (!flying || !site) return
    const dt = MathUtils.clamp((time - (lastTime ?? time)) / 1000, 0, 0.1)
    lastTime = time
    if (!keys.size && !thumb) return
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b))
    camera.getWorldDirection(forward)
    right.crossVectors(forward, camera.up).normalize()
    movement
      .copy(forward)
      .multiplyScalar(thrust + axis('KeyW', 'KeyS'))
      .addScaledVector(right, strafe + axis('KeyD', 'KeyA'))
      .addScaledVector(camera.up, axis('KeyE', 'KeyQ'))
      .clampLength(0, 1)
    if (!movement.lengthSq()) return
    const boost = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 4 : 1
    camera.position.addScaledVector(movement, dt * boost * Number(speed.value))
    follow()
  }
  $('flyMode').onclick = () => setMode(true)
  $('orbitMode').onclick = () => setMode(false)
  speed.onchange = () => speed.blur()
  window.addEventListener('keydown', (e) => {
    if (!flying || !site || e.ctrlKey || e.metaKey || e.altKey || !bindings.has(e.code)) return
    if (e.target.closest?.('input,select,textarea,[contenteditable]')) return
    if (!e.code.startsWith('Shift')) e.preventDefault()
    if (!keys.has(e.code)) {
      const wasMoving = moving()
      keys.add(e.code)
      if (!wasMoving && moving()) lastTime = performance.now()
      redraw()
    }
  })
  window.addEventListener('keyup', (e) => {
    const wasMoving = moving()
    if (keys.delete(e.code)) {
      if (!wasMoving && moving()) lastTime = performance.now()
      redraw()
    }
  })
  window.addEventListener('blur', stop)
  document.addEventListener('visibilitychange', stop)
  document.addEventListener('focusin', (e) => {
    if (e.target.matches('input,select,textarea,[contenteditable]')) stop()
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (!flying || !site || drag || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  })
  canvas.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return
    const rate = MathUtils.degToRad(camera.fov) / canvas.clientHeight
    angles.y -= (e.clientX - drag.x) * rate
    angles.x = MathUtils.clamp(angles.x - (e.clientY - drag.y) * rate, -1.56, 1.56)
    drag.x = e.clientX
    drag.y = e.clientY
    camera.quaternion.setFromEuler(angles)
    follow()
  })
  canvas.addEventListener('lostpointercapture', (e) => {
    if (drag?.id === e.pointerId) drag = null
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!flying || !site || e.ctrlKey || !e.deltaY) return
      e.preventDefault()
      const amount = MathUtils.clamp(e.deltaY * (e.deltaMode ? 18 : 1), -180, 180)
      camera.position.addScaledVector(
        camera.getWorldDirection(forward),
        -amount * Number(speed.value) * 0.002,
      )
      follow()
    },
    { passive: false },
  )
  stick.onpointerdown = (e) => {
    if (!flying || !site || thumb) return
    stick.setPointerCapture(e.pointerId)
    const box = stick.getBoundingClientRect()
    thumb = { id: e.pointerId, x: box.x + box.width / 2, y: box.y + box.height / 2 }
    stick.onpointermove(e)
  }
  stick.onpointermove = (e) => {
    if (thumb?.id !== e.pointerId) return
    const wasMoving = moving()
    const dx = e.clientX - thumb.x,
      dy = e.clientY - thumb.y
    const scale = Math.max(26, Math.hypot(dx, dy))
    strafe = dx / scale
    thrust = -dy / scale
    stick.firstElementChild.style.transform = 'translate(' + strafe * 26 + 'px,' + -thrust * 26 + 'px)'
    if (!wasMoving && moving()) lastTime = performance.now()
    redraw()
  }
  stick.onlostpointercapture = centreStick

  return {
    enter() {
      orbit.maxPolarAngle = Math.PI
      $('frame').title = 'Reset forest view (F)'
      setMode(new URLSearchParams(location.search).get('camera') !== 'orbit')
    },
    frame(terrain, view) {
      site = terrain
      speed.value =
        (site.rockOnly && site.spacing < 0.5) ||
        (view === 'trail' && Math.min(site.spacing, site.plantHeight) < 0.5)
          ? site.spacing < 0.15
            ? '0.1'
            : '0.5'
          : view === 'trail'
            ? '3'
            : view === 'overview' && site.radius > 200
              ? '100'
              : '12'
      sync()
    },
    update,
    sync,
    exit() {
      setMode(false)
      site = null
      orbit.maxPolarAngle = polarLimit
      $('frame').title = 'Frame asset (F)'
      if (orbit.autoRotate) $('spin').click()
    },
    get moving() {
      return moving()
    },
  }
}
