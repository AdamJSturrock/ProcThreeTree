import { section, slider, choice } from './controls.js'
import { impostorDefaults, impostorLimits, ringView, multiRow } from '../src/impostor-settings.js'
import { atlasInfo } from '../src/impostor.js'
import { svg } from './icons.js'

export const systemNames = [
  ['depth', 'Depth blend · hemi'],
  ['sphere', 'Full sphere · octa'],
  ['latitude', 'Latitude rows'],
  ['nearest', 'Nearest view'],
  ['ringBlend', '360° ring · blend'],
  ['ring', '360° ring'],
  ['billboard', 'Single billboard'],
  ['none', 'Mesh only'],
]
const methods = {
  depth: 'Above-ground views with extra detail around the canopy.',
  sphere: 'Captures both hemispheres. Use at least 5 × 5 for views from below.',
  latitude: 'Even pitch steps from bottom to top. The first and last rows share pole directions.',
  nearest: 'One hemisphere frame per pixel. Useful for distant, dense scenes.',
  ringBlend: 'Blends adjacent angles around one elevation, including the wrap at 360°.',
  ring: 'One angle at a time. Keep the camera near the capture elevation.',
  billboard: 'One camera-facing image with relightable normals. Best for small distant silhouettes.',
}
const presets = [
  ['balanced', 'Balanced', { system: 'depth' }],
  ['mobile', 'Mobile', { system: 'nearest', grid: 3, tile: 96, supersample: 1, parallax: 'none' }],
  [
    'forest',
    'Dense foliage',
    {
      system: 'depth',
      grid: 7,
      tile: 192,
      blend: 'adaptive',
      captureCutoff: 0.35,
      cutoff: 0.32,
      alphaMode: 'dither',
      softness: 0.2,
      backlight: 0.18,
    },
  ],
  [
    'orbit',
    'Full orbit',
    { system: 'sphere', grid: 9, tile: 256, blend: 'bilinear', parallax: 'iterative', iterations: 3 },
  ],
  ['walk', 'Ground camera', { system: 'ringBlend', grid: 5, tile: 256, pivot: 'trunk', pitch: 5 }],
  [
    'studio',
    'High detail',
    {
      system: 'depth',
      grid: 9,
      tile: 384,
      supersample: 3,
      padding: 4,
      blend: 'bilinear',
      parallax: 'iterative',
      iterations: 4,
      viewsPerFrame: 1,
    },
  ],
].map(([id, title, values]) => [id, title, { ...impostorDefaults, ...values }])
const tabs = [
  ['capture', 'Capture'],
  ['blend', 'Blend'],
  ['light', 'Surface'],
  ['output', 'Output'],
]
const diagnosticOptions = [
  ['lit', 'Lit preview'],
  ['albedo', 'Albedo'],
  ['coverage', 'Coverage'],
  ['normal', 'Object normal'],
  ['depth', 'Depth'],
  ['roughness', 'Roughness'],
  ['weights', 'Frame weights'],
]
const needsBake = new Set([
  'grid',
  'tile',
  'supersample',
  'padding',
  'pivot',
  'yaw',
  'pitch',
  'captureCutoff',
  'normalStrength',
  'occlusion',
])
const note = (container, text) => {
  const el = document.createElement('p')
  el.textContent = text
  container.append(el)
}
const mb = (n) => (n / 1048576).toFixed(1) + ' MiB'
let open = false,
  tab = 'capture'
