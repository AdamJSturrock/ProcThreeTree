import * as T from 'three'
import { groundSettings, groundSample, generateGroundMaps } from '../../src/ground.js'
import { grassGeometry, grassMaterial, groundMaterial } from '../../src/grass.js'
import { forestHeight, trailDistance } from '../../src/forest/plan.js'
import { groundCoverOnly } from '../../src/forest/render.js'
import { random } from '../../src/rules.js'

export function defaultGround(plan) {
  const seed = Math.floor(plan.config.seed / 100) + 321
  if (plan.site.rockOnly) return groundSettings({ preset: 'dirt', soil: 'gravel', seed })
  if (groundCoverOnly(plan)) return groundSettings({ preset: 'dirt', soil: 'loam', seed })
  const scale = Math.min(plan.site.spacing, plan.site.plantHeight)
  return groundSettings({
    preset: 'woodland',
    seed,
    size: scale < 0.75 ? 2 : 4,
    patchiness: 0.55,
    density: 86,
    height: T.MathUtils.clamp(scale * 0.24, 0.035, 0.21),
    width: T.MathUtils.clamp(scale * 0.022, 0.003, 0.014),
  })
}

export function terrainMaterial(p) {
  const maps = generateGroundMaps(p)
  const ground = groundMaterial(maps, true)
  // The winding trail has its own bare soil sample. Keep the texture scale
  // locked to world metres as the forest grows from a few trees to thousands.
  const dirt = generateGroundMaps({ ...p, density: 0 }, 256)
  for (const t of [maps.albedo, maps.normal, dirt.albedo, dirt.orm]) t.anisotropy = 4
  ground.userData.trailMap = dirt.albedo
  ground.onBeforeCompile = (shader) => {
    shader.uniforms.trailMap = { value: dirt.albedo }
    shader.uniforms.grainMap = { value: dirt.orm }
    shader.vertexShader =
      'attribute float trail; varying float vTrail;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrail=trail;')
    shader.fragmentShader =
      'varying float vTrail; uniform sampler2D trailMap, grainMap;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      // A second, finer soil octave supplies grain at grazing angles.
      float grain=texture2D(grainMap,vMapUv*8.).a;
      diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(trailMap,vMapUv).rgb*1.29,vTrail)
        * clamp(1.+(grain-.45)*2.1,.5,1.58);
    `,
      )
  }
  ground.addEventListener('dispose', () => {
    for (const t of [...Object.values(maps), ...Object.values(dirt)]) t.dispose()
  })
  return ground
}

// A camera-centred grid of world cells. Only new camera cells change the
// instance buffers. All other frames update two wind uniforms. Distant
// blades collapse into the matching soil texture at the edge of the grid.
export function grassField({ site }, p) {
  const field = new T.Group()
  field.userData.settings = p
  const mobile = p.quality === 'mobile' || matchMedia('(pointer:coarse)').matches
  const matrix = new T.Matrix4(),
    color = new T.Color(),
    sample = {}
  const short = p.height < 0.13
  const bands = mobile
    ? [
        [0, 4, short ? 4 : 2, 'mobile'],
        [4, 16, 1, 'mobile'],
      ]
    : [
        [0, 5, short ? 6 : 3, 'balanced'],
        [5, 16, 1.5, 'mobile'],
      ]
  const soilY = Math.min(0.032, site.spacing * 0.014)
  for (const [inner, outer, frequency, quality] of bands) {
    const d = Math.ceil(outer * frequency) + 2
    const geometry = grassGeometry({ ...p, quality, seed: (p.seed + d) % 1000000 }, true)
    const mat = grassMaterial(p, true)
    const batch = new T.InstancedMesh(geometry, mat, (2 * d + 1) ** 2)
    batch.userData.band = [inner, outer, frequency]
    batch.frustumCulled = false
    batch.receiveShadow = true
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batch.setColorAt(0, color)
    batch.instanceColor.setUsage(T.DynamicDrawUsage)
    let lastX, lastZ
    batch.place = (cx, cz) => {
      if (lastX === cx && lastZ === cz) return
      lastX = cx
      lastZ = cz
      let count = 0
      for (let j = -d; j <= d; j++)
        for (let i = -d; i <= d; i++) {
          const gx = i + Math.round(cx * frequency),
            gz = j + Math.round(cz * frequency)
          const seed = (Math.imul(gx, 73856093) ^ Math.imul(gz, 19349663) ^ p.seed) >>> 0
          const rand = random(seed)
          const x = (gx + rand() - 0.5) / frequency,
            z = (gz + rand() - 0.5) / frequency
          const distance = (x - cx) ** 2 + (z - cz) ** 2
          if (
            distance < inner ** 2 ||
            distance >= outer ** 2 ||
            Math.abs(x) > site.radius * 1.48 ||
            Math.abs(z) > site.radius * 1.48
          )
            continue
          if (trailDistance(site, x, z) < site.trailWidth * (0.79 + rand() * 0.28)) continue
          groundSample(p, x / p.size + 0.5, 0.5 - z / p.size, sample)
          if (rand() >= sample.cover * Math.sqrt(p.density / 150)) continue
          const y = forestHeight(site, x, z) - soilY - 0.008
          const scale = 1 + (sample.vigor - 0.48 + rand() * 0.5 - 0.25) * p.variation
          const width = (inner ? 2.55 : 1.58) * (0.68 + rand() * 0.58)
          matrix.makeRotationY(6.283185 * rand())
          const m = matrix.elements
          m[0] *= width
          m[2] *= width
          m[5] = scale
          m[8] *= width
          m[10] *= width
          batch.setMatrixAt(count, matrix.setPosition(x, y, z))
          const tint = 0.83 + rand() * 0.39
          const dry = sample.dry - p.dryness
          batch.setColorAt(
            count++,
            color.setRGB(tint * (1 + 0.7 * dry), tint * (1 - 0.16 * dry), tint * (1 - 0.25 * dry)),
          )
        }
      batch.count = count
      batch.instanceMatrix.needsUpdate = batch.instanceColor.needsUpdate = true
    }
    field.add(batch)
  }
  field.update = (camera, time, wind) => {
    const { x, y, z } = camera.position
    field.visible = Math.abs(y - forestHeight(site, x, z)) < 16
    if (!field.visible) return
    for (const batch of field.children) {
      batch.place(Math.round(x), Math.round(z))
      batch.material.updateWind(time, p.wind * wind)
    }
  }
  field.dispose = () => {
    for (const mesh of field.children) {
      mesh.geometry.dispose()
      mesh.material.dispose()
      mesh.dispose()
    }
    field.clear()
  }
  return field
}
