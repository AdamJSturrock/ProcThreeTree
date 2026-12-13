using System;
using System.Linq;
using System.IO;
using UnityEditor;
using UnityEngine;
using TreeGen;
using Object=UnityEngine.Object;
#if TREEGEN_HDRP
using HD=UnityEngine.Rendering.HighDefinition;
#endif

public static class TreeGenSmoke
{
    static void Require(bool ok,string problem) { if (!ok) throw new Exception(problem); }
    static int Triangles(GameObject go) => go.GetComponentsInChildren<MeshFilter>().Sum(m=>m.sharedMesh.triangles.Length/3);
    public static void Run()
    {
        if (Environment.GetCommandLineArgs().Contains("-treegenBridge"))
        {
            var state=TreeGenStudio.Call("treegen_state").GetAwaiter().GetResult();
            Require(System.Text.Encoding.UTF8.GetString(state).Contains("English Oak"),"Bridge state");
            var data=TreeGenStudio.Call("treegen_pack").GetAwaiter().GetResult();
            Require(System.Text.Encoding.UTF8.GetString(data,0,4)=="TGE1","Bridge pack");
            Debug.Log("TREEGEN PASS Unity bridge "+data.Length);
        }
        var shader=Shader.Find("TreeGen/Foliage");
        Debug.Log("TreeGen pipeline "+UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline+" supported "+(shader && shader.isSupported));
        if (shader) foreach (var m in ShaderUtil.GetShaderMessages(shader)) Debug.Log("TreeGen shader "+m.message+" "+m.file+" "+m.line);
        Require(shader && shader.isSupported && !ShaderUtil.ShaderHasError(shader),"Shader compile failed");
        var tree=AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Oak.treegen");
        Require(tree,"Missing .treegen");
        var go=Object.Instantiate(tree);
        var lod=go.GetComponent<LODGroup>();
        var levels=lod.GetLODs();
        Require(levels.Length==3 && levels[0].renderers.Length==2,"LODs");
        Require(go.GetComponentsInChildren<CapsuleCollider>().Length==22,"Capsules");
        Require(Triangles(go)==11496+6166+3700,"Triangle count");
        var renderer=levels[0].renderers[1];
        var mesh=renderer.GetComponent<MeshFilter>().sharedMesh;
        Require(mesh.uv3.Any(uv=>uv.x>.9f) && mesh.colors.Length==mesh.vertexCount,"Wind or tint");
        Require(renderer.sharedMaterial.GetTexture("_NormalMap") && renderer.sharedMaterial.GetTexture("_ORM"),"Maps");
        foreach(var ext in new[]{"obj","fbx"})
        {
            var asset=AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Oak."+ext);
            Require(asset && Triangles(asset)==11496,ext+" triangle count");
            var bounds=new Bounds();
            foreach(var mr in asset.GetComponentsInChildren<MeshRenderer>()) bounds.Encapsulate(mr.bounds);
            Debug.Log(ext+" height "+bounds.size.y);
            Require(Mathf.Abs(bounds.size.y-9.38f)<.5f,ext+" metres");
        }
        var camera=new GameObject("Camera").AddComponent<Camera>();
#if TREEGEN_HDRP
        Require(UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline is UnityEngine.Rendering.HighDefinition.HDRenderPipelineAsset,"HDRP asset");
        var hd=camera.gameObject.AddComponent<UnityEngine.Rendering.HighDefinition.HDAdditionalCameraData>();
        hd.clearColorMode=UnityEngine.Rendering.HighDefinition.HDAdditionalCameraData.ClearColorMode.Color;
        hd.backgroundColorHDR=new Color(.61f,.78f,.93f).linear;
        var volume=new GameObject("Reference exposure").AddComponent<UnityEngine.Rendering.Volume>();
        volume.isGlobal=true;
        volume.priority=10000;
        var exposure=volume.profile.Add<UnityEngine.Rendering.HighDefinition.Exposure>();
        exposure.mode.Override(UnityEngine.Rendering.HighDefinition.ExposureMode.Fixed);
        exposure.fixedExposure.Override(-.26f);
        var env=volume.profile.Add<HD.VisualEnvironment>();
        env.skyType.Override(0);
        volume.profile.Add<HD.IndirectLightingController>().reflectionLightingMultiplier.Override(0);
        volume.profile.Add<HD.Tonemapping>().mode.Override(HD.TonemappingMode.None);
        volume.profile.Add<HD.Bloom>().intensity.Override(0);
        volume.profile.Add<HD.Fog>().enabled.Override(false);
#elif TREEGEN_URP
        Require(UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline is UnityEngine.Rendering.Universal.UniversalRenderPipelineAsset,"URP asset");
#endif
        camera.tag="MainCamera";
        camera.transform.position=new Vector3(0,4.7f,-16);
        camera.orthographic=true; camera.orthographicSize=6;
        camera.clearFlags=CameraClearFlags.SolidColor;
        camera.backgroundColor=new Color(.61f,.78f,.93f);
        camera.targetTexture=new RenderTexture(768,768,24);
        var light=new GameObject("Sun").AddComponent<Light>();
        light.type=LightType.Directional;
#if TREEGEN_HDRP
        light.gameObject.AddComponent<UnityEngine.Rendering.HighDefinition.HDAdditionalLightData>();
#endif
        light.transform.rotation=Quaternion.Euler(40,-25,0);
        RenderSettings.ambientMode=UnityEngine.Rendering.AmbientMode.Flat;
        RenderSettings.ambientLight=Color.gray;
        var zone=new GameObject("Zone").AddComponent<WindZone>();
        zone.transform.forward=Vector3.right;
        var driver=zone.gameObject.AddComponent<TreeGenWind>();
        lod.ForceLOD(0);
        Color32[] Frame(float power,string name)
        {
            zone.windMain=power;
            driver.Apply();
            camera.Render();
            RenderTexture.active=camera.targetTexture;
            var image=new Texture2D(768,768,TextureFormat.RGB24,false);
            image.ReadPixels(new Rect(0,0,768,768),0,0);
            image.Apply();
            File.WriteAllBytes(name+".png",image.EncodeToPNG());
            return image.GetPixels32();
        }
        Frame(0,"flat");
        // Match the Three.js reference key and remove Unity's default blue sky reflection.
        light.transform.rotation=Quaternion.LookRotation(new Vector3(6,-10,5));
        light.color=new Color(1,243/255f,215/255f);
        light.intensity=3.55f/Mathf.PI;
        RenderSettings.reflectionIntensity=0;
        // A baked sky probe is asynchronous in batch mode. Supply the average
        // hemisphere irradiance directly in linear units for the reference frame.
        RenderSettings.ambientMode=UnityEngine.Rendering.AmbientMode.Custom;
        var probe = new UnityEngine.Rendering.SphericalHarmonicsL2();
        var sky = new Color(229/255f,245/255f,1).linear;
        var ground = new Color(1,221/255f,191/255f).linear;
        probe.AddAmbientLight((sky+ground)*(.5f*1.59f/Mathf.PI));
        RenderSettings.ambientProbe = probe;
#if TREEGEN_HDRP
        light.intensity=3.55f;
        // HDRP cannot rely on the ambient probe completing in a batch frame.
        // Six unshadowed directions integrate to 1.5 times one light's average
        // illuminance. Approximate Studio's hemisphere without sky reflections.
        foreach(var axis in new[]{Vector3.up,Vector3.down,Vector3.right,Vector3.left,Vector3.forward,Vector3.back})
        {
            var fill=new GameObject("Hemisphere sample").AddComponent<Light>();
            fill.type=LightType.Directional;
            fill.gameObject.AddComponent<HD.HDAdditionalLightData>().affectSpecular=false;
            fill.transform.rotation=Quaternion.FromToRotation(Vector3.forward,-axis);
            fill.color=Color.Lerp(ground,sky,.5f+.5f*axis.y).gamma;
            fill.intensity=1.59f/1.5f;
        }
        for (int i=0;i<6;i++) camera.Render();
#endif
        var still=Frame(0,"still");
        var gust=Frame(2,"gust");
        Require(!ShaderUtil.ShaderHasError(shader),"Render shader compile failed");
        int diff=still.Where((p,i)=>Math.Abs(p.r-gust[i].r)>10).Count();
        int green=still.Count(p=>p.g>p.r+4 && p.g>p.b+8);
        Debug.Log("TreeGen coverage "+green+" green pixels, background "+still[0]+" -> "+gust[0]+" changed "+diff);
        Require(green>10000,"Missing green canopy");
        Require(diff>300 && diff<still.Length/2 && Math.Abs(still[0].r-gust[0].r)<4,"WindZone motion or unstable background");
        zone.mode=WindZoneMode.Spherical; zone.radius=12; driver.Apply();
        Require(Shader.GetGlobalVector("_TreeOrigin").w==12,"Spherical wind");
        var full=AssetDatabase.LoadAssetAtPath<GameObject>("Assets/OakNanite.treegen");
        Require(full && Triangles(full)==216384,"Full source");
        go.SetActive(false);
#if TREEGEN_TERRAIN
        // Exercise Unity's terrain renderer separately from normal GameObjects.
        zone.mode=WindZoneMode.Directional;
        var terrainData=new TerrainData {heightmapResolution=33,size=new Vector3(32,4,32)};
        terrainData.treePrototypes=new[]{new TreePrototype {prefab=tree}};
        var terrain=Terrain.CreateTerrainGameObject(terrainData).GetComponent<Terrain>();
        terrain.transform.position=new Vector3(-16,0,-16);
        terrain.drawHeightmap=false;
        terrain.drawTreesAndFoliage=true;
        terrain.treeDistance=500;
        terrain.treeBillboardDistance=300;
        terrainData.SetTreeInstances(new[]{.41f,.59f}.Select(x=>new TreeInstance{
            position=new Vector3(x,0,.5f),prototypeIndex=0,widthScale=.6f,heightScale=.75f,
            color=Color.white,lightmapColor=Color.white
        }).ToArray(),true);
        terrain.Flush();
        camera.Render();
        var painted=Frame(0,"terrain");
        var breezy=Frame(2,"terrainWind");
        int visible=painted.Count(p=>p.g>p.r+4 && p.g>p.b+8);
        int moving=painted.Where((p,i)=>Math.Abs(p.r-breezy[i].r)>10).Count();
        Debug.Log("TreeGen Terrain green "+visible+" wind "+moving);
        Require(terrainData.treeInstanceCount==2 && visible>10000 && moving>300,"Terrain tree rendering");
        terrain.gameObject.SetActive(false);
#endif
        Object.Instantiate(full);
        Frame(0,"full");
        Debug.Log("TREEGEN PASS Unity. WindZone pixel difference "+diff);
    }
}
