const report = (body) => fetch('/result', { method: 'POST', body })
window.onerror = (message, url, line, col, error) => report('FAIL ' + message + ' ' + error?.stack)
window.onunhandledrejection = (e) => report('FAIL ' + String(e.reason))
console.error = (...args) => report('FAIL ' + args.join(' '))
// Read the view sent to WebGL so the test also catches a reset on resize.
let view
const gl = WebGL2RenderingContext.prototype
const locationOf = gl.getUniformLocation,
  upload = gl.uniformMatrix4fv
const views = new WeakSet()
gl.getUniformLocation = function (program, name) {
  const location = locationOf.call(this, program, name)
  if (location && name === 'viewMatrix') views.add(location)
  return location
}
gl.uniformMatrix4fv = function (location, transpose, matrix, ...rest) {
  if (views.has(location)) view = Array.from(matrix)
  return upload.call(this, location, transpose, matrix, ...rest)
}
let models = 0
const send = Worker.prototype.postMessage
Worker.prototype.postMessage = function (job, ...rest) {
  if (job.input) models++
  return send.call(this, job, ...rest)
}
window.addEventListener('load', async () => {
  const el = (id) => document.getElementById(id)
  const check = (ok, message) => {
    if (!ok) throw Error(message + ' ' + el('toast').textContent)
  }
  const idle = async () => {
    while (!el('busy').hidden) await new Promise(requestAnimationFrame)
  }
  const tag = (value) => {
    el('addTag').value = value
    el('addTag').onchange()
  }
  const slider = (title, value) => {
    const field = document.querySelector('#forestFields input[aria-label="' + title + '"]')
    field.value = value
    field.oninput()
  }
  await idle()
  const bg = () => getComputedStyle(document.querySelector('header')).backgroundColor
  const original = bg()
  const picker = el('themePicker')
  const choose = (name) => {
    el('theme').click()
    check(picker.matches(':popover-open'), 'Theme menu closed')
    picker.querySelector('[data-choice="' + name + '"]').click()
    check(!picker.matches(':popover-open'), 'Theme menu stayed open')
  }
  const colours = new Set()
  for (const button of el('themeGrid').children) {
    choose(button.dataset.choice)
    check(button.getAttribute('aria-pressed') === 'true', 'Theme selection')
    check(localStorage.getItem('tree-theme') === button.dataset.choice, 'Theme preference')
    colours.add(bg())
  }
  check(colours.size === 12, 'Duplicate or missing themes')
  choose('system')
  check(original === bg(), 'Theme reset failed')
  tag('boreal')
  await el('forest').onclick()
  slider('Instances', 16)
  slider('Asset limit', 2)
  slider('Variants each', 1)
  await idle()
  check(el('mix').children.length === 2 && models === 2, 'Incorrect forest palette ' + models)
  const selected = Array.from(el('trees').querySelectorAll('[aria-pressed=true]'))
  const mixNames = Array.from(el('mix').querySelectorAll('span'), (span) => span.textContent)
  check(
    selected.length === 2 &&
      selected.every((card) => mixNames.includes(card.querySelector('span').firstChild.textContent)),
    'Library selection does not match the forest',
  )
  el('export').click()
  check(
    Array.from(el('exportMenu').querySelectorAll('button'))
      .filter((button) => button.offsetWidth)
      .map((button) => button.id)
      .join(',') === 'forestGLB,forestBuffers,snap',
    'Unexpected forest export options',
  )
  el('export').click()
  // Give the capped editor a full frame even on high refresh displays.
  // Three.js skips the uniform upload when the camera stays still.
  const tick = async () => {
    const until = performance.now() + 1000 / 60
    while ((await new Promise(requestAnimationFrame)) < until) {}
  }
  await tick()
  check(el('flyMode').getAttribute('aria-pressed') === 'true', 'Fly default')
  const key = (type, code, target = document.body) =>
    target.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }))
  const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.0001)
  const scale = el('viewScale')
  check(scale.offsetWidth > 0 && !scale.disabled, 'Missing forest scale')
  scale.value = '25'
  scale.onchange()
  await tick()
  check(
    scale.value === '25' && el('flyMode').getAttribute('aria-pressed') === 'true',
    'Fixed span in fly mode',
  )
  scale.value = '0'
  scale.onchange()
  await tick()
  check(
    document.querySelector('[data-forest-view="overview"]').getAttribute('aria-pressed') === 'true',
    'Forest Fit',
  )
  document.querySelector('[data-forest-view="canopy"]').click()
  await tick()
  const start = view
  key('keydown', 'KeyW', el('forestCount'))
  await tick()
  key('keyup', 'KeyW')
  check(same(start, view), 'Typing moved the camera')
  key('keydown', 'KeyW')
  await tick()
  await tick()
  key('keyup', 'KeyW')
  check(!same(start, view), 'Fly did not move')
  const moved = view
  el('full').click()
  await tick()
  await tick()
  check(same(moved, view), 'Fullscreen reset the camera')
  el('orbitMode').click()
  await tick()
  check(same(moved, view) && el('orbitMode').getAttribute('aria-pressed') === 'true', 'Orbit jump')
  el('full').click()
  el('flyMode').click()
  await tick()
  check(same(moved, view), 'Fly jump')
  const mix = el('mix').textContent
  el('related').click()
  await idle()
  check(el('mix').textContent === mix && models === 2, 'Lost related-seed cache')
  check(
    selected.every((card) => card.isConnected && card.ariaPressed === 'true'),
    'Lost forest selection',
  )
  let blob
  const create = URL.createObjectURL
  URL.createObjectURL = (b) => {
    blob = b
    return create.call(URL, b)
  }
  HTMLAnchorElement.prototype.click = () => {}
  const downloadFrom = async (button, label) => {
    blob = null
    button.click()
    const deadline = Date.now() + 120000
    while (!blob && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 16))
    check(blob, label)
    return blob
  }
  el('forestBuffers').click()
  check(new DataView(await blob.arrayBuffer()).getUint16(0, true) === 0x4b50, 'Meshlet ZIP')
  const forestFile = await downloadFrom(el('forestGLB'), 'Missing Forest GLB')
  const bytes = new Uint8Array(await forestFile.arrayBuffer())
  const data = new DataView(bytes.buffer)
  check(data.getUint32(0, true) === 0x46546c67, 'Invalid Forest GLB')
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + data.getUint32(12, true))))
  check(json.extensionsRequired?.includes('EXT_mesh_gpu_instancing'), 'Missing instancing')
  check(
    json.nodes.some((node) => node.name === 'Ground'),
    'Missing forest terrain',
  )
  check(!document.body.inert && !el('forestGLB').disabled, 'Export left the editor locked')
  const viewport = await downloadFrom(el('snap'), 'Missing Forest viewport PNG')
  const png = new Uint8Array(await viewport.arrayBuffer())
  check(png[0] === 137 && png[1] === 80 && png[2] === 78 && png[3] === 71, 'Invalid Forest viewport PNG')
  el('save').click()
  const recipe = blob
  check(JSON.parse(await recipe.text()).config.seed === 735, 'Forest save')
  tag('tropical')
  await idle()
  check(
    !el('mix').children.length && el('forestBuffers').disabled && el('forestGLB').disabled,
    'Stale result after conflicting tags',
  )
  await el('file').onchange({ target: { files: [recipe] } })
  await idle()
  check(el('mix').textContent === mix, 'Forest import')
  check(+el('forestCount').max === 100000, 'Tree count limit')
  slider('Instances', 10000)
  await idle()
  check(
    el('stats').textContent.includes('10,000') && el('forestInfo').textContent.includes('Auto LOD'),
    'Large preview',
  )
  el('save').click()
  check(JSON.parse(await blob.text()).config.count === 10000, 'Large recipe count')
  document.querySelector('[data-forest-view="trail"]').click()
  await new Promise(requestAnimationFrame)
  await new Promise(requestAnimationFrame)
  check(!el('stats').textContent.includes('20,000 tris'), 'Nearby meshes missing')
  document.querySelector('#activeTags .clearFilters').click()
  for (const [id, value] of [
    ['plantKind', 'grass'],
    ['plantVariant', 'dry'],
  ]) {
    el(id).value = value
    el(id).onchange()
  }
  const layout = document.querySelector('select[aria-label="Ground cards"]')
  layout.value = 'hash'
  layout.onchange()
  slider('Instances', 1000)
  await idle()
  check(el('stats').textContent.includes('8,000 tris'), 'Grass card budget')
  el('save').click()
  const savedPatch = blob
  const config = JSON.parse(await blob.text()).config
  check(config.variant === 'dry' && config.planes === 'hash', 'Groundcover settings')
  await el('file').onchange({ target: { files: [savedPatch] } })
  await idle()
  check(
    el('plantKind').value === 'grass' &&
      el('plantVariant').value === 'dry' &&
      el('stats').textContent.includes('8,000 tris'),
    'Groundcover import',
  )
  el('mesh').click()
  check(
    el('status').textContent === 'Mesh' && !document.body.classList.contains('forest'),
    'Failed to exit forest',
  )
  check(!document.body.classList.contains('flying'), 'Leaked flight mode')
  el('shapeTab').click()
  const shape = () => document.querySelector('select[aria-label="Mesh detail"]')
  shape().value = 'game'
  shape().onchange()
  check(el('status').textContent === 'LOD 0', 'Shape Game preview')
  el('impTab').click()
  const profile = document.querySelector('select[aria-label="Geometry preset"]')
  check(profile.value === 'game', 'Shape profile missing in LOD panel')
  profile.value = 'mobile'
  profile.onchange()
  await new Promise(requestAnimationFrame)
  check(el('status').textContent === 'LOD 0', 'Mobile mesh preview')
  el('shapeTab').click()
  check(shape().value === 'mobile', 'Mobile missing from Shape tab')
  el('shuffle').click()
  await idle()
  check(el('status').textContent === 'LOD 0', 'Mobile lost after regeneration')
  el('save').click()
  check(JSON.parse(await blob.text()).lod.profile === 'mobile', 'Mobile profile save')
  report('PASS forest, cache, export, import, themes and low-poly LOD preview')
})
