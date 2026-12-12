// All distances are object-space fractions of the largest model dimension.
// The shadow and colour passes use the same anchored masks, including holes.
uniform vec4 fxSeason, fxAir, fxHarm, fxPlant;
uniform vec3 fxRoot;
uniform float fxExtent, fxTime, fxWoody;

// Hot, exposed clumps age first. Use a single seeded rank for each blade
// wherever the source geometry has discrete leaves.
vec4 fxWear(vec3 p, float blade) {
  float patchiness = fxNoise(p*7.4 + 3.)*.64 + fxNoise(p*19.7)*.36;
  float rank = blade < 0. ? fxNoise(p*87.) : blade;
  float bite = 0.;
  if(fxHarm.y > 0.) {
    bite = fxNoise(p*140.) + .35*(patchiness-.5) + .42*fxHarm.y - .16;
  }
  float burn = 0.;
  if(fxHarm.w > 0.) {
    float plume = fxNoise(p*vec3(13.,3.,13.))*.38 + fxNoise(p*vec3(58.,16.,58.))*.18;
    burn = 1.4*fxHarm.w - p.y - .58 + plume + (patchiness-.5)*.32;
  }
  return vec4(patchiness, rank, bite, burn);
}

// Each patch has a few clusters of irregular bites with translucent yellowing
// and a brown margin. A UV-space mask retains detail when inspecting one blade.
float fxBites(vec2 uv,float rank) {
  vec2 cells=uv*19.+rank*2.;
  vec2 tile=floor(cells);
  float susceptible=fxHash(vec3(tile,rank+1.));
  vec2 offset=vec2(fxHash(vec3(tile,1.)),fxHash(vec3(tile,2.)))-.5;
  vec2 local=fract(cells)-.5+.53*offset;
  float edge=length(local*vec2(1.,1.23))+.093*fxNoise(vec3(cells*9.,rank));
  float size=smoothstep(.88,1.35,susceptible+.84*fxHarm.y)*.24;
  return .81+1.5*(size-edge);
}

void fxCull(vec3 p, float leaf, vec4 wear) {
  if(leaf < .48) return;
  float fall = smoothstep(.13,1.,fxSeason.w) * fxPlant.x * 1.03;
  fall = max(fall, .18*fxPlant.x*smoothstep(.65,1.,fxSeason.z));
  // Loss is concentrated on the windward side. Dryness favours the exposed crown.
  fall = max(fall,fxHarm.z * smoothstep(-.25,.17,-p.x+.25*(wear.x-.5)) * 1.35);
  fall = max(fall,fxHarm.x * max(0.,p.y-.42) * .85);
  if(fxHarm.w>0.) fall=max(fall,smoothstep(-.04,.37,wear.w));
  if(wear.y < fall || wear.z > .84) discard;
}

