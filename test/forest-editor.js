const report = (body) => fetch('/result', { method: 'POST', body })
window.onerror = (message, url, line, col, error) => report('FAIL ' + message + ' ' + error?.stack)
window.onunhandledrejection = (e) => report('FAIL ' + String(e.reason))
console.error = (...args) => report('FAIL ' + args.join(' '))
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
  el('theme').click()
  check(original !== bg(), 'Theme did not change')
  el('theme').click()
  check(original === bg(), 'Theme reset failed')
  tag('boreal')
  await el('forest').onclick()
  slider('Trees', 16)
  slider('Species limit', 2)
  slider('Variants each', 1)
  await idle()
  check(el('mix').children.length === 2 && models === 2, 'Incorrect forest palette ' + models)
  const mix = el('mix').textContent
  el('related').click()
  await idle()
  check(el('mix').textContent === mix && models === 2, 'Lost related-seed cache')
  let blob
  const create = URL.createObjectURL
  URL.createObjectURL = (b) => {
    blob = b
    return create.call(URL, b)
  }
  HTMLAnchorElement.prototype.click = () => {}
  el('forestBuffers').click()
  check(new DataView(await blob.arrayBuffer()).getUint16(0, true) === 0x4b50, 'Meshlet ZIP')
  el('save').click()
  const recipe = blob
  check(JSON.parse(await recipe.text()).config.seed === 735, 'Forest save')
  tag('tropical')
  await idle()
  check(
    !el('mix').children.length && el('forestBuffers').disabled,
    'Stale result after conflicting tags',
  )
  await el('file').onchange({ target: { files: [recipe] } })
  await idle()
  check(el('mix').textContent === mix, 'Forest import')
  check(+el('forestCount').max === 100000, 'Tree count limit')
  slider('Trees', 10000)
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
  el('mesh').click()
  check(
    el('status').textContent === 'Mesh' && !document.body.classList.contains('forest'),
    'Failed to exit forest',
  )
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
  report('PASS forest, cache, export, import, dark theme and low-poly LOD preview')
})
