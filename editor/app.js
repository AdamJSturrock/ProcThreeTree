import '@fontsource/ibm-plex-mono/latin-400.css'
import './theme.css'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  createTree,
  rules,
  presets,
  limits,
  bakeImpostor,
  createImpostor,
  atlasInfo,
} from '../src/index.js'
import { lights, frame, floor, axes } from './studio.js'
import { svg } from './icons.js'
import { glb, textures, atlasFiles, canvasFrom, download, png } from './export.js'

const $ = (id) => document.getElementById(id)
document.body.innerHTML = document.body.innerHTML.replace(/@([A-Z]\w+)/g, (_, name) => svg(name))
const host = $('viewport'),
  main = document.querySelector('main')
let toastTimer
function notify(text, permanent = false) {
  clearTimeout(toastTimer)
  $('toast').hidden = false
  $('toast').textContent = text
  if (!permanent) toastTimer = setTimeout(() => ($('toast').hidden = true), 2600)
}
const renderer = (() => {
  try {
    return new T.WebGLRenderer({ alpha: true, antialias: true })
  } catch (e) {
    notify('WebGL 2 is required. Enable hardware acceleration and reload.', true)
    throw e
  }
})()
host.append(renderer.domElement)
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(28, 1, 0.01, 100)
const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = true
controls.dampingFactor = 0.13
controls.maxPolarAngle = Math.PI * 0.504
const { sun, hemi } = lights(scene),
  ground = floor(scene, sun, renderer)
const light = { angle: -48, elevation: 48, power: 3.28, sky: 1.52 }
let tree,
  atlas,
  quad,
  recipe = rules(),
  wind = false,
  dirty = true,
  tab = 'shape',
  pending,
  request = 0
const bake = { grid: 5, tile: 192, supersample: 2 },
  undo = [],
  redo = []
