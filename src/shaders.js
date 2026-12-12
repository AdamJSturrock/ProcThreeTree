const encodeNormal = `vec2 oct(vec3 n){
 n/=dot(abs(n),vec3(1));
 if(n.z<0.)n.xy=(1.-abs(n.yx))*mix(vec2(-1),vec2(1),step(vec2(0),n.xy));
 return n.xy*.5+.5;
}
`
const decodeNormal = `vec3 unfold(vec2 p){
 p=p*2.-1.;
 vec3 n=vec3(p,1.-abs(p.x)-abs(p.y));
 n.xy-=sign(n.xy)*max(0.,-n.z);
 return normalize(n);
}
`
export const captureVertex = `
out vec2 tex;out vec3 N, tint,point;
void main(){
 tex=uv;N=normal;tint=color.rgb;point=position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
export const captureFragment = `
uniform sampler2D albedo,normals,orm;
uniform bool leaf;
in vec2 tex;in vec3 N,tint,point;
layout(location=0) out vec4 baseOut;
layout(location=1) out vec4 dataOut;
${encodeNormal}
void main(){
 vec4 c=texture(albedo,tex);
 vec3 map=texture(normals,tex).xyz*2.-1.;
 vec2 prop=texture(orm,tex).rg;
 vec3 n=normalize(N);
 vec3 dx=dFdx(point),dy=dFdy(point);
 vec2 u=dFdx(tex),v=dFdy(tex);
 vec3 tx=cross(dy,n),ty=cross(n,dx);
 vec3 t=tx*u.x+ty*v.x,b=tx*u.y+ty*v.y;
 float inv=inversesqrt(max(1e-9,max(dot(t,t),dot(b,b))));
 n=normalize(n*map.z+(t*map.x+b*map.y)*inv);
 if(leaf&&c.a<.43)discard;
 baseOut=vec4(sqrt(c.rgb*tint*mix(1.,prop.r,.55)),1.);
 dataOut=vec4(oct(n),gl_FragCoord.z,prop.g);
}`
export const resolveFragment = `
${encodeNormal}
${decodeNormal}
in vec2 tex;uniform sampler2D base,surface;
layout(location=0) out vec4 a;
layout(location=1) out vec4 b;
void main(){
 ivec2 px=ivec2(tex*vec2(textureSize(base,0))/float(SS))*SS;
 a=vec4(0);b=vec4(0);vec3 n=vec3(0.);
 for(int i=0;i<SS;i++)for(int j=0;j<SS;j++){
  vec4 c=texelFetch(base,px+ivec2(i,j),0);
  vec4 s=texelFetch(surface,px+ivec2(i,j),0);
  a+=c;b+=s;n+=unfold(s.xy)*c.a;
 }
 if(dot(n,n)>.00001)b.xy=oct(n)*a.a;
 a/=float(SS*SS);b/=float(SS*SS);
}`
const common = `
uniform float grid,tile,radius;
varying vec3 point;
flat varying vec3 towardEye;
flat varying vec3 localEye;
#ifdef ADAPTIVE_VIEW
flat varying float detail;
#endif
flat varying mat3 rotation;
flat varying vec3 eyeCenter;
flat varying float extent;
flat varying vec3 tint;
mat3 basis(vec3 d){
 vec3 right=abs(d.y)>.99999?vec3(1,0,0):normalize(cross(vec3(0,1,0),d));
 return mat3(right,cross(d,right),d);
}`
export const viewVertex =
  common +
  `
