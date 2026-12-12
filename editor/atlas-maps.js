// Convert coverage-weighted MRT data for engines that prefer individual maps.
// The raw buffers remain authoritative. A canvas can round translucent pixels,
// so all exported maps are opaque with a separate linear coverage mask.
export const mapNames = ['albedo', 'coverage', 'normal', 'depth', 'roughness']
const toSrgb = (x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)
export function unpackAtlasMap(name, colour, surface, out = new Uint8ClampedArray(colour.length)) {
  if (!mapNames.includes(name) || colour.length !== surface.length || out.length !== colour.length)
    throw Error('Invalid atlas channel')
  const normal = name === 'normal',
    base = name === 'albedo',
    mask = name === 'coverage',
    channel = name === 'depth' ? 2 : 3
  for (let i = 0; i < colour.length; i += 4) {
    const a = colour[i + 3]
    out[i + 3] = 255
    if (!a) {
      out[i] = out[i + 1] = normal ? 128 : 0
      out[i + 2] = normal ? 255 : 0
      continue
    }
    if (base) {
      for (let j = 0; j < 3; j++) out[i + j] = toSrgb((colour[i + j] / a) ** 2)
    } else if (normal) {
      let x = (2 * surface[i]) / a - 1,
        y = (2 * surface[i + 1]) / a - 1
      const z = 1 - Math.abs(x) - Math.abs(y)
      if (z < 0) {
        x += Math.sign(x) * z
        y += Math.sign(y) * z
      }
      const k = 127.5 / Math.sqrt(x * x + y * y + z * z)
      out[i] = 127.5 + x * k
      out[i + 1] = 127.5 + y * k
      out[i + 2] = 127.5 + z * k
    } else {
      out[i] = out[i + 1] = out[i + 2] = mask ? a : (255 * surface[i + channel]) / a
    }
  }
  return out
}
