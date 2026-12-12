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
    'Individual capture ' + document.querySelector('.atlasReader output').textContent,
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
  // Catch even a single transition through Mesh between two completed previews.
  const transitions = []
  const observer = new MutationObserver((records) => {
    for (const record of records)
      for (const node of record.addedNodes) transitions.push(node.textContent)
  })
  observer.observe(el('status'), { childList: true })
  const baking = () => el('bill').getAttribute('aria-busy') === 'true'
  const duringBake = async () => {
    while (baking() && (el('toast').hidden || !el('toast').textContent.includes(' / '))) await pause()
    check(baking(), 'Expected a running bake')
  }
  const preview = async (views) => {
    while (baking()) await pause()
    check(
      el('status').innerText === 'Impostor' &&
        el('bill').classList.contains('active') &&
        el('stats').textContent.includes(views + ' views'),
      'Expected ' + views + ' views, got ' + el('stats').textContent + ' ' + el('toast').textContent,
    )
  }
  tab('capture')
  drag('Normal strength', 1.34)
  check(el('status').innerText === 'Impostor' && baking(), 'Capture edit exited Impostor view')
  // Supersede a running capture. The old job must never replace the latest edit.
  await duringBake()
  pick('View grid', 3)
  pick('Mesh levels', 4)
  pick('Switch buffer', 10)
  await preview(9)
  check(
    document.querySelector('[data-level="4"]').getAttribute('aria-pressed') === 'true',
    'LOD highlight',
  )
  pick('Tile size', 32)
  await el('inspectAtlas').onclick()
  check(el('zoom').open && el('mapView').firstChild.width === 96, 'Inspector used stale tiles')
  el('closeZoom').click()
  await pause()
  pick('Final impostor', 'billboard')
  check(
    !el('bill').dataset.capture && !el('stats').textContent.includes('views'),
    'Old capture still mounted',
  )
  await el('atlas').onclick()
  check(new DataView(await blob.arrayBuffer()).getUint16(0, true) === 0x4b50, 'Atlas ZIP missing')
  check(!baking(), 'Export did not wait for new capture')
  await preview(1)
  el('shapeTab').click()
  drag('Height', 7.2)
  await idle()
  await preview(1)
  el('undo').click()
  await idle()
  await preview(1)
  el('impTab').click()
  pick('Final impostor', 'depth')
  pick('View grid', 13)
  pick('Tile size', 1024)
  check(el('bake').disabled, 'GPU limits')
  while (baking()) await pause()
  check(
    !el('bill').dataset.capture &&
      el('status').textContent === 'Impostor' &&
      el('stats').textContent.includes('Capture failed'),
    'Failed method retained the old atlas',
  )
  check(el('toast').textContent.includes('limit'), 'Oversized bake failed silently')
  const previousExport = blob
  await el('atlas').onclick()
  check(blob === previousExport, 'Exported stale tiles after a failed bake')
  pick('Impostor preset', 'mobile')
  await duringBake()
  pick('Final impostor', 'latitude')
  pick('Final impostor', 'ring')
  await preview(9)
  check(el('bill').dataset.capture === 'ring', 'Superseded method committed')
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
  await preview(9)
  check(document.querySelector('[aria-label="Diagnostic"]').value === 'depth', 'Lost diagnostic')
  check(el('panel').scrollWidth <= el('panel').clientWidth + 1, 'Inspector horizontal overflow')
  observer.disconnect()
  check(
    transitions.every((value) => value === 'Impostor'),
    'View changed during edit ' + transitions,
  )
  await el('follow').onclick()
  pick('Switch buffer', 15)
  pick('Tile size', 32)
  while (baking()) await pause()
  check(el('follow').getAttribute('aria-pressed') === 'true', 'Lost Follow camera')
  await el('bill').onclick()
  pick('View grid', 5)
  await duringBake()
  el('mesh').click()
  await pause()
  await pause()
  check(!baking() && el('status').textContent === 'Mesh', 'Mesh did not cancel capture')
  pick('Final impostor', 'billboard')
  check(!baking() && el('status').textContent === 'Mesh', 'Unrequested switch to Impostor')
  await el('bill').onclick()
  await preview(1)
  pick('Final impostor', 'none')
  check(el('bill').disabled && el('status').textContent === 'Mesh', 'Mesh only did not exit preview')
  report(
    'PASS advanced impostors, continuous preview, latest capture, memory guard, cancellation, save and export',
  )
})
