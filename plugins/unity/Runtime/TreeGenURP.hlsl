#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
CBUFFER_START(UnityPerMaterial)
    float4 _Motion, _Shape, _Underside;
    float _Leaf, _Opacity, _Transmission;
CBUFFER_END
#include "TreeGenWind.hlsl"
TEXTURE2D(_MainTex); SAMPLER(sampler_MainTex);
TEXTURE2D(_NormalMap); SAMPLER(sampler_NormalMap);
TEXTURE2D(_ORM); SAMPLER(sampler_ORM);
struct Vertex
{
    float3 positionOS : POSITION;
    float3 normalOS : NORMAL;
    float4 tangentOS : TANGENT;
    float4 tint : COLOR;
    float2 uv : TEXCOORD0;
    float4 wind : TEXCOORD2;
    UNITY_VERTEX_INPUT_INSTANCE_ID
};
struct Varying
{
    float4 clipPos : SV_POSITION;
    float2 uv : TEXCOORD0;
    float3 positionWS : TEXCOORD1;
    half3 normalWS : TEXCOORD2;
    half4 tangentWS : TEXCOORD3;
    half3 tint : COLOR;
    UNITY_VERTEX_OUTPUT_STEREO
};
Varying TreeVertex(Vertex v)
{
    Varying o = (Varying)0;
    UNITY_SETUP_INSTANCE_ID(v);
    UNITY_INITIALIZE_VERTEX_OUTPUT_STEREO(o);
    o.normalWS = TransformObjectToWorldNormal(v.normalOS);
    o.tangentWS = half4(TransformObjectToWorldDir(v.tangentOS.xyz), v.tangentOS.w*GetOddNegativeScale());
    o.positionWS = TransformObjectToWorld(v.positionOS);
    o.positionWS += TreeGenWind(o.positionWS,o.normalWS,v.positionOS.y,v.wind,GetObjectToWorldMatrix()._m03_m23);
    o.clipPos = TransformWorldToHClip(o.positionWS);
    o.tint = v.tint.rgb;
    o.uv = v.uv;
    return o;
}
half4 Depth(Varying i) : SV_Target
{
    TreeGenCoverage(SAMPLE_TEXTURE2D(_MainTex,sampler_MainTex,i.uv).a,i.clipPos.xy);
    return 0;
}
