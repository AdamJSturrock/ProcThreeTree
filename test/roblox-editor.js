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
  const dialog = el('robloxDialog')
  const open = async () => {
    el('export').click()
    check(el('roblox').offsetWidth, 'Missing Roblox menu item')
    await el('roblox').onclick()
    await frame()
    check(
      dialog.open && el('exportMenu').hidden && dialog.scrollWidth <= dialog.clientWidth + 1,
      'Roblox dialog layout',
    )
    check(
      el('robloxView').querySelector('canvas')?.width && el('robloxError').hidden,
      'Preview unavailable',
    )
  }
  const select = (id, value) => {
    el(id).value = value
    el(id).onchange()
    check(!el('robloxDownload').disabled && el('robloxError').hidden, 'Invalid export settings')
  }
  const save = async (ext) => {
    file = null
    const closed = new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }))
    await el('robloxDownload').onclick()
    check(!dialog.open && file?.name.endsWith('-roblox.' + ext), 'Missing ' + ext + ' download')
    await closed
    check(!el('robloxView').childElementCount, 'Preview retained')
    return file.blob
  }
  await open()
  const full = el('robloxStats').textContent
  check(full.includes('MeshPart'), 'Missing mesh budget')
  select('robloxDetail', 'mobile')
  check(full !== el('robloxStats').textContent, 'Detail did not change mesh')
  select('robloxScale', '0.5')
  const mesh = await (await save('glb')).arrayBuffer()
  const header = new DataView(mesh)
  check(header.getUint32(0, true) === 0x46546c67, 'Invalid GLB')
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(mesh, 20, header.getUint32(12, true))))
  check(
    json.images.length > 0 && json.images.every((i) => i.bufferView != null),
    'Expected embedded textures',
  )
  for (const m of json.meshes)
    for (const part of m.primitives) {
      check(
        json.accessors[part.indices].count <= 60000 && part.attributes.TANGENT != null,
        'Invalid primitive',
      )
    }
  await open()
  el('robloxXml').click()
  select('robloxGrid', '12')
  const count = parseInt(el('robloxStats').textContent.replaceAll(',', ''))
  el('robloxCollision').click()
  const xml = new DOMParser().parseFromString(await (await save('rbxmx')).text(), 'application/xml')
  const root = xml.querySelector('roblox[version="4"] > Item[class="Model"]')
  check(
    root &&
      !xml.querySelector('parsererror') &&
      root.querySelector('string[name="Name"]').textContent === el('name').textContent,
    'Invalid RBXMX model',
  )
  const parts = root.querySelectorAll('Item')
  check(parts.length > 0 && parts.length === count, 'Mismatched RBXMX part count')
  for (const part of parts) {
    check(
      part.getAttribute('class') === 'Part' &&
        part.querySelector('bool[name="Anchored"]').textContent === 'true' &&
        part.querySelector('bool[name="CanCollide"]').textContent === 'true' &&
        part.querySelector('Color3uint8') &&
        +part.querySelector('Vector3[name="size"] > Y').textContent > 0,
      'Invalid Roblox Part',
    )
  }
  check(before === (await recipe()), 'Roblox export changed the source project')
  await report(
    'PASS Roblox preview, reduced mesh, embedded GLB, editable RBXMX, collision and clean recipe',
  )
})
