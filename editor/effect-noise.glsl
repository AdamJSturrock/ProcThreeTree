float fxHash(vec3 p) {
  p = fract(p * vec3(.1031, .11369, .13787));
  p += dot(p, p.yxz + 19.19);
  return fract((p.x + p.y) * p.z);
}
float fxNoise(vec3 p) {
  vec3 i = floor(p), t = fract(p);
  t *= t * (3. - 2.*t);
  vec4 xy = vec4(i.xy, i.xy + 1.);
  return mix(
    mix(mix(fxHash(vec3(xy.xy,i.z)),fxHash(vec3(xy.zy,i.z)),t.x),
        mix(fxHash(vec3(xy.xw,i.z)),fxHash(vec3(xy.zw,i.z)),t.x),t.y),
    mix(mix(fxHash(vec3(xy.xy,i.z+1.)),fxHash(vec3(xy.zy,i.z+1.)),t.x),
        mix(fxHash(vec3(xy.xw,i.z+1.)),fxHash(vec3(xy.zw,i.z+1.)),t.x),t.y),t.z);
}