let fast = false
const nextPaint = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
const mb = (n) => (n / 1048576).toFixed(2) + ' MiB'
function stats() {
  const entry = (icon, value, name) =>
    `<span>${svg(icon)}<strong>${value.toLocaleString('en-US')}</strong> ${name}</span>`
  $('stats').innerHTML =
    entry('Triangle', quad ? 2 : tree.stats.triangles, 'tris') +
    (quad
      ? entry('Layers2', atlas.views, 'views') + entry('HardDrive', mb(atlas.bytes), '')
      : entry('Leaf', tree.stats.leaves, 'leaves') +
        entry('Boxes', tree.children.filter((c) => c.visible).length, 'draw calls'))
  $('name').textContent = recipe.species
  $('status').textContent = quad ? 'Impostor' : 'Mesh'
  $('mesh').classList.toggle('active', !quad)
  $('bill').classList.toggle('active', !!quad)
  $('wire').disabled = !!quad
  $('wind').disabled = !!quad
}
function meshMode(drop = false) {
  request++
  if ($('toast').textContent.startsWith('Baking')) $('toast').hidden = true
  if (quad) {
    scene.remove(quad)
    quad.dispose()
    quad = null
  }
  if (drop && atlas) {
    atlas.dispose()
    atlas = null
  }
  tree.visible = true
  ground.shadow.visible = true
  renderer.shadowMap.needsUpdate = true
  dirty = true
  stats()
}
async function ensureAtlas() {
  if (atlas) return atlas
  const ticket = ++request
  notify('Baking ' + bake.grid ** 2 + ' views…', true)
  await nextPaint()
  if (ticket !== request) return null
  try {
    atlas = bakeImpostor(renderer, tree, bake)
    $('toast').hidden = true
    return atlas
  } catch (e) {
    notify(e.message)
    return null
  }
}
async function billboard() {
  flush()
  if (quad) return
  const a = await ensureAtlas()
  if (!a || quad) return
  quad = createImpostor(a, { fast, castShadow: true })
  scene.add(quad)
  tree.visible = false
  renderer.shadowMap.needsUpdate = true
  dirty = true
  stats()
}
function resetView() {
  controls.target.copy(frame(tree, camera, host.clientWidth / host.clientHeight))
  controls.minDistance = recipe.height * 0.08
  controls.maxDistance = recipe.height * 32
  controls.update()
  dirty = true
  $('perspective').querySelector('span').textContent = 'Perspective'
}
function relight() {
  sun.intensity = light.power
  hemi.intensity = light.sky
  ground.adjust(tree, light.angle, light.elevation)
  dirty = true
}
function rebuild(fit = false) {
  const oldHeight = tree?.recipe.height
  clearTimeout(pending)
  pending = null
  if (tree) meshMode(true)
  if (tree && !fit && tab === 'shape') tree.rebuildGeometry(recipe)
  else {
    if (tree) {
      scene.remove(tree)
      tree.dispose()
    }
    tree = createTree(recipe)
    scene.add(tree)
  }
  for (const child of tree.children) child.material.wireframe = $('wire').classList.contains('lit')
  relight()
  stats()
  dirty = true
  if (fit || oldHeight !== recipe.height) resetView()
  if (tab === 'mat') previews()
}
function flush() {
  if (pending) rebuild()
}
function history() {
  $('undo').disabled = !undo.length
  $('redo').disabled = !redo.length
}
function record() {
  if (JSON.stringify(undo.at(-1)) !== JSON.stringify(recipe)) undo.push({ ...recipe })
  if (undo.length > 60) undo.shift()
  redo.length = 0
  history()
}
function apply(next, save = true) {
  const clean = rules(next)
  if (save) record()
  recipe = clean
  rebuild(true)
  list()
  inspector()
  history()
}
function step(from, to) {
  if (!from.length) return
  to.push({ ...recipe })
  apply(from.pop(), false)
}
$('undo').onclick = () => step(undo, redo)
$('redo').onclick = () => step(redo, undo)
$('reset').onclick = () => apply({ species: recipe.species })
$('mesh').onclick = () => meshMode()
$('bill').onclick = billboard
$('shuffle').onclick = () => apply({ ...recipe, seed: Math.floor(Math.random() * 1000000) })
$('seed').onchange = (e) => apply({ ...recipe, seed: +e.target.value })
function list() {
  $('seed').value = recipe.seed
  const box = $('trees')
  box.replaceChildren()
  Object.keys(presets).forEach((name, i) => {
    if (!name.toLowerCase().includes($('search').value.toLowerCase().trim())) return
    const btn = document.createElement('button')
    btn.className = 'tree' + (recipe.species === name ? ' selected' : '')
    const url = new URL(`./images/${i}.webp`, import.meta.url).href
    btn.innerHTML = `<img draggable="false" alt="" src="${url}">${name}${svg('Check')}`
    btn.onclick = () => {
      apply({ species: name })
      $('library').classList.remove('open')
    }
    box.append(btn)
  })
  $('count').textContent = box.children.length
  if (!box.children.length) box.textContent = 'No matches'
}
$('search').oninput = list
function section(parent, name, icon) {
  const box = document.createElement('details')
  box.open = true
  box.innerHTML = `<summary>${svg(icon)}${name}${svg('ChevronDown')}</summary>`
  parent.append(box)
  return box
}
function field(parent, title, key, step = 0.01, unit = '', source = recipe, bounds = limits[key]) {
  const box = document.createElement('div')
  box.className = 'field'
  const [min, max] = bounds
  box.innerHTML = `<label class="row">${title}<div><input type="number" min="${min}" max="${max}" step="${step}"><em>${unit}</em></div></label><input aria-label="${title}" type="range" min="${min}" max="${max}" step="${step}">`
  const [num, range] = box.querySelectorAll('input')
  const show = () => {
    num.value = source[key].toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)
    range.value = source[key]
    range.style.setProperty('--pct', (100 * (source[key] - min)) / (max - min) + '%')
  }
  function set(v, done) {
    if (source === recipe) {
      if (done && +v !== recipe[key] && !pending) record()
      recipe[key] = Math.min(max, Math.max(min, Math.round(v / step) * step))
      clearTimeout(pending)
      if (done) rebuild()
      else pending = setTimeout(() => rebuild(), 160)
    } else {
      source[key] = +v
      relight()
    }
    show()
  }
  range.onpointerdown = () => {
    if (source === recipe) record()
  }
  range.onkeydown = (e) => {
    if (!e.repeat && source === recipe) record()
  }
  range.oninput = () => set(range.value, false)
  range.onchange = () => {
    if (source === recipe) flush()
  }
  num.onchange = () => set(num.value, true)
  parent.append(box)
  show()
}
function choice(parent, title, value, values, set) {
  const row = document.createElement('label')
  row.className = 'row field'
  row.textContent = title
  const sel = document.createElement('select')
  for (const [v, name] of values) sel.add(new Option(name, v, false, v === value))
  sel.onchange = () => set(values[sel.selectedIndex][0])
  row.append(sel)
  parent.append(row)
}
function tint(parent, title, key) {
  const label = document.createElement('label')
  label.className = 'row field'
  label.textContent = title
  const color = document.createElement('input')
  color.type = 'color'
  color.value = recipe[key]
  color.onchange = () => {
    record()
    recipe[key] = color.value
    rebuild()
  }
  label.append(color)
  parent.append(label)
}
function previews() {
  for (const container of document.querySelectorAll('.tiles')) {
    const maps = tree.maps[container.dataset.kind]
    container.replaceChildren()
    for (const [k, name] of [
      ['albedo', 'Albedo'],
      ['normal', 'Normal'],
      ['orm', 'ORM'],
    ]) {
      const cell = document.createElement('div')
      cell.append(canvasFrom(maps[k].image, true), name)
      container.append(cell)
    }
  }
}
function inspector() {
  const root = $('panel')
  root.replaceChildren()
  for (const id of ['shape', 'mat', 'imp']) $(id + 'Tab').classList.toggle('active', id === tab)
  if (tab === 'shape') {
    const trunk = section(root, 'Trunk', 'TreeDeciduous')
    field(trunk, 'Height', 'height', 0.1, 'm')
    field(trunk, 'Base radius', 'radius', 0.01, 'm')
    field(trunk, 'Bend', 'bend')
    field(trunk, 'Root flare', 'flare')
    const branch = section(root, 'Branches', 'GitFork')
    field(branch, 'Primary branches', 'branches', 1)
    field(branch, 'Forks per branch', 'forks', 1)
    field(branch, 'Crown start', 'start')
    field(branch, 'Spread', 'spread')
    field(branch, 'Upward growth', 'lift')
    field(branch, 'Twist', 'twist')
    const leaves = section(root, 'Foliage', 'Leaf')
    field(leaves, 'Density', 'density')
    field(leaves, 'Leaf size at 10 m', 'leafSize', 0.01, 'm')
    field(leaves, 'Droop', 'droop')
  } else if (tab === 'mat') {
    const wood = section(root, 'Bark', 'TreePine')
    wood.insertAdjacentHTML('beforeend', '<div class="tiles" data-kind="bark"></div>')
    tint(wood, 'Base colour', 'bark')
    field(wood, 'Bark relief', 'ridges')
    field(wood, 'Roughness', 'roughness')
    const foliage = section(root, 'Foliage', 'Leaf')
    foliage.insertAdjacentHTML('beforeend', '<div class="tiles" data-kind="leaf"></div>')
    tint(foliage, 'Leaf colour', 'leaf')
    tint(foliage, 'New growth', 'tips')
    field(foliage, 'Vein strength', 'veins')
    field(foliage, 'Colour variation', 'variation')
    const textures = section(root, 'Textures', 'Images')
    choice(
      textures,
      'Resolution',
      recipe.resolution,
      [128, 256, 512, 1024].map((v) => [v, v + ' × ' + v]),
      (v) => {
        record()
        recipe.resolution = v
        rebuild()
      },
    )
    previews()
  } else {
    const box = section(root, 'Atlas settings', 'Layers2')
    const set = (k, v) => {
      bake[k] = v
      meshMode(true)
      inspector()
    }
    choice(
      box,
      'View grid',
      bake.grid,
      [3, 5, 7, 9, 11].map((n) => [n, n + ' × ' + n]),
      (v) => set('grid', v),
    )
    choice(
      box,
      'Tile size',
      bake.tile,
      [64, 96, 128, 192, 256, 384, 512].map((n) => [n, n + ' px']),
      (v) => set('tile', v),
    )
    choice(
      box,
      'Supersampling',
      bake.supersample,
      [
        [1, 'Off'],
        [2, '2 × 2'],
      ],
      (v) => set('supersample', v),
    )
    choice(
      box,
      'Sampling',
      fast,
      [
        [false, 'Depth blend'],
        [true, 'Nearest'],
      ],
      (v) => {
        fast = v
        const active = !!quad
        meshMode()
        if (active) billboard()
      },
    )
    const summary = section(root, 'Estimated cost', 'HardDrive')
    const { size, bytes, views } = atlasInfo(bake)
    const over = bytes > 128 * 1048576 || size > renderer.capabilities.maxTextureSize
    summary.insertAdjacentHTML(
      'beforeend',
      `
  <div class="metric">Baked views <span>${views}</span></div>
  <div class="metric">Atlas size <span>${size} × ${size}</span></div>
  <div class="metric">Texture memory <span>${mb(bytes)}</span></div>
  <div class="metric">Triangles per tree <span>2</span></div>
  <p>${over ? 'Reduce the tile size or grid to stay within the 128 MiB or GPU texture limit.' : 'Two shared RGBA8 textures hold colour, coverage, normal, roughness and depth. Memory excludes temporary bake targets.'}</p>
  <button class="primary" id="bake" ${over ? 'disabled' : ''}>${svg('Layers2')} Bake &amp; preview</button>`,
    )
    $('bake').onclick = () => {
      meshMode(true)
      billboard()
    }
  }
}
for (const id of ['shape', 'mat', 'imp'])
  $(id + 'Tab').onclick = () => {
    flush()
    tab = id
    inspector()
    $('panel').scrollTop = 0
  }
