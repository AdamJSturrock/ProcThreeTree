import * as T from 'three'
import noise from './effect-noise.glsl?raw'
import paint from './effect-surface.glsl?raw'
const surface = noise + paint

// Temporary materials share the editor's existing textures. They are attached
// only for a synchronous viewport or sprite draw.
const varying = `
varying vec3 fxPos;
varying float fxUp;
flat varying float fxBlade;
`
const bend = `
fxPos=(position-fxRoot)/fxExtent;
fxUp=normal.y;
fxBlade=fxStride<1.?-1.:fract(sin(floor(float(gl_VertexID)/max(fxStride,1.))*.375+1.)*772.418);
float flex=fxPlant.z*fxHarm.z;
if(flex>0.){
  float weight=clamp(fxPos.y,0.,1.);
  float gust=.093+.024*sin(fxTime*2.32+fxPos.y*3.)+.009*sin(5.1*fxTime+fxPos.z*11.);
  transformed.x+=fxExtent*flex*weight*weight*gust;
  transformed.y-=fxExtent*flex*weight*max(0.,fxPos.x)*.13;
}
`

function meshMaterial(mesh, uniforms, shadow) {
  const source = mesh.material
  const depth = mesh.customDepthMaterial
  const m = shadow ? new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }) : source.clone()
  const leaf = mesh.name === 'leaf'
  m.customProgramCacheKey = () => 'test-' + source.customProgramCacheKey() + (shadow ? '-shadow' : '')
  m.onBeforeCompile = (shader) => {
    if (!shadow) source.onBeforeCompile(shader)
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      varying +
      `
      uniform vec4 fxPlant, fxHarm;
      uniform float fxStride, fxTime, fxExtent;
      uniform vec3 fxRoot;
    ` +
      shader.vertexShader.replace('#include <project_vertex>', bend + '\n#include <project_vertex>')
    const mask = `
      float fxLeaf=${leaf ? 'fxPlant.w' : '0.'};
      vec4 wear=fxWear(fxPos,fxBlade);
      #ifdef USE_MAP
      if(fxLeaf>.5 && fxHarm.y>0.)
        wear.z=max(wear.z,fxBites(vMapUv,fxBlade));
      #endif
      fxCull(fxPos,fxLeaf,wear);
    `
    shader.fragmentShader =
      varying +
      surface +
      shader.fragmentShader
        .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n' + mask)
        .replace(
          '#include <lights_physical_fragment>',
          `
        vec3 glow;
        fxPaint(diffuseColor.rgb,roughnessFactor,glow,fxPos,fxUp,fxLeaf,wear);
        totalEmissiveRadiance+=glow;
        #include <lights_physical_fragment>`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        outgoingLight=fxVeil(outgoingLight,fxPos);
        #include <opaque_fragment>`,
        )
    if (shadow) depth?.onBeforeCompile(shader)
  }
  return m
}

// Reconstruct the same local point as the impostor depth pass. Atlases have
// no leaf IDs, so estimate the canopy from pigment and position above the stem.
function impostorMaterial(source, uniforms) {
  const fragmentShader =
    surface +
    '\nuniform vec3 center;\n' +
    source.fragmentShader
      .replace(
        'if(coverage<.004)discard;',
        `
      if(coverage<.004)discard;
      vec3 fxPos=(center+radius*(point+ray*(depthSum/coverage))-fxRoot)/fxExtent;
      vec3 fxBase=tint*colorSum/coverage;
      float green=smoothstep(-.095,.09,(fxBase.g-fxBase.r*.91)/max(.01,fxBase.g+fxBase.r));
      float fxLeaf=fxPlant.w*max(green,smoothstep(.28,.76,fxPos.y)*.77);
      vec4 wear=fxWear(fxPos,-1.);
      fxCull(fxPos,fxLeaf,wear);`,
      )
      .replace(
        'vec3 light=ambientLightColor,spec=vec3(0);',
        `
      vec3 glow;
      fxPaint(fxBase,rough,glow,fxPos,normalize(normalSum).y,fxLeaf,wear);
      vec3 light=ambientLightColor,spec=vec3(0);`,
      )
      .replace('vec3 base=tint*colorSum/coverage;', 'vec3 base=fxBase;')
      .replace(
        'vec4(base*light*.31831+spec*specularScale,1.)',
        'vec4(fxVeil(base*light*.31831+spec*specularScale+glow,fxPos),1.)',
      )
  return new T.ShaderMaterial({
    vertexShader: source.vertexShader,
    fragmentShader,
    defines: source.defines,
    uniforms: { ...source.uniforms, ...uniforms },
    lights: source.lights,
    fog: source.fog,
    side: source.side,
    shadowSide: source.shadowSide,
  })
}

// One cached pair per visible submesh, even when the user cycles through LODs.
export function effectMaterials(uniforms) {
  let pairs = []
  function dispose() {
    for (const pair of pairs) {
      pair.colour.dispose()
      pair.depth.dispose()
    }
    pairs = []
  }
  function draw(model, render) {
    const meshes = model.isMesh ? [model] : model.children
    if (
      pairs.length !== meshes.length ||
      pairs.some(
        ({ source, colour, defines }, i) =>
          meshes[i].material !== source ||
          source.map !== colour.map ||
          source.defines !== defines ||
          source.opacity !== colour.opacity,
      )
    ) {
      dispose()
      pairs = meshes.map((mesh) => {
        const source = mesh.material,
          shadow = mesh.customDepthMaterial
        const impostor = source.isShaderMaterial
        return {
          source,
          shadow,
          defines: source.defines,
          colour: impostor ? impostorMaterial(source, uniforms) : meshMaterial(mesh, uniforms, false),
          depth: impostor ? impostorMaterial(shadow, uniforms) : meshMaterial(mesh, uniforms, true),
        }
      })
    }
    try {
      meshes.forEach((mesh, i) => {
        const pair = pairs[i]
        pair.colour.wireframe = pair.source.wireframe
        mesh.material = pair.colour
        mesh.customDepthMaterial = pair.depth
      })
      return render()
    } finally {
      meshes.forEach((mesh, i) => {
        mesh.material = pairs[i].source
        mesh.customDepthMaterial = pairs[i].shadow
      })
    }
  }
  return { draw, dispose }
}
