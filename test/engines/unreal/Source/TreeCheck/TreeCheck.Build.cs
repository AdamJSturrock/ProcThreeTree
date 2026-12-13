using UnrealBuildTool;
public class TreeCheck : ModuleRules
{
    public TreeCheck(ReadOnlyTargetRules target) : base(target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] { "Core", "CoreUObject", "Engine" });
        PrivateDependencyModuleNames.AddRange(new[] { "TreeGen", "TreeGenEditor", "UnrealEd", "PhysicsCore", "MeshDescription", "StaticMeshDescription", "RHI", "RenderCore" });
    }
}
