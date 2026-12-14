import { unityMeta } from './unity.js'

export const targets = {
  generic: ['Universal PNG', 'PNG sheet and JSON with frame rectangles, timing and root pivot.'],
  rpg: [
    'RPG Maker MV / MZ',
    'Map event · 3 poses × 4 identical rows. Enable Stepping and Direction Fix.',
  ],
  godot: ['Godot 4', 'AnimatedSprite2D scene with a SpriteFrames resource and root offset.'],
  gamemaker: ['GameMaker', 'Horizontal strip with a frame count in the filename.'],
  phaser: ['Phaser 3 / PixiJS', 'JSON hash atlas with named frames and a normalised root pivot.'],
  unity: ['Unity 2D', 'Unity 6 sheet with pre-sliced sprites, custom pivots and separate PNG frames.'],
  sequence: ['Construct / GDevelop', 'Numbered PNG sequence for importing as animation frames.'],
}

export function spriteName(name, options, layout) {
  const stem = name.replace(/[^A-Za-z0-9_-]+/g, '-') || 'tree'
  if (options.target === 'rpg') return '!$' + stem
  if (options.target === 'gamemaker') return stem.replaceAll('-', '_') + '_strip' + layout.frames.length
  return stem + '-' + options.mode
}

function godot(name, options, layout, fit) {
  const frames = layout.frames
  const animate = options.mode === 'loop'
  const regions = frames.map(
    (f) =>
      '[sub_resource type="AtlasTexture" id="Frame_' +
      f.index +
      '"]\n' +
      'atlas = ExtResource("1_png")\nregion = Rect2(' +
      [f.x, f.y, f.width, f.height].join(', ') +
      ')\nfilter_clip = true',
  )
  const parts = frames.map((f) => '{"duration": 1.0, "texture": SubResource("Frame_' + f.index + '")}')
  return [
    '[gd_scene load_steps=' + (frames.length + 3) + ' format=3]',
    '[ext_resource type="Texture2D" path="./' + name + '.png" id="1_png"]',
    ...regions,
    '[sub_resource type="SpriteFrames" id="TreeFrames"]\nanimations = [{"frames": [' +
      parts.join(', ') +
      '], "loop": ' +
      animate +
      ', "name": &"default", "speed": ' +
      options.fps +
      '.0}]',
    '[node name="Tree" type="AnimatedSprite2D"]\nsprite_frames = SubResource("TreeFrames")\ncentered = false\noffset = Vector2(' +
      -fit.pivot.x +
      ', ' +
      -fit.pivot.y +
      ')' +
      (options.style === 'pixel' ? '\ntexture_filter = 1' : '') +
      (animate ? '\nautoplay = "default"' : '') +
      '\n',
  ].join('\n\n')
}

export const frameName = (index) => 'frame_' + String(index).padStart(3, '0')
export function engineFiles(name, options, layout, fit) {
  const { target, frameWidth: w, frameHeight: h, fps } = options
  const { width, height, frames } = layout
  const pivot = { x: fit.pivot.x / w, y: fit.pivot.y / h }
  const files = {}
  const directions = options.mode === 'views' ? 'Select a frame by view direction.' : ''
  let note = targets[target][1]
  if (target === 'godot') {
    files[name + '.tscn'] = godot(name, options, layout, fit)
    note =
      'Copy the .tscn and its PNG together into a Godot 4 project. Instantiate the scene at the planting point.'
  }
  if (target === 'phaser') {
    const entries = frames.map(({ index, x, y }) => [
      frameName(index),
      {
        frame: { x, y, w, h },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w, h },
        sourceSize: { w, h },
        pivot,
        anchor: pivot,
      },
    ])
    files[name + '.json'] = JSON.stringify(
      {
        frames: Object.fromEntries(entries),
        meta: {
          app: 'TreeGen',
          image: name + '.png',
          format: 'RGBA8888',
          size: { w: width, h: height },
          scale: '1',
        },
      },
      null,
      2,
    )
    note =
      'Load the PNG and matching atlas JSON with this.load.atlas in Phaser or load the JSON as a PixiJS spritesheet. Frames start at frame_000.'
  }
  if (target === 'unity') {
    files[name + '.png.meta'] = unityMeta(options, layout, fit)
    note =
      'For a new asset in Unity 6, copy the sheet and its .png.meta together into Assets. Keep your existing .meta and GUID when replacing an asset. To slice manually, import the sheet as Sprite (2D and UI). Set Sprite Mode to Multiple and Max Size to at least ' +
      Math.max(width, height) +
      '. In Sprite Editor choose Slice, Grid By Cell Size, ' +
      w +
      ' × ' +
      h +
      ', Custom Pivot (' +
      pivot.x +
      ', ' +
      (1 - pivot.y) +
      ') from bottom left. Apply. The frames folder contains separate images for drag-and-drop animation.'
  }
  if (target === 'rpg')
    note =
      'Copy img/characters/' +
      name +
      '.png into the project with the !$ prefix intact. Select the middle pose for the map event. Enable Direction Fix and Stepping (Stepping Animation) for sway. Disable Stepping for a still tree. All four rows are identical. Event movement speed controls playback in RPG Maker. In MZ, use Playtest to see the full tree. The map editor can crop the event thumbnail.'
  if (target === 'gamemaker')
    note =
      `In the Sprite Editor, choose Import and select ${name}.png. Keep the _strip${frames.length} suffix for automatic slicing. Set Origin to Custom and enter the root pixel below.` +
      (options.mode === 'loop' ? ' Set the speed in frames per second.' : ' Set the speed to zero.')
  if (target === 'sequence')
    note = [
      'Import only the PNGs inside frames/ in filename order. The sheet in the parent folder contains the same frames.',
      'Use the root pixel below as the origin on every frame.',
      options.mode === 'loop'
        ? `In Construct 3, enable Loop and set Speed to ${fps}. In GDevelop, enable looping and set the time between frames to ${Number((1 / fps).toFixed(6))} seconds.`
        : 'Disable automatic playback.',
    ].join(' ')
  files['IMPORT.txt'] =
    [
      targets[target][0],
      note,
      directions,
      'Cell size ' +
        w +
        ' × ' +
        h +
        ' px. Root pixel (' +
        fit.pivot.x +
        ', ' +
        fit.pivot.y +
        ') from the upper left of each cell.',
      options.mode === 'loop' && target !== 'rpg' ? 'Loop at ' + fps + ' frames per second.' : '',
      options.style === 'pixel' ? 'Use nearest-neighbour filtering.' : 'Use straight alpha.',
      'See sprite.json for the recipe and frame coordinates.',
    ]
      .filter(Boolean)
      .join('\n\n') + '\n'
  return files
}