for (const [key, title, unit, min, max, step] of [
  ['angle', 'Sun direction', '°', -180, 180, 1],
  ['elevation', 'Elevation', '°', 5, 90, 1],
  ['power', 'Intensity', '', 0, 7, 0.1],
  ['sky', 'Sky light', '', 0, 4, 0.1],
])
  field($('lightPanel'), title, key, step, unit, light, [min, max])
function toggle(id, fn) {
  $(id).onclick = () => {
    fn($(id).classList.toggle('lit'))
    dirty = true
  }
}
toggle('wind', (on) => {
  wind = on
  if (!on) tree.updateWind(0, 0)
})
toggle('spin', (on) => (controls.autoRotate = on))
toggle('grid', (on) => (ground.grid.visible = on))
toggle('wire', (on) => {
  for (const child of tree.children) child.material.wireframe = on
})
$('frame').onclick = resetView
$('full').onclick = () => {
  main.classList.toggle('clean')
  requestAnimationFrame(resetView)
}
for (const [id, menu] of [
  ['export', 'exportMenu'],
  ['perspective', 'viewMenu'],
  ['light', 'lightPanel'],
  ['showTrees', 'library'],
  ['showControls', 'inspector'],
]) {
  const btn = $(id),
    target = $(menu),
    side = target.matches('aside')
  const close = () => {
    if (side) target.classList.remove('open')
    else target.hidden = true
  }
  btn.onclick = () => {
    if (side) target.classList.toggle('open')
    else target.hidden = !target.hidden
  }
  document.addEventListener('pointerdown', (e) => {
    if (!target.contains(e.target) && !btn.contains(e.target)) close()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close()
  })
}
for (const [name, dir] of [
  ['Perspective'],
  ['Front', [0, 0, 1]],
  ['Right', [1, 0, 0]],
  ['Above', [0, 1, 0.001]],
]) {
  const btn = document.createElement('button')
  btn.textContent = name
  btn.onclick = () => {
    resetView()
    $('viewMenu').hidden = true
    if (dir) {
      camera.position
        .copy(controls.target)
        .addScaledVector(new T.Vector3(...dir), controls.getDistance())
      controls.update()
      $('perspective').querySelector('span').textContent = name
    }
  }
  $('viewMenu').append(btn)
}
const filename = () => recipe.species.toLowerCase().replaceAll(' ', '-') + '-' + recipe.seed
$('save').onclick = () => download(JSON.stringify(recipe, null, 2), filename() + '.json')
$('open').onclick = () => $('file').click()
$('file').onchange = async (e) => {
  try {
    const json = JSON.parse(await e.target.files[0].text())
    if (!Object.hasOwn(presets, json.species)) throw Error()
    apply(json)
  } catch {
    notify('Invalid tree recipe')
  } finally {
    e.target.value = ''
  }
}
for (const action of ['glb', 'atlas', 'maps', 'snap'])
  $(action).onclick = async () => {
    $('exportMenu').hidden = true
    flush()
    try {
      const name = filename()
      if (action === 'atlas') {
        const a = await ensureAtlas()
        if (!a) return
        download(await atlasFiles(renderer, a, recipe), name + '-atlas.zip')
      } else if (action === 'glb') download(await glb(tree), name + '.glb')
      else if (action === 'maps') download(await textures(tree), name + '-maps.zip')
      else {
        renderer.render(scene, camera)
        download(await png(renderer.domElement), name + '.png')
      }
    } catch (error) {
      notify('Export failed. ' + error.message)
    }
  }
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input,select')) return
  if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) resetView()
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    $(e.shiftKey ? 'redo' : 'undo').click()
  }
  if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault()
    $('full').click()
  }
})
function resize() {
  const w = host.clientWidth,
    h = host.clientHeight
  if (!w || !h) return
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  dirty = true
}
new ResizeObserver(resize).observe(host)
controls.addEventListener('change', () => (dirty = true))
controls.addEventListener(
  'start',
  () => ($('perspective').querySelector('span').textContent = 'Perspective'),
)
resize()
rebuild(true)
list()
inspector()
history()
function render(t) {
  controls.update()
  if (wind && !quad) {
    tree.updateWind(t * 0.001, 0.78)
    dirty = true
  }
  if (dirty) {
    renderer.render(scene, camera)
    $('gizmo').innerHTML = axes(camera)
    dirty = false
  }
  requestAnimationFrame(render)
}
render(0)
