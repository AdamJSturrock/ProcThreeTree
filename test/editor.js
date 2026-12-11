const report = (name, body) => fetch('/' + name, { method: 'POST', body })
window.onerror = (message, url, line, col, error) =>
  report('result', 'FAIL ' + message + ' ' + error?.stack)
window.onunhandledrejection = (e) => report('result', 'FAIL ' + e.reason?.stack)
console.error = (...args) => report('result', 'FAIL ' + args.join(' '))
window.addEventListener('load', async () => {
  const el = (id) => document.getElementById(id)
  const check = (ok, msg) => {
    if (!ok) throw Error(msg)
  }
  const canvas = document.querySelector('#viewport canvas')
  check(canvas, 'Missing viewport')
  await Promise.all(Array.from(document.images, (img) => img.decode()))
  check(document.images.length === 8, 'Missing thumbnails')
  check(el('stats').innerText.includes('leaves'), 'Missing mesh')
  const layout = ['stage', 'trees', 'panel', 'viewport'].map((id) => [
    id,
    el(id).clientWidth,
    el(id).clientHeight,
    el(id).scrollHeight,
  ])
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
  height.value = 8
  height.oninput()
  height.onchange()
  check(el('stats').innerText.includes('leaves'), 'Height change failed')
  el('matTab').click()
  check(document.querySelectorAll('.tiles canvas').length === 6, 'Missing textures')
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
  await report('result', 'PASS editor ' + JSON.stringify(layout))
})
