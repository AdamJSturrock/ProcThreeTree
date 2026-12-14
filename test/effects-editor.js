const report = (body) => fetch('/result', { method: 'POST', body })
window.onerror = (message, url, line, col, error) => report('FAIL ' + message + ' ' + error?.stack)
window.onunhandledrejection = (e) => report('FAIL ' + e.reason + ' ' + e.reason?.stack)
console.error = (...args) => report('FAIL ' + args.join(' '))

window.addEventListener('load', async () => {
  const el = (id) => document.getElementById(id)
  const frame = () => new Promise(requestAnimationFrame)
  const check = (value, message) => {
    if (!value) throw Error(message)
  }
  const select = (name, value) => {
    const input = document.querySelector('select[aria-label="' + name + '"]')
    input.value = value
    input.onchange()
  }
  const choose = (name) => document.querySelector('[data-effect="' + name + '"]').click()
  while (!el('busy').hidden) await frame()
  const canvas = document.querySelector('#viewport canvas')
  const image = document.createElement('canvas')
  image.width = image.height = 128
  const ctx = image.getContext('2d', { willReadFrequently: true })
  // A high refresh display can deliver several callbacks between the editor's
  // capped frames. Read the back buffer in the callback that actually drew it.
  const gl = canvas.getContext('webgl2')
  const pixels = async () => {
    const draw = gl.drawElements
    let drawn = false
    gl.drawElements = function (...args) {
      drawn = true
      return draw.apply(this, args)
    }
    try {
      for (let i = 0; i < 12 && !drawn; i++) await frame()
      check(drawn, 'Effect change did not draw a frame')
    } finally {
      gl.drawElements = draw
    }
    ctx.clearRect(0, 0, 128, 128)
    ctx.drawImage(canvas, 0, 0, 128, 128)
    const result = ctx.getImageData(0, 0, 128, 128).data
    check(
      result.some((x, i) => i % 4 === 3 && x > 240),
      'Empty viewport',
    )
    return result
  }
  const delta = (a, b, min = 0, max = 128) => {
    let sum = 0
    for (let y = 0; y < 128; y++)
      for (let x = min; x < max; x++)
        for (let k = 0; k < 4; k++) {
          const i = (y * 128 + x) * 4 + k
          sum += Math.abs(a[i] - b[i])
        }
    return sum
  }
  const originalCreate = URL.createObjectURL
  let blob
  URL.createObjectURL = (b) => {
    blob = b
    return originalCreate.call(URL, b)
  }
  HTMLAnchorElement.prototype.click = () => {}
  const fingerprint = async (id) => {
    blob = null
    await el(id).onclick()
    check(blob?.size, 'Missing ' + id)
    const bytes = await blob.arrayBuffer()
    const digest = async (data) => new Uint8Array(await crypto.subtle.digest('SHA-256', data)).join(',')
    if (id !== 'glb') return digest(bytes)
    // The exporter appends images in asynchronous encoding order. Compare
    // each referenced buffer by content, preserving its logical association.
    const length = new DataView(bytes).getUint32(12, true)
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)))
    const hashes = await Promise.all(
      json.bufferViews.map(({ byteOffset = 0, byteLength }) =>
        digest(new Uint8Array(bytes, 28 + length + byteOffset, byteLength)),
      ),
    )
    for (const ref of [...json.accessors, ...json.images]) ref.bufferView = hashes[ref.bufferView]
    delete json.bufferViews
    return JSON.stringify(json)
  }
  const controls = el('effectMenu')
  check(controls.hidden && !el('effectDock').hidden, 'Initial effects state')
  el('impTab').click()
  select('Final impostor', 'billboard')
  select('Tile size', 96)
  select('Supersampling', 1)
  const saved = await fingerprint('save')
  const png = await fingerprint('snap')
  const glb = await fingerprint('glb')
  const history = [el('undo').disabled, el('redo').disabled].join()
  el('effects').click()
  check(
    !controls.hidden && controls.scrollWidth <= controls.clientWidth + 1,
    'Effects dropdown overflows',
  )
  el('grid').click()
  el('grid').click()
  const base = await pixels()
  choose('autumn')
  if (el('effectMotion').textContent.includes('Pause')) el('effectMotion').click()
  const autumn = await pixels()
  check(delta(autumn, base) > 40000, 'Autumn did not recolour the crown')
  const strength = controls.querySelector('[aria-label="Season strength"]')
  strength.value = '12'
  strength.oninput()
  const faint = await pixels()
  check(delta(faint, base) < delta(autumn, base), 'Season strength has no effect')
  strength.value = '88'
  strength.oninput()
  choose('snow')
  choose('storm')
  check(controls.querySelectorAll('[aria-pressed=true][data-effect]').length === 3, 'Effect stacking')
  el('effectSplit').click()
  const split = await pixels()
  check(
    delta(split, base, 0, 62) < 1200 && delta(split, base, 66) > 12000,
    'Incorrect split or contaminated original',
  )
  const handle = el('effectDivider')
  handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
  check(handle.getAttribute('aria-valuenow') === '48', 'Split position')
  check((await fingerprint('save')) === saved, 'Effects changed recipe')
  check((await fingerprint('snap')) === png, 'Effects changed original viewport PNG')
  check((await fingerprint('glb')) === glb, 'Effects changed exported mesh or maps')
  check(
    [el('undo').disabled, el('redo').disabled].join() === history,
    'Effect edit entered undo history',
  )
  el('effectPeek').click()
  const peek = await pixels()
  check(handle.hidden && delta(peek, base) < 1500, 'Show original did not restore the original')
  el('effectPeek').click()
  el('effectSplit').click()
  const seen = new Set()
  const keys = [
    'spring',
    'summer',
    'autumn',
    'winter',
    'rain',
    'snow',
    'mist',
    'moss',
    'drought',
    'insects',
    'storm',
    'fire',
  ]
  for (const key of keys) {
    el('effectClear').click()
    choose(key)
    const result = await pixels()
    const change = delta(result, base)
    check(change > 2600 && !seen.has(change), 'Missing or duplicate effect ' + key + ' ' + change)
    seen.add(change)
  }
  el('effectMotion').click()
  const moving = await pixels()
  check(delta(moving, await pixels()) > 20, 'Motion did not advance')
  el('effectMotion').click()
  await el('bill').onclick()
  const burned = await pixels()
  check(el('status').innerText === 'Impostor', 'Expected impostor')
  el('effectClear').click()
  const plain = await pixels()
  check(
    delta(plain, burned) > 15000 && el('bill').getAttribute('aria-busy') !== 'true',
    'Impostor effect or clear',
  )
  const inspect = async () => {
    await el('inspectAtlas').onclick()
    const result = el('mapView').firstChild.toDataURL()
    el('closeZoom').click()
    await frame()
    return result
  }
  const atlas = await inspect()
  choose('winter')
  await el('bake').onclick()
  check((await inspect()) === atlas, 'Preview leaked into baked atlas')
  el('mesh').click()
  await el('compare').onclick()
  await frame()
  check(el('effectDock').hidden && el('effectSky').hidden, 'Effects leaked into Compare')
  el('closeCompare').click()
  await frame()
  check(!el('effectSky').hidden, 'Preview did not resume')
  el('effectClear').click()
  check(
    el('effectSky').hidden && el('effectDivider').hidden && el('effectPeek').hidden,
    'Incomplete reset',
  )
  report('PASS all 12 effects, strength, motion, split, original, clean recipe/PNG/GLB/atlas, Compare')
})
