#define PREFER_HALF 0
#define _DOUBLESIDED_ON
#define _REQUIRE_UV3
#define HAVE_MESH_MODIFICATION
#include "Packages/com.unity.render-pipelines.core/ShaderLibrary/Common.hlsl"
#include "Packages/com.unity.render-pipelines.high-definition/Runtime/ShaderLibrary/ShaderVariables.hlsl"
#include "Packages/com.unity.render-pipelines.high-definition/Runtime/RenderPipeline/ShaderPass/FragInputs.hlsl"
#include "Packages/com.unity.render-pipelines.high-definition/Runtime/RenderPipeline/ShaderPass/ShaderPass.cs.hlsl"

CBUFFER_START(UnityPerMaterial)
    float4 _Motion, _Shape, _Underside;
    float _Leaf, _Opacity, _Transmission;
CBUFFER_END
#include "TreeGenWind.hlsl"
TEXTURE2D(_MainTex); SAMPLER(sampler_MainTex);
TEXTURE2D(_NormalMap); SAMPLER(sampler_NormalMap);
TEXTURE2D(_ORM); SAMPLER(sampler_ORM);

#include "Packages/com.unity.render-pipelines.high-definition/Runtime/Material/Material.hlsl"
#if SHADERPASS == SHADERPASS_FORWARD
    #ifndef SHADER_STAGE_FRAGMENT
        #define SHADOW_LOW
        #ifndef USE_FPTL_LIGHTLIST
            #define USE_FPTL_LIGHTLIST
        #endif
    #endif
    #include "Packages/com.unity.render-pipelines.high-definition/Runtime/Lighting/Lighting.hlsl"
    #define HAS_LIGHTLOOP
    #include "Packages/com.unity.render-pipelines.high-definition/Runtime/Lighting/LightLoop/LightLoopDef.hlsl"
    #include "Packages/com.unity.render-pipelines.high-definition/Runtime/Material/Lit/Lit.hlsl"
    #include "Packages/com.unity.render-pipelines.high-definition/Runtime/Lighting/LightLoop/LightLoop.hlsl"
#else
    #include "Packages/com.unity.render-pipelines.high-definition/Runtime/Material/Lit/Lit.hlsl"
#endif
#include "Packages/com.unity.render-pipelines.high-definition/Runtime/Material/Lit/ShaderPass/LitSharePass.hlsl"
#include "Packages/com.unity.render-pipelines.high-definition/Runtime/Material/BuiltinUtilities.hlsl"

AttributesMesh ApplyMeshModification(AttributesMesh input, float3 timeParameters)
{
    float3 pos = GetAbsolutePositionWS(TransformObjectToWorld(input.positionOS));
    float3 origin = GetAbsolutePositionWS(TransformObjectToWorld(float3(0,0,0)));
    float3 d = TreeGenWind(pos,TransformObjectToWorldNormal(input.normalOS),input.positionOS.y,
        float4(input.uv2,input.uv3),origin.xz);
    input.positionOS += mul((float3x3)GetWorldToObjectMatrix(),d);
    return input;
}

void GetSurfaceAndBuiltinData(FragInputs input, float3 V, inout PositionInputs posInput,
    out SurfaceData s, out BuiltinData b)
{
    float2 uv = input.texCoord0.xy;
    float4 base = SAMPLE_TEXTURE2D(_MainTex,sampler_MainTex,uv);
    TreeGenCoverage(base.a,input.positionSS.xy);
    float3 orm = SAMPLE_TEXTURE2D(_ORM,sampler_ORM,uv).rgb;
    float3 n = normalize(SAMPLE_TEXTURE2D(_NormalMap,sampler_NormalMap,uv).xyz*2-1);
    if (!input.isFrontFace)
    {
        n.z = -n.z;
        if (_Leaf>.5)
            base.rgb=lerp(base.rgb,_Underside.rgb*sqrt(dot(base.rgb,float3(.2126,.7152,.0722))),_Underside.w);
    }
    ZERO_INITIALIZE(SurfaceData,s);
    s.materialFeatures = MATERIALFEATUREFLAGS_LIT_STANDARD;
    s.baseColor = base.rgb*input.color.rgb;
    s.ambientOcclusion = orm.r;
    s.perceptualSmoothness = 1-orm.g;
    s.metallic = orm.b;
    s.specularOcclusion = 1;
    s.normalWS = normalize(mul(n,input.tangentToWorld));
    s.geomNormalWS = normalize(input.tangentToWorld[2])*(input.isFrontFace ? 1 : -1);
    s.tangentWS = normalize(input.tangentToWorld[0]);
    InitBuiltinData(posInput,1,s.normalWS,-s.normalWS,input.texCoord1,0,b);
    b.emissiveColor = s.baseColor*_Leaf*_Transmission*.075;
    PostInitBuiltinData(V,posInput,s,b);
}

#if SHADERPASS == SHADERPASS_FORWARD
    #include "Packages/com.unity.render-pipelines.high-definition/Runtime/RenderPipeline/ShaderPass/ShaderPassForward.hlsl"
#else
    #include "Packages/com.unity.render-pipelines.high-definition/Runtime/RenderPipeline/ShaderPass/ShaderPassDepthOnly.hlsl"
#endif
