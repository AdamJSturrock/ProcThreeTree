using UnrealBuildTool;
public class TreeGenEditor : ModuleRules
{
    public TreeGenEditor(ReadOnlyTargetRules target) : base(target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] { "Core", "CoreUObject", "Engine", "UnrealEd", "TreeGen" });
        PrivateDependencyModuleNames.AddRange(new[] { "AssetRegistry", "AssetTools", "Json", "MeshDescription",
            "StaticMeshDescription", "MaterialEditor", "ToolMenus", "Slate", "SlateCore", "HTTP", "PhysicsCore", "RenderCore" });
    }
}
