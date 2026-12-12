const report = (body) => fetch('/result', { method: 'POST', body })
window.onerror = (m, url, line, col, e) => report('FAIL ' + m + ' ' + e?.stack)
window.onunhandledrejection = (e) => report('FAIL ' + e.reason + ' ' + e.reason?.stack)
console.error = (...args) => report('FAIL ' + args.join(' '))
window.addEventListener('load', async () => {
  const el = (id) => document.getElementById(id)
  const pause = () => new Promise(requestAnimationFrame)
  const idle = async () => {
    while (!el('busy').hidden) await pause()
  }
  await idle()
  const check = (ok, name) => {
    if (!ok) throw Error(name)
  }
  const pick = (name, value) => {
    const select = document.querySelector('select[aria-label="' + name + '"]')
    select.value = value
    check(select.value === String(value), 'Missing choice ' + name)
    select.onchange()
  }
  const drag = (name, value) => {
    const input = document.querySelector('input[aria-label="' + name + '"]')
    input.onpointerdown()
    input.value = value
    input.oninput()
    input.onchange()
  }
  const tab = (id) => document.querySelector('[data-atlas-tab="' + id + '"]').click()
  let blob
  const create = URL.createObjectURL
  URL.createObjectURL = (b) => {
    blob = b
    return create.call(URL, b)
  }
  HTMLAnchorElement.prototype.click = () => {}
  if (innerWidth < 880) el('showControls').click()
  el('impTab').click()
  const advanced = () => el('advancedImpostors')
  check(!advanced().open, 'Advanced initial state')
  advanced().querySelector('summary').click()
  await pause()
  await pause()
  pick('Impostor preset', 'orbit')
  check(advanced().open, 'Advanced open state')
  pick('View grid', 5)
  pick('Tile size', 64)
  pick('Supersampling', 1)
  pick('Capture centre', 'trunk')
  drag('Azimuth offset', 43)
  drag('Tile padding', 4)
  await el('bake').onclick()
  check(el('status').innerText === 'Impostor', 'Preview ' + el('toast').textContent)
  await el('inspectAtlas').onclick()
  check(el('zoom').open && el('mapView').firstChild.width === 320, 'Atlas viewer')
  pick('Atlas channel', 'normal')
  const frame = document.querySelector('[aria-label="Atlas frame"]')
  frame.value = 13
  frame.oninput()
  check(
    el('mapView').firstChild.width === 64 &&
      document.querySelector('.atlasReader output').textContent.includes('90° elevation'),
    'Individual capture',
  )
  el('closeZoom').click()
  await pause()
  tab('blend')
  pick('Frame blending', 'bilinear')
  pick('Parallax', 'iterative')
  drag('Ray steps', 4)
  pick('Alpha edges', 'dither')
  drag('Coverage cutoff', 0.27)
  check(el('status').innerText === 'Impostor', 'Lost live preview')
  tab('light')
  drag('Brightness', 1.28)
  pick('Diagnostic', 'depth')
  await pause()
  check(el('status').innerText === 'Impostor', 'Depth diagnostic')
  tab('output')
  pick('Export maps', 'separate')
  el('save').click()
  const { lod } = JSON.parse(await blob.text())
  check(
    lod.grid === 5 &&
      lod.system === 'sphere' &&
      lod.yaw === 43 &&
      lod.padding === 4 &&
      lod.pivot === 'trunk' &&
      lod.blend === 'bilinear' &&
      lod.parallax === 'iterative' &&
      lod.iterations === 4 &&
      lod.alphaMode === 'dither' &&
      lod.cutoff === 0.27 &&
      lod.brightness === 1.28 &&
      lod.channels === 'separate' &&
      !('diagnostic' in lod),
    'Lost impostor settings ' + JSON.stringify(lod),
  )
  await el('atlas').onclick()
  check(new DataView(await blob.arrayBuffer()).getUint16(0, true) === 0x4b50, 'Atlas ZIP missing')
  tab('capture')
  drag('Normal strength', 1.34)
  check(el('status').innerText === 'Mesh', 'Capture did not invalidate')
  pick('View grid', 13)
  pick('Tile size', 1024)
  check(el('bake').disabled, 'GPU limits')
  pick('Impostor preset', 'mobile')
  check(!el('bake').disabled, 'Recover after oversized atlas')
  advanced().querySelector('.atlasReset').click()
  el('save').click()
  const reset = JSON.parse(await blob.text()).lod
  check(
    reset.grid === 3 &&
      reset.normalStrength === 1 &&
      reset.channels === 'packed' &&
      reset.cutoff === 0.39,
    'Advanced reset',
  )
  check(el('panel').scrollWidth <= el('panel').clientWidth + 1, 'Inspector horizontal overflow')
  report('PASS advanced impostors, live preview, capture invalidation, memory guard, save and export')
})
