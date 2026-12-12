uniform vec4 fxSeason,fxAir,fxHarm;
uniform float fxTime;
varying vec2 coord;
void main(){
  vec3 p=vec3(coord.x,2.,coord.y);
  float r=length(coord);
  float edge=1.-smoothstep(.54,1.,r);
  if(edge<=.001)discard;
  float field=fxNoise(p*5.5)*.49+fxNoise(p*17.)*.32+fxNoise(p*50.)*.19;
  float flecks=fxNoise(p*141.);
  float spread=r+.34*(field-.53)+.064*(flecks-.5);
  vec4 layer=vec4(0.);
  if(fxHarm.w>0.) {
    float ash=1.-smoothstep(.08,.36,spread);
    layer=vec4(mix(vec3(.015,.009,.007),vec3(.21,.162,.121),field*flecks),ash*fxHarm.w);
  }
  if(fxAir.w>0.) {
    float tufts=1.-smoothstep(.18,.22,spread-(field-.5)*.27);
    layer=mix(layer,vec4(mix(vec3(.027,.053,.012),vec3(.19,.27,.059),flecks),.76),tufts*fxAir.w);
  }
  if(fxAir.x>0.) {
    float puddle=smoothstep(.49,.53,field);
    float shine=fxNoise(p*vec3(44.,1.,161.)+fxTime*.71);
    vec3 water=mix(vec3(.065,.115,.14),vec3(.22,.38,.49)+.115*shine,puddle);
    layer=mix(layer,vec4(water,.41+.24*puddle),fxAir.x);
  }
  if(fxAir.z>0.)layer=mix(layer,vec4(.58,.67,.71,.74),fxAir.z);
  float snow=max(fxSeason.w*.69,fxAir.y);
  if(snow>0.) {
    float drift=(1.-smoothstep(.22,.7,spread))*(.7+.3*field);
    layer=mix(layer,vec4(vec3(.82,.92,1.)*(.85+.23*flecks),1.),drift*snow);
  }
  gl_FragColor=vec4(layer.rgb,edge*layer.a);
  #include <colorspace_fragment>
}
