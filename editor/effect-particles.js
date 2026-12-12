import * as T from 'three'
import { random } from '../src/rules.js'
import noise from './effect-noise.glsl?raw'
import ground from './effect-ground.glsl?raw'
import vertexShader from './effect-particles.vert.glsl?raw'
import fragmentShader from './effect-particles.frag.glsl?raw'

// One instanced draw for flowers, airborne particles, splashes and litter.
// Positions are chosen once, with a private RNG independent of the recipe.
export function effectParticles(tree, uniforms) {
  const count = 2540
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2))
  const anchor = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  const seed = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  const rng = random(tree.recipe.seed ^ 0x71ab4521)
  const source = tree.children[1].geometry.index.count ? tree.children[1] : tree.children[0]
  const {
    index,
    attributes: { position },
  } = source.geometry
  for (let i = 0; i < count; i++) {
    const v = index.getX(Math.floor(rng() * index.count))
    anchor.setXYZ(i, position.getX(v), position.getY(v), position.getZ(v))
    seed.setXYZW(i, rng(), rng(), rng(), rng())
  }
  geometry.setAttribute('anchor', anchor)
  geometry.setAttribute('seed', seed)
  geometry.instanceCount = count
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  const floor = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 coord;
      uniform vec3 fxRoot;
      uniform float fxExtent;
      void main(){
        coord=position.xy;
        vec3 p=vec3(fxRoot.x,0.,fxRoot.z)+vec3(position.x,0.,-position.y)*fxExtent;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: noise + ground,
    }),
  )
  floor.frustumCulled = false
  // Render accumulation beneath the studio shadow. Fog instead softens it.
  mesh.add(floor)
  mesh.updateGround = () => {
    const air = uniforms.fxAir.value
    floor.visible = air.lengthSq() > 0 || uniforms.fxSeason.value.w > 0 || uniforms.fxHarm.value.w > 0
    floor.renderOrder = air.z > 0 ? 3 : -1
  }
  mesh.dispose = () => {
    floor.geometry.dispose()
    floor.material.dispose()
    geometry.dispose()
    mesh.material.dispose()
  }
  return mesh
}
