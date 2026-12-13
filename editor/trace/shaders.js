export const vertex = /* glsl */ `
void main(){gl_Position=vec4(position.xy,0.,1.);}
`
export const trace = /* glsl */ `
precision highp float;
precision highp int;
uniform sampler2D boxes,faces,attributes,barkColor,barkNormal,barkORM,leafColor,leafNormal,leafORM,panorama;
uniform int nodeCount, bark, vertices, iteration, skyMode, floorMode, bounces;
uniform float skyPower, sunPower, sunSize, skyRotation, groundPower, epsilon;
uniform float transmission, indirect, leafOpacity;
uniform vec3 sunDir;
uniform vec2 resolution;
uniform mat4 camWorld, invProj;
out vec4 result;
const float PI=3.14159265;
uint seed;
float randomFloat(){
  seed=seed*747796405u+2891336453u;
  uint v=((seed>>((seed>>28u)+4u))^seed)*277803737u;
  return float((v>>22u)^v)*(1./4294967296.);
}
vec3 around(vec3 n, float radius){
  vec3 t=normalize(cross(abs(n.y)>.9?vec3(1,0,0):vec3(0,1,0),n));
  float phi=randomFloat()*6.2831853;
  return (t*cos(phi)+cross(n,t)*sin(phi))*radius + n*sqrt(max(0.,1.-radius*radius));
}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float field(vec2 p){
  return .53*noise2(p)+.27*noise2(p*2.13+5.)+.14*noise2(p*4.37)+.06*noise2(p*8.55);
}
vec3 sky(vec3 d, bool primary){
  float c=cos(skyRotation),s=sin(skyRotation);
  vec3 v=vec3(c*d.x+s*d.z,d.y,c*d.z-s*d.x);
  if(skyMode==5) {
    vec2 st=vec2(atan(v.z,v.x)/(2.*PI)+.5,asin(clamp(v.y,-1.,1.))/PI+.5);
    return textureLod(panorama,st,0.).rgb*skyPower;
  }
  float h=clamp(v.y,0.,1.), f=pow(h,.46), a=max(0.,dot(d,sunDir));
  vec3 col;
  if(skyMode==4){
    // Broad studio softboxes in an otherwise neutral room.
    float l=pow(max(0.,dot(v,normalize(vec3(-1.,.55,.3)))),12.);
    float r=pow(max(0.,dot(v,normalize(vec3(.7,.35,-.8)))),20.);
    col=vec3(.37+.49*h+2.7*l+1.8*r);
  } else {
    vec3 horizon=vec3(1.15,1.48,1.88),top=vec3(.14,.48,1.36);
    if(skyMode==1){horizon=vec3(.96,1.05,1.12);top=vec3(.66,.76,.87);}
    if(skyMode==2){horizon=vec3(1.9,.75,.26);top=vec3(.15,.25,.53);}
    if(skyMode==3){horizon=vec3(.58,.44,.58);top=vec3(.026,.065,.235);}
    col=mix(horizon,top,f);
    vec2 p=v.xz/(.19+h)*2.2;
    float cloud=field(p+vec2(3.1,-1.7));
    float mask=smoothstep(skyMode==1?.23:.51,.76,cloud)*smoothstep(.01,.28,h);
    col=mix(col,mix(horizon,vec3(1.45),.23)*(.72+cloud*.47),mask);
    col+=vec3(1.,.78,.47)*pow(a,16.)*sunPower*.072;
    if(primary)col+=vec3(1.,.85,.62)*sunPower*3.*smoothstep(.99955,.99998,a);
  }
  return col*skyPower*mix(.35,1.,smoothstep(-.45,.01,v.y));
}
vec3 ground(vec3 p){
  if(floorMode==1)return vec3(.46);
  vec2 st=p.xz;
  float m=field(st*1.41)*.45+noise2(st*25.)*.2+noise2(st*148.)*.35;
  if(floorMode==2)return mix(vec3(.044,.064,.014),vec3(.28,.39,.083),m*m);
  if(floorMode==3)return mix(vec3(.053,.024,.012),vec3(.31,.148,.061),m*m);
  if(floorMode==4)return mix(vec3(.41,.254,.103),vec3(.94,.78,.51),m);
  return mix(vec3(.63,.72,.84),vec3(.96,.99,1.),m);
}
vec4 readAt(sampler2D t,int i){return texelFetch(t,ivec2(i&2047,i>>11),0);}
vec4 attrib(int i){return readAt(attributes,i);}
struct Hit {float t; int tri; vec3 bary;};
Hit intersectScene(vec3 o,vec3 d, bool shadow,out vec3 visibility){
  visibility=vec3(1);
  Hit hit=Hit(1.e7,-1,vec3(0));
  if(floorMode!=0 && d.y<-.000001 && o.y>0.){hit.t=-o.y/d.y;hit.tri=-2;}
  vec3 inv=1./mix(d,vec3(1.e-9),lessThan(abs(d),vec3(1.e-9)));
  int i=0;
  while(i<nodeCount){
    vec4 lo=readAt(boxes,i*2),hi=readAt(boxes,i*2+1);
    vec3 p=(lo.xyz-o)*inv,q=(hi.xyz-o)*inv;
    vec3 nearV=min(p,q),farV=max(p,q);
    float nearT=max(max(nearV.x,nearV.y),max(nearV.z,0.));
    float farT=min(min(farV.x,farV.y),min(farV.z,hit.t));
    if(nearT>farT+epsilon){i=int(lo.w);continue;}
    i++;
    int packedLeaf=int(hi.w);
    if(packedLeaf==0)continue;
    int first=packedLeaf>>3;
    for(int j=0;j<(packedLeaf&7);j++){
      int face=3*(first+j);
      vec4 a=readAt(faces,face),b=readAt(faces,face+1),c=readAt(faces,face+2);
      vec3 e1=b.xyz-a.xyz,e2=c.xyz-a.xyz, h=cross(d,e2);
      float det=dot(h,e1);
      if(abs(det)<1.e-12)continue;
      vec3 t=o-a.xyz;
      float u=dot(t,h)/det;
      if(u<0.||u>1.)continue;
      vec3 k=cross(t,e1);
      float v=dot(d,k)/det;
      if(v<0.||u+v>1.)continue;
      float dist=dot(e2,k)/det;
      if(dist>=hit.t||dist<epsilon)continue;
      vec3 weights=vec3(1.-u-v,u,v);
      if(int(a.w)>=bark){
        vec2 uv=attrib(2*int(a.w)).xy*weights.x+attrib(2*int(b.w)).xy*u+attrib(2*int(c.w)).xy*v;
        vec4 sampleLeaf=textureLod(leafColor,uv,0.);
        if(sampleLeaf.a<.43)continue;
        // Stochastic coverage applies to primary, indirect and shadow rays.
        if(leafOpacity<1. && randomFloat()>=leafOpacity)continue;
        // Multiply forward transmission along the sun connection. Products
        // commute, so no sorted hit list or repeated traversal is needed.
        if(shadow && transmission>0.){
          visibility*=transmission*.45*sqrt(sampleLeaf.rgb);
          if(max(visibility.r,max(visibility.g,visibility.b))>.002)continue;
        }
      }
      hit=Hit(dist,face,weights);
      if(shadow)return hit;
    }
  }
  return hit;
}
vec3 decode(vec2 e){
  vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
  n.xy-=sign(n.xy)*max(0.,-n.z);
  return normalize(n);
}
struct Surface{vec3 albedo;vec3 n;vec3 geometric;float rough;bool leaf;};
Surface materialAt(Hit hit,vec3 d,vec3 p){
  if(hit.tri==-2)return Surface(min(vec3(.98),ground(p)*groundPower),vec3(0,1,0),vec3(0,1,0),.91,false);
  vec4 a=readAt(faces,hit.tri),b=readAt(faces,hit.tri+1),c=readAt(faces,hit.tri+2);
  ivec3 id=ivec3(a.w,b.w,c.w);
  bool leaf=id.x>=bark;
  vec3 w=hit.bary;
  vec4 A=attrib(2*id.x),B=attrib(2*id.y),C=attrib(2*id.z);
  vec4 tint=attrib(2*id.x+1)*w.x+attrib(2*id.y+1)*w.y+attrib(2*id.z+1)*w.z;
  vec2 uv=A.xy*w.x+B.xy*w.y+C.xy*w.z;
  vec3 geo=normalize(cross(b.xyz-a.xyz,c.xyz-a.xyz));
  if(dot(geo,d)>0.)geo=-geo;
  vec3 n=normalize(decode(A.zw)*w.x+decode(B.zw)*w.y+decode(C.zw)*w.z);
  if(dot(n,geo)<0.)n=-n;
  vec3 albedo,normal;
  vec2 orm;
  if(leaf){
    albedo=textureLod(leafColor,uv,0.).rgb;
    normal=textureLod(leafNormal,uv,0.).rgb;
    orm=textureLod(leafORM,uv,0.).rg;
  }else{
    albedo=textureLod(barkColor,uv,0.).rgb;
    normal=textureLod(barkNormal,uv,0.).rgb;
    orm=textureLod(barkORM,uv,0.).rg;
    if(tint.w>0.){
      ivec3 extra=id+2*vertices;
      vec2 j=attrib(extra.x).xy*w.x+attrib(extra.y).xy*w.y+attrib(extra.z).xy*w.z;
      float f=smoothstep(0.,1.,tint.w);
      albedo=mix(albedo,textureLod(barkColor,j,0.).rgb,f);
      normal=mix(normal,textureLod(barkNormal,j,0.).rgb,f);
      orm=mix(orm,textureLod(barkORM,j,0.).rg,f);
    }
  }
  vec2 du=B.xy-A.xy,dv=C.xy-A.xy;
  vec3 t=(b.xyz-a.xyz)*dv.y-(c.xyz-a.xyz)*du.y;
  t-=n*dot(n,t);
  if(dot(t,t)>1.e-15){
    float handed=du.x*dv.y-du.y*dv.x<0.?-1.:1.;
    t=normalize(t)*handed;
    vec3 bitangent=cross(n,t)*handed*sign(dot(cross(b.xyz-a.xyz,c.xyz-a.xyz),n));
    n=normalize(mat3(t,bitangent,n)*(normal*2.-1.));
  }
  if(dot(n,d)>-.001)n=geo;
  return Surface(clamp(albedo*mix(tint.rgb,sqrt(max(tint.rgb,vec3(0.))),.78)*mix(1.,orm.r,.28)*(leaf?1.36:1.16),0.,.98),n,geo,orm.g,leaf);
}
// Smith masking for a GGX microfacet distribution. The same distribution
// is used for the explicit sun connection and indirect glossy paths.
float masking(float cosine,float a2){
  return 2.*cosine/(cosine+sqrt(a2+(1.-a2)*cosine*cosine));
}
float fresnel(float cosine){
  return .04+.96*pow(clamp(1.-cosine,0.,1.),5.);
}
vec3 radiance(vec3 origin,vec3 dir){
  vec3 total=vec3(0),weight=vec3(1);
  for(int depth=0;depth<=8;depth++){
    vec3 visibility;
    Hit hit=intersectScene(origin,dir,false,visibility);
    if(hit.tri==-1){total+=weight*sky(dir,depth==0);break;}
    vec3 p=origin+dir*hit.t;
    Surface m=materialAt(hit,dir,p);
    if(hit.tri==-2 && depth==0){
      float fog=smoothstep(42.,370.,hit.t);
      total+=weight*sky(dir,true)*fog;
      weight*=1.-fog;
      if(fog>=1.)break;
    }
    // Split thin foliage between reflected light, diffuse backlighting and
    // the forward component applied to shadow connections. Wood is opaque.
    float through=m.leaf?transmission:0.;
    vec3 diffuse=.96*m.albedo*(1.-through);
    vec3 back=.96*through*.55*mix(m.albedo,sqrt(m.albedo),.52);
    vec3 offset=m.geometric*epsilon*2.;
    vec3 v=-dir;
    float nv=max(.001,dot(m.n,v));
    float a2=pow(clamp(m.rough,.16,1.),4.);
    vec3 l=around(sunDir,sunSize*sqrt(randomFloat()));
    float nl=dot(m.n,l);
    bool front=dot(l,m.geometric)>0.;
    if(sunPower>0. && l.y>0. && (front?nl>0.:through>0. && nl<0.)){
      vec3 start=p+(front?offset:-offset);
      Hit blocker=intersectScene(start,l,true,visibility);
      if(blocker.tri==-1){
        vec3 sun=skyMode==2?vec3(1.,.57,.29):skyMode==3?vec3(.72,.76,1.):vec3(1.,.935,.83);
        vec3 response=back*(-nl);
        if(front){
          vec3 h=normalize(l+v);
          float nh=max(0.,dot(m.n,h));
          float denom=1.+nh*nh*(a2-1.);
          float spec=a2*fresnel(dot(v,h))*masking(nv,a2)*masking(nl,a2)/(4.*nv*denom*denom);
          response=diffuse*nl+spec;
        }
        total+=weight*visibility*sun*(sunPower/PI)*response;
      }
    }
    if(depth>=bounces || indirect==0.)break;
    // Apply the user gain once, regardless of how many surfaces the path visits.
    if(depth==0)weight*=indirect;
    float glossy=clamp(fresnel(nv)+.06*(1.-m.rough),.05,.48);
    if(randomFloat()<glossy){
      float u=randomFloat();
      vec3 h=around(m.n,sqrt(u*a2/(1.+(a2-1.)*u)));
      float vh=dot(v,h);
      dir=reflect(-v,h);
      float no=max(0.,dot(m.n,dir));
      if(vh<=0.||no<=0.||dot(dir,m.geometric)<=0.)break;
      weight*=fresnel(vh)*masking(nv,a2)*masking(no,a2)*vh/
        max(1.e-7,nv*dot(m.n,h)*glossy);
      origin=p+offset;
    }else{
      float probability=through*.7;
      bool pass=randomFloat()<probability;
      dir=around(pass?-m.n:m.n,sqrt(randomFloat()));
      if((dot(m.geometric,dir)<0.)!=pass)dir=reflect(dir,m.geometric);
      origin=p+(pass?-offset:offset);
      weight*=(pass?back/probability:diffuse/(1.-probability))/(1.-glossy);
    }
    if(depth>=1){
      float chance=clamp(max(weight.r,max(weight.g,weight.b)),.12,.95);
      if(randomFloat()>chance)break;
      weight/=chance;
    }
  }
  return total;
}
void main(){
  uvec2 pixel=uvec2(gl_FragCoord.xy);
  uint pixelSeed=pixel.x+pixel.y*65537u;
  seed=pixelSeed;
  // Start at pixel centres, then use a per-pixel rotated low-discrepancy
  // sequence for subpixel coverage. Bounce directions use an independent seed.
  vec2 shift=vec2(randomFloat(),randomFloat());
  vec2 jitter=iteration==0?vec2(0):fract(shift+vec2(.754877666,.569840296)*float(iteration))-.5;
  seed=pixelSeed^(uint(iteration+1)*2654435769u);
  vec2 ndc=(gl_FragCoord.xy+jitter)*2./resolution-1.;
  vec4 view=invProj*vec4(ndc,1.,1.);
  vec3 dir=normalize(mat3(camWorld)*view.xyz);
  vec3 color=radiance(camWorld[3].xyz,dir);
  result=vec4(any(isnan(color))?vec3(0):clamp(color,0.,32.),1.);
}
`
export const display = /* glsl */ `
uniform sampler2D accumulation;
uniform vec2 canvasSize;
uniform float exposure;
uniform bool denoise;
out vec4 result;
void main(){
  vec4 value=texture(accumulation,gl_FragCoord.xy/canvasSize);
  vec3 c=value.rgb/max(1.,value.a);
  // Filter the displayed preview only. The linear accumulation remains intact.
  if(denoise && value.a<16.){
    vec2 stepUV=1./vec2(textureSize(accumulation,0));
    vec3 sum=c;
    float weight=1.;
    vec3 centre=sqrt(c);
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
      if(x==0&&y==0)continue;
      vec4 sampleValue=texture(accumulation,gl_FragCoord.xy/canvasSize+vec2(x,y)*stepUV);
      vec3 colour=sampleValue.rgb/max(1.,sampleValue.a);
      vec3 delta=sqrt(colour)-centre;
      float w=exp(-dot(delta,delta)*(15.+2.*value.a))*(1.-value.a/16.)*.38;
      sum+=colour*w;weight+=w;
    }
    c=sum/weight;
  }
  c*=exposure;
  // Gentle highlight rolloff, preserving dark bark contrast.
  c=c*(1.+c*.09)/(1.+c);
  result=vec4(sRGBTransferOETF(vec4(clamp(c,0.,1.),1.)).rgb,1.);
}
`
