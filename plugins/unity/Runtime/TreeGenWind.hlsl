#ifndef TREEGEN_WIND_INCLUDED
#define TREEGEN_WIND_INCLUDED
float4 _TreeZone, _TreeOrigin;
float _TreePulse;

float3 TreeGenWind(float3 pos, float3 normalWS, float localY, float4 data, float2 origin)
{
    float2 dir=_Shape.yz;
    float strength=_Motion.x;
    float t=_Time.y*_Motion.y;
    if (_TreeZone.w > 0)
    {
        float3 flow=_TreeOrigin.xyz;
        if (_TreeOrigin.w > 0)
        {
            flow=pos-flow;
            strength*=saturate(1-length(flow)/_TreeOrigin.w);
        }
        dir=flow.xz/max(.001,length(flow.xz));
        strength*=clamp(_TreeZone.x*(1+_TreeZone.z*sin(_Time.y*_TreePulse*6.283185)
            +.15*_TreeZone.y*sin(t*5+pos.x)), -2, 2);
    }
    float gust=sin(t*1.72+dot(pos.xz,float2(.35,.22)));
    float h=saturate(localY/max(.001,_Shape.x));
    float sway=h*h*min(1.,_Shape.x*.55)*(.084+.112*gust+.047*sin(t*2.45+pos.y));
    float phase=data.y*6.283185+dot(origin,float2(.21,.33));
    float a=t*(_Motion.w>0 ? _Motion.w*6.283185 : 8.+7.*data.z)+phase;
    float tip=data.x*data.x*data.w*_Motion.z*(.055+.13*data.z)*(.78+.27*gust);
    float3 d=float3(dir.x,0,dir.y)*sway+tip*(normalWS*(sin(a)+.34*sin(a*1.71+phase))
        +float3(dir.x,.35,dir.y)*.48*cos(a));
    return d*strength;
}
void TreeGenCoverage(float alpha, float2 pixel)
{
    if (_Leaf>.5)
    {
        clip(alpha-.43);
        clip(_Opacity-frac(52.982*frac(dot(floor(pixel),float2(.06711,.005838))))-.00001);
    }
}
#endif
