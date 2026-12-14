uniform vec4 fxSeason, fxAir, fxHarm, fxPlant;
uniform float fxTime, fxExtent, fxHeight, fxWoody;
uniform vec3 fxRoot;
uniform vec2 fxCycle;
attribute vec3 anchor;
attribute vec4 seed;
varying vec2 tex;
flat varying vec4 tint;
flat varying float shape, phase, key;

void main(){
  tex=position.xy;
  key=seed.w;
  float a=seed.x, b=seed.y, c=seed.z, t=fxTime;
  // For looping sheets each moving particle has its own hidden reset.
  // Rain and falling leaves always move forward, even across frame zero.
  float cycleOpacity = 1.;
  if(fxCycle.y>0. && gl_InstanceID>=820 && gl_InstanceID<2160){
    float age=fract(fxCycle.x+fract(key*59.37+a*11.3));
    cycleOpacity=smoothstep(0.,.12,age)*(1.-smoothstep(.88,1.,age));
    t=2.+age*fxCycle.y;
  }
  vec3 p=(anchor-fxRoot)/fxExtent;
  vec2 size=vec2(.005);
  float angle=c*6.283185;
  float power=0., lie=0.;
  shape=0.;
  phase=fract(t*.12+a);
  tint=vec4(1.);
  float winter=max(fxAir.y,.58*fxSeason.w);
  // Most positions are sampled from the actual foliage. Their relative
  // heights and flight distances scale with the specimen, including crops.
  if(gl_InstanceID<820) {
    power=fxSeason.x*(1.-fxPlant.y)*fxPlant.w*fxWoody*(1.-fxHarm.w);
    shape=1.;
    size=vec2(.006+.006*b);
    p.y+=.002;
    p.x+=fxHarm.z*p.y*p.y*(.093+.024*sin(t*2.32+p.y*3.)+.009*sin(5.1*t+p.z*11.));
    tint.rgb=mix(vec3(1.,.26,.45),vec3(1.,.92,.83),a);
  } else if(gl_InstanceID<1050){
    if(fxSeason.y>0.) {
      power=fxSeason.y*.73;
      shape=2.;
      p.xz+=vec2(sin(a*21.+t*.35),cos(t*.19+c*8.))*.19;
      p.y+=sin(b*31.+t*.56)*.12-.055;
      size=vec2(.003+b*.005);
      tint=vec4(1.,.78,.19,.54+.35*sin(3.*t+31.*c));
    }else{
      power=max(fxSeason.z,fxSeason.x*(1.-fxPlant.y))*.75*fxPlant.w*fxWoody;
      phase=fract(a+t*(.084+.076*b));
      float fall=min(1.,phase*1.23);
      lie=smoothstep(.955,1.,fall);
      p.y=mix(p.y,.0012,fall*(.48+.52*fall));
      float flutter=fall*(9.+b*8.)+c*6.;
      p.x+=fall*(.13+.11*c+.055*sin(flutter));
      p.z+=fall*(.14*(b-.5)+.072*cos(flutter));
      angle+=fall*9.+1.15*sin(flutter);
      shape=3.;
      size=vec2(.006,.011)*(.65+.65*c);
      size.x*=.23+.77*abs(cos(flutter));
      tint=vec4(mix(vec3(.69,.066,.008),vec3(1.,.62,.024),b),smoothstep(0.,.09,phase)*(1.-smoothstep(.87,1.,phase)));
      if(fxSeason.x>0.) {tint.rgb=vec3(1.,.48+.35*b,.62+.22*b);size*=.66;}
    }
  }else if(gl_InstanceID<1890){
    p.xz=(seed.xy-.5)*1.96;
    if(fxAir.x>0.){
      power=fxAir.x;
      float flight=fract(t*(1.36+.22*c)+c*11.);
      p.y=mix(1.48,.002,min(1.,flight*1.19));
      p.x+=.28*min(1.,flight*1.19);
      if(flight<.84){
        shape=4.;
        angle=.19;
        size=vec2(.00165,.043)*(.63+.47*a);
        tint=vec4(.74,.89,1.,.42+.27*c);
      }else{
        shape=5.;
        phase=(flight-.84)/.16;
        lie=1.;
        size=vec2(phase*.029);
        tint=vec4(.82,.94,1.,.58*(1.-phase));
      }
    } else if(fxAir.z>0.){
      power=.042*fxAir.z;
      shape=6.;
      p.x=fract(a+t*.038)*2.-1.;
      p.y=c*.34;
      size=vec2(.47,.135)*(.53+.56*a);
      angle=.08*sin(t*.33+b*21.);
      tint=vec4(.6,.745,.8,.18*(1.-smoothstep(.61,1.,abs(p.x))));
    }else if(fxAir.w>0.&&winter==0.){
      // Tiny spores lift out of the damp layer at the base.
      power=.072*fxAir.w;
      shape=2.;
      phase=fract(a+t*.12);
      p=vec3((b-.5)*.48+.037*sin(t+c*15.),.018+phase*.37,(c-.5)*.43);
      size=vec2(.004);
      tint=vec4(.65,.87,.15,.72*sin(phase*3.14159));
    }else{
      power=winter;
      shape=7.;
      float fall=fract(c*13.+t*(.085+.095*a));
      p.y=1.36*(1.-fall);
      p.x+=fall*.12+.048*sin(11.*fall+a*90.);
      p.z+=.044*cos(14.*fall+b*30.);
      size=vec2(.0018+.0034*c);
      tint=vec4(.94,.98,1.,.82*(1.-smoothstep(.95,1.,fall)));
    }
  }else if(gl_InstanceID<2160) {
    if(fxHarm.w>0.){
      power=fxHarm.w;
      phase=fract(a+t*(.225+.3*b));
      p.xz*=.21+.68*c;
      p.xz+=phase*vec2(.1+.035*cos(phase*15.+c*29.),.054*sin(phase*13.+a*9.));
      p.y=phase*(.46+.53*fxHeight)+c*.19;
      shape=2.;
      angle=.46*sin(phase*23.+c);
      size=vec2(.0045,.011)*(.73+.88*c);
      tint=vec4(1.,.13+.53*c,.018,(1.-phase)*(.72+.24*cos(27.*phase)));
      if(b<.135){
        shape=6.;
        size=vec2(.035+.13*phase);
        p.y+=.09;
        tint=vec4(.098,.076,.072,.22*sin(3.14159*phase));
      }
    }else if(fxHarm.z>0.){
      power=fxHarm.z*.78*fxPlant.w;
      shape=3.;
      phase=fract(a+t*(.38+.27*b));
      p.x+=phase*(1.32-.2*b);
      p.y+=sin(phase*10.+b*11.)*.086*phase-.27*phase*phase;
      p.z+=phase*.12*cos(12.*phase+c*6.);
      angle+=phase*13.;
      size=vec2(.005,.013)*(1.-.32*a);
      tint=vec4(mix(vec3(.028,.087,.006),vec3(.47,.46,.039),c),sin(phase*3.14159));
    }else if(fxHarm.y>0.){
      power=fxHarm.y*.24*fxPlant.w;
      shape=8.;
      p+=vec3(sin(t*2.8+b*23.),cos(t*2.17+a*31.),sin(t*2.+c*20.))*.047;
      angle=sin(a*8.+t*4.);
      size=vec2(.0048,.0038);
      tint=vec4(.069,.033,.012,.86);
    }else {
      power=fxHarm.x*.52;
      shape=6.;
      p=vec3(fract(a+t*.078)*1.5-.75,c*.09,(b-.5)*1.25);
      angle=.065*sin(t*.35+b*21.);
      size=vec2(.12,.029);
      tint=vec4(.62,.382,.155,.11*(1.-smoothstep(.4,.75,abs(p.x))));
    }
  }else{
    power=max(fxSeason.z,max(fxHarm.z,fxHarm.x))*.9*fxPlant.w*fxWoody;
    shape=3.;
    lie=1.;
    p.y=.001+.003*b;
    p.xz+=.27*(seed.xy-.5);
    p.x+=.12*fxHarm.z;
    size=vec2(.006,.011)*(.55+.64*c);
    tint.rgb=mix(vec3(.48,.16,.028),vec3(.93,.56,.052),b);
    if(fxHarm.z>fxSeason.z)tint.rgb*=vec3(.25,.68,.41);
  }
  if(power<key || p.y<-.016) {
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  tint.a*=cycleOpacity*min(1.,(power-key)*22.);
  float cs=cos(angle),sn=sin(angle);
  vec2 d=mat2(cs,sn,-sn,cs)*(position.xy*size)*fxExtent;
  vec4 view=modelViewMatrix*vec4(fxRoot+p*fxExtent,1.);
  // Pitch falling leaves down onto the ground plane as they land.
  view.xyz+=mix(vec3(d,0.),mat3(modelViewMatrix)*vec3(d.x,0.,d.y),lie);
  gl_Position=projectionMatrix*view;
}
