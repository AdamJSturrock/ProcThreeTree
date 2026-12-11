const report = (name, body) => fetch('/' + name, { method: 'POST', body })
window.onerror = (message, url, line, col, error) =>
  report('result', 'FAIL ' + message + ' ' + error?.stack)
window.onunhandledrejection = (e) => report('result', 'FAIL ' + String(e.reason))
console.error = (...args) => report('result', 'FAIL ' + args.join(' '))
const requests = []
const send = Worker.prototype.postMessage
Worker.prototype.postMessage = function (job, ...rest) {
  requests.push(job.part)
  return send.call(this, job, ...rest)
}
window.addEventListener('load', async () => {
  const el = (id) => document.getElementById(id)
  const check = (ok, msg) => {
    if (!ok) throw Error(msg)
  }
  const canvas = document.querySelector('#viewport canvas')
  check(canvas, 'Missing viewport')
  await Promise.all(Array.from(document.images, (img) => img.decode()))
  check(document.images.length === 16, 'Missing thumbnails')
  const idle = async () => {
    while (!el('busy').hidden) await new Promise(requestAnimationFrame)
  }
  await idle()
  const timing = [el('timing').textContent]
  check(requests.length === 3, 'Worker requests ' + requests)
  check(el('stats').innerText.includes('leaves'), 'Missing mesh ' + el('toast').innerText)
  check(document.querySelector('.tree').offsetHeight > 50, 'Cards collapsed')
  const layout = ['stage', 'trees', 'panel', 'viewport'].map((id) => [
    id,
    el(id).clientWidth,
    el(id).clientHeight,
    el(id).scrollHeight,
  ])
  const [first, , third] = el('trees').children
  check(first.getBoundingClientRect().bottom <= third.getBoundingClientRect().top, 'Overlapping cards')
  const old = URL.createObjectURL
  let blob
  URL.createObjectURL = (b) => {
    blob = b
    return old.call(URL, b)
  }
  HTMLAnchorElement.prototype.click = () => {}
  await el('snap').onclick()
  const reader = new FileReader()
  reader.onload = () => report('studio', reader.result)
  reader.readAsDataURL(blob)
  await el('glb').onclick()
  check(new DataView(await blob.arrayBuffer()).getUint32(0, true) === 0x46546c67, 'Invalid GLB')
  await el('maps').onclick()
  check(new DataView(await blob.arrayBuffer()).getUint16(0, true) === 0x4b50, 'Invalid maps')
  const height = document.querySelector('input[aria-label="Height"]')
  const start = performance.now()
  for (let i = 1; i <= 30; i++) {
    height.value = 11 - i * 0.1
    height.oninput()
  }
  timing.push('30 events ' + (performance.now() - start).toFixed(1) + 'ms')
  height.onchange()
  await idle()
  timing.push(el('timing').textContent)
  check(requests.length === 4 && requests.at(-1) === 'geometry', 'Shape rebuild invalidated maps')
  el('save').click()
  check(JSON.parse(await blob.text()).height === 8, 'Lost last input')
  check(el('stats').innerText.includes('leaves'), 'Height change failed')
  el('matTab').click()
  check(document.querySelectorAll('.tiles canvas').length === 6, 'Missing textures')
  document.querySelector('.tiles button').click()
  check(el('zoom').open, 'Missing map viewer')
  el('closeZoom').click()
  const relief = document.querySelector('input[aria-label="Bark relief"]')
  relief.value = 0.4
  relief.oninput()
  relief.onchange()
  await idle()
  check(requests.length === 5 && requests.at(-1) === 'bark', 'Relief invalidated unrelated data')
  timing.push(el('timing').textContent)
  // Rapid commits while one worker is busy should preserve only the last pending request.
  el('shapeTab').click()
  const bend = document.querySelector('input[aria-label="Bend"]')
  for (let i = 0; i < 10; i++) {
    bend.value = 0.1 + i * 0.02
    bend.oninput()
    bend.onchange()
  }
  await idle()
  check(requests.length === 7, 'Queued intermediate builds ' + requests)
  el('save').click()
  check(Math.abs(JSON.parse(await blob.text()).bend - 0.28) < 0.001, 'Stale edit')
  el('impTab').click()
  await el('bill').onclick()
  check(el('status').textContent === 'Impostor', 'No impostor')
  await el('atlas').onclick()
  check(new DataView(await blob.arrayBuffer()).getUint16(0, true) === 0x4b50, 'Invalid atlas')
  el('mesh').click()
  el('trees').children[2].click()
  check(el('name').textContent === 'Red Maple', 'Selection failed')
  el('undo').click()
  check(el('name').textContent === 'English Oak', 'Undo failed')
  await idle()
  el('category').value = 'Conifer'
  el('category').onchange()
  check(+el('count').textContent === 4, 'Filter failed')
  await report('result', 'PASS editor ' + JSON.stringify({ layout, timing, requests }))
})
