#include "TreeGenFactory.h"
#include "TreeGenMaterial.h"
#include "StaticMeshAttributes.h"
#include "StaticMeshOperations.h"
#include "Engine/StaticMesh.h"
#include "Engine/Texture2D.h"
#include "Materials/Material.h"
#include "PhysicsEngine/BodySetup.h"
#include "Serialization/JsonSerializer.h"
#include "EditorFramework/AssetImportData.h"
#include "AssetToolsModule.h"

UTreeGenFactory::UTreeGenFactory()
{
    SupportedClass = UStaticMesh::StaticClass();
    bEditorImport = true;
    Formats.Add(TEXT("treegen;TreeGen Studio"));
}

namespace
{
using Object = TSharedPtr<FJsonObject>;
struct FPart
{
    int32 Slot, N, I;
    const uint8* Data;
};
struct FMaps
{
    FString Name;
    float Opacity;
    int32 Width[3], Height[3];
    const uint8* Data[3];
};
struct FLevel
{
    float Below;
    TArray<FPart> Parts;
};
struct FTree
{
    Object Wind, Recipe;
    float Height;
    bool Nanite = false;
    TArray<FMaps> Materials;
    TArray<FLevel> Levels;
    TArray<FKSphylElem> Capsules;

    bool Read(const TArray<uint8>& Bytes)
    {
        if (Bytes.Num() < 8 || FMemory::Memcmp(Bytes.GetData(), "TGE1", 4)) return false;
        uint32 Size;
        FMemory::Memcpy(&Size, Bytes.GetData()+4, 4);
        if (Size > 1048576 || Size + 8 > uint32(Bytes.Num())) return false;
        const FUTF8ToTCHAR Json(reinterpret_cast<const ANSICHAR*>(Bytes.GetData()+8), Size);
        Object Header;
        if (!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(FString(Json.Length(), Json.Get())), Header) || !Header)
            return false;
        Height = Header->GetNumberField(TEXT("height"));
        Header->TryGetBoolField(TEXT("nanite"), Nanite);
        Wind = Header->GetObjectField(TEXT("wind"));
        Recipe = Header->GetObjectField(TEXT("recipe"));
        if (!Wind || !Recipe || !(Height > 0 && Height < 10000)) return false;
        int64 Offset = 8 + Size;
        for (auto& Entry : Header->GetArrayField(TEXT("materials")))
        {
            const auto& M = Entry->AsObject();
            if (!M || Materials.Num() >= 2) return false;
            auto& Mat = Materials.AddDefaulted_GetRef();
            Mat.Name = M->GetStringField(TEXT("name"));
            if (Mat.Name != TEXT("bark") && Mat.Name != TEXT("leaf")) return false;
            Mat.Opacity = FMath::Clamp(M->GetNumberField(TEXT("opacity")), 0., 1.);
            const auto& Maps = M->GetArrayField(TEXT("maps"));
            if (Maps.Num() != 3) return false;
            for (int32 J = 0; J < 3; J++)
            {
                auto Map = Maps[J]->AsObject();
                if (!Map || !Map->TryGetNumberField(TEXT("width"), Mat.Width[J]) ||
                    !Map->TryGetNumberField(TEXT("height"), Mat.Height[J]) ||
                    Mat.Width[J] < 1 || Mat.Width[J] > 4096 || Mat.Height[J] < 1 || Mat.Height[J] > 4096) return false;
                Mat.Data[J] = Bytes.GetData() + Offset;
                Offset += Mat.Width[J]*Mat.Height[J]*4;
                if (Offset > Bytes.Num()) return false;
            }
        }
        for (auto& Level : Header->GetArrayField(TEXT("levels")))
        {
            const auto& L = Level->AsObject();
            if (!L || Levels.Num() >= 6) return false;
            auto& Out = Levels.AddDefaulted_GetRef();
            Out.Below = L->GetNumberField(TEXT("below"));
            if (!(Out.Below > 0 && Out.Below <= 1)) return false;
            for (auto& Part : L->GetArrayField(TEXT("parts")))
            {
                const auto& P = Part->AsObject();
                if (!P || Out.Parts.Num() >= 2) return false;
                auto& T = Out.Parts.AddDefaulted_GetRef();
                T.Slot = Materials.IndexOfByPredicate([&](const FMaps& M){return M.Name == P->GetStringField(TEXT("name"));});
                if (T.Slot < 0 || !P->TryGetNumberField(TEXT("n"), T.N) || !P->TryGetNumberField(TEXT("i"), T.I) ||
                    T.N < 3 || T.N > 4000000 || T.I < 3 || T.I > 18000000 || T.I%3) return false;
                T.Data = Bytes.GetData()+Offset;
                Offset += 48*T.N+4*T.I;
                if (Offset > Bytes.Num()) return false;
                for (int K = 0; K < T.I; K++)
                {
                    uint32 Id;
                    FMemory::Memcpy(&Id, T.Data+48*T.N+4*K, 4);
                    if (Id >= uint32(T.N)) return false;
                }
                for (int K = 0; K < 11*T.N; K++)
                {
                    float X;
                    FMemory::Memcpy(&X, T.Data+4*K, 4);
                    if (!(FMath::Abs(X) < 100000)) return false;
                }
            }
            if (Out.Parts.IsEmpty()) return false;
        }
        for (auto& Item : Header->GetArrayField(TEXT("capsules")))
        {
            auto C = Item->AsObject();
            if (!C || Capsules.Num() >= 64) return false;
            auto Point = [](const auto& V){return FVector(V[0]->AsNumber(), V[2]->AsNumber(), V[1]->AsNumber())*100;};
            const auto& A = C->GetArrayField(TEXT("start"));
            const auto& B = C->GetArrayField(TEXT("end"));
            if (A.Num()!=3 || B.Num()!=3) return false;
            const FVector Axis = Point(B)-Point(A);
            auto& Shape = Capsules.AddDefaulted_GetRef();
            Shape.Center = (Point(B)+Point(A))*.5;
            Shape.Rotation = FRotationMatrix::MakeFromZ(Axis).Rotator();
            Shape.Length = Axis.Length();
            Shape.Radius = C->GetNumberField(TEXT("radius"))*100;
            if (!(Shape.Radius > 0 && Shape.Radius < 100000 && Shape.Length > 0 && Shape.Length < 100000)) return false;
        }
        return !Levels.IsEmpty() && Offset == Bytes.Num();
    }
};

