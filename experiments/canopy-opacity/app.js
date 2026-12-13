import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { assetCatalog } from '../../src/catalog.js'
import { glb, download } from '../../editor/export.js'
import { makeScene } from './view.js'

const $ = (selector) => document.querySelector(selector)
const pressed = (el, state) => el.setAttribute('aria-pressed', String(state))
const busy = $('#busy')
function report(error) {
  busy.textContent = 'Preview unavailable. ' + error.message
  busy.hidden = false
  console.error(error)
}
function start() {
  const stage = $('#stage')
  const canvas = $('canvas')
  const view = makeScene(canvas)
  const controls = new OrbitControls(view.camera, canvas)
  const select = $('#tree')
  const handle = $('#handle')
  const split = $('#split')
  const compare = $('#original')
  const slider = $('#opacity')
  const mask = $('#mask')
  const sort = $('#sort')
  const save = $('#export')
  const note = $('#export-note')
  let model,
    shot = 'canopy',
    divider = 0.5,
    showSplit = true,
    original = false,
    pending = false

  function paint() {
    if (pending) return
    pending = true
    requestAnimationFrame(() => {
      pending = false
      if (!model) return
      try {
        view.draw(
          original ? 1 : slider.valueAsNumber / 100,
          sort.checked,
          mask.checked,
          !original && showSplit ? divider : 0,
        )
      } catch (error) {
        report(error)
      }
    })
  }
  function labels() {
    const n = slider.valueAsNumber
    for (const text of [$('output'), $('#level'), $('#export span')]) text.textContent = n + '%'
    for (const button of document.querySelectorAll('#levels button'))
      pressed(button, +button.value === n)
    for (const button of document.querySelectorAll('#views button'))
      pressed(button, button.value === shot)
    handle.hidden = !showSplit || original
    handle.style.left = divider * 100 + '%'
    handle.setAttribute('aria-valuenow', String(Math.round(divider * 100)))
    $('#baseline').hidden = !original && (!showSplit || divider * stage.clientWidth < 122)
    $('#test').hidden = original || (showSplit && (1 - divider) * stage.clientWidth < 115)
    pressed(split, showSplit)
    pressed(compare, original)
    $('#method').textContent =
      n === 100
        ? 'Original TreeGen cutout material.'
        : n === 0
          ? 'Only the wood is visible.'
          : (sort.checked ? 'Camera-sorted triangles. ' : 'Original triangle order. ') +
            (mask.checked
              ? 'Uniform opacity within the original cutout.'
              : 'Texture alpha softens the edges.')
    note.textContent =
      n === 100
        ? 'Uses the original cutout material.'
        : 'GLB uses standard alpha blending. Sorting and outline controls are preview only.'
    paint()
  }
  function pose() {
    controls.target.copy(view.pose(shot))
    controls.update()
    labels()
  }
  function resize() {
    view.resize(stage.clientWidth, stage.clientHeight, Math.min(devicePixelRatio, 1.5))
    if (model && shot === 'whole') pose()
    else labels()
  }
  function load() {
    busy.hidden = false
    busy.textContent = 'Building the tree…'
    save.disabled = true
    const asset = assetCatalog.find((entry) => entry.name === select.value)
    try {
      model = view.select(asset.name)
      $('#species').textContent = asset.botanicalName
      $('#stats').textContent =
        'Seed ' +
        model.recipe.seed +
        '   ·   ' +
        model.stats.triangles.toLocaleString('en-US') +
        ' triangles   ·   512 px'
      pose()
      busy.hidden = true
      save.disabled = false
    } catch (error) {
      model = null
      report(error)
    }
  }
  const featured = [
    'Blue Spruce',
    'Scots Pine',
    'Norway Spruce',
    'English Oak',
    'Eastern White Pine',
    'Longleaf Pine',
  ]
  function group(label, names) {
    const g = document.createElement('optgroup')
    g.label = label
    for (const name of names) g.append(new Option(name, name))
    select.append(g)
  }
  group('Comparison trees', featured)
  group(
    'More trees',
    assetCatalog
      .filter((a) => a.isTree && !featured.includes(a.name))
      .map((a) => a.name)
      .sort(),
  )
  select.value = featured[0]
  select.onchange = load
  slider.oninput = labels
  sort.onchange = mask.onchange = labels
  controls.addEventListener('change', paint)
  for (const button of document.querySelectorAll('#levels button'))
    button.onclick = () => {
      slider.value = button.value
      labels()
    }
  for (const button of document.querySelectorAll('#views button'))
    button.onclick = () => {
      shot = button.value
      pose()
    }
  for (const button of document.querySelectorAll('#tones button')) {
    button.style.backgroundColor = button.value
    button.onclick = () => {
      stage.style.background = button.value
      for (const b of button.parentNode.children) pressed(b, b === button)
    }
  }
  $('#reset').onclick = pose
  split.onclick = () => {
    showSplit = !showSplit
    if (showSplit) divider = 0.5
    labels()
  }
  function moveDivider(x) {
    divider = Math.max(0, Math.min(1, x))
    labels()
  }
  handle.onpointerdown = (e) => handle.setPointerCapture(e.pointerId)
  handle.onpointermove = (e) => {
    if (handle.hasPointerCapture(e.pointerId))
      moveDivider((e.clientX - stage.getBoundingClientRect().left) / stage.clientWidth)
  }
  handle.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      moveDivider(divider + (e.key === 'ArrowLeft' ? -0.025 : 0.025))
    }
  }
  function hold(down) {
    if (original === down) return
    original = down
    labels()
  }
  compare.onpointerdown = (e) => {
    compare.setPointerCapture(e.pointerId)
    hold(true)
  }
  compare.onlostpointercapture = compare.onblur = window.onblur = () => hold(false)
  const activation = (e) => e.key === ' ' || e.key === 'Enter'
  compare.onkeydown = (e) => {
    if (activation(e)) hold(true)
  }
  compare.onkeyup = (e) => {
    if (activation(e)) hold(false)
  }
  window.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target === select || e.repeat) return
    if (e.code === 'KeyB') hold(true)
    if (e.code === 'KeyR') pose()
  }
  window.onkeyup = (e) => {
    if (e.code === 'KeyB') hold(false)
  }
  save.onclick = async () => {
    const n = slider.valueAsNumber
    const name =
      model.recipe.species.replaceAll(' ', '-') + '-' + model.recipe.seed + '-' + n + 'pct.glb'
    save.disabled = select.disabled = true
    try {
      const data = await view.exportModel(n / 100, glb)
      download(data, name)
    } catch (error) {
      note.textContent = 'Export failed. ' + error.message
    } finally {
      save.disabled = select.disabled = false
    }
  }
  resize()
  load()
  new ResizeObserver(resize).observe(stage)
}
try {
  start()
} catch (error) {
  report(error)
}
