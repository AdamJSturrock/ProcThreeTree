import { captureDirection } from '../src/impostor.js'
import { mapNames, unpackAtlasMap } from './atlas-maps.js'
import { canvasFrom, png, download } from './export.js'

// Read back only the requested frame while scrubbing. No extra GPU targets.
export function inspectAtlas(renderer, atlas, filename) {
  const { grid, tile, size, views, target, system, settings } = atlas
  const $ = (id) => document.getElementById(id)
  const zoom = $('zoom')
  if (zoom.open) return
  const tools = document.createElement('div')
  tools.className = 'atlasReader'
  const channel = document.createElement('select')
  channel.setAttribute('aria-label', 'Atlas channel')
  const labels = ['Albedo', 'Coverage', 'Object normal', 'Depth', 'Roughness']
  for (const [i, name] of mapNames.entries()) channel.add(new Option(labels[i], name))
  const slider = document.createElement('input')
  slider.type = 'range'
  slider.min = 0
  slider.max = views
  slider.value = 0
  slider.setAttribute('aria-label', 'Atlas frame')
  const all = document.createElement('button')
  all.textContent = 'All views'
  const status = document.createElement('output')
  status.setAttribute('aria-live', 'polite')
  tools.append(channel, slider, all, status)
  const panel = $('mapView')
  panel.before(tools)
  let canvas,
    frame = 0,
    colour,
    surface
  function draw() {
    const id = +slider.value - 1,
      x = id % grid,
      y = Math.floor(id / grid)
    const n = id < 0 ? size : tile
    all.disabled = id < 0
    slider.style.setProperty('--pct', (100 * (id + 1)) / views + '%')
    if (!colour || frame !== id + 1) {
      if (colour?.length !== 4 * n * n) {
        colour = new Uint8Array(4 * n * n)
        surface = new Uint8Array(4 * n * n)
      }
      for (const [i, buffer] of [colour, surface].entries())
        renderer.readRenderTargetPixels(
          target,
          id < 0 ? 0 : x * tile,
          id < 0 ? 0 : y * tile,
          n,
          n,
          buffer,
          0,
          i,
        )
      frame = id + 1
    }
    $('mapName').textContent = 'Impostor atlas · ' + n + ' px'
    const data = unpackAtlasMap(channel.value, colour, surface)
    if (canvas) canvas.width = canvas.height = 1
    canvas = canvasFrom({ data, width: n, height: n }, true)
    canvas.className = 'atlasImage'
    if (id < 0) {
      status.textContent = grid + ' × ' + grid + '  ·  Select a tile or drag to inspect a view'
      canvas.style.cursor = 'zoom-in'
      canvas.onclick = (e) => {
        const rect = canvas.getBoundingClientRect()
        const col = Math.min(grid - 1, Math.floor((grid * (e.clientX - rect.left)) / rect.width))
        const row =
          grid - 1 - Math.min(grid - 1, Math.floor((grid * (e.clientY - rect.top)) / rect.height))
        slider.value = row * grid + col + 1
        draw()
      }
    } else {
      const d = captureDirection(x, y, grid, system, settings)
      const azimuth =
        Math.abs(d.y) > 0.99999
          ? 'pole'
          : Math.round((Math.atan2(d.x, d.z) * 180) / Math.PI) + '° azimuth'
      status.textContent =
        'View ' +
        (id + 1) +
        ' / ' +
        views +
        '  ·  ' +
        azimuth +
        '  ·  ' +
        Math.round((Math.asin(d.y) * 180) / Math.PI) +
        '° elevation'
    }
    panel.replaceChildren(canvas)
    $('mapDownload').onclick = async () =>
      download(
        await png(canvas),
        filename + '-' + channel.value + (id < 0 ? '-atlas' : '-view-' + (id + 1)) + '.png',
      )
  }
  channel.onchange = slider.oninput = draw
  all.onclick = () => {
    slider.value = 0
    draw()
  }
  const clear = () => {
    tools.remove()
    if (canvas) canvas.width = canvas.height = 1
    colour = surface = canvas = null
  }
  try {
    draw()
    zoom.showModal()
    zoom.addEventListener('close', clear, { once: true })
  } catch (err) {
    clear()
    throw err
  }
}
