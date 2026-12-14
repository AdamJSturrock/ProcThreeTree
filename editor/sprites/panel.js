import { Vector3, MathUtils } from 'three'
import { isRigid } from '../../src/nature/catalog.js'
import { svg } from '../icons.js'
import { syncPicker } from '../picker.js'
import { effectRows } from '../effect-controls.js'
import { targets } from './engines.js'
import { spriteLayout, fitSprite } from './layout.js'
import { spriteCapture } from './capture.js'
import { frameImage, saveSheet, mapBudgetError } from './sheet.js'
import './panel.css'

const option = (value, text) => '<option value="' + value + '">' + text + '</option>'
const sizes = [16, 32, 48, 64, 96, 128, 144, 192, 240, 256, 288, 384, 512, 768, 1024, 2048]
function controls() {
  const dialog = document.createElement('dialog')
  dialog.id = 'spriteDialog'
  dialog.setAttribute('aria-labelledby', 'spriteTitle')
  dialog.innerHTML = `
    <div><h2 id="spriteTitle">${svg('Images')} Sprite export</h2>
      <button id="spClose" aria-label="Close sprite export">${svg('X')}</button></div>
    <div class="spLayout">
      <div class="spLeft">
        <div class="spView" id="spView">
          <canvas id="spCanvas" aria-label="Sprite preview"></canvas>
          <div class="spBackdrop" role="group" aria-label="Preview background">
            <button aria-label="Transparent background" data-bg="check"></button>
            <button aria-label="Light background" data-bg="light"></button>
            <button aria-label="Dark background" data-bg="dark"></button>
          </div>
        </div>
        <div class="spInfo"><strong id="spSpecies"></strong><span id="spScale"></span></div>
        <div id="spPlayer">
          <button id="spPlay"></button>
          <input type="range" min="0" value="0" id="spSeek" aria-label="Preview frame">
          <span id="spFrame"></span>
          <button id="spSheet" aria-pressed="false" title="Preview the complete sheet">${svg('LayoutGrid')} Sheet</button>
        </div>
      </div>
      <fieldset id="spSettings">
        <label class="spTarget">Export for<select id="spTarget">${Object.entries(targets)
          .map(([id, [label]]) => option(id, label))
          .join('')}</select></label>
        <div id="spHint"></div>
        <div id="spMode" role="group" aria-label="Sprite mode">
          <button data-mode="sprite">Single</button><button data-mode="loop">Animation</button><button data-mode="views">Directions</button>
        </div>
        <div class="spFields">
          <label>Frame size<select id="spSize"></select></label>
          <label>Resize filter<select id="spFilter" title="Area averages coverage. Nearest selects one sample. Bilinear softens edges. Bicubic and Lanczos preserve finer detail."><option value="area">Area</option><option value="nearest">Nearest</option><option value="bilinear">Bilinear</option><option value="bicubic">Bicubic</option><option value="lanczos">Lanczos 3</option></select></label>
        </div>
        <div class="spFields" id="spCustom" hidden>
          <label>Width (px)<input type="number" id="spWidth" min="16" max="2048" value="256"></label>
          <label>Height (px)<input type="number" id="spHeight" min="16" max="2048" value="384"></label>
        </div>
        <div class="spFields">
          <label>Style<select id="spStyle"><option value="lit">Studio</option><option value="pixel">Pixel art</option><option value="cel">Cel shading</option><option value="ink">Ink print</option></select></label>
          <label id="spBlock">Pixel size<select id="spStep"></select></label>
        </div>
        <div id="spPixel" hidden>
          <div class="spFields">
            <label>Palette<select id="spPalette"><option value="auto">Adaptive</option><option value="grove">Woodland</option><option value="dusk">Dusk</option><option value="frost">Frost</option></select></label>
            <label id="spLevels">Colours<select id="spColours">${[4, 8, 12, 16, 24, 32, 48, 64].map((n) => option(n, n)).join('')}</select></label>
            <label>Dither (%)<input type="number" id="spDither" value="28" min="0" max="100"></label>
          </div>
          <div class="spPaletteLine"><div id="spSwatches"></div><label class="spCheck"><input type="checkbox" id="spOutline"> Outline</label></div>
        </div>
        <div class="spFields" id="spGrid">
          <label>Frames<input type="number" min="2" max="64" id="spCount" value="16"></label>
          <label>Columns<select id="spColumns"></select></label>
          <label id="spRate">FPS<input type="number" min="1" max="60" id="spFps" value="12"></label>
        </div>
        <div class="spFields">
          <label>Yaw (°)<input id="spYaw" type="number" min="-360" max="360"></label>
          <label>Tilt (°)<input id="spTilt" type="number" min="-90" max="90"></label>
          <label>Padding (%)<input type="number" min="0" max="30" id="spPad" value="5"></label>
        </div>
        <div class="spEffects">
          <label class="spWind" for="spWind">${svg('Wind')} Wind</label>
          <input type="range" id="spWind" min="0" max="200"><output for="spWind"></output>
          ${effectRows
            .map(
              ([label, names], i) => `
          <select aria-label="${label}" id="spFx${i}">${option(-1, label + ' off') + names.map((n, j) => option(j, n)).join('')}</select>
          <input type="range" min="1" max="100" aria-label="${label} amount" id="spAmount${i}"><output for="spAmount${i}"></output>`,
            )
            .join('')}
        </div>
        <label class="spCheck"><input type="checkbox" id="spParticles" checked> Include particles</label>
        <label class="spCheck" title="Albedo, view normals, front and back depth, and surface masks"><input type="checkbox" id="spMaps"> Include lighting maps in ZIP</label>
      </fieldset>
    </div>
    <div class="spFooter">
      <div role="status" id="spStatus"></div>
      <button id="spPng">Save PNG</button>
      <button id="spZip" class="primary">${svg('Download')} Export ZIP</button>
      <button id="spStop" hidden>Cancel export</button>
    </div>`
  document.body.append(dialog)
  return dialog
}

