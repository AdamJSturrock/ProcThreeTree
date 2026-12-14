// Unity uses a bottom-left origin for both the texture and sprite pivots.
// Generate a fresh asset GUID per package so variants can coexist in a project.
export function unityMeta(options, layout, fit) {
  const guid = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
  const { frameWidth, frameHeight, style } = options
  const { height, width, frames } = layout
  const maximum = Math.max(2048, 2 ** Math.ceil(Math.log2(Math.max(height, width))))
  const pivot = '{x: ' + fit.pivot.x / frameWidth + ', y: ' + (1 - fit.pivot.y / frameHeight) + '}'
  const ids = frames.map((f) => ({
    id: 21300000 + 2 * f.index,
    name: 'frame_' + String(f.index).padStart(3, '0'),
  }))
  return `fileFormatVersion: 2
guid: ${guid}
TextureImporter:
  serializedVersion: 13
  mipmaps:
    enableMipMap: 0
    sRGBTexture: 1
  maxTextureSize: ${maximum}
  textureSettings:
    serializedVersion: 2
    filterMode: ${style === 'pixel' ? 0 : 1}
    wrapU: 1
    wrapV: 1
    wrapW: 1
  nPOTScale: 0
  spriteMode: 2
  spriteMeshType: 0
  spritePixelsToUnits: ${fit.pixelsPerMetre}
  alphaUsage: 1
  alphaIsTransparency: 1
  textureType: 8
  textureShape: 1
  platformSettings:
  - serializedVersion: 4
    buildTarget: DefaultTexturePlatform
    maxTextureSize: ${maximum}
    textureFormat: -1
    textureCompression: 0
  spriteSheet:
    serializedVersion: 2
    sprites:
${frames
  .map(
    (f) => `    - serializedVersion: 2
      name: ${ids[f.index].name}
      rect:
        serializedVersion: 2
        x: ${f.x}
        y: ${height - f.y - frameHeight}
        width: ${frameWidth}
        height: ${frameHeight}
      alignment: 9
      pivot: ${pivot}
      spriteID: ${guid.slice(0, 24) + ids[f.index].id.toString(16).padStart(8, '0')}
      internalID: ${ids[f.index].id}`,
  )
  .join('\n')}
    nameFileIdTable:
${ids.map(({ name, id }) => '      ' + name + ': ' + id).join('\n')}
`
}