void MakeLevel(UStaticMesh* Mesh, int32 Index, const FTree& Tree)
{
    const auto& Level = Tree.Levels[Index];
    auto& Source = Mesh->GetSourceModel(Index);
    Source.ScreenSize.Default = Level.Below;
    // Unreal otherwise halves LOD0 repeatedly, replacing the generated branches and cards.
    Source.ReductionSettings.BaseLODModel = Index;
    Source.ReductionSettings.PercentTriangles = 1.f;
    Source.ReductionSettings.PercentVertices = 1.f;
    Source.ReductionSettings.MaxDeviation = 0.f;
    Source.BuildSettings.bRecomputeNormals = false;
    Source.BuildSettings.bRecomputeTangents = false;
    Source.BuildSettings.bGenerateLightmapUVs = false;
    Source.BuildSettings.bUseFullPrecisionUVs = true;
    FMeshDescription Desc;
    FStaticMeshAttributes Attr(Desc);
    Attr.Register();
    auto UV = Attr.GetVertexInstanceUVs();
    UV.SetNumChannels(4);
    auto Positions = Attr.GetVertexPositions();
    auto Normals = Attr.GetVertexInstanceNormals();
    auto Colors = Attr.GetVertexInstanceColors();
    for (const auto& T : Level.Parts)
    {
        auto Group = Desc.CreatePolygonGroup();
        Attr.GetPolygonGroupMaterialSlotNames()[Group] = FName(*Tree.Materials[T.Slot].Name);
        // The header is variable length. Copy to aligned arrays before reading.
        TArray<float> A;
        A.SetNumUninitialized(T.N*11);
        FMemory::Memcpy(A.GetData(), T.Data, A.Num()*4);
        const uint8* Wind = T.Data+44*T.N;
        TArray<FVertexID> Vertices;
        Vertices.Reserve(T.N);
        for (int J = 0; J < T.N; ++J)
        {
            auto Id = Desc.CreateVertex();
            Vertices.Add(Id);
            Positions[Id] = FVector3f(A[3*J], A[3*J+2], A[3*J+1])*100.f;
        }
        for (int J = 0; J < T.I; J+=3)
        {
            int32 Idx[3];
            FMemory::Memcpy(Idx, Wind+4*T.N+4*J, 12);
            if (Idx[0]==Idx[1] || Idx[1]==Idx[2] || Idx[2]==Idx[0]) continue;
            TArray<FVertexInstanceID,TInlineAllocator<3>> Corners;
            for (int I : Idx)
            {
                const auto Id = Desc.CreateVertexInstance(Vertices[I]);
                Corners.Add(Id);
                const int N = 3*T.N+3*I, C = N+3*T.N, U = 9*T.N+2*I;
                Normals[Id] = FVector3f(A[N], A[N+2], A[N+1]);
                Colors[Id] = FVector4f(A[C], A[C+1], A[C+2], 1);
                UV.Set(Id, 0, FVector2f(A[U], A[U+1]));
                UV.Set(Id, 1, FVector2f(Wind[I*4], Wind[I*4+1])/255.f);
                UV.Set(Id, 2, FVector2f(Wind[I*4+2], Wind[I*4+3])/255.f);
                UV.Set(Id, 3, FVector2f(FMath::Clamp(A[I*3+1]/Tree.Height,0.f,1.f), FMath::Min(1.f,Tree.Height*.55f)));
            }
            Desc.CreateTriangle(Group, Corners);
        }
    }
    FStaticMeshOperations::ComputeTriangleTangentsAndNormals(Desc);
    FStaticMeshOperations::ComputeTangentsAndNormals(Desc,
        EComputeNTBsFlags::Tangents | EComputeNTBsFlags::UseMikkTSpace);
    // A pinched branch tip can have zero UV area. Give those corners a stable
    // tangent frame before Unreal encodes the explicit Nanite tangents.
    auto Tangents = Attr.GetVertexInstanceTangents();
    auto Signs = Attr.GetVertexInstanceBinormalSigns();
    for (auto Id : Desc.VertexInstances().GetElementIDs())
    {
        auto N = Normals[Id].GetSafeNormal();
        if (N.IsNearlyZero()) N = FVector3f::UpVector;
        Normals[Id] = N;
        FVector3f T = Tangents[Id] - N * FVector3f::DotProduct(Tangents[Id], N);
        if (!T.Normalize() || T.ContainsNaN())
            T = FVector3f::CrossProduct(FMath::Abs(N.Z) < .9f ? FVector3f::UpVector : FVector3f::RightVector, N).GetSafeNormal();
        Tangents[Id] = T;
        Signs[Id] = Signs[Id] < 0 ? -1.f : 1.f;
    }
    Mesh->CreateMeshDescription(Index, MoveTemp(Desc));
    Mesh->CommitMeshDescription(Index);
}
}

