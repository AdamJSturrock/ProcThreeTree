uniform float fxTime;
varying vec2 tex;
flat varying vec4 tint;
flat varying float shape, phase, key;
void main(){
  float r=length(tex);
  vec4 color=tint;
  if(shape==1.){
    // Five overlapping petals, pale ridges and a golden pollen centre.
    float petal=cos(5.*atan(tex.y,tex.x));
    float outline=.76+.18*petal;
    color.a*=1.-smoothstep(outline-.1,outline,r);
    color.rgb*=.84+.16*petal+.18*r;
    color.rgb=mix(vec3(1.,.56,.035),color.rgb,smoothstep(.13,.3,r));
  }else if(shape==2.){
    color.a*=exp(-4.6*r*r);
    color.rgb+=vec3(.7,.48,.15)*(1.-smoothstep(.04,.3,r));
  }else if(shape==3.){
    float edge=abs(tex.x)+tex.y*tex.y+.1*abs(tex.y)+.055*sin(16.*tex.y);
    color.a*=1.-smoothstep(.74,.88,edge);
    color.rgb*=.72+.22*tex.x+.31*(1.-smoothstep(.0,.095,abs(tex.x)));
  }else if(shape==4.){
    color.a*=max(0.,1.-abs(tex.x))*(1.-tex.y)*.48;
  }else if(shape==5.){
    color.a*=1.-smoothstep(.018,.1,abs(r-.81));
  }else if(shape==6.){
    color.a*=exp(-3.2*r*r)*(.8+.18*sin(13.*tex.x+fxTime+key*15.)*cos(tex.y*17.));
  }else if(shape==7.){
    color.a*=1.-smoothstep(.27,.96,r);
  }else{
    float wing=abs(sin(fxTime*29.+31.*key));
    float body=1.-smoothstep(.24,.47,length(tex*vec2(1.7,.65)));
    float wings=(1.-smoothstep(.2,.38,length(vec2(abs(tex.x)-.5*wing,tex.y))))*.56;
    color=mix(vec4(.83,.76,.46,wings),color,body);
  }
  if(color.a<.012)discard;
  gl_FragColor=color;
  #include <colorspace_fragment>
}
