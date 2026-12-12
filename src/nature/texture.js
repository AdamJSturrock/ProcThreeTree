import { nature } from './catalog.js'
const { sin, cos, abs, exp, max, min, PI } = Math

// Colours are in the mesh so stems, margins and flowers can share a single draw.
// Four relief tiles for stem, lamina, petal and fruit. The border protects mip levels.
export function paintNature(p, { noise, cells }, _, { n, albedo, orm, height }) {
  const { kind, form } = nature[p.species],
    timber = kind === 'debris',
    fungus = kind === 'fungus'
  const parallel =
    ['bamboo', 'marine', 'succulent'].includes(kind) ||
    ['banana', 'ti', 'cane', 'tulip', 'cattail'].includes(form)
  const ribs = 6 + (p.seed % 8)
  for (let y = 0, k = 0; y < n; y++)
    for (let x = 0; x < n; x++, k++) {
      const tile = Number(x >= n / 2) + Number(y >= n / 2) * 2
      const u = (((x + 0.5) * 2) / n) % 1,
        v = (((y + 0.5) * 2) / n) % 1
      const q = abs(u - 0.5) * 2,
        grain = noise(u, v, 89, 101) - 0.5
      const warp = noise(u, v, 6, 9) - 0.5,
        cloud = noise(u, v, 12, 19) - 0.5
      let elevation = 0.49 + 0.083 * grain + 0.15 * cloud + 0.23 * warp
      let shade = 0.943 + 0.087 * cloud + 0.072 * grain + 0.096 * warp
      if (tile === 0) {
        const fibre = noise(u + 0.017 * warp, v, 43, 5)
        const crack = max(0, 0.35 - fibre)
        elevation += 0.24 * fibre - (timber ? 1.16 : 0.36) * crack
        shade += (timber ? 0.21 : 0.11) * (fibre - 0.55) - crack * (timber ? 1.18 : 0.3)
      } else if (tile === 1) {
        const coord = parallel ? u * 18 + 0.13 * sin(7 * v) : v * ribs - q * 0.98 - q * q * 0.42
        const rib = exp(-q * 58) + max(0, cos(2 * PI * coord)) ** 12 * 0.54
        const network = exp(-cells(u, v, 27, 33) * 16)
        elevation += 0.74 * (0.26 * rib + 0.108 * network)
        shade += p.veins * (0.124 * rib + 0.047 * network - 0.032)
      } else if (tile === 2) {
        const pleat = sin(u * 95 + 5 * v + warp)
        elevation += pleat * 0.097 + grain * 0.07
        shade += 0.045 * pleat - 0.048 * (1 - v) ** 3
      } else if (fungus) {
        const d = cells(u, v, 17, 14)
        const pit = form === 'morel' ? min(1, d * 4) : 0.29 * max(0, cloud)
        elevation -= 0.41 * pit
        shade -= 0.46 * pit
      } else if (timber) {
        const ring = sin(112 * v + 1.6 * warp + sin(u * PI * 6))
        elevation += ring * 0.17
        shade += ring * 0.093
      } else {
        elevation += 0.22 * grain
        shade += 0.11 * grain
      }
      height[k] = min(1, max(0, 0.5 + (elevation - 0.5) * (p.veins / 0.74)))
      albedo[k * 4] = shade * 255
      albedo[k * 4 + 1] = (shade + 0.015 * cloud) * 255
      albedo[k * 4 + 2] = (shade - 0.02 * warp) * 255
      albedo[k * 4 + 3] = 255
      orm[k * 4] = 205 + height[k] * 55
      orm[k * 4 + 1] = 255 * (p.roughness + 0.082 * grain + 0.11 * cloud)
      orm[k * 4 + 3] = 255 * height[k]
    }
}
