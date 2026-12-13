import * as T from 'three'

export const atmosphere=/* glsl */`
uniform vec3 zenith, horizon, solar;
vec3 atmosphere(vec3 ray,vec3 sun,float power,float radius,bool primary) {
 float alignment=clamp(dot(ray,sun),0.,1.);
 vec3 sky=mix(horizon,zenith,sqrt(max(0.,ray.y)));
 sky+=solar*power*(pow(alignment,12.)*.037+pow(alignment,200.)*.11);
 if(primary)sky+=solar*power*3.*smoothstep(1.-radius*radius*.55,1.-radius*radius*.42,alignment);
 return sky;
}
`
export function skyDome(){
  const uniforms={zenith:{value:new T.Color()},horizon:{value:new T.Color()},solar:{value:new T.Color()},sun:{value:new T.Vector3()},power:{value:1},radius:{value:.02},brightness:{value:1}}
  const mesh=new T.Mesh(new T.SphereGeometry(1,32,18),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,depthTest:false,
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`,
    fragmentShader:atmosphere+`
    varying vec3 ray;
    uniform vec3 sun;
    uniform float power,radius,brightness;
    void main(){
      gl_FragColor=vec4(atmosphere(normalize(ray),sun,power,radius,true)*brightness,1.);
      #include <colorspace_fragment>
    }`
  }))
  mesh.frustumCulled=false
  mesh.renderOrder=-1000
  mesh.update=(p,dir)=>{
    uniforms.zenith.value.set(p.zenith)
    uniforms.horizon.value.set(p.horizon)
    uniforms.solar.value.set(p.sun)
    uniforms.sun.value.copy(dir).normalize()
    uniforms.power.value=p.power
    uniforms.radius.value=Math.sin(p.sunSize*Math.PI/180)
    uniforms.brightness.value=p.sky/1.52*2**p.exposure
  }
  mesh.dispose=()=>{mesh.geometry.dispose();mesh.material.dispose()}
  return mesh
}