export function impostorPanel(
  root,
  {
    bake,
    system,
    debug,
    record,
    change,
    setPreset,
    setDebug,
    refresh,
    preview,
    inspect,
    maxTextureSize,
  },
) {
  const base = section(root, 'Atlas settings', 'Layers2')
  base.classList.add('atlasOptions')
  const findPreset = () =>
    presets.find(([, , values]) =>
      Object.entries(values).every(([key, value]) => (key === 'system' ? system : bake[key]) === value),
    )?.[0] ?? ''
  choice(base, 'Impostor preset', findPreset(), [['', 'Custom'], ...presets], (key) => {
    if (key) setPreset(presets.find(([id]) => id === key)[2])
    else preset.value = findPreset()
  })
  const preset = base.querySelector('select')
  preset.options[0].disabled = true
  const set = (key, value) => {
    record()
    change(key, value, needsBake.has(key), true)
    refresh()
  }
  const numbers = (box, label, key, values, format) =>
    choice(
      box,
      label,
      bake[key],
      values.map((v) => [v, format(v)]),
      (v) => set(key, v),
    )
  if (system !== 'billboard')
    numbers(
      base,
      'View grid',
      'grid',
      Array.from({ length: 11 }, (_, i) => i + 3),
      (n) => n + ' × ' + n,
    )
  numbers(base, 'Tile size', 'tile', [32, 64, 96, 128, 192, 256, 384, 512, 768, 1024], (n) => n + ' px')
  numbers(base, 'Supersampling', 'supersample', [1, 2, 3, 4], (n) => (n === 1 ? 'Off' : n + ' × ' + n))
  note(base, methods[system])

  const box = section(root, 'Advanced impostors', 'SlidersHorizontal')
  box.id = 'advancedImpostors'
  box.className = 'atlasOptions'
  box.open = open
  box.ontoggle = () => {
    if (box.isConnected) open = box.open
  }
  const nav = document.createElement('div')
  nav.className = 'atlasModes'
  nav.setAttribute('role', 'group')
  nav.setAttribute('aria-label', 'Advanced impostor controls')
  const fields = document.createElement('div')
  box.append(nav, fields)
  function pick(label, key, values) {
    choice(fields, label, bake[key], values, (v) => set(key, v))
  }
  function range(label, key, unit = '') {
    const [lo, hi, step] = impostorLimits[key]
    slider(
      fields,
      label,
      key,
      step,
      unit,
      bake,
      [lo, hi],
      (v, done) => {
        if (done) record()
        change(key, v, needsBake.has(key), done)
        preset.value = findPreset()
      },
      record,
      () => change(key, bake[key], needsBake.has(key), true),
    )
  }
  function show() {
    for (const button of nav.children)
      button.setAttribute('aria-pressed', String(button.dataset.atlasTab === tab))
    fields.replaceChildren()
    if (tab === 'capture') {
      note(
        fields,
        'Impostor previews refresh automatically. The current view stays visible while new tiles bake.',
      )
      pick('Capture centre', 'pivot', [
        ['bounds', 'Bounds centre'],
        ['trunk', 'Trunk / origin'],
      ])
      range('Tile padding', 'padding', 'px')
      range('Azimuth offset', 'yaw', '°')
      if (ringView(system) || system === 'billboard') range('Elevation', 'pitch', '°')
      range('Leaf alpha cutoff', 'captureCutoff')
      range('Normal strength', 'normalStrength', '×')
      range('Baked occlusion', 'occlusion')
      range('Views per frame', 'viewsPerFrame')
      note(
        fields,
        'Padding keeps neighbouring tiles separate. A lower batch size keeps the editor responsive during a bake.',
      )
    } else if (tab === 'blend') {
      if (multiRow(system))
        pick('Frame blending', 'blend', [
          ['nearest', 'Nearest'],
          ['triangle', '3 frames'],
          ['bilinear', '4 frames'],
          ['adaptive', 'Adaptive · 1–3'],
        ])
      if (system === 'ringBlend' || (multiRow(system) && bake.blend !== 'nearest')) {
        pick('Parallax', 'parallax', [
          ['none', 'Off'],
          ['single', 'Single step'],
          ['iterative', 'Iterative'],
        ])
        if (bake.parallax === 'iterative') range('Ray steps', 'iterations')
        if (bake.parallax !== 'none') range('Parallax strength', 'parallaxScale', '×')
      }
      if (system !== 'billboard')
        pick('Depth writing', 'depthMode', [
          ['surface', 'Reconstructed'],
          ['plane', 'Flat plane'],
        ])
      pick('Alpha edges', 'alphaMode', [
        ['cutout', 'Cutout'],
        ['dither', 'Ordered dither'],
      ])
      range('Coverage cutoff', 'cutoff')
      if (bake.alphaMode === 'dither') range('Dither width', 'softness')
      note(
        fields,
        'Adjust a baked preview live. Lower the cutoff to retain fine branches. Iterative parallax costs extra texture reads.',
      )
    } else if (tab === 'light') {
      range('Brightness', 'brightness', '×')
      range('Saturation', 'saturation', '×')
      range('Back lighting', 'backlight')
      range('Specular', 'specular', '×')
      range('Roughness bias', 'roughnessBias')
      note(
        fields,
        'Lighting adjustments apply to the reconstructed surface. Back lighting also affects trunks and other solid parts.',
      )
    } else {
      pick('Export maps', 'channels', [
        ['packed', 'Packed RGBA'],
        ['separate', 'Packed + PNGs'],
      ])
      note(
        fields,
        'Atlas ZIPs always include both raw buffers and their metadata. Optional PNGs separate albedo, coverage, object normals, depth and roughness.',
      )
      note(
        fields,
        'The diagnostic view is for inspection only. Exports use the material and blend settings.',
      )
    }
  }
  for (const [id, title] of tabs) {
    const button = document.createElement('button')
    button.textContent = title
    button.dataset.atlasTab = id
    button.onclick = () => {
      tab = id
      show()
    }
    nav.append(button)
  }
  show()
  choice(box, 'Diagnostic', debug, diagnosticOptions, (value) => {
    debug = value
    setDebug(value)
  })
  const reset = document.createElement('button')
  reset.className = 'atlasReset'
  reset.textContent = 'Reset advanced settings'
  reset.onclick = () =>
    setPreset({
      ...impostorDefaults,
      system,
      grid: bake.grid,
      tile: bake.tile,
      supersample: bake.supersample,
    })
  box.append(reset)
  const summary = section(root, 'Estimated cost', 'HardDrive')
  const { size, bytes, views, peakBytes } = atlasInfo({ ...bake, system })
  const over =
    bytes > 128 * 1048576 ||
    peakBytes > 256 * 1048576 ||
    Math.max(size, bake.tile * bake.supersample) > maxTextureSize
  const taps =
    system === 'ringBlend'
      ? 2
      : multiRow(system)
        ? { nearest: 1, triangle: 3, adaptive: 3, bilinear: 4 }[bake.blend]
        : 1
  const passes =
    taps === 1 || bake.parallax === 'none' ? 1 : bake.parallax === 'single' ? 2 : 1 + bake.iterations
  for (const [label, value] of [
    ['Baked views', views],
    ['Atlas size', size + ' × ' + size],
    ['Texture memory', mb(bytes)],
    ['Peak bake estimate', mb(peakBytes)],
    ['Max. texture reads / pixel', 2 * taps * passes],
    ['Triangles per model', 2],
  ])
    summary.insertAdjacentHTML(
      'beforeend',
      '<div class="metric">' + label + ' <span>' + value + '</span></div>',
    )
  note(
    summary,
    over
      ? 'Reduce the grid, tile size or supersampling. Limits are 128 MiB for the atlas, 256 MiB during baking and ' +
          maxTextureSize +
          ' px per texture.'
      : 'Includes two RGBA textures. The peak estimate also includes the temporary colour, surface and depth buffers.',
  )
  const button = document.createElement('button')
  button.className = 'primary'
  button.id = 'bake'
  button.disabled = over
  button.innerHTML = svg('Layers2') + ' Bake &amp; preview'
  button.onclick = preview
  const inspectButton = document.createElement('button')
  inspectButton.id = 'inspectAtlas'
  inspectButton.className = 'atlasReset'
  inspectButton.textContent = 'Inspect atlas tiles'
  inspectButton.disabled = over
  inspectButton.onclick = inspect
  summary.append(button, inspectButton)
}
