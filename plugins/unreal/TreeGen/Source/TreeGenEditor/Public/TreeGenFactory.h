#pragma once
#include "CoreMinimal.h"
#include "Factories/Factory.h"
#include "Kismet/BlueprintFunctionLibrary.h"
#include "TreeGenFactory.generated.h"

UCLASS()
class TREEGENEDITOR_API UTreeGenFactory : public UFactory
{
    GENERATED_BODY()
public:
    UTreeGenFactory();
    virtual UObject* FactoryCreateFile(UClass*, UObject*, FName, EObjectFlags, const FString&,
        const TCHAR*, FFeedbackContext*, bool&) override;
};

DECLARE_DYNAMIC_DELEGATE_TwoParams(FTreeGenResponse, bool, Success, FString, Result);

UCLASS()
class TREEGENEDITOR_API UTreeGenStudio : public UBlueprintFunctionLibrary
{
    GENERATED_BODY()
public:
    UFUNCTION(BlueprintCallable, Category="TreeGen")
    static void OpenStudio();
    UFUNCTION(BlueprintCallable, Category="TreeGen")
    static void CallStudio(const FString& Name, const FString& ArgumentsJson, FTreeGenResponse Response);
    UFUNCTION(BlueprintCallable, Category="TreeGen")
    static void ImportFromStudio();
    UFUNCTION(BlueprintCallable, Category="TreeGen")
    static void ImportNaniteFromStudio();
};
