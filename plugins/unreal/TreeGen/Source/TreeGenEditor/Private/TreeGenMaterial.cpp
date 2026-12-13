#include "TreeGenMaterial.h"
#include "TreeGenWind.h"
#include "AssetRegistry/AssetRegistryModule.h"
#include "Engine/Texture2D.h"
#include "MaterialEditingLibrary.h"
#include "Materials/Material.h"
#include "Materials/MaterialExpressionCollectionParameter.h"
#include "Materials/MaterialExpressionCustom.h"
#include "Materials/MaterialExpressionMultiply.h"
#include "Materials/MaterialExpressionTextureCoordinate.h"
#include "Materials/MaterialExpressionTextureSample.h"
#include "Materials/MaterialExpressionTime.h"
#include "Materials/MaterialExpressionTwoSidedSign.h"
#include "Materials/MaterialExpressionVertexColor.h"
#include "Materials/MaterialExpressionWorldPosition.h"
#include "Materials/MaterialParameterCollection.h"
#include "UObject/Package.h"

namespace TreeGen
{
template<class T>
T* Asset(const FString& Path)
{
    UPackage* Package = CreatePackage(*Path);
    auto* Value = NewObject<T>(Package, *FPackageName::GetLongPackageAssetName(Path), RF_Public | RF_Standalone);
    FAssetRegistryModule::AssetCreated(Value);
    Value->MarkPackageDirty();
    return Value;
}

UTexture2D* Texture(const FString& Path, int32 Channel, int32 W, int32 H, const uint8* Bytes)
{
    auto* Tex = Asset<UTexture2D>(Path);
    TArray64<uint8> BGRA;
    BGRA.Append(Bytes, int64(W)*H*4);
    for (int64 K = 0; K < BGRA.Num(); K += 4) Swap(BGRA[K], BGRA[K+2]);
    Tex->Source.Init(W, H, 1, 1, TSF_BGRA8, BGRA.GetData());
    Tex->SRGB = Channel == 0;
    Tex->CompressionSettings = Channel == 0 ? TC_Default : Channel == 1 ? TC_Normalmap : TC_Masks;
    Tex->PostEditChange();
    return Tex;
}

bool PrepareWindCollection()
{
    if (auto* Existing = LoadObject<UObject>(nullptr, UTreeGenWind::CollectionPath(), nullptr, LOAD_NoWarn))
    {
        const auto* Params = Cast<UMaterialParameterCollection>(Existing);
        return Params && Params->VectorParameters.Num() >= 2 &&
            Params->VectorParameters[0].ParameterName == TEXT("Flow") &&
            Params->VectorParameters[1].ParameterName == TEXT("PointWind");
    }
    auto* Params = Asset<UMaterialParameterCollection>(TEXT("/Game/TreeGen/MPC_TreeGen"));
    for (auto Name : { TEXT("Flow"), TEXT("PointWind") })
    {
        FCollectionVectorParameter Parameter;
        Parameter.ParameterName = Name;
        Params->VectorParameters.Add(Parameter);
    }
    Params->PostEditChange();
    return true;
}

template<class T>
static T* Node(UMaterial* Mat, int32 X, int32 Y)
{
    return CastChecked<T>(UMaterialEditingLibrary::CreateMaterialExpression(Mat, T::StaticClass(), X, Y));
}

UMaterial* Material(const FString& Path, UTexture2D** Maps, bool Leaf, float Opacity,
    const FJsonObject& Wind, const FJsonObject& Recipe, bool Nanite)
{
    auto* Mat = Asset<UMaterial>(Path);
    Mat->TwoSided = true;
    Mat->SetUsageByFlag(MATUSAGE_InstancedStaticMeshes, true);
    if (Nanite) Mat->SetUsageByFlag(MATUSAGE_Nanite, true);
    Mat->BlendMode = Leaf ? BLEND_Masked : BLEND_Opaque;
    Mat->OpacityMaskClipValue = .43f;
    if (Leaf) Mat->SetShadingModel(MSM_TwoSidedFoliage);
    auto* D = Mat->GetEditorOnlyData();
    auto Sample = [&](int32 Index, EMaterialSamplerType Type)
    {
        auto* T = Node<UMaterialExpressionTextureSample>(Mat, -720, -480+Index*300);
        T->Texture = Maps[Index];
        T->SamplerType = Type;
        return T;
    };
    auto* Base = Sample(0, SAMPLERTYPE_Color);
    auto* Tint = Node<UMaterialExpressionMultiply>(Mat, -330, -490);
    Tint->A.Connect(0, Base);
    Tint->B.Connect(0, Node<UMaterialExpressionVertexColor>(Mat, -720, -710));
    D->BaseColor.Connect(0, Tint);
    if (Leaf)
    {
        FString Hex;
        double Mix = 0;
        if (Recipe.TryGetStringField(TEXT("underside"), Hex) && Recipe.TryGetNumberField(TEXT("undersideMix"), Mix) && Mix > 0)
        {
            const FLinearColor Color = FLinearColor::FromSRGBColor(FColor::FromHex(Hex));
            auto* Pigment = Node<UMaterialExpressionCustom>(Mat, -510, -950);
            Pigment->Description = TEXT("TreeGen leaf underside");
            Pigment->OutputType = CMOT_Float3;
            Pigment->Inputs.SetNum(2);
            Pigment->Inputs[0].InputName = TEXT("PigmentRGB");
            Pigment->Inputs[0].Input.Connect(0, Base);
            Pigment->Inputs[1].InputName = TEXT("Facing");
            Pigment->Inputs[1].Input.Connect(0, Node<UMaterialExpressionTwoSidedSign>(Mat, -720, -950));
            Pigment->Code = FString::Printf(TEXT("return Facing>0 ? PigmentRGB : lerp(PigmentRGB,float3(%.8f,%.8f,%.8f)*sqrt(dot(PigmentRGB,float3(.2126,.7152,.0722))),%.8f);"),
                Color.R, Color.G, Color.B, FMath::Clamp(Mix,0.,1.));
            Tint->A.Connect(0, Pigment);
        }
        D->OpacityMask.Connect(4, Base);
        D->SubsurfaceColor.Connect(0, Tint);
        if (Opacity < 1.f)
        {
            auto* Coverage = Node<UMaterialExpressionMultiply>(Mat, -330, -340);
            Coverage->A.Connect(4, Base);
            Coverage->ConstB = Opacity;
            Mat->DitherOpacityMask = true;
            D->OpacityMask.Connect(0, Coverage);
        }
    }
    D->Normal.Connect(0, Sample(1, SAMPLERTYPE_Normal));
    auto* ORM = Sample(2, SAMPLERTYPE_Masks);
    D->AmbientOcclusion.Connect(1, ORM);
    D->Roughness.Connect(2, ORM);
    D->Metallic.Connect(3, ORM);
    if (!Wind.GetBoolField(TEXT("rigid")))
    {
        Mat->MaxWorldPositionOffsetDisplacement = 65.f;
        auto* Wpo = Node<UMaterialExpressionCustom>(Mat, -300, 520);
        Wpo->Description = TEXT("TreeGen Wind");
        Wpo->OutputType = CMOT_Float3;
        Wpo->Inputs.Reset();
        auto Input = [&](FName Name, UMaterialExpression* Expr)
        {
            auto& Pin = Wpo->Inputs.AddDefaulted_GetRef();
            Pin.InputName = Name;
            Pin.Input.Connect(0, Expr);
        };
        Input(TEXT("ClockTime"), Node<UMaterialExpressionTime>(Mat, -720, 480));
        auto* Position = Node<UMaterialExpressionWorldPosition>(Mat, -720, 610);
        Position->WorldPositionShaderOffset = WPT_ExcludeAllShaderOffsets;
        Input(TEXT("Pos"), Position);
        auto* Collection = FindObjectChecked<UMaterialParameterCollection>(nullptr, UTreeGenWind::CollectionPath());
        for (int32 I = 0; I < 2; ++I)
        {
            auto* Parameter = Node<UMaterialExpressionCollectionParameter>(Mat, -720, 760 + 160*I);
            Parameter->Collection = Collection;
            Parameter->ParameterName = Collection->VectorParameters[I].ParameterName;
            Parameter->ParameterId = Collection->VectorParameters[I].Id;
            Input(Parameter->ParameterName, Parameter);
        }
        for (int32 I = 1; I <= 3; ++I)
        {
            auto* UV = Node<UMaterialExpressionTextureCoordinate>(Mat, -720, 980+I*150);
            UV->CoordinateIndex = I;
            Input(*FString::Printf(TEXT("Data%d"), I), UV);
        }
        const double Angle = FMath::DegreesToRadians(Wind.GetNumberField(TEXT("direction")));
        Wpo->Code = FString::Printf(TEXT("float2 baseDir=float2(%.8f,%.8f);float gain=%.8f;float t=ClockTime*%.8f;float flutter=%.8f;float hz=%.8f;\n"),
            FMath::Cos(Angle), FMath::Sin(Angle), Wind.GetNumberField(TEXT("strength")),
            Wind.GetNumberField(TEXT("speed")), Wind.GetNumberField(TEXT("flutter")), Wind.GetNumberField(TEXT("flutterHz")));
        Wpo->Code += TEXT(R"(
float3 offset = Pos.xyz - PointWind.xyz;
float2 flow = Flow.a < 0.5 ? baseDir : Flow.xy + Flow.z * offset.xy/max(1.,length(offset.xy)) * saturate(1.-length(offset)/max(1.,PointWind.w));
float2 dir = flow/max(.001,length(flow));
float strength = min(2.,length(flow)*gain);
float gust = sin(t*1.72+dot(Pos.xy,float2(.0035,.0022)));
float bend = Data3.x*Data3.x*Data3.y*(.084+.112*gust+.047*sin(t*2.45+Pos.z*.01));
float a = t*(hz>0.?hz*6.283185:8.+Data2.x*7.)+Data1.y*6.283185;
float tip = Data1.x*Data1.x*Data2.y*flutter*(.055+.13*Data2.x)*(.78+.27*gust);
return 100.*strength*float3(dir*(bend+tip*.48*cos(a)),tip*(sin(a)+.34*sin(a*1.71)));
)");
        D->WorldPositionOffset.Connect(0, Wpo);
    }
    Mat->PostEditChange();
    return Mat;
}
}
