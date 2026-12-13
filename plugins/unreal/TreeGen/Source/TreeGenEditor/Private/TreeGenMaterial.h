#pragma once
#include "CoreMinimal.h"
#include "Dom/JsonObject.h"
class UMaterial;
class UTexture2D;

namespace TreeGen
{
    UTexture2D* Texture(const FString& Path, int32 Channel, int32 W, int32 H, const uint8* Bytes);
    bool PrepareWindCollection();
    UMaterial* Material(const FString& Path, UTexture2D** Maps, bool Leaf, float Opacity,
        const FJsonObject& Wind, const FJsonObject& Recipe, bool Nanite);
}
