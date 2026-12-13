#include "Misc/AutomationTest.h"
#include "Editor.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/StaticMesh.h"
#include "Engine/SceneCapture2D.h"
#include "Engine/TextureRenderTarget2D.h"
#include "Engine/WindDirectionalSource.h"
#include "Components/StaticMeshComponent.h"
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#include "Components/SceneCaptureComponent2D.h"
#include "Components/WindDirectionalSourceComponent.h"
#include "Materials/Material.h"
#include "AssetCompilingManager.h"
#include "ShaderCompiler.h"
#include "ImageUtils.h"
#include "TreeGenWind.h"
#include "PrimitiveSceneProxy.h"
#include "TreeGenFactory.h"
#include "MeshDescription.h"

DEFINE_LATENT_AUTOMATION_COMMAND_ONE_PARAMETER(FTreeDraw, TFunction<bool()>, Step);
bool FTreeDraw::Update() { return Step(); }

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FTreeBridge, "TreeGen.Bridge", EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)
bool FTreeBridge::RunTest(const FString&)
{
    auto Before = MakeShared<TSet<FString>>();
    for (TObjectIterator<UStaticMesh> M; M; ++M) Before->Add(M->GetPathName());
    UTreeGenStudio::ImportNaniteFromStudio();
    const double Start = FPlatformTime::Seconds();
    ADD_LATENT_AUTOMATION_COMMAND(FTreeDraw([=,this]() {
        for (TObjectIterator<UStaticMesh> M; M; ++M)
        {
            if (!M->GetPathName().StartsWith(TEXT("/Game/TreeGen/TreeGen_")) || Before->Contains(M->GetPathName())) continue;
            FAssetCompilingManager::Get().FinishAllCompilation();
            TestTrue(TEXT("Live import built Nanite data"), M->HasValidNaniteData());
            TestTrue(TEXT("Live import full geometry"), M->GetMeshDescription(0)->Triangles().Num()>100000);
            return true;
        }
        if (FPlatformTime::Seconds()-Start < 70) return false;
        AddError(TEXT("No TreeGen Studio response"));
        return true;
    }));
    return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FTreeRender, "TreeGen.Render", EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)
bool FTreeRender::RunTest(const FString&)
{
    auto* Mesh = LoadObject<UStaticMesh>(nullptr, TEXT("/Game/TreeGen/OakNanite.OakNanite"));
    if (!TestNotNull(TEXT("Saved Nanite asset"), Mesh)) return false;
    FAssetCompilingManager::Get().FinishAllCompilation();
    TestTrue(TEXT("Cookable Nanite data"), Mesh->HasValidNaniteData());
    auto* World = GEditor->GetEditorWorldContext().World();
    auto* Actor = World->SpawnActor<AStaticMeshActor>();
    auto* Component = Actor->GetStaticMeshComponent();
    Component->SetMobility(EComponentMobility::Movable);
    Component->SetStaticMesh(Mesh);
    auto* Camera = World->SpawnActor<ASceneCapture2D>(FVector(0,1600,470),FRotator(0,-90,0));
    auto* Capture = Camera->GetCaptureComponent2D();
    Capture->bCaptureEveryFrame = false;
    Capture->bCaptureOnMovement = false;
    Capture->ProjectionType = ECameraProjectionMode::Orthographic;
    Capture->OrthoWidth = 1200;
    Capture->PrimitiveRenderMode = ESceneCapturePrimitiveRenderMode::PRM_UseShowOnlyList;
    Capture->ShowOnlyComponent(Component);
    auto* Grove = NewObject<UHierarchicalInstancedStaticMeshComponent>(Actor);
    Actor->AddInstanceComponent(Grove);
    Grove->SetStaticMesh(Mesh);
    Grove->RegisterComponent();
    for (float X : {-285.f,285.f})
        Grove->AddInstance(FTransform(FQuat::Identity, FVector(X,0,0), FVector(.55f,.55f,.75f)));
    Grove->BuildTreeIfOutdated(false,true);
    Capture->CaptureSource = SCS_BaseColor;
    auto* Target = NewObject<UTextureRenderTarget2D>();
    Target->InitCustomFormat(768,768,PF_B8G8R8A8,false);
    Target->UpdateResourceImmediate(true);
    Capture->TextureTarget = Target;
    auto* Wind = World->SpawnActor<AWindDirectionalSource>();
    auto* Zone = Wind->FindComponentByClass<UWindDirectionalSourceComponent>();
    Zone->SetStrength(1.f);
    static_cast<UActorComponent*>(Zone)->Activate(true);
    auto* Driver = World->GetSubsystem<UTreeGenWind>();
    FAssetCompilingManager::Get().FinishAllCompilation();
    GShaderCompilingManager->FinishAllCompilation();
    auto Draw = [=](float Power, const TCHAR* File)
    {
        Zone->SetSpeed(Power);
        Driver->Tick(0);
        World->SendAllEndOfFrameUpdates();
        Capture->CaptureScene();
        FlushRenderingCommands();
        TArray<FColor> Pixels;
        Target->GameThread_GetRenderTargetResource()->ReadPixels(Pixels);
        for (auto& C : Pixels) C.A = 255;
        TArray64<uint8> Png;
        FImageUtils::PNGCompressImageArray(768,768,Pixels,Png);
        FFileHelper::SaveArrayToFile(Png,*(FPaths::ProjectSavedDir()/File));
        return Pixels;
    };
    // Allow both the material PSOs and streamed Nanite pages to settle.
    auto Frames = MakeShared<int32>(0);
    ADD_LATENT_AUTOMATION_COMMAND(FTreeDraw([=,this]() {
    ++*Frames;
    if (*Frames != 80 && *Frames < 120)
    {
        Capture->CaptureScene();
        return false;
    }
    GShaderCompilingManager->FinishAllCompilation();
    const bool Instanced = *Frames > 80;
    auto* Proxy = Instanced ? Grove->SceneProxy : Component->SceneProxy;
    TestTrue(TEXT("Active Nanite proxy"), Proxy && Proxy->IsNaniteMesh());
    auto A = Draw(0, Instanced ? TEXT("GroveStill.png") : TEXT("OakStill.png"));
    auto B = Draw(2, Instanced ? TEXT("GroveWind.png") : TEXT("OakWind.png"));
    int Green=0, Changed=0;
    for (int32 I=0; I<A.Num(); ++I)
    {
        Green += A[I].G>A[I].R && A[I].G>A[I].B;
        Changed += A[I]!=B[I];
    }
    AddInfo(FString::Printf(TEXT("%s green pixels %d, wind delta %d"), Instanced ? TEXT("HISM") : TEXT("Oak"), Green, Changed));
    TestTrue(TEXT("Foliage visible"), Green>30000);
    TestTrue(TEXT("WPO visible"), Changed>1000);
    if (!Instanced)
    {
        Capture->ClearShowOnlyComponents();
        Capture->ShowOnlyComponent(Grove);
        return false;
    }
    Camera->Destroy();
    Wind->Destroy();
    Actor->Destroy();
    return true;
    }));
    return true;
}
