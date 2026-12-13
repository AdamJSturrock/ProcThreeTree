#pragma once
#include "CoreMinimal.h"
#include "Subsystems/WorldSubsystem.h"
#include "TreeGenWind.generated.h"

UCLASS()
class TREEGEN_API UTreeGenWind : public UTickableWorldSubsystem
{
    GENERATED_BODY()
public:
    virtual void Tick(float DeltaTime) override;
    virtual bool IsTickableInEditor() const override { return true; }
    virtual TStatId GetStatId() const override { RETURN_QUICK_DECLARE_CYCLE_STAT(UTreeGenWind, STATGROUP_Tickables); }
    virtual bool DoesSupportWorldType(const EWorldType::Type Type) const override
    {
        return Type == EWorldType::Editor || Super::DoesSupportWorldType(Type);
    }
    static const TCHAR* CollectionPath() { return TEXT("/Game/TreeGen/MPC_TreeGen.MPC_TreeGen"); }
};