export function spritePanel(renderer, scene, notify) {
  const dialog = controls()
  const el = (id) => dialog.querySelector('#sp' + id)
  const canvas = el('Canvas'),
    ctx = canvas.getContext('2d')
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  let tree,
    filename,
    studio,
    baker,
    mode,
    job,
    controller,
    playing,
    step,
    timer,
    hasWind,
    previous,
    manualSize
  const cache = new Map()
  let sheet = false
  function background(bg) {
    el('View').dataset.bg = bg
    for (const b of dialog.querySelectorAll('button[data-bg]'))
      b.setAttribute('aria-pressed', b.dataset.bg === bg)
  }
  for (const b of dialog.querySelectorAll('button[data-bg]')) b.onclick = () => background(b.dataset.bg)
  background('check')
  function range(input) {
    const percent = ((+input.value - input.min) / (+input.max - input.min)) * 100
    input.style.setProperty('--pct', percent + '%')
  }
  function buttons() {
    el('Png').hidden = el('Zip').hidden = !!controller
    el('Stop').hidden = !controller
    el('Player').hidden = !job || mode === 'sprite' || !!controller
    el('Settings').inert = !!controller
    el('Close').disabled = !!controller
    el('Png').disabled = !job
    el('Zip').disabled = !job || (el('Maps').checked && !!mapBudgetError(job.layout))
  }
  function status(message, error = false) {
    el('Status').textContent = message
    el('Status').classList.toggle('spError', error)
  }
  function stats() {
    if (el('Maps').checked && mapBudgetError(job.layout)) return status(mapBudgetError(job.layout), true)
    const { width, height, rows, columns } = job.layout
    status(
      width +
        ' × ' +
        height +
        ' px  ·  ' +
        (columns * rows === 1 ? 'Single sprite' : columns + ' × ' + rows + ' cells'),
    )
  }
  function pause() {
    clearTimeout(timer)
    playing = false
    el('Play').innerHTML = svg('Play')
    el('Play').setAttribute('aria-label', 'Play preview')
  }
  function fail(error) {
    pause()
    job = null
    buttons()
    status(error.message, true)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    el('Scale').textContent = ''
  }
  function show(index = 0) {
    if (!job || controller) return
    const { capture, options, layout, fit } = job
    const i = sheet ? index : layout.playback[step]
    const { frameWidth: w, frameHeight: h } = options
    try {
      if (!cache.has(i)) {
        const result = capture(options, layout, fit, layout.frames[i])
        if (options.swatches && !cache.size) {
          el('Swatches').replaceChildren(
            ...options.swatches.map((rgb) => {
              const chip = document.createElement('i')
              chip.title = '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('')
              chip.style.background = chip.title
              return chip
            }),
          )
        }
        cache.set(i, frameImage(result.colour, w, h))
      }
      const width = sheet ? layout.width : w,
        height = sheet ? layout.height : h
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        canvas.style.setProperty('--ratio', width / height)
      }
      el('Sheet').setAttribute('aria-pressed', sheet)
      el('Seek').disabled = sheet
      if (sheet) {
        if (!i) ctx.clearRect(0, 0, width, height)
        const f = layout.frames[i]
        for (let row = 0; row < (options.target === 'rpg' ? 4 : 1); row++)
          ctx.putImageData(cache.get(i), f.x, f.y + h * row)
        el('Frame').textContent = layout.columns + ' × ' + layout.rows
        if (i + 1 < layout.frames.length) timer = setTimeout(() => show(i + 1), 0)
        return
      }
      ctx.putImageData(cache.get(i), 0, 0)
      el('Seek').max = layout.playback.length - 1
      el('Seek').value = step
      if (layout.playback.length > 1) range(el('Seek'))
      el('Frame').textContent = step + 1 + ' / ' + layout.playback.length
      if (playing)
        timer = setTimeout(
          () => {
            step = (step + 1) % layout.playback.length
            show()
          },
          1000 / (mode === 'views' ? 4 : options.fps),
        )
    } catch (e) {
      fail(e)
    }
  }
  function play() {
    clearTimeout(timer)
    sheet = false
    playing = true
    el('Play').innerHTML = svg('Pause')
    el('Play').setAttribute('aria-label', 'Pause preview')
    show()
  }
  el('Play').onclick = () => (playing ? pause() : play())
  el('Sheet').onclick = () => {
    pause()
    sheet = !sheet
    show()
  }
  el('Seek').oninput = () => {
    pause()
    step = +el('Seek').value
    show()
  }
  function update() {
    el('Settings').querySelectorAll('select').forEach(syncPicker)
    const resume = playing
    pause()
    job = null
    buttons()
    cache.clear()
    const target = el('Target').value
    const event = target === 'rpg'
    const count = event ? 3 : mode === 'sprite' ? 1 : +el('Count').value
    const custom = el('Size').value === 'custom'
    el('Custom').hidden = !custom
    const w = custom ? +el('Width').value : +el('Size').value
    const h = custom ? +el('Height').value : +el('Size').value
    const pixel = el('Style').value === 'pixel'
    el('Pixel').hidden = el('Block').hidden = !pixel
    el('Levels').hidden = el('Palette').value !== 'auto'
    const scales = [1, 2, 4, 8, 16].filter((n) => w % n === 0 && h % n === 0 && Math.min(w, h) / n >= 16)
    const current = +el('Step').value
    el('Step').innerHTML = scales.map((n) => option(n, n + ' × ' + n + ' px')).join('')
    if (scales.includes(current)) el('Step').value = current
    const pixelStep = pixel ? +el('Step').value || 1 : 1
    const options = {
      target,
      mode,
      count,
      frameWidth: w,
      frameHeight: h,
      style: el('Style').value,
      filter: el('Filter').value,
      pixelStep,
      ...(pixel
        ? {
            palette: el('Palette').value,
            colours: el('Palette').value === 'auto' ? +el('Colours').value : 16,
            dither: +el('Dither').value,
            outline: el('Outline').checked,
          }
        : {}),
      fps: event ? 4 : mode === 'loop' ? +el('Fps').value : 1,
      columns: event || target === 'gamemaker' ? count : +el('Columns').value,
      azimuth: +el('Yaw').value,
      elevation: +el('Tilt').value,
      padding: +el('Pad').value,
      wind: { ...studio.windSettings, strength: +el('Wind').value / 100 },
      particles: el('Particles').checked,
      effects: effectRows.map(([, names], i) => {
        const choice = +el('Fx' + i).value
        el('Amount' + i).disabled = choice === -1
        return names.map((_, j) => (j === choice ? +el('Amount' + i).value / 100 : 0))
      }),
    }
    for (const input of el('Settings').querySelectorAll('input[type="range"]')) {
      range(input)
      input.nextElementSibling.value = input.disabled ? 'Off' : input.value + '%'
    }
    canvas.style.imageRendering = options.style === 'pixel' ? 'pixelated' : 'auto'
    try {
      if (count < 2 && mode !== 'sprite') throw RangeError('Choose 2 to 64 frames.')
      if (['Yaw', 'Tilt', 'Pad'].some((id) => !el(id).value || !el(id).validity.valid))
        throw RangeError('Check the camera angles and padding.')
      if (custom && (!el('Width').validity.valid || !el('Height').validity.valid || !w || !h))
        throw RangeError('Choose a whole number from 16 to 2048 px per side.')
      if (pixel && (!el('Dither').validity.valid || !el('Dither').value))
        throw RangeError('Dither must be between 0 and 100%.')
      const layout = spriteLayout(options)
      const fit = fitSprite(tree, options)
      // Reuse the exact preview samples when the user exports colour only.
      const capture = (options, layout, fit, frame, maps) => {
        const image = cache.get(frame.index)
        if (!maps && image) return { colour: new Uint8Array(image.data.buffer) }
        return baker.capture(options, layout, fit, frame, maps)
      }
      job = { tree, filename, capture, options, layout, fit }
      el('Scale').textContent = pixel
        ? w / pixelStep + ' × ' + h / pixelStep + ' grid'
        : 'Root ' + fit.pivot.x + ', ' + fit.pivot.y + ' px'
      step = 0
      stats()
      buttons()
      if (resume && mode !== 'sprite') play()
      else show()
    } catch (e) {
      fail(e)
    }
  }
  function columns() {
    const count = Math.min(64, Math.max(1, +el('Count').value))
    const prev = +el('Columns').value
    el('Columns').innerHTML =
      option(0, 'Auto') +
      Array.from({ length: count }, (_, i) =>
        option(i + 1, i === 0 ? 'Vertical' : i + 1 === count ? 'Strip' : i + 1),
      ).join('')
    if (prev <= count) el('Columns').value = prev
  }
  function sizeList(value) {
    const event = el('Target').value === 'rpg'
    el('Size').innerHTML =
      sizes
        .filter((n) => !event || n % 48 === 0)
        .map((n) => option(n, n + ' × ' + n))
        .join('') + option('custom', 'Custom…')
    el('Size').value = value
  }
  function setMode(next) {
    const target = el('Target').value
    const event = target === 'rpg'
    mode = event ? 'loop' : next
    el('Hint').textContent = targets[target][1]
    el('Mode').hidden = event
    for (const button of el('Mode').children)
      button.setAttribute('aria-pressed', button.dataset.mode === mode)
    el('Grid').hidden = event || mode === 'sprite'
    el('Columns').closest('label').hidden = target === 'gamemaker'
    el('Rate').hidden = mode !== 'loop'
    if (!hasWind && !el('Wind').disabled) el('Wind').value = mode === 'loop' ? 78 : 0
    if (!manualSize && !event) el('Size').value = mode === 'sprite' ? 1024 : 256
    columns()
    sheet = false
    playing = motion && mode !== 'sprite'
    update()
  }
  for (const button of el('Mode').children) button.onclick = () => setMode(button.dataset.mode)
  el('Settings').oninput = ({ target }) => {
    if (target === el('Target')) {
      if (target.value === 'rpg') {
        previous = { mode, size: el('Size').value }
        sizeList(144)
      } else if (previous) {
        sizeList(previous.size)
        mode = previous.mode
        previous = null
      }
      return setMode(mode)
    }
    if (target === el('Maps')) {
      buttons()
      if (job) stats()
      return
    }
    if (target === el('Size') && el('Target').value !== 'rpg') manualSize = true
    if (target === el('Style') && target.value === 'pixel') {
      const size = +el('Size').value
      el('Step').value = size >= 1024 ? 8 : size >= 512 ? 4 : size >= 192 ? 2 : 1
    }
    if (target === el('Wind')) hasWind = true
    if (target === el('Count')) columns()
    update()
  }
  async function save(pack) {
    if (!job || controller) return
    pause()
    controller = new AbortController()
    buttons()
    try {
      await saveSheet(job, pack, pack && el('Maps').checked, controller.signal, status)
      stats()
    } catch (error) {
      if (controller.signal.aborted) stats()
      else status(error.message, true)
    } finally {
      controller = null
      buttons()
      if (sheet) show()
    }
  }
  el('Png').onclick = () => save(false)
  el('Zip').onclick = () => save(true)
  el('Stop').onclick = () => controller?.abort()
  el('Close').onclick = () => dialog.close()
  dialog.oncancel = (e) => {
    if (controller) {
      e.preventDefault()
      controller.abort()
    }
  }
  dialog.onclose = () => {
    pause()
    cache.clear()
    canvas.width = canvas.height = 0
    baker?.dispose()
    baker = tree = studio = job = previous = null
  }
  return (source, name, state) => {
    try {
      tree = source
      filename = name
      studio = state
      baker = spriteCapture(renderer, scene, tree)
      el('Species').textContent = tree.name
      el('Target').value = 'generic'
      el('Wind').disabled = isRigid(tree.recipe)
      hasWind = state.wind
      el('Wind').value =
        state.wind && !el('Wind').disabled ? Math.round(state.windSettings.strength * 100) : 0
      state.effects.forEach((v, i) => {
        el('Fx' + i).value = v.findIndex(Boolean)
        el('Amount' + i).value = Math.round(Math.max(...v) * 100) || [88, 78, 76][i]
      })
      const axis = new Vector3(0, 0, 1).applyQuaternion(state.camera.quaternion)
      el('Yaw').value = Math.round(MathUtils.radToDeg(Math.atan2(axis.x, axis.z)))
      el('Tilt').value = Math.round(MathUtils.radToDeg(Math.asin(MathUtils.clamp(axis.y, -1, 1))))
      el('Count').value = 16
      el('Fps').value = 12
      el('Columns').value = 0
      manualSize = false
      el('Style').value = 'lit'
      el('Filter').value = 'area'
      el('Palette').value = 'auto'
      el('Colours').value = 16
      el('Dither').value = 28
      el('Outline').checked = false
      el('Width').value = 256
      el('Height').value = 384
      el('Pad').value = 5
      el('Maps').checked = false
      el('Particles').checked = true
      sizeList(1024)
      dialog.showModal()
      dialog.scrollTop = el('Settings').scrollTop = 0
      setMode('sprite')
    } catch (e) {
      if (dialog.open) dialog.close()
      else baker?.dispose()
      notify('Sprite preview failed. ' + e.message)
    }
  }
}
