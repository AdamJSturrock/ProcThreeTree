const report = (body) => fetch('/result', { method: 'POST', body })
window.onerror = (message, url, line, col, error) => report('FAIL ' + message + ' ' + error?.stack)
window.onunhandledrejection = (e) => report('FAIL ' + String(e.reason))
console.error = (...args) => report('FAIL ' + args.join(' '))
window.addEventListener('load', async () => {
  const el = (id) => document.getElementById(id)
  const input = (name) => document.querySelector('#panel [aria-label="' + name + '"]')
  const check = (ok, msg) => {
    if (!ok) throw Error(msg)
  }
  const idle = async () => {
    while (!el('busy').hidden) await new Promise(requestAnimationFrame)
  }
  await idle()
  let blob
  const url = URL.createObjectURL
  URL.createObjectURL = (b) => {
    blob = b
    return url.call(URL, b)
  }
  HTMLAnchorElement.prototype.click = () => {}
  const save = async () => {
    el('save').click()
    return JSON.parse(await blob.text())
  }
  const set = (label, value) => {
    const control = input(label)
    control.value = value
    control.oninput?.()
    control.onchange()
  }
  set('Texture size', '128')
  await idle()
  const base = await save()
  const stats = () => el('stats').textContent
  const original = stats()
  check(!base.growth && el('growth').getAttribute('aria-checked') === 'false', 'Must be opt-in')
  el('growth').click()
  await idle()
  set('Age', '3')
  await idle()
  const early = stats()
  check(early !== original, 'No growth response')
  set('Soil', 'sand')
  set('Terrain', 'ridge')
  set('Water / week', '12')
  set('Sunlight', '72')
  await idle()
  const site = await save()
  const file = blob
  check(
    site.height === base.height &&
      site.growth.soil === 'sand' &&
      site.growth.terrain === 'ridge' &&
      site.growth.age === 3,
    'Site save',
  )
  const age = () => +input('Age').value
  const siteMesh = stats()
  check(el('closeProjects').querySelector('svg') && el('closeZoom').querySelector('svg'), 'Close icons')
  el('projectMenu').click()
  check(
    el('projects').open && el('recents').querySelector('button')?.textContent.includes('3 yr'),
    'Recent project missing',
  )
  el('recents').querySelector('button').click()
  await idle()
  check(!el('projects').open && age() === 3 && stats() === siteMesh, 'Restore changed geometry')
  const box = document.querySelector('#panel .growth')
  check(box.scrollWidth <= box.clientWidth + 1 && box.querySelector('svg[role=img]'), 'Growth layout')
  input('Years per step').value = '5'
  el('playGrowth').click()
  check(el('playGrowth').getAttribute('aria-pressed') === 'true', 'Playback did not start')
  // The next animation frame can arrive after the 500 ms step timer on a
  // software renderer. Pause as soon as the first mesh finishes building.
  const busy = el('busy')
  if (!busy.hidden)
    await new Promise((resolve) => {
      const observer = new MutationObserver(() => {
        if (!busy.hidden) return
        observer.disconnect()
        resolve()
      })
      observer.observe(busy, { attributeFilter: ['hidden'] })
    })
  el('playGrowth').click()
  check(
    age() === 8 && stats() !== siteMesh,
    'Playback at age ' + age() + ', mesh changed: ' + (stats() !== siteMesh),
  )
  check(el('playGrowth').getAttribute('aria-pressed') === 'false', 'Playback did not pause')
  await new Promise((resolve) => setTimeout(resolve, 620))
  check(age() === 8, 'Pause')
  el('undo').click()
  await idle()
  check(age() === 3 && stats() === siteMesh, 'Growth undo')
  el('redo').click()
  await idle()
  check(age() === 8, 'Growth redo')
  el('growth').click()
  await idle()
  check(
    original === stats() && JSON.stringify(await save()) === JSON.stringify(base),
    'Unable to restore the base tree',
  )
  await el('file').onchange({ target: { files: [file] } })
  await idle()
  check(age() === 3 && siteMesh === stats(), 'Reimport changed model')
  const count = Number(el('stats').querySelector('strong').textContent.replace(/\D/g, ''))
  el('impTab').click()
  set('Collision', 'branches')
  check(el('saveColliders') && (await save()).lod.collision === 'branches', 'Collider setting')
  el('undo').click()
  await idle()
  check((await save()).lod.collision === 'none', 'LOD undo')
  el('redo').click()
  await idle()
  el('shapeTab').click()
  await el('glb').onclick()
  const bytes = await blob.arrayBuffer()
  const view = new DataView(bytes)
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, view.getUint32(12, true))))
  check(
    gltf.nodes.some((n) => n.extras?.treegenCollision?.capsules.length),
    'GLB collision',
  )
  const triangles = gltf.meshes
    .flatMap((m) => m.primitives)
    .reduce((n, p) => n + gltf.accessors[p.indices].count / 3, 0)
  check(triangles === count, 'GLB age mismatch')
  el('trees').children[1].click()
  await idle()
  check(age() === 3 && (await save()).growth.water === 12, 'Tree switch lost site')
  for (const kind of ['shrub', 'grass', 'flower']) {
    el('plantKind').value = kind
    el('plantKind').onchange()
    el('trees').firstElementChild.click()
    await idle()
    check(!el('growth') && !(await save()).growth, 'Growth leaked to ' + kind)
  }
  el('projectMenu').click()
  const key = 'treegen.recent.v1'
  const copies = JSON.parse(localStorage.getItem(key))
  const newer = { ...copies[0], id: 'other-tab', time: Date.now() + 1 }
  localStorage.setItem(key, JSON.stringify([newer, ...copies]))
  el('recents').querySelector('button[title]').click()
  const remaining = JSON.parse(localStorage.getItem(key))
  check(
    remaining[0].id === newer.id && !remaining.some((entry) => entry.id === copies[0].id),
    'Cross-tab removal',
  )
  report('PASS growth playback, site filters, undo, redo, reset, reimport and GLB')
})