void fxPaint(inout vec3 c, inout float rough, out vec3 glow, vec3 p, float up, float leaf, vec4 wear) {
  glow = vec3(0.);
  float lightness = dot(c,vec3(.25,.6,.15));
  float pigment = clamp(.044+2.85*lightness,.035,1.08);
  float age = clamp(wear.x + (p.y-.55)*.52 + (wear.y-.5)*.34,0.,1.);
  float grain = fxNoise(p*64. + vec3(24.,3.,7.));
  float lush = wear.y*.34 + wear.x*.66;
  vec3 bark = c;
  vec3 foliage = c;
  // Flush, mature canopy, late pigments and residual winter needles.
  if(fxSeason.x>0.) {
    vec3 spring = mix(vec3(.105,.43,.043),vec3(.68,1.15,.16),smoothstep(.17,.86,age));
    float bloom = smoothstep(.65,.82,wear.x+.18*(wear.y-.5))*(1.-fxPlant.y)*fxWoody;
    spring=mix(spring,vec3(1.47,.58,.77),bloom);
    foliage=mix(c,spring*pigment,fxSeason.x);
    bark*=mix(vec3(1.),vec3(.94,1.09,.94),fxSeason.x);
  }
  if(fxSeason.y>0.) {
    vec3 summer = mix(vec3(.014,.19,.085),vec3(.27,.83,.058),smoothstep(.28,.8,lush));
    foliage=mix(c,pigment*summer,fxSeason.y);
    bark*=mix(vec3(1.),vec3(1.06,.95,.83),fxSeason.y);
  }
  if(fxSeason.z>0.) {
    float stage = clamp(age*1.24+fxSeason.z*.44-.32,0.,1.);
    vec3 autumn=mix(vec3(.35,.37,.032),vec3(1.6,.79,.052),smoothstep(.02,.36,stage));
    autumn=mix(autumn,vec3(1.29,.19,.008),smoothstep(.36,.64,stage));
    autumn=mix(autumn,vec3(.75,.025,.012),smoothstep(.67,.88,stage));
    foliage=mix(c,autumn*pigment,min(1.,fxSeason.z*1.25));
    bark*=mix(vec3(1.),vec3(1.21,.96,.77),fxSeason.z);
  }
  if(fxSeason.w>0.) {
    vec3 needles=mix(vec3(.53,.28,.12),vec3(.047,.235,.19),fxPlant.y);
    foliage=mix(c,needles*pigment,fxSeason.w);
    bark=mix(c,vec3(.76,.88,1.03)*lightness,fxSeason.w);
  }
  if(fxHarm.x>0.) {
    float dry=smoothstep(.56,.89,age+fxHarm.x*.74);
    foliage=mix(foliage,pigment*mix(vec3(1.28,.87,.26),vec3(.52,.16,.025),grain),dry);
    bark=mix(bark,lightness*vec3(1.49,1.12,.8),fxHarm.x);
    rough=mix(rough,.98,fxHarm.x);
  }
  if(fxHarm.y>0.) {
    foliage=mix(foliage,pigment*vec3(1.47,.81,.024),smoothstep(.64,.74,wear.z));
    foliage=mix(foliage,pigment*vec3(.28,.064,.018),smoothstep(.73,.84,wear.z));
    bark*=1.-smoothstep(.77,.86,wear.z)*.68;
  }
  if(fxHarm.z>0.) {
    float torn=smoothstep(.04,.33,-p.x+.32*(wear.x-.5)+.09*grain)*fxHarm.z;
    foliage=mix(foliage,vec3(.66,.42,.18)*pigment,torn);
    float scar=smoothstep(.62,.8,grain+.12*p.y-.22*p.x);
    bark=mix(bark,vec3(.53,.29,.095)*(.42+lightness),scar*torn);
  }
  // Preserve the warmer pigments of fruit and flowers on non-woody plants.
  if(fxWoody<.5 && leaf>.5) {
    float flower=smoothstep(.15,.53,max(c.r,c.b)-c.g);
    foliage=mix(foliage,c,flower);
  }
  c=mix(bark,foliage,leaf);
  if(fxHarm.w>0.) {
    float hot=wear.w;
    float soot=smoothstep(-.16,.05,hot);
    c=mix(c,vec3(.116,.034,.01)*pigment,smoothstep(-.28,-.06,hot));
    c=mix(c,vec3(.052,.046,.044)*(.045+lightness+grain*.22),soot);
    // Narrow incandescent fissures in cooler carbon follow the grain.
    float split=fxNoise(p*vec3(233.,55.,233.)+grain*.72);
    float seam=1.-smoothstep(.009,.057,abs(split-.5));
    float heat=soot*smoothstep(.46,.87,grain)*seam;
    heat+=.59*(1.-smoothstep(.005,.051,abs(hot+.024)))*grain;
    glow=vec3(2.05,.224,.013)*heat*(.86+.14*sin(fxTime*4.+grain*19.));
    rough=mix(rough,.92,soot);
  }
  if(fxAir.w>0.) {
    float film=.43*wear.x+.42*grain+.26*up+.36*(1.-p.y)-.25*leaf;
    float moss=smoothstep(.77,.91,film+fxAir.w*.64-.32)*min(1.,fxAir.w*2.);
    c=mix(c,mix(vec3(.015,.053,.006),vec3(.27,.43,.042),grain)*(.42+pigment),moss);
    rough=mix(rough,.92,moss);
  }
  if(fxAir.x>0.) {
    float wet=fxAir.x*clamp(.94+.25*up+.23*(grain-.5),0.,1.);
    c*=mix(vec3(1.),vec3(.37,.51,.61),wet);
    rough=mix(rough,.145,wet);
  }
  float snow = max(fxAir.y,fxSeason.w*.82);
  if(snow>0.) {
    float shelf=up*.54 + .51*grain + .46*wear.x + .1*leaf;
    float cover=smoothstep(.99,1.14,shelf+snow*.85-.34)*min(1.,snow*2.5);
    c=mix(c,vec3(.69,.805,.92)*(.48+grain*.44+min(.22,lightness)),cover);
    rough=mix(rough,.78,cover);
  }
}
vec3 fxVeil(vec3 radiance,vec3 p) {
  if(fxAir.z<=0.)return radiance;
  float air=fxNoise(p*vec3(4.,8.,4.)+vec3(fxTime*.052,0.,.3));
  float fog=fxAir.z*clamp(.16+.61*exp(-2.65*max(0.,p.y))+.3*(air-.42),0.,.91);
  return mix(radiance,vec3(.57,.671,.71),fog);
}
