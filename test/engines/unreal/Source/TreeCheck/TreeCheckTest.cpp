#include "Misc/AutomationTest.h"
#include "TreeGenFactory.h"
#include "TreeGenWind.h"
#include "StaticMeshAttributes.h"
#include "Engine/StaticMesh.h"
#include "Editor.h"
#include "Engine/WindDirectionalSource.h"
#include "Components/WindDirectionalSourceComponent.h"
#include "Materials/MaterialParameterCollection.h"
#include "Materials/MaterialParameterCollectionInstance.h"
#include "Materials/Material.h"
#include "PhysicsEngine/BodySetup.h"
#include "AssetCompilingManager.h"
#include "ShaderCompiler.h"
#include "MaterialShared.h"
#include "FileHelpers.h"
#include "UObject/Package.h"
#include "UObject/UObjectIterator.h"

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FTreeImport, "TreeGen.Import", EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)
bool FTreeImport::RunTest(const FString&)
{
    const FString File = FPaths::ProjectDir()/TEXT("Oak.treegen");
    auto* Factory = NewObject<UTreeGenFactory>();
    bool Cancel = false;
    auto* Mesh = Cast<UStaticMesh>(Factory->FactoryCreateFile(UStaticMesh::StaticClass(),
        CreatePackage(TEXT("/Game/TreeGen/TestOak")), TEXT("TestOak"), RF_Public|RF_Standalone, File, nullptr, GWarn, Cancel));
    if (!TestNotNull(TEXT("Imported tree"), Mesh)) return false;
    FAssetCompilingManager::Get().FinishAllCompilation();
    TestEqual(TEXT("LOD count"), Mesh->GetNumLODs(), 3);
    TestEqual(TEXT("Collision"), Mesh->GetBodySetup()->AggGeom.SphylElems.Num(), 22);
    TestEqual(TEXT("Material slots"), Mesh->GetStaticMaterials().Num(), 2);
    TestTrue(TEXT("Centimetre height"), FMath::IsNearlyEqual(Mesh->GetBoundingBox().GetSize().Z, 1068.5, 55.));
    for (int I = 0; I < Mesh->GetNumLODs(); ++I)
    {
        auto* Desc = Mesh->GetMeshDescription(I);
        FStaticMeshConstAttributes A(*Desc);
        TestEqual(TEXT("UV count"), A.GetVertexInstanceUVs().GetNumChannels(), 4);
        float MaxWeight = 0.f;
        for (auto Id : Desc->VertexInstances().GetElementIDs())
            MaxWeight = FMath::Max(MaxWeight, A.GetVertexInstanceUVs().Get(Id, 1).X);
        TestTrue(TEXT("Wind tip weight"), MaxWeight > .9f);
        const int Expected[] = {11496,6166,3700};
        TestEqual(TEXT("Authored triangles"), Mesh->GetNumTriangles(I), Expected[I]);
        AddInfo(FString::Printf(TEXT("LOD %d rendered triangles %d"), I, Mesh->GetNumTriangles(I)));
    }
    for (const auto& Slot : Mesh->GetStaticMaterials())
    {
        auto* Mat = Slot.MaterialInterface->GetMaterial();
        TestTrue(TEXT("WPO"), Mat->GetEditorOnlyData()->WorldPositionOffset.IsConnected());
        TestTrue(TEXT("Base color"), Mat->GetEditorOnlyData()->BaseColor.IsConnected());
        TestTrue(TEXT("Normal"), Mat->GetEditorOnlyData()->Normal.IsConnected());
        TestTrue(TEXT("Foliage instancing"), Mat->GetUsageByFlag(MATUSAGE_InstancedStaticMeshes));
    }
    auto* World = GEditor->GetEditorWorldContext().World();
    auto* Wind = World->SpawnActor<AWindDirectionalSource>();
    auto* Component = Wind->FindComponentByClass<UWindDirectionalSourceComponent>();
    Component->SetStrength(1.f);
    Component->SetSpeed(.73f);
    Component->SetMinimumGustAmount(0.f);
    Component->SetMaximumGustAmount(0.f);
    static_cast<UActorComponent*>(Component)->Activate(true);
    auto* Params = FindObject<UMaterialParameterCollection>(nullptr, UTreeGenWind::CollectionPath());
    auto* Driver = World->GetSubsystem<UTreeGenWind>();
    if (!Params || !Driver) return false;
    Driver->Tick(0);
    FLinearColor Flow;
    World->GetParameterCollectionInstance(Params)->GetVectorParameterValue(TEXT("Flow"), Flow);
    TestTrue(TEXT("Wind source"), FMath::IsNearlyEqual(Flow.R,.73f) && Flow.A > 0);
    Component->SetSpeed(0);
    Driver->Tick(0);
    World->GetParameterCollectionInstance(Params)->GetVectorParameterValue(TEXT("Flow"), Flow);
    TestTrue(TEXT("Calm"), FMath::IsNearlyZero(Flow.R));
    Wind->Destroy();
    TestFalse(TEXT("Regular asset stays conventional"), Mesh->IsNaniteEnabled());
    const FString NanoFile = FPaths::ProjectDir()/TEXT("OakNanite.treegen");
    auto* Nano = Cast<UStaticMesh>(Factory->FactoryCreateFile(UStaticMesh::StaticClass(),
        CreatePackage(TEXT("/Game/TreeGen/OakNanite")), TEXT("OakNanite"), RF_Public|RF_Standalone,
        NanoFile, nullptr, GWarn, Cancel));
    if (!TestNotNull(TEXT("Nanite import"), Nano)) return false;
    FAssetCompilingManager::Get().FinishAllCompilation();
    TestTrue(TEXT("Nanite enabled"), Nano->IsNaniteEnabled());
    TestTrue(TEXT("Nanite built"), Nano->HasValidNaniteData());
    TestTrue(TEXT("Foliage preservation"), Nano->GetNaniteSettings().ShapePreservation == ENaniteShapePreservation::PreserveArea);
    TestEqual(TEXT("Full source"), Nano->GetMeshDescription(0)->Triangles().Num(), 216384);
    TestEqual(TEXT("Nanite collision"), Nano->GetBodySetup()->AggGeom.SphylElems.Num(), 22);
    if (FApp::CanEverRender())
    {
        GShaderCompilingManager->FinishAllCompilation();
        for (const auto& Slot : Nano->GetStaticMaterials())
        {
            auto* Resource = Slot.MaterialInterface->GetMaterialResource(GMaxRHIShaderPlatform);
            if (!TestNotNull(TEXT("GPU foliage material"),Resource)) return false;
            for (const auto& Error : Resource->GetCompileErrors()) AddError(Error);
            TestTrue(TEXT("Material compiled"),Resource->IsCompilationFinished());
        }
    }
    if (FParse::Param(FCommandLine::Get(),TEXT("TreeGenSaveSample")))
    {
        TArray<UPackage*> ToSave;
        for (TObjectIterator<UPackage> P; P; ++P)
            if (P->GetName().StartsWith(TEXT("/Game/TreeGen/OakNanite")) || P->GetName()==TEXT("/Game/TreeGen/MPC_TreeGen"))
                ToSave.Add(*P);
        TestTrue(TEXT("Saved Nanite sample"), UEditorLoadingAndSavingUtils::SavePackages(ToSave,false));
    }
    return true;
}
