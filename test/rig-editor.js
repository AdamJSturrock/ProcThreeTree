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
  while (!el('busy').hidden) await frame()
  const handles = new Map(),
    original = URL.createObjectURL
  let file
  URL.createObjectURL = (blob) => {
    const id = original.call(URL, blob)
    handles.set(id, blob)
    return id
  }
  HTMLAnchorElement.prototype.click = function () {
    file = { name: this.download, blob: handles.get(this.href) }
  }
  const recipe = async () => {
    el('save').click()
    return file.blob.text()
  }
  const before = await recipe()
  const dialog = el('rigDialog')
  const open = async () => {
    el('export').click()
    check(el('rig').offsetWidth, 'Missing Skeletal mesh menu item')
    await el('rig').onclick()
    await frame()
    check(
      dialog.open && el('exportMenu').hidden && dialog.scrollWidth <= dialog.clientWidth + 1,
      'Skeletal mesh dialog layout',
    )
    check(el('rigView').querySelector('canvas')?.width && el('rigError').hidden, 'Preview unavailable')
  }
  const select = (id, value) => {
    el(id).value = value
    el(id).onchange()
    check(!el('rigDownload').disabled && el('rigError').hidden, 'Invalid export settings')
  }
  const save = async (ext) => {
    file = null
    const closed = new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }))
    await el('rigDownload').onclick()
    check(!dialog.open && file?.name.endsWith('-rig.' + ext), 'Missing ' + ext + ' download')
    await closed
    check(!el('rigView').children.length, 'Leaked preview after download')
    return file.blob
  }
  await open()
  el('rigPause').click()
  select('rigDetail', 'mobile')
  select('rigBudget', '32')
  select('rigCount', '3')
  el('rigBones').click()
  el('rigPush').click()
  el('rigSpeed').value = '2'
  el('rigSpeed').dispatchEvent(new Event('input'))
  await frame()
  check(
    el('rigStats').textContent.startsWith('32 bones') && el('rigDuration').textContent === '3 s',
    'Outdated stats',
  )
  const mesh = await (await save('glb')).arrayBuffer()
  const header = new DataView(mesh)
  check(header.getUint32(0, true) === 0x46546c67, 'Invalid GLB')
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(mesh, 20, header.getUint32(12, true))))
  check(json.skins.length > 0 && json.skins.every((s) => s.joints.length === 32), 'Unexpected bones')
  check(json.nodes.filter((n) => n.skin != null).length === 2, 'Preview instances leaked into file')
  const wind = json.animations[0]
  check(
    wind.name === 'Wind' && json.accessors[wind.samplers[0].input].max[0] === 3,
    'Expected wind loop',
  )
  for (const m of json.meshes)
    for (const p of m.primitives)
      check(p.attributes.JOINTS_0 != null && p.attributes.WEIGHTS_0 != null, 'Missing skin')
  await open()
  select('rigDetail', 'game')
  select('rigCount', '1')
  select('rigFormat', 'gltf')
  el('rigClip').click()
  const bind = JSON.parse(await (await save('gltf')).text())
  check(
    !bind.animations && bind.skins.length > 0 && bind.buffers[0].uri.startsWith('data:'),
    'Expected embedded bind pose',
  )
  check(before === (await recipe()), 'Skeletal export changed the project')
  await report(
    'PASS skeletal preview, bone budget, wind clip, single GLB, glTF bind pose and clean recipe',
  )
})