UObject* UTreeGenFactory::FactoryCreateFile(UClass*, UObject* Parent, FName Name, EObjectFlags Flags,
    const FString& File, const TCHAR*, FFeedbackContext* Warn, bool& Canceled)
{
    Canceled = false;
    TArray<uint8> Bytes;
    FTree Tree;
    if (!FFileHelper::LoadFileToArray(Bytes, *File) || !Tree.Read(Bytes))
    {
        Warn->Logf(ELogVerbosity::Error, TEXT("Invalid TreeGen file: %s"), *File);
        return nullptr;
    }
    if (!Tree.Wind->GetBoolField(TEXT("rigid")) && !TreeGen::PrepareWindCollection())
    {
        Warn->Logf(ELogVerbosity::Error, TEXT("Another asset already occupies /Game/TreeGen/MPC_TreeGen"));
        return nullptr;
    }
    const FString Prefix = Parent->GetOutermost()->GetName();
    auto Unique = [&](const FString& Base)
    {
        FString Package, AssetName;
        FAssetToolsModule::GetModule().Get().CreateUniqueAssetName(Base, TEXT(""), Package, AssetName);
        return Package;
    };
    auto* Mesh = NewObject<UStaticMesh>(Parent, Name, Flags);
    Mesh->InitResources();
    Mesh->SetLightingGuid();
    for (const auto& M : Tree.Materials)
    {
        const FString Base = Prefix + TEXT("_") + M.Name;
        UTexture2D* Maps[3];
        const TCHAR* Types[] = {TEXT("_Albedo"), TEXT("_Normal"), TEXT("_ORM")};
        for (int J=0; J<3; J++)
            Maps[J] = TreeGen::Texture(Unique(Base+Types[J]), J, M.Width[J], M.Height[J], M.Data[J]);
        auto* Mat = TreeGen::Material(Unique(Base), Maps, M.Name==TEXT("leaf"), M.Opacity, *Tree.Wind, *Tree.Recipe, Tree.Nanite);
        Mesh->GetStaticMaterials().Emplace(Mat, FName(*M.Name), FName(*M.Name));
    }
    Mesh->SetNumSourceModels(Tree.Levels.Num());
    if (Tree.Nanite)
    {
        FMeshNaniteSettings Settings;
        Settings.bEnabled = true;
        Settings.bExplicitTangents = true;
        // Keep the generated tangent frames on the fallback mesh too. Automatic
        // reduction can collapse very thin cards to a zero tangent basis.
        Settings.FallbackTarget = ENaniteFallbackTarget::PercentTriangles;
        Settings.FallbackPercentTriangles = 1.f;
        Settings.FallbackRelativeError = 0.f;
        if (Tree.Materials.ContainsByPredicate([](const FMaps& M){ return M.Name == TEXT("leaf"); }))
            Settings.ShapePreservation = ENaniteShapePreservation::PreserveArea;
        Mesh->SetNaniteSettings(Settings);
    }
    Mesh->SetAutoComputeLODScreenSize(false);
    for (int L=0; L<Tree.Levels.Num(); ++L) MakeLevel(Mesh, L, Tree);
    Mesh->CreateBodySetup();
    auto* Body = Mesh->GetBodySetup();
    Body->AggGeom.SphylElems = Tree.Capsules;
    Body->CollisionTraceFlag = CTF_UseSimpleAsComplex;
    Mesh->SetLightMapCoordinateIndex(0);
    Mesh->SetPositiveBoundsExtension(FVector(65));
    Mesh->SetNegativeBoundsExtension(FVector(65));
    Mesh->Build(false);
    Mesh->PostEditChange();
    if (auto* Import = Mesh->GetAssetImportData()) Import->Update(File);
    return Mesh;
}
