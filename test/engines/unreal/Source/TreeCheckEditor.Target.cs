using UnrealBuildTool;
public class TreeCheckEditorTarget : TargetRules
{
    public TreeCheckEditorTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V8;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_9;
        ExtraModuleNames.Add("TreeCheck");
    }
}
