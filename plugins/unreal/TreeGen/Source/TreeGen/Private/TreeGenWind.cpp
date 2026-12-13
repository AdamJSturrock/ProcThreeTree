#include "TreeGenWind.h"
#include "Engine/World.h"
#include "Engine/WindDirectionalSource.h"
#include "EngineUtils.h"
#include "Components/WindDirectionalSourceComponent.h"
#include "Materials/MaterialParameterCollection.h"
#include "Materials/MaterialParameterCollectionInstance.h"

IMPLEMENT_MODULE(FDefaultModuleImpl, TreeGen)

// A single update per world, including meshes painted by the foliage tool.
void UTreeGenWind::Tick(float)
{
    auto* Collection = FindObject<UMaterialParameterCollection>(nullptr, CollectionPath());
    if (!Collection) return;
    UWorld* World = GetWorld();
    auto* Values = World->GetParameterCollectionInstance(Collection);
    if (!Values) return;
    FVector Flow = FVector::ZeroVector;
    FLinearColor Point(0, 0, 0, 0);
    float LocalPower = 0;
    bool HasSource = false;
    for (TActorIterator<AWindDirectionalSource> It(World); It; ++It)
    {
        const auto* Source = It->FindComponentByClass<UWindDirectionalSourceComponent>();
        if (!Source || !Source->IsActive()) continue;
        HasSource = true;
        const float Gust = FMath::Lerp(Source->MinGustAmount, Source->MaxGustAmount,
            0.5f + 0.5f * FMath::Sin(World->GetTimeSeconds() * 1.7f));
        const float Power = Source->Strength * Source->Speed * (1.0f + Gust);
        if (!Source->bPointWind) Flow += Source->GetForwardVector() * Power;
        else if (FMath::Abs(Power) > FMath::Abs(LocalPower))
        {
            const FVector P = Source->GetComponentLocation();
            Point = FLinearColor(P.X, P.Y, P.Z, Source->Radius);
            LocalPower = Power;
        }
    }
    Values->SetVectorParameterValue(TEXT("Flow"), FLinearColor(Flow.X, Flow.Y, LocalPower, HasSource ? 1.f : 0.f));
    Values->SetVectorParameterValue(TEXT("PointWind"), Point);
}
