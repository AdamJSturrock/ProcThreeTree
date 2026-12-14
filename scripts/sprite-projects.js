import { readFileSync } from 'node:fs'

// Build from the project references. A local editor may have created caches,
// backups or unrelated assets in these folders since the last checkout.
export function spriteProjects() {
  const files = { LICENSE: readFileSync('LICENSE') }
  function add(path) {
    if (path.includes('..') || path.includes('\\')) throw Error('Invalid sprite path ' + path)
    return (files[path] = readFileSync('examples/sprites/' + path))
  }
  add('README.md')
  add('Construct/TreeGen.c3p')
  // RPG Maker users supply the engine, database and tiles from their own project.
  add('RPG Maker MZ/data/Map001.json')
  add('RPG Maker MZ/img/characters/!$english-oak-42.png')

  const game = JSON.parse(add('GDevelop/game.json'))
  for (const { file } of game.resources.resources) {
    if (!/^frames\/frame_\d{3}\.png$/.test(file)) throw Error('Unexpected GDevelop frame ' + file)
    add('GDevelop/' + file)
  }

  const gm = (path) => add('GameMaker/' + path)
  for (const path of [
    'TreeGenStrip.yyp',
    'TreeGenStrip.resource_order',
    'options/main/options_main.yy',
    'options/windows/options_windows.yy',
    'rooms/Room1/Room1.yy',
    'rooms/Room1/RoomCreationCode.gml',
    'objects/objViewer/objViewer.yy',
    'objects/objViewer/Create_0.gml',
    'objects/objViewer/Draw_0.gml',
    'objects/objViewer/CleanUp_0.gml',
    'datafiles/river_red_gum_42_strip16.png',
  ])
    gm(path)
  // GameMaker stores the composited frame and its editable layers separately.
  const dir = 'sprites/Sprite1/'
  const sprite = JSON.parse(
    gm(dir + 'Sprite1.yy')
      .toString()
      .replace(/,\s*([}\]])/g, '$1'),
  )
  for (const frame of sprite.frames) {
    gm(dir + frame.name + '.png')
    for (const layer of sprite.layers) gm(dir + 'layers/' + frame.name + '/' + layer.name + '.png')
  }
  return files
}
