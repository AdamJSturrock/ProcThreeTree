const send = (body) => fetch('/result', { method: 'POST', body })
window.onerror = (msg) => send('FAIL ' + msg)
window.onunhandledrejection = (e) => send('FAIL ' + e.reason)
console.error = (...args) => send('FAIL ' + args.join(' '))
window.addEventListener('load', async () => {
  const el = (id) => document.getElementById(id)
  const check = (v, msg) => {
    if (!v) throw Error(msg)
  }
  const idle = async () => {
    while (!el('busy').hidden) await new Promise(requestAnimationFrame)
  }
  const choose = (label, value) => {
    const select = document.querySelector('select[aria-label="' + label + '"]')
    select.value = value
    select.onchange()
  }
  const waitSample = async () => {
    while (!/^[1-9]/.test(el('samples').textContent) || el('samples').hidden) {
      if (!el('toast').hidden) throw Error(el('toast').textContent)
      await new Promise(requestAnimationFrame)
    }
  }
  await idle()
  await el('trace').onclick()
  const scale = el('viewScale')
  check(scale.offsetWidth && scale.value === '0', 'Path trace Fit')
  for (const value of ['25', '0']) {
    scale.value = value
    scale.onchange()
    check(scale.value === value, 'Path trace scale')
  }
  check(el('sceneTab').classList.contains('active'), 'Scene controls missing')
  check(el('wind').disabled && el('spin').disabled && el('wire').disabled, 'Animation still enabled')
  check(
    document.querySelector('select[aria-label="Resolution cap"]').value === '0',
    'Expected native trace resolution',
  )
  check(
    document.querySelector('input[aria-label="Indirect light"]') &&
      document.querySelector('input[aria-label="Leaf transmission"]'),
    'Missing transfer controls',
  )
  choose('Resolution cap', 256)
  choose('Samples', 8)
  choose('Bounces', 2)
  choose('Skybox', 2)
  choose('Ground', 4)
  await waitSample()
  el('samples').click()
  check(el('samples').textContent.includes('Paused'), 'Trace pause failed')
  const freeze = el('samples').textContent
  choose('Denoise preview', false)
  await new Promise(requestAnimationFrame)
  check(el('samples').textContent === freeze, 'Lost accumulation')
  const before = parseInt(freeze.match(/\d+/)[0])
  el('samples').click()
  check(!el('samples').textContent.includes('Paused'), 'Trace did not resume')
  while (parseInt(el('samples').textContent) === before) await new Promise(requestAnimationFrame)
  check(parseInt(el('samples').textContent) > before, 'Resume restarted accumulation')
  let snapshot
  const original = URL.createObjectURL
  URL.createObjectURL = (blob) => {
    snapshot = blob
    return original(blob)
  }
  HTMLAnchorElement.prototype.click = () => {}
  await el('snap').onclick()
  check(snapshot.size > 10000, 'Traced PNG missing')
  const data = new DataTransfer()
  const header = '#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 1 +X 2\n'
  data.items.add(new File([header, new Uint8Array([100, 140, 240, 128, 220, 180, 130, 128])], 'sun.hdr'))
  el('skyFile').files = data.files
  await el('skyFile').onchange()
  check(document.querySelector('select[aria-label="Skybox"]').value === '5', 'HDR import failed')
  el('category').value = 'century'
  el('category').onchange()
  el('trees').children[7].click()
  await idle()
  check(el('name').innerText === 'Traveller’s Tree', 'Species switch failed')
  await waitSample()
  check(el('status').innerText === 'Path trace', 'Lost path tracing mode')
  el('mesh').click()
  check(el('samples').hidden && !el('wind').disabled, 'Failed to release tracer')
  await send('PASS editor path tracing, HDR sky, pause, PNG and species switch')
})
