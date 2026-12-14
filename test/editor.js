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
  const progress = (stage) =>
    report('progress', 'Editor ' + Math.round(performance.now()) + ' ms · ' + stage)
  const el = (id) => document.getElementById(id)
  const check = (ok, msg) => {
    if (!ok) throw Error(msg)
  }
  const canvas = document.querySelector('#viewport canvas')
  check(canvas, 'Missing viewport')
  const home = el('home')
  check(
    home instanceof HTMLAnchorElement &&
      home.href === new URL('./', location.href).href &&
      home.querySelector('svg') &&
      home.textContent.includes('TreeGen'),
    'Studio home link',
  )
  const repo = el('github')
  check(
    repo.href === 'https://github.com/SamG-Coder/ProcThreeTree' && repo.target === '_blank',
    'Repository link',
  )
  check(repo.getBoundingClientRect().left > el('mode').getBoundingClientRect().right, 'Header overlap')
  progress('Library thumbnails')
  await document.fonts.ready
  const thumbnails = Array.from(document.images)
  const last = thumbnails.at(-1)
  check(last.loading === 'lazy', 'Offscreen thumbnails should be deferred')
  last.scrollIntoView({ block: 'nearest' })
  await new Promise(requestAnimationFrame)
  await last.decode()
  el('trees').scrollTop = 0
  // Request the rest explicitly so we still validate every embedded WebP.
  for (const img of thumbnails) img.loading = 'eager'
  await Promise.all(thumbnails.map((img) => img.decode()))
  check(document.images.length === 1441, 'Missing thumbnails')
  check(new Set(Array.from(document.images, (img) => img.src)).size === 1441, 'Duplicate thumbnails')
  const idle = async () => {
    while (!el('busy').hidden) await new Promise(requestAnimationFrame)
  }
  await idle()
  progress('Preferences, favourites and library layout')
  const timing = [el('timing').textContent]
  check(requests.length === 3, 'Worker requests ' + requests)
  el('workspaceButton').click()
  el('openSettings').click()
  check(el('preferences').open && el('pineMode').value === 'MASK', 'Default pine alpha')
  el('pineOpacity').value = 60
  el('pineOpacity').oninput()
  check(el('pineMode').value === 'BLEND', 'Pine blend preview')
  el('forceCutout').click()
  el('preferencesForm').requestSubmit()
  check(
    !el('preferences').open && JSON.parse(localStorage.getItem('treegen-foliage-v1')).pine === 60,
    'Stored opacity',
  )
  el('openSettings').click()
  check(el('forceCutout').checked && el('treeOpacity').value === '100', 'Independent export settings')
  el('restorePreferences').click()
  el('preferencesForm').requestSubmit()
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
  el('star').click()
  check(
    el('trees').firstChild === first && first.querySelector('img') === thumbnails[0],
    'Rebuilt cards on star',
  )
  el('favourites').click()
  check(el('trees').children.length === 1 && el('trees').firstChild === first, 'Favourite filter')
  el('star').click()
  check(+el('count').textContent === 0 && el('trees').querySelector('.empty'), 'Empty favourites')
  el('favourites').click()
  check(el('trees').children[2] === third, 'Filtered card was regenerated')
  const rect = (id) => el(id).getBoundingClientRect()
  const exportButton = el('export')
  const arrow = (button, key) =>
    button.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  arrow(exportButton, 'ArrowDown')
  check(
    document.activeElement === el('glb') && exportButton.ariaExpanded === 'true',
    'Export keyboard open',
  )
  arrow(el('glb'), 'ArrowDown')
  check(document.activeElement === el('gltf'), 'Export navigation')
  arrow(el('gltf'), 'Escape')
  check(
    el('exportMenu').hidden &&
      document.activeElement === exportButton &&
      exportButton.ariaExpanded === 'false',
    'Export dismissal',
  )
  check(rect('plantKind').top - rect('search').bottom >= 10, 'Plant type crowded under search')
  for (const [a, b] of [
    ['plantKind', 'plantVariant'],
    ['addTag', 'sortSpecies'],
  ]) {
    const first = rect(a),
      second = rect(b)
    check(
      first.top === second.top &&
        Math.abs(first.width - second.width) < 1 &&
        second.left - first.right >= 9,
      'Misaligned filters',
    )
    check(
      first.left === rect('category').left && second.right === rect('favourites').right,
      'Mismatched filter edges',
    )
  }
  const sorted = (key) => el('detailHead').querySelector('[data-key="' + key + '"]')
  el('detailView').click()
  check(el('trees').firstChild.innerText.includes('216,196'), 'Missing preset geometry')
  const stamp = first.querySelector('time')
  for (const key of ['created', 'updated']) {
    for (const desc of [false, true]) {
      sorted(key).click()
      const dates = Array.from(el('trees').querySelectorAll('.' + key + ' time'), (t) =>
        Date.parse(t.dateTime),
      )
      check(
        dates.length === 1441 &&
          dates.every(
            (n, i) => Number.isFinite(n) && (!i || (desc ? n <= dates[i - 1] : n >= dates[i - 1])),
          ) &&
          dates[0] !== dates.at(-1),
        key + ' chronological sort',
      )
    }
  }
  sorted('type').click()
  check(first.isConnected && first.querySelector('time') === stamp, 'Rebuilt statistics on sort')
  check(
    el('sortSpecies').value === 'type' &&
      el('sortSpecies').parentElement.ariaLabel.endsWith('Category ↑'),
    'Category sort',
  )
  sorted('triangles').click()
  const firstTris = () => Number(el('trees').querySelector('.triangles').textContent.replace(/\D/g, ''))
  const low = firstTris()
  sorted('triangles').click()
  check(low < firstTris() && el('sortSpecies').value === 'triangles-desc', 'Triangle order')
  el('workspaceButton').click()
  el('compareLayout').click()
  check(
    rect('library').width >= 620 && !rect('inspector').width && rect('stage').width >= 300,
    'Compare workspace',
  )
  sorted('mobile').click()
  const mobileCounts = Array.from(el('trees').querySelectorAll('.mobile'), (cell) =>
    Number(cell.textContent.replace(/\D/g, '')),
  )
  check(
    mobileCounts.length === 1441 &&
      mobileCounts.every((n, i) => n > 0 && (!i || n >= mobileCounts[i - 1])),
    'Mobile stats',
  )
  el('inspectorOpen').click()
  el('libraryFloat').click()
  check(el('library').classList.contains('isFloating'), 'Floating library')
  el('libraryFloat').click()
  el('swapLayout').click()
  check(rect('library').left > rect('inspector').right, 'Swap workspace')
  el('resetLayout').click()
  const width = rect('library').width
  el('library')
    .querySelector('[role=separator]')
    .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
  check(rect('library').width > width, 'Keyboard resizing')
  el('resetLayout').click()
  el('sortSpecies').value = 'default'
  el('sortSpecies').onchange()
  el('listView').click()
  check(el('trees').classList.contains('compact'), 'Compact view')
  el('gridView').click()
  check(
    requests.length === 3 && el('trees').firstChild.innerText.includes('English Oak'),
    'Layout regenerated plant',
  )
  progress('Viewport, GLB and texture exports')
  const old = URL.createObjectURL
  let blob
  URL.createObjectURL = (b) => {
    blob = b
    return old.call(URL, b)
  }
  HTMLAnchorElement.prototype.click = () => {}
  async function checkFullModel() {
    const expected = Number(el('stats').querySelector('strong').textContent.replace(/\D/g, ''))
    await el('glb').onclick()
    const bytes = await blob.arrayBuffer()
    const json = new Uint8Array(bytes, 20, new DataView(bytes).getUint32(12, true))
    const model = JSON.parse(new TextDecoder().decode(json))
    const triangles = model.meshes
      .flatMap((m) => m.primitives)
      .reduce((total, p) => total + model.accessors[p.indices].count / 3, 0)
    check(triangles === expected && expected > 1000, 'Export should include the complete plant')
    return model
  }
  await el('snap').onclick()
  const reader = new FileReader()
  reader.onload = () => report('studio', reader.result)
  reader.readAsDataURL(blob)
  await el('glb').onclick()
  check(new DataView(await blob.arrayBuffer()).getUint32(0, true) === 0x46546c67, 'Invalid GLB')
  await el('maps').onclick()
  check(new DataView(await blob.arrayBuffer()).getUint16(0, true) === 0x4b50, 'Invalid maps')
  progress('Mesh edits, material inspection and LODs')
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
  check(document.querySelectorAll('.tiles canvas').length === 7, 'Missing textures')
  el('inspectBark').click()
  check(el('perspective').innerText.includes('Bark'), 'Bark framing failed')
  el('frame').click()
  check(el('inspectBark').innerText.includes('Inspect bark'), 'Bark view did not reset')
  check(!el('inspectFork').hidden, 'Missing collar camera')
  el('inspectFork').click()
  check(el('perspective').innerText.includes('Join'), 'Collar camera failed')
  el('frame').click()
  document.querySelector('button[title="Inspect Height"]').click()
  check(el('mapName').textContent.startsWith('bark-height'), 'Missing bark height')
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
  check(el('viewScale').offsetWidth > 0, 'Missing impostor scale')
  check(el('status').textContent === 'Impostor', 'No impostor')
  await el('atlas').onclick()
  check(new DataView(await blob.arrayBuffer()).getUint16(0, true) === 0x4b50, 'Invalid atlas')
  el('mesh').click()
  const setting = (title, value) => {
    const field = document.querySelector('select[aria-label="' + title + '"]')
    field.value = value
    field.onchange()
  }
  setting('Mesh levels', '4')
  setting('Final impostor', 'none')
  check(
    document.querySelectorAll('[data-level]').length === 4 && el('bill').disabled,
    'Mesh-only levels',
  )
  await document.querySelector('[data-level="2"]').onclick()
  check(el('status').textContent === 'LOD 2', 'Manual LOD preview')
  const heightSwitch = document.querySelector('input[aria-label="LOD 1 screen height"]')
  heightSwitch.value = '76'
  heightSwitch.onchange()
  el('save').click()
  const saved = JSON.parse(await blob.text())
  check(saved.lod.thresholds[0] === 76 && saved.lod.count === 4, 'Custom switch not saved')
  el('balance').click()
  check(el('balance').getAttribute('aria-pressed') === 'true', 'Auto balance inactive')
  await el('follow').onclick()
  check(el('follow').getAttribute('aria-pressed') === 'true', 'Camera mode inactive')
  el('mesh').click()
  setting('Final impostor', 'billboard')
  check(
    !el('bill').disabled && !document.querySelector('select[aria-label="View grid"]'),
    'Billboard grid',
  )
  await el('bill').onclick()
  check(el('viewScale').offsetWidth > 0, 'Missing impostor scale')
  check(el('status').textContent === 'Impostor', 'Single view failed')
  el('mesh').click()
  setting('Final impostor', 'depth')
  el('mesh').click()
  el('trees').children[2].click()
  check(el('name').textContent === 'Red Maple', 'Selection failed')
  check(
    third.isConnected && third.ariaPressed === 'true' && first.ariaPressed === 'false',
    'Selection replaced cards',
  )
  el('undo').click()
  check(
    el('name').textContent === 'English Oak' &&
      first.ariaPressed === 'true' &&
      third.ariaPressed === 'false',
    'Undo failed',
  )
  await idle()
  progress('Collections, asset selection and comparison')
  const choose = (id, v) => {
    el(id).value = v
    el(id).onchange()
  }
  // Compare the displayed name only, excluding scientific names and hidden stats.
  const hasAsset = (name) =>
    Array.from(el('trees').querySelectorAll('.tree > span')).some(
      (span) => span.firstChild.textContent === name,
    )
  choose('category', 'canopy')
  check(+el('count').textContent === 10, 'Missing canopy species')
  choose('category', 'regions')
  check(+el('count').textContent === 50, 'Regional collection')
  choose('category', 'boxGum')
  check(
    +el('count').textContent === 5 && el('trees').firstElementChild.innerText.includes('Yellow Box'),
    'Box–gum palette',
  )
  choose('category', 'landscapes')
  check(+el('count').textContent === 24, 'Landscape collection')
  for (const palette of ['prairie', 'heath', 'dune', 'savanna', 'montane', 'floodplain']) {
    choose('category', palette + 'Mix')
    check(+el('count').textContent === 4, palette + ' palette')
  }
  choose('category', 'rocks')
  check(+el('count').textContent === 25, 'Missing rocks')
  choose('plantKind', 'rock')
  choose('category', 'pebbles')
  check(+el('count').textContent === 6, 'Pebble filter')
  el('trees').firstElementChild.click()
  await idle()
  check(
    el('name').textContent === 'River Basalt' &&
      el('wind').disabled &&
      el('stats').textContent.includes('1 draw call'),
    'Rock selection ' +
      el('name').textContent +
      ' ' +
      el('wind').disabled +
      ' ' +
      el('stats').textContent,
  )
  el('matTab').click()
  check(!el('inspectBark') && document.querySelectorAll('.tiles canvas').length === 4, 'Stone PBR maps')
  el('shapeTab').click()
  check(!el('viewScale').hidden && el('viewScale').value === '4', 'Fixed rock viewport default')
  choose('viewScale', '0.15')
  Array.from(el('viewMenu').children)
    .find((b) => b.textContent === 'Right')
    .click()
  el('trees').children[1].click()
  await idle()
  check(
    el('perspective').textContent.includes('Right') && el('viewScale').value === '0.15',
    'Preserve scale and angle on selection',
  )
  el('frame').click()
  check(
    el('viewScale').value === 'custom' && el('perspective').textContent.includes('Perspective'),
    'Frame once',
  )
  const jobsBeforeReturn = requests.length
  el('trees').firstElementChild.click()
  await idle()
  check(
    el('name').textContent === 'River Basalt' && requests.length === jobsBeforeReturn,
    'Recent asset rebuilt in workers',
  )
  choose('viewScale', '4')
  choose('plantKind', '')
  choose('category', '')
  el('trees').firstElementChild.click()
  await idle()
  check(!el('wind').disabled && el('name').textContent === 'English Oak', 'Restore plant mode')
  check(el('viewScale').offsetWidth > 0 && el('viewScale').value === '4', 'Keep chosen span on trees')
  choose('viewScale', '0')
  check(el('viewScale').value === '0', 'Plant auto fit')
  choose('addTag', 'edible')
  check(+el('count').textContent === 109 && hasAsset('Apple Tree'), 'Edible filter')
  choose('plantKind', 'crop')
  check(+el('count').textContent === 32, 'Crop type')
  choose('category', 'grains')
  check(+el('count').textContent === 8, 'Grain collection')
  await el('compare').onclick()
  el('trees').firstElementChild.click()
  await idle()
  await new Promise(requestAnimationFrame)
  check(
    !el('comparison').hidden &&
      el('pinLabel').innerText.includes('English Oak') &&
      el('liveLabel').innerText.includes('Bread Wheat'),
    'Comparison did not retain the first mesh',
  )
  el('trueScale').click()
  check(el('trueScale').getAttribute('aria-pressed') === 'true', 'Same scale mode')
  await el('repin').onclick()
  check(el('pinLabel').innerText.includes('Bread Wheat'), 'Repin')
  el('closeCompare').click()
  check(el('comparison').hidden && el('stats').textContent.includes('stems'), 'Close comparison')
  document.querySelector('#activeTags .clearFilters').click()
  choose('plantKind', 'fern')
  check(+el('count').textContent === 16, 'Fern filter')
  choose('category', 'colourFerns')
  check(+el('count').textContent === 4, 'Fern collection')
  el('trees').children[2].click()
  await idle()
  el('shapeTab').click()
  check(el('stats').innerText.includes('fronds') && el('inspectFrond'), '3D fern')
  el('inspectFrond').click()
  await idle()
  check(el('perspective').innerText.includes('Frond') && !el('isolateShoot').hidden, 'Frond focus')
  el('inspectFrond').click()
  el('matTab').click()
  for (const label of ['Roughness', 'Vein strength', 'Blemishes']) {
    check(document.querySelector('#panel input[aria-label="' + label + '"]'), 'Fern ' + label)
  }
  el('shapeTab').click()
  document.querySelector('#activeTags .clearFilters').click()
  choose('category', 'flora')
  check(+el('count').textContent === 100, 'Field collections')
  choose('category', 'eastAU')
  check(
    +el('count').textContent === 10 && el('trees').innerText.includes('Flannel Flower'),
    'Eastern Australia',
  )
  choose('category', 'century')
  check(+el('count').textContent === 14, 'Latest species count')
  choose('category', 'biomes')
  check(+el('count').textContent === 20, 'Missing biome species')
  choose('category', 'canopy')
  el('search').value = 'pohutukawa'
  el('search').oninput()
  check(
    +el('count').textContent === 1 && el('trees').innerText.includes('Pōhutukawa'),
    'Accent search failed',
  )
  el('search').value = ''
  choose('category', 'forest')
  check(+el('count').textContent === 20, 'Missing forest collection')
  choose('addTag', 'boreal')
  choose('addTag', 'conifer')
  choose('sortSpecies', 'height-desc')
  check(
    +el('count').textContent === 2 && el('trees').firstChild.innerText.includes('Norway Spruce'),
    'Sorted tags',
  )
  choose('sortSpecies', 'name')
  check(el('trees').firstChild.innerText.includes('Black Spruce'), 'Sort order ignored')
  choose('addTag', 'australia')
  check(+el('count').textContent === 0, 'Conflicting tags should give an empty result')
  document.querySelector('#activeTags .clearFilters').click()
  check(+el('count').textContent === 1441, 'Clear filters')
  choose('sortSpecies', 'default')
  el('specimenTags').firstElementChild.click()
  check(+el('count').textContent < 1441, 'Specimen tags inactive')
  el('activeTags').firstElementChild.click()
  for (const [id, total] of [
    ['countryOptions', 13],
    ['nativeOptions', 13],
    ['brazilBiomeOptions', 6],
    ['madagascarOptions', 2],
    ['ecuadorOptions', 2],
    ['countryPaletteOptions', 67],
  ]) {
    const options = Array.from(el(id).children)
    check(options.length === total, id)
    for (const option of options) {
      choose('category', option.value)
      check(+el('count').textContent === Number(option.label.split(' · ').at(-1)), option.value)
    }
  }
  choose('category', 'usa-native')
  check(!hasAsset('Apple Tree'), 'Native filter includes cultivated apple')
  choose('category', 'colombia')
  check(+el('count').textContent === 194 && hasAsset('Red Mangrove'), 'Colombia')
  for (const [group, names, total = names.length] of [
    ['ecuador-mainland-native', ['Cattleya maxima', 'Black Mangrove'], 177],
    ['ecuador-galapagos-native', ['Galápagos Tree Daisy', 'Lava Cactus'], 34],
    ['ecuador-orchids', ['Dracula vampira', 'Brassia caudata'], 12],
    ['madagascar-only', ['Perrier’s Baobab', 'Madagascar Ocotillo'], 80],
    ['madagascar-baobabs', ['Suarez Baobab', 'Grandidier’s Baobab'], 6],
    ['madagascar-wetlands-and-shores', ['Madagascar Lace Plant', 'Madagascar Sundew'], 10],
    ['brazil-amazon', ['Amazon Water Lily', 'Red Angelim', 'Walking Palm'], 130],
    ['brazil-caatinga', ['Licuri Palm', 'Mandacaru', 'Umbu Tree'], 84],
    ['colombia-forest', ['Quindío Wax Palm', 'Andean Oak', 'Polylepis']],
    [
      'japan-woodland-edge',
      ['Japanese Rose', 'Japanese Gentian', 'Japanese Primrose', 'Japanese Silver Sedge'],
    ],
    ['colombia-paramo', ['Frailejón', 'Páramo Grass', 'Páramo Bamboo', 'Puya hamata'], 8],
  ]) {
    choose('category', group)
    check(+el('count').textContent === total, group)
    for (const name of names) check(hasAsset(name), 'Missing ' + name)
  }
  progress('Epiphytes and specimen details')
  choose('category', 'ecuador-high-altitude-woodland')
  el('trees').firstElementChild.click()
  await idle()
  el('shapeTab').click()
  check(el('epiphytes').getAttribute('aria-checked') === 'false', 'Epiphytes start disabled')
  el('epiphytes').click()
  await idle()
  check(parseInt(el('epiphyteCount').textContent) > 0, 'Mounted plants')
  const density = document.querySelector('#panel input[aria-label="Attachment density"]')
  density.value = 0
  density.oninput()
  density.onchange()
  await idle()
  check(parseInt(el('epiphyteCount').textContent) === 0, 'Attachment density')
  el('epiphytes').click()
  await idle()
  choose('category', 'kutch')
  check(+el('count').textContent === 13, 'Kutch collection')
  for (const name of ['Khejri', 'Ber Tree', 'Dhaman Grass', 'Grey Mangrove', 'Thor'])
    check(hasAsset(name), 'Missing ' + name)
  choose('category', 'woodlands')
  check(+el('count').textContent === 15 && hasAsset('Jarrah'), 'Woodland collection')
  el('category').value = 'latest'
  el('category').onchange()
  check(+el('count').textContent === 10, 'New collection missing')
  check(el('trees').innerText.includes('Rainbow Eucalyptus'), 'Missing eucalyptus')
  el('category').value = 'global'
  el('category').onchange()
  check(+el('count').textContent === 10, 'Global collection missing')
  check(el('trees').innerText.includes('Ginkgo'), 'Missing ginkgo')
  el('category').value = 'Conifer'
  el('category').onchange()
  check(+el('count').textContent === 109, 'Conifer filter')
  choose('category', 'Fern')
  check(+el('count').textContent === 2, 'Tree fern category includes ground ferns')
  choose('plantKind', 'grass')
  check(el('category').value === '' && +el('count').textContent === 93, 'Stale tree category')
  choose('category', 'understorey')
  for (const kind of ['grass', 'flower', 'shrub']) {
    choose('plantKind', kind)
    check(+el('count').textContent === 5, 'Understorey ' + kind)
  }
  choose('plantKind', 'grass')
  choose('category', 'habitats')
  check(+el('count').textContent === 7, 'New habitat grasses')
  choose('plantKind', 'tree')
  choose('category', 'Conifer')
  el('search').value = 'Monterey'
  el('search').oninput()
  el('trees').firstElementChild.click()
  await idle()
  el('shapeTab').click()
  const exposure = document.querySelector('#panel input[aria-label="Exposure"]')
  check(exposure && +exposure.value === 0.85, 'Missing coastal growth controls')
  exposure.value = 0
  exposure.oninput()
  await new Promise((resolve) => setTimeout(resolve, 100))
  await idle()
  el('save').click()
  check(JSON.parse(await blob.text()).coastalExposure === 0, 'Lost sheltered preset')
  el('search').value = ''
  el('category').value = 'Flowering'
  el('category').onchange()
  el('search').value = 'delonix regia'
  el('search').oninput()
  check(+el('count').textContent === 1, 'Botanical search failed')
  el('trees').firstElementChild.click()
  await idle()
  check(el('name').textContent === 'Royal Poinciana', 'New preset failed')
  el('shapeTab').click()
  el('inspectLeaf').click()
  await idle()
  check(
    el('perspective').innerText.includes('Foliage') && el('isolateShoot').checked,
    'Tree foliage inspection',
  )
  await checkFullModel()
  el('isolateShoot').click()
  el('inspectOrgan').click()
  await idle()
  check(
    el('perspective').innerText.includes('Bloom') && !el('isolateShoot').checked,
    'Tree flower inspection',
  )
  el('inspectOrgan').click()
  check(el('isolateShoot').parentElement.hidden, 'Full tree framing')
  el('matTab').click()
  check(el('panel').innerText.includes('Flower colour'), 'Missing flower colour')
  el('save').click()
  check(JSON.parse(await blob.text()).shape === 'flame', 'Lost mixed flower atlas')
  const profile = Array.from(el('panel').querySelectorAll('select')).find((s) => s.value === 'flame')
  profile.value = 'fan'
  profile.onchange()
  await idle()
  check(el('panel').innerText.includes('New growth'), 'Profile did not update')
  el('save').click()
  check(JSON.parse(await blob.text()).shape === 'fan', 'Lost fan profile')
  document.querySelector('#activeTags .clearFilters').click()
  choose('plantKind', 'shrub')
  choose('addTag', 'australia')
  choose('plantVariant', 'hedge')
  check(
    +el('count').textContent === 17 && el('trees').innerText.includes('Sweet Bursaria'),
    'Missing Australian bushes',
  )
  el('trees').firstElementChild.click()
  await idle()
  el('save').click()
  check(JSON.parse(await blob.text()).variant === 'hedge', 'Hedge selection')
  document.querySelector('#activeTags .clearFilters').click()
  choose('plantKind', 'flower')
  choose('plantVariant', 'peak')
  check(+el('count').textContent === 92, 'Wildflower filter')
  el('trees').firstElementChild.click()
  await idle()
  check(
    !el('inspectBark') && document.querySelectorAll('.tiles canvas').length === 3,
    'Groundcover material',
  )
  el('shapeTab').click()
  check(el('stats').innerText.includes('stems'), 'Wildflower default should be a complete 3D patch')
  setting('LOD cards', 'hash')
  await idle()
  el('save').click()
  const patch = JSON.parse(await blob.text())
  check(patch.planes === 'hash' && patch.variant === 'peak', 'Flower recipe')
  await checkFullModel()
  el('inspectBloom').click()
  await idle()
  check(
    el('stats').innerText.includes('stems') && el('perspective').innerText.includes('Bloom'),
    'Flower focus',
  )
  el('save').click()
  const detail = JSON.parse(await blob.text())
  await checkFullModel()
  check(detail.detail === 'closeup' && detail.planes === 'hash', '3D recipe')
  setting('Mesh detail', 'mobile')
  await idle()
  check(el('stats').innerText.includes('planes'), 'Mobile cards')
  setting('Mesh detail', 'balanced')
  await idle()
  check(document.querySelector('select[aria-label="Card layout"]').value === 'hash', 'Restore balanced')
  document.querySelector('#activeTags .clearFilters').click()
  choose('category', 'arboretum')
  check(+el('count').textContent === 295, 'Tree expansion')
  choose('category', 'specimens')
  check(+el('count').textContent === 24, 'Bark and leaf studies')
  choose('category', 'expansion')
  check(+el('count').textContent === 72, 'New collections')
  for (const option of [...el('newOptions').children].slice(1)) {
    choose('category', option.value)
    check(+el('count').textContent === 8, option.value + ' collection')
  }
  progress('Scenery and foliage exports')
  choose('category', 'reef')
  el('search').value = 'red fan'
  el('search').oninput()
  check(
    +el('count').textContent === 1 && el('trees').textContent.includes('Red Sea Fan'),
    'Combined search',
  )
  el('trees').firstElementChild.click()
  await idle()
  check(el('wind').disabled && el('stats').innerText.includes('surfaces'), 'Reef model')
  document.querySelector('#activeTags .clearFilters').click()
  choose('category', 'nature')
  check(+el('count').textContent === 140, 'Expanded catalogue')
  choose('category', 'arid')
  check(+el('count').textContent === 24, 'Arid collection')
  choose('plantKind', 'cactus')
  check(+el('count').textContent === 12, 'Cactus filter')
  el('trees').firstElementChild.click()
  await idle()
  check(el('stats').innerText.includes('surfaces') && el('wind').disabled, 'Cactus model')
  setting('Form', 'spreading')
  await idle()
  el('save').click()
  const cactus = JSON.parse(await blob.text())
  check(cactus.species === 'Saguaro' && cactus.variant === 'spreading', 'Cactus recipe')
  await checkFullModel()
  document.querySelector('#activeTags .clearFilters').click()
  choose('plantKind', 'tree')
  choose('plantVariant', 'storm')
  check(+el('count').textContent === 683, 'Tree conditions')
  el('trees').firstElementChild.click()
  await idle()
  el('save').click()
  check(JSON.parse(await blob.text()).habit === 'storm', 'Storm damage recipe')
  setting('Growth form', 'winter')
  await idle()
  el('save').click()
  check(JSON.parse(await blob.text()).habit === 'winter', 'Reversible growth form')
  el('openSettings').click()
  el('treeOpacity').value = 60
  el('forceCutout').click()
  el('preferencesForm').requestSubmit()
  el('reset').click()
  await idle()
  const exported = await checkFullModel()
  const leaves = exported.materials.find((m) => m.name === 'leaf')
  check(leaves.alphaMode === 'MASK' && leaves.alphaCutoff === 0.43, 'GLB export override')
  await el('engine').onclick()
  const bytes = await blob.arrayBuffer()
  const header = new Uint8Array(bytes, 8, new DataView(bytes).getUint32(4, true))
  const pack = JSON.parse(new TextDecoder().decode(header))
  check(
    pack.recipe.leafOpacity === 1 && pack.materials.find((m) => m.name === 'leaf').opacity === 1,
    'Plugin export override',
  )
  el('save').click()
  check(JSON.parse(await blob.text()).leafOpacity === 0.6, 'Export override changed the source recipe')
  await report('result', 'PASS editor ' + JSON.stringify({ layout, timing, requests }))
})
