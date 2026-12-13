import * as T from 'three'

// Weighted blended order-independent transparency. One attachment accumulates
// lit colour and coverage (1 - product of transmittances), a second the weight.
// Depth is per fragment, after both gusts and the optional preview effects.
const outputs = `layout(location=1) out highp vec4 leafWeight;
uniform vec2 leafDepth;
`
const accumulate = `
  float w = exp2(clamp((leafDepth.x-vViewPosition.z)*leafDepth.y,-12.,5.));
  gl_FragColor = vec4(gl_FragColor.rgb * w, opacity);
  leafWeight = vec4(w,0.,0.,0.);
`

function passMaterial(source, leaf, depth) {
  const pass = source.clone()
  pass.customProgramCacheKey = () => source.customProgramCacheKey() + (leaf ? '-accumulate' : '-occlude')
  pass.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer)
    shader.uniforms.leafDepth = depth
    if (leaf) {
      shader.fragmentShader =
        outputs + shader.fragmentShader.replace('#include <dithering_fragment>', accumulate)
    } else {
      // Use the original vertex shader so animated wood blocks the same pixels.
      shader.fragmentShader = outputs + 'void main(){gl_FragColor=vec4(0.);leafWeight=vec4(0.);}'
    }
  }
  if (leaf) {
    pass.blending = T.CustomBlending
    pass.blendSrc = pass.blendDst = pass.blendSrcAlpha = T.OneFactor
    pass.blendDstAlpha = T.OneMinusSrcAlphaFactor
    pass.forceSinglePass = true
    pass.depthWrite = false
  } else pass.colorWrite = false
  return pass
}

function makeBuffers() {
  const target = new T.WebGLRenderTarget(1, 1, {
    count: 2,
    type: T.HalfFloatType,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  target.textures[1].format = T.RedFormat
  const resolve = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: {
        colour: { value: target.textures[0] },
        weights: { value: target.textures[1] },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `uniform sampler2D colour, weights;
      varying vec2 coord;
      void main(){
        vec4 sum = texture2D(colour,coord);
        float weight = texture2D(weights,coord).r;
        if(weight<=0.)discard;
        gl_FragColor = vec4(sum.rgb/weight,sum.a);
        #include <colorspace_fragment>
      }`,
    }),
  )
  resolve.frustumCulled = false
  // Grid, shadows and contact are under the crown, weather particles above it.
  resolve.renderOrder = 3.5
  return { target, resolve }
}

// The offscreen pass only changes the Studio view. Standard glTF, raw meshes
// and hardware without renderable half floats keep their existing materials.
export function foliagePass(renderer) {
  const supported =
    renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float')
  const viewport = new T.Vector4(),
    centre = new T.Vector3(),
    clear = new T.Color()
  const depth = { value: new T.Vector2() }
  const cache = new WeakMap()
  let buffers
  function proxy(source, leaf) {
    let material = cache.get(source)
    if (!material) {
      material = passMaterial(source, leaf, depth)
      cache.set(source, material)
      source.addEventListener('dispose', () => material.dispose())
    }
    // The editor keeps the same source material on seed and species changes.
    for (const key of ['opacity', 'alphaTest', 'map', 'normalMap', 'aoMap', 'roughnessMap'])
      material[key] = source[key]
    return material
  }
  return function draw(scene, camera, model) {
    const wood = model?.children?.[0],
      crown = model?.children?.[1]
    const leaf = crown?.material
    if (
      !supported ||
      !crown?.visible ||
      !leaf?.visible ||
      !leaf.isMeshStandardMaterial ||
      !leaf.transparent ||
      leaf.wireframe ||
      !wood?.material.isMeshStandardMaterial ||
      renderer.getRenderTarget()
    )
      return renderer.render(scene, camera)

    buffers ??= makeBuffers()
    const { target, resolve } = buffers
    renderer.getViewport(viewport)
    const ratio = renderer.getPixelRatio()
    target.setSize(
      Math.max(1, Math.round(viewport.z * ratio)),
      Math.max(1, Math.round(viewport.w * ratio)),
    )
    const g = crown.geometry
    if (!g.boundingSphere) g.computeBoundingSphere()
    camera.updateWorldMatrix(true, false)
    crown.updateWorldMatrix(true, false)
    const radius = Math.max(0.001, g.boundingSphere.radius * crown.matrixWorld.getMaxScaleOnAxis())
    centre
      .copy(g.boundingSphere.center)
      .applyMatrix4(crown.matrixWorld)
      .applyMatrix4(camera.matrixWorldInverse)
    depth.value.set(-centre.z - 0.3 * radius, (4 + 6 * leaf.opacity) / radius)

    const bark = wood.material,
      hidden = []
    const alpha = renderer.getClearAlpha(),
      background = scene.background
    renderer.getClearColor(clear)
    const auto = renderer.shadowMap.autoUpdate
    const before = crown.onBeforeRender
    try {
      try {
        // Only the two specimen meshes and the scene lights participate.
        scene.traverseVisible((o) => {
          if (o !== wood && o !== crown && (o.isMesh || o.isLine || o.isPoints || o.isSprite)) {
            hidden.push(o)
            o.visible = false
          }
        })
        wood.material = proxy(bark, false)
        crown.material = proxy(leaf, true)
        crown.onBeforeRender = T.Object3D.prototype.onBeforeRender
        scene.background = null
        renderer.setClearColor(0, 0)
        renderer.setRenderTarget(target)
        renderer.render(scene, camera)
      } finally {
        renderer.setRenderTarget(null)
        renderer.setClearColor(clear, alpha)
        scene.background = background
        crown.onBeforeRender = before
        wood.material = bark
        crown.material = leaf
        for (const o of hidden) o.visible = true
      }
      // The light already captured both meshes, including the leaf coverage.
      renderer.shadowMap.autoUpdate = false
      crown.visible = false
      scene.add(resolve)
      renderer.render(scene, camera)
    } finally {
      scene.remove(resolve)
      crown.visible = true
      renderer.shadowMap.autoUpdate = auto
    }
  }
}
