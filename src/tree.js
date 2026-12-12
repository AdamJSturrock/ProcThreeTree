import * as T from 'three'
import { isFlowerMesh } from './plants/catalog.js'
import { createSpeciesPicker } from './catalog.js'
import { applyBarkShader } from './bark-shader.js'
import { grow } from './grow.js'
import { rules } from './rules.js'
import { generateMaps } from './maps.js'
export class ThreeJSTreeGen extends T.Group {
  constructor(input = {}, prepared = {}) {
    super()
    const p = (this.recipe = rules(input))
    this.name = p.species
    const { wood, foliage, leaves } = prepared.geometry ?? grow(p)
    this.stats = { leaves, triangles: (wood.index.count + foliage.index.count) / 3 }
    const time = { value: 0 },
      strength = { value: 0 }
    this.updateWind = (seconds, amount = 0.5) => {
      time.value = seconds
      strength.value = amount
    }
    this.maps = {}
    this.rebuildGeometry = (next) => {
      const spec = rules({ ...this.recipe, ...next })
      if (
        [
          ...(isFlowerMesh(spec) !== isFlowerMesh(this.recipe) ? ['detail'] : []),
          'seed',
          'species',
          'shape',
          'variant',
          ...(this.recipe.planes ? ['density', 'variation'] : []),
          'leaf',
          'tips',
          'bark',
          'ridges',
          'scars',
          'lichen',
          'barkType',
          'weathering',
          'spots',
          'roughness',
          'veins',
          'resolution',
          'barkResolution',
        ].some((k) => spec[k] !== this.recipe[k])
      )
        throw Error('Material changes require a new tree')
      const result = grow(spec)
      for (const mesh of this.children) {
        mesh.geometry.dispose()
        mesh.geometry = mesh.name === 'bark' ? result.wood : result.foliage
        mesh.visible = mesh.geometry.index.count > 0
      }
      Object.assign(this.recipe, spec)
      this.stats = {
        leaves: result.leaves,
        triangles: (result.wood.index.count + result.foliage.index.count) / 3,
      }
      this.bounds.setFromObject(this, true)
    }
    for (const [kind, geo] of [
      ['bark', wood],
      ['leaf', foliage],
    ]) {
      const isLeaf = kind === 'leaf'
      const maps = (this.maps[kind] = prepared[kind] ?? generateMaps(p, kind))
      const material = new T.MeshStandardMaterial({
        name: kind,
        map: maps.albedo,
        normalMap: maps.normal,
        roughnessMap: maps.orm,
        aoMap: maps.orm,
        side: T.DoubleSide,
        alphaTest: isLeaf ? 0.43 : 0,
        vertexColors: true,
      })
      material.onBeforeCompile = (shader) => {
        shader.uniforms.treeHeight = {
          get value() {
            return p.height
          },
        }
        shader.uniforms.treeTime = time
        shader.uniforms.sway = strength
        shader.vertexShader =
          'uniform float treeHeight, treeTime, sway;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
     #include <begin_vertex>
     float weight=clamp(position.y/treeHeight,0.,1.)*min(1.,treeHeight*.55);
     transformed.x+=sway*weight*weight*(.15*sin(treeTime*1.72+position.z*.6)+.067*sin(treeTime*2.45+position.y));
     ${isLeaf ? 'transformed.y+=sway*weight*.038*sin(position.z*3.+position.x*4.+treeTime*4.);' : ''}`,
          )
        if (!isLeaf) applyBarkShader(shader, p)
        else
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <normal_fragment_begin>',
              '#include <normal_fragment_begin>\nnormal *= faceDirection;',
            )
            .replace(
              '#include <opaque_fragment>',
              `
      #if NUM_DIR_LIGHTS > 0
      outgoingLight+=diffuseColor.rgb*directionalLights[0].color*.045*(1.-max(0.,dot(normal,directionalLights[0].direction)));
      #endif
      #include <opaque_fragment>`,
            )
      }
      material.customProgramCacheKey = () => kind
      const mesh = new T.Mesh(geo, material)
      mesh.name = kind
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.visible = geo.index.count > 0
      this.add(mesh)
    }
    this.bounds = prepared.geometry?.bounds ?? new T.Box3().setFromObject(this, true)
  }
  dispose() {
    for (const mesh of this.children) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    for (const maps of Object.values(this.maps)) for (const map of Object.values(maps)) map.dispose()
  }
}
export function createTree(input) {
  return new ThreeJSTreeGen(input)
}

export function createTreeByTag(query, options = {}) {
  const next = createSpeciesPicker(query, options.seed ?? 0)
  const { species, habit, variant } = next()
  return createTree({ habit, variant, ...options, species })
}