uniform vec3 center;
#include <fog_pars_vertex>
void main(){
 tint=vec3(1.);
 #if defined(USE_INSTANCING_COLOR) && !defined(DEPTH_ONLY)
 tint=instanceColor;
 // A near tree is rendered as a mesh, retaining the atlas for its shadow.
 if(tint.g==0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 #endif
 mat4 mv=modelViewMatrix;
 #ifdef USE_INSTANCING
 mv=mv*instanceMatrix;
 #endif
 eyeCenter=(mv*vec4(center,1)).xyz;
 float scale=length(mv[0].xyz);
 extent=scale*radius;
 rotation=mat3(mv)/scale;
 #ifdef USE_FOG
 vFogDepth=-eyeCenter.z;
 #endif
 // Transform the eye into this tree's capture space, including its yaw
 // and non-uniform scale. An orthographic pass has parallel view rays.
 localEye=inverse(rotation)*(isOrthographic?vec3(0,0,1):-eyeCenter);
 towardEye=normalize(localEye);
 #ifdef ADAPTIVE_VIEW
 float size=radius*max(scale,max(length(mv[1].xyz),length(mv[2].xyz)));
 float fraction=size*projectionMatrix[1][1]/(isOrthographic?1.:max(.001,length(eyeCenter)));
 detail=smoothstep(.055,.115,fraction);
 #endif
 float zoom=isOrthographic?1.:inversesqrt(max(.5,1.-extent*extent/dot(eyeCenter,eyeCenter)));
 point=basis(towardEye)*vec3(position.xy*zoom/radius,0.);
 gl_Position=projectionMatrix*vec4(eyeCenter+rotation*point*extent,1.);
}`
export const viewFragment =
  common +
  `
#include <fog_pars_fragment>
uniform sampler2D pigment,details;
uniform mat4 projectionMatrix;
uniform vec3 ambientLightColor;
#if NUM_DIR_LIGHTS > 0
struct DirectionalLight {vec3 direction; vec3 color;};
uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
#endif
#if NUM_HEMI_LIGHTS > 0
struct HemisphereLight {vec3 direction;vec3 skyColor;vec3 groundColor;};
uniform HemisphereLight hemisphereLights[NUM_HEMI_LIGHTS];
#endif
${decodeNormal}
vec2 coord(vec2 id,vec2 xy){
 vec2 uv=xy*.5+.5;
 return (id+clamp(uv,vec2(.5/tile),vec2(1.-.5/tile)))/grid;
}
vec3 normalSum=vec3(0),colorSum=vec3(0);
float depthSum=0.,coverage=0.,roughSum=0.;
void tap(vec2 id,float weight,vec3 ray){
 if(weight<.001)return;
 #ifdef SINGLE_VIEW
 vec3 d=towardEye;
 #elif defined(RING_VIEW)
 float angle=6.28318530718*(id.x+grid*id.y)/(grid*grid);
 vec3 d=vec3(sin(angle),0.,cos(angle));
 #else
 vec2 k=id/(grid-1.);
 vec2 h=vec2(k.x+k.y-1.,k.x-k.y);
 vec3 d=normalize(vec3(h.x,max(0.,1.-abs(h.x)-abs(h.y)),h.y));
 #endif
 mat3 frame=transpose(basis(d));
 vec3 q=frame*point,v=frame*ray;
 vec2 uv=coord(id,q.xy);
 vec4 c=texture2D(pigment,uv),s=texture2D(details,uv);
 float denom=max(.35,v.z);
 #ifndef FAST_VIEW
 #ifdef ADAPTIVE_VIEW
 if(detail>0.){
 #endif
 // Reproject the first hit along the actual view ray into the capture plane.
 float z=c.a>.06?1.-2.*s.b/c.a:0.;
 vec2 corrected=coord(id,q.xy+v.xy*((z-q.z)/denom));
 vec4 cc=texture2D(pigment,corrected),ss=texture2D(details,corrected);
 #ifdef ADAPTIVE_VIEW
 if(cc.a>.05){c=mix(c,cc,detail);s=mix(s,ss,detail);}
 else weight*=1.-.28*detail;
 #else
 if(cc.a>.05){c=cc;s=ss;}
 else weight*=.72;
 #endif
 #ifdef ADAPTIVE_VIEW
 }
 #endif
 #endif
 if(c.a<.04)return;
 s/=c.a;
 float w=c.a*weight;
 #ifdef SINGLE_VIEW
 normalSum+=basis(towardEye)*unfold(s.rg)*w;
 #else
 normalSum+=unfold(s.rg)*w;
 depthSum+=clamp((1.-2.*s.b-q.z)/denom,-1.,1.)*w;
 #endif
 vec3 albedo=c.rgb/c.a;
 colorSum+=albedo*albedo*w;
 roughSum+=s.a*w;coverage+=w;
}
void main(){
 vec3 d=normalize(vec3(towardEye.x,max(0.,towardEye.y),towardEye.z)+vec3(0,.00001,0));
 d/=dot(abs(d),vec3(1));
 vec2 p=(.5+.5*vec2(d.x+d.z,d.x-d.z))*(grid-1.);
 vec3 ray=isOrthographic?towardEye:normalize(localEye-point*extent);
 #ifdef SINGLE_VIEW
 tap(vec2(0),1.,ray);
 #elif defined(RING_VIEW)
 float theta=atan(towardEye.x,towardEye.z+1e-7);
 float index=mod(floor(theta*(grid*grid)/6.28318530718+.5),grid*grid);
 tap(vec2(mod(index,grid),floor(index/grid)),1.,ray);
 #elif defined(FAST_VIEW)
 tap(floor(p+.5),1.,ray);
 #else
 #ifdef ADAPTIVE_VIEW
 // Fade out the secondary captures as the projected tree shrinks.
 // Distant instances use a single pair of texture reads.
 if(detail<=0.){tap(floor(p+.5),1.,ray);}
 else {
 #endif
 vec2 a=min(floor(p),vec2(grid-2.)),f=p-a;
 #ifdef ADAPTIVE_VIEW
 f=mix(floor(f+.5),f,detail);
 #endif
 tap(a,1.-max(f.x,f.y),ray);
 tap(a+(f.x>f.y?vec2(1,0):vec2(0,1)),abs(f.x-f.y),ray);
 tap(a+1.,min(f.x,f.y),ray);
 #ifdef ADAPTIVE_VIEW
 }
 #endif
 #endif
 if(coverage<.39) discard;
 #ifndef DEPTH_ONLY
 vec3 V=normalize(rotation*ray);
 vec3 n=normalize(transpose(inverse(rotation))*normalSum);
 float rough=clamp(roughSum/coverage,.12,1.);
 vec3 light=ambientLightColor,spec=vec3(0);
 #if NUM_HEMI_LIGHTS > 0
 for(int i=0;i<NUM_HEMI_LIGHTS;i++){
  HemisphereLight l=hemisphereLights[i];
  light+=mix(l.groundColor,l.skyColor,.5+.5*dot(n,l.direction));
 }
 #endif
 #if NUM_DIR_LIGHTS > 0
 for(int i=0;i<NUM_DIR_LIGHTS;i++){
  DirectionalLight l=directionalLights[i];
  float nl=max(0.,dot(n,l.direction));
  light+=l.color*(.125+.74*nl);
  spec+=l.color*.014*nl*pow(max(0.,dot(n,normalize(V+l.direction))),2./pow(rough,4.));
 }
 #endif
 #endif
 vec3 hit=eyeCenter+extent*rotation*(point+ray*(depthSum/coverage));
 vec4 clip=projectionMatrix*vec4(hit,1.);
 gl_FragDepth=clamp(.5+.5*clip.z/clip.w,0.,1.);
 #ifdef DEPTH_ONLY
 gl_FragColor=vec4(vec3(gl_FragDepth),1.);
 #else
 gl_FragColor=vec4(tint*colorSum/coverage*light*.31831+spec,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
 #endif
}`
