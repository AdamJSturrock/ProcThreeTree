// Exercise the live editor through the documented integration surface. Use
// the native imperative registry where available, including its validation.
const report = (body) => fetch('/result', { method: 'POST', body })
window.onerror = (message) => report('FAIL ' + message)
window.onunhandledrejection = (e) => report('FAIL ' + String(e.reason) + ' ' + e.reason?.stack)
console.error = (...args) => report('FAIL ' + args.join(' '))
window.addEventListener('load', async () => {
  const $ = (id) => document.getElementById(id)
  const check = (value, label) => {
    if (!value) throw Error(label)
  }
  const idle = async () => {
    while (!$('busy').hidden || $('webmcpStatus').textContent.startsWith('Connecting'))
      await new Promise(requestAnimationFrame)
  }
  await idle()
  const registry = window.treeGenStudio
  const ctx = document.modelContext
  let nativeTools
  if (ctx?.getTools && ctx?.executeTool && $('webmcp').checked) {
    nativeTools = await ctx.getTools()
    check(
      registry.list().every((t) => nativeTools.some((item) => item.name === t.name)),
      'Native registration',
    )
  }
  const call = async (short, input = {}) => {
    const name = 'treegen_' + short
    if (!nativeTools) return registry.call(name, input)
    const tool = nativeTools.find((t) => t.name === name)
    // Registries exposing a JSON string schema expect serialised arguments too.
    const args = typeof tool.inputSchema === 'string' ? JSON.stringify(input) : input
    const result = await ctx.executeTool(tool, args)
    return typeof result === 'string' ? JSON.parse(result) : result
  }
  $('openTools').click()
  check($('toolList').children.length === 17, 'Tool inspector')
  $('closeTools').click()
  const response = await call('search', { kind: 'bush', search: 'Bearberry' })
  const { id } = response.assets.find((item) => item.name === 'Bearberry')
  check(id === 967 && response.total === 2, 'Search')
  check((await call('select', { id, seed: 0 })).model.seed === 0, 'Zero seed')
  const state = await call('edit', { height: 0.54, variant: 'vase', bark: '#694327' })
  check(state.model.variant === 'vase' && state.model.height === 0.54, 'Edit')
  let rejected = false
  try {
    await registry.call('treegen_edit', { height: 18 })
  } catch {
    rejected = true
  }
  check(rejected && (await call('state')).model.height === 0.54, 'Atomic range guard')
  check((await call('history', { action: 'undo' })).model.variant === 'natural', 'Undo')
  check((await call('history', { action: 'redo' })).model.variant === 'vase', 'Redo')
  await call('lod', { profile: 'game', count: 2 })
  check((await call('project')).project.lod.profile === 'game', 'LOD recipe')
  const misc = $('exportMisc')
  check(!misc.open && !$('glb').closest('details'), 'Keep common formats visible')
  for (const format of ['leafTransforms', 'ptt', 'usdz', 'ply', 'stl']) {
    const result = await call('export', { format })
    check(
      result.awaitingUser &&
        misc.open &&
        misc.contains($(format)) &&
        document.activeElement === $(format),
      'Misc export focus ' + format,
    )
    $('export').click()
  }
  $('export').click()
  check(!misc.open && !$('exportMenu').hidden, 'Reopen at common formats')
  $('export').click()
  await $('customLeaves').onclick()
  const studio = $('leafStudio')
  check(studio.open && studio.querySelector('.leafOrbit canvas'), 'Custom leaf preview')
  const level = studio.querySelector('[data-ref="level"]')
  check(
    level.options.length === 2 && !studio.querySelector('[data-ref="save"]').disabled,
    'Available leaf LODs',
  )
  level.selectedIndex = 1
  level.onchange()
  const click = HTMLAnchorElement.prototype.click
  try {
    let download
    HTMLAnchorElement.prototype.click = function () {
      download = fetch(this.href)
    }
    const file = async (action) => {
      download = null
      await studio.querySelector('[data-ref="' + action + '"]').onclick()
      check(download, 'Missing custom leaf download ' + action)
      return download
    }
    const json = await (await file('json')).json()
    check(json.levels.length === 2 && json.profile === 'game', 'Transform export respects active recipe')
    const glb = await (await file('save')).arrayBuffer()
    const bytes = new Uint8Array(glb, 20, new DataView(glb).getUint32(12, true))
    const { nodes, accessors } = JSON.parse(new TextDecoder().decode(bytes))
    const node = nodes.find((n) => n.extensions?.EXT_mesh_gpu_instancing)
    const attributes = node.extensions.EXT_mesh_gpu_instancing.attributes
    for (const key of ['TRANSLATION', 'ROTATION', 'SCALE']) {
      check(accessors[attributes[key]].count === json.levels[1].leaves.length, 'Custom GLB ' + key)
    }
  } finally {
    HTMLAnchorElement.prototype.click = click
  }
  const closed = new Promise((resolve) => studio.addEventListener('close', resolve, { once: true }))
  studio.close()
  await closed
  check(!$('leafStudio'), 'Release the custom leaf preview')
  await call('wind', { flutter: 0.25 })
  check($('wind').classList.contains('lit'), 'Wind preview')
  // Updating an enabled but stationary preview must wake rendering without
  // an extra camera movement or an off/on toggle.
  const gl = document.querySelector('#viewport canvas').getContext('webgl2')
  const draw = gl.drawElements
  let draws = 0
  gl.drawElements = function (...args) {
    draws++
    return draw.apply(this, args)
  }
  try {
    for (const key of ['strength', 'speed']) {
      await call('wind', { [key]: 0 })
      for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
      draws = 0
      await call('wind', { [key]: 1 })
      for (let i = 0; i < 6 && !draws; i++) await new Promise(requestAnimationFrame)
      check(draws > 0, 'Wind did not wake after a zero ' + key)
    }
  } finally {
    gl.drawElements = draw
  }
  await call('wind', { enabled: false })
  await call('impostor', { system: 'ring', grid: 4, tile: 64, supersample: 1 })
  check($('bill').dataset.capture === 'ring', 'Agent impostor')
  await call('preview', { view: 'mesh' })
  const grass = await call('grass', { preset: 'tussock', size: 2, wind: 0, quality: 'mobile' })
  check(grass.blades && grass.drawCalls === 2 && $('grassStudio').open, 'Grass preview')
  await call('grass', { preset: 'dirt', soil: 'gravel', wind: 0 })
  check((await call('state')).grass.blades === 0, 'Soil preview')
  await call('preview', { view: 'mesh' })
  await call('forest', { kind: 'shrub', count: 6, speciesLimit: 1, variants: 1, seed: 18 })
  await idle()
  const scene = await call('export', { format: 'forestGLB' })
  check(scene.awaitingUser && document.activeElement === $('forestGLB'), 'Forest GLB export focus')
  $('export').click()
  await call('grass', { applyToForest: true, preset: 'woodland', soil: 'clay', seed: 999999 })
  check((await call('project')).project.ground.soil === 'clay', 'Forest ground recipe')
  await call('preview', { view: 'mesh' })
  if (nativeTools) {
    $('webmcp').click()
    check(!(await ctx.getTools()).some((t) => t.name === 'treegen_search'), 'Native opt-out')
  }
  report(
    'PASS ' +
      (nativeTools ? 'WebMCP' : 'Local registry') +
      ' search, generation, atomic edits, history, LOD, wind, impostors, grass and forest recipes',
  )
})
