import { zipSync, strToU8 } from 'fflate'
import { canvasFrom, download, png } from '../export.js'
import { effectRows } from '../effect-controls.js'
import { spriteName, engineFiles, frameName } from './engines.js'

export function frameImage(data, width, height) {
  return new ImageData(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), width, height)
}

const lighting = {
  albedo: 'sRGB base colour with surface effects and coverage alpha',
  normal: 'Linear RGB view normal × 0.5 + 0.5, right / up / towards camera',
  depth:
    'Linear R nearest surface, G farthest surface, B material ambient occlusion. Metres towards camera = (channel / 255 - 0.5) × 2 × depthRange',
  mask: 'Linear R geometric coverage, G leaf fraction, B material roughness',
}
export const mapBudgetError = ({ width, height }) =>
  width * height > 4194304 ? 'Lighting maps need a sheet of 4 megapixels or less.' : ''
const wait = () => new Promise((resolve) => requestAnimationFrame(resolve))
const bytes = async (canvas) => new Uint8Array(await (await png(canvas)).arrayBuffer())

// Render each unique pose once. A ZIP may also contain separate frames and
// unlit channels, all sharing the lit image's projection and pixel coordinates.
export async function saveSheet(
  { tree, filename, capture, options, layout, fit },
  pack,
  maps,
  signal,
  progress,
) {
  const { width, height, frames } = layout
  const { target } = options
  if (maps && mapBudgetError(layout)) throw RangeError(mapBudgetError(layout))
  const name = spriteName(filename, options, layout)
  const event = target === 'rpg'
  const file = (event ? 'img/characters/' : '') + name + '.png'
  const sheets = {},
    files = {}
  try {
    for (const f of frames) {
      progress('Rendering ' + (f.index + 1) + ' / ' + frames.length)
      await wait()
      signal.throwIfAborted()
      const pixels = capture(options, layout, fit, f, maps)
      for (const [channel, data] of Object.entries(pixels)) {
        if (!sheets[channel]) {
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          sheets[channel] = canvas.getContext('2d')
        }
        const image = frameImage(data, f.width, f.height)
        for (let row = 0; row < (event ? 4 : 1); row++)
          sheets[channel].putImageData(image, f.x, f.y + row * f.height)
      }
      if (pack && (target === 'sequence' || target === 'unity')) {
        const canvas = canvasFrom({ data: pixels.colour, width: f.width, height: f.height })
        files['frames/' + frameName(f.index) + '.png'] = await bytes(canvas)
        canvas.width = 0
      }
    }
    if (!pack) {
      const blob = await png(sheets.colour.canvas)
      signal.throwIfAborted()
      download(blob, name + '.png')
      return
    }
    const images = {}
    for (const [channel, ctx] of Object.entries(sheets)) {
      signal.throwIfAborted()
      progress('Encoding ' + channel)
      const path = channel === 'colour' ? file : 'maps/' + channel + '.png'
      images[channel] = path
      files[path] = await bytes(ctx.canvas)
      ctx.canvas.width = 0
    }
    const effects = Object.fromEntries(
      effectRows.map(([label, names], i) => [
        label,
        Object.fromEntries(names.map((name, j) => [name, options.effects[i][j]])),
      ]),
    )
    const manifest = {
      version: 1,
      species: tree.name,
      recipe: tree.recipe,
      images,
      ...options,
      effects,
      ...layout,
      ...fit,
      projection:
        'Orthographic, +Z at 0 degrees, +X at 90. Coordinates in pixels from top left. Pivot relative to each cell.',
      ...(event
        ? {
            repeatRows: 4,
            playbackNote: 'RPG Maker controls timing. Frame rectangles describe the first row.',
          }
        : {}),
      channels: {
        colour: 'sRGB studio lighting with straight alpha and optional particles',
        ...(maps ? lighting : {}),
      },
    }
    files['sprite.json'] = strToU8(JSON.stringify(manifest, null, 2))
    for (const [path, data] of Object.entries(engineFiles(name, options, layout, fit)))
      files[path] = strToU8(data)
    signal.throwIfAborted()
    download(zipSync(files, { level: 0 }), name + '-' + target + '.zip')
  } finally {
    for (const ctx of Object.values(sheets)) ctx.canvas.width = 0
  }
}
