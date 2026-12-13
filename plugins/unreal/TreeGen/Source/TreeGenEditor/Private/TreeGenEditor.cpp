#include "TreeGenFactory.h"
#include "AssetToolsModule.h"
#include "HttpModule.h"
#include "Interfaces/IHttpResponse.h"
#include "Interfaces/IHttpRequest.h"
#include "ToolMenus.h"
#include "Serialization/JsonSerializer.h"

namespace
{
const FString Address = TEXT("http://127.0.0.1:47831/unreal");

void Send(const FString& Name, const FString& Args, FHttpRequestCompleteDelegate Callback)
{
    TSharedPtr<FJsonObject> Object;
    if (!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Args), Object) || !Object)
    {
        Callback.ExecuteIfBound(nullptr, nullptr, false);
        return;
    }
    auto Command = MakeShared<FJsonObject>();
    Command->SetStringField(TEXT("name"), Name);
    Command->SetObjectField(TEXT("args"), Object);
    FString Json;
    FJsonSerializer::Serialize(Command, TJsonWriterFactory<>::Create(&Json));
    auto Request = FHttpModule::Get().CreateRequest();
    Request->SetURL(Address / TEXT("call"));
    Request->SetVerb(TEXT("POST"));
    Request->SetHeader(TEXT("Content-Type"), TEXT("application/json"));
    Request->SetHeader(TEXT("X-TreeGen"), TEXT("1"));
    Request->SetTimeout(65);
    Request->SetContentAsString(Json);
    Request->OnProcessRequestComplete() = MoveTemp(Callback);
    Request->ProcessRequest();
}
}

void UTreeGenStudio::OpenStudio()
{
    FPlatformProcess::LaunchURL(*Address, nullptr, nullptr);
}

void UTreeGenStudio::CallStudio(const FString& Name, const FString& ArgumentsJson, FTreeGenResponse Response)
{
    Send(Name, ArgumentsJson, FHttpRequestCompleteDelegate::CreateLambda(
        [Response](FHttpRequestPtr, FHttpResponsePtr Result, bool Ok) {
            Response.ExecuteIfBound(Ok && Result && Result->GetResponseCode() == 200,
                Result ? Result->GetContentAsString() : FString(TEXT("Check the bridge and JSON arguments")));
        }));
}

static void ImportTree(bool Nanite)
{
    Send(Nanite ? TEXT("treegen_nanite") : TEXT("treegen_pack"), TEXT("{}"), FHttpRequestCompleteDelegate::CreateLambda(
        [](FHttpRequestPtr, FHttpResponsePtr Result, bool Ok)
        {
            if (!Ok || !Result || Result->GetResponseCode() != 200)
            {
                UE_LOG(LogTemp, Error, TEXT("Open TreeGen Studio via npm run bridge before importing."));
                return;
            }
            const FString Path = FPaths::ProjectSavedDir() / TEXT("TreeGen_") + FGuid::NewGuid().ToString().Left(8) + TEXT(".treegen");
            if (FFileHelper::SaveArrayToFile(Result->GetContent(), *Path))
                FAssetToolsModule::GetModule().Get().ImportAssets({Path}, TEXT("/Game/TreeGen"));
        }));
}

void UTreeGenStudio::ImportFromStudio() { ImportTree(false); }
void UTreeGenStudio::ImportNaniteFromStudio() { ImportTree(true); }

class FTreeGenEditorModule final : public IModuleInterface
{
public:
    virtual void StartupModule() override
    {
        UToolMenus::RegisterStartupCallback(FSimpleMulticastDelegate::FDelegate::CreateRaw(this, &FTreeGenEditorModule::Menus));
    }
    virtual void ShutdownModule() override
    {
        UToolMenus::UnRegisterStartupCallback(this);
        UToolMenus::UnregisterOwner(this);
    }
    void Menus()
    {
        FToolMenuOwnerScoped Owner(this);
        auto& Section = UToolMenus::Get()->ExtendMenu("LevelEditor.MainMenu.Tools")->FindOrAddSection("TreeGen");
        Section.AddMenuEntry("OpenTreeGen", FText::FromString("Open TreeGen Studio"), FText(), FSlateIcon(),
            FUIAction(FExecuteAction::CreateStatic(&UTreeGenStudio::OpenStudio)));
        Section.AddMenuEntry("ImportTreeGen", FText::FromString("Import from TreeGen Studio"), FText(), FSlateIcon(),
            FUIAction(FExecuteAction::CreateStatic(&UTreeGenStudio::ImportFromStudio)));
        Section.AddMenuEntry("ImportTreeGenNanite", FText::FromString("Import Nanite from TreeGen Studio"), FText(), FSlateIcon(),
            FUIAction(FExecuteAction::CreateStatic(&UTreeGenStudio::ImportNaniteFromStudio)));
    }
};
IMPLEMENT_MODULE(FTreeGenEditorModule, TreeGenEditor)
