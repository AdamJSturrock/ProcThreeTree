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
    const result = await ctx.executeTool(
      nativeTools.find((t) => t.name === name),
      input,
    )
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
  await call('wind', { flutter: 0.25 })
  check($('wind').classList.contains('lit'), 'Wind preview')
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
