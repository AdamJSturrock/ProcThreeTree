using UnityEngine;

namespace TreeGen
{
    // Bind one scene WindZone globally. Works for GPU-instanced renderers too.
    [ExecuteAlways, DisallowMultipleComponent, RequireComponent(typeof(WindZone))]
    public sealed class TreeGenWind : MonoBehaviour
    {
        WindZone zone;
        void OnEnable() { zone = GetComponent<WindZone>(); Apply(); }
        void LateUpdate() => Apply();
        void OnDisable() => Shader.SetGlobalVector("_TreeZone", Vector4.zero);
        public void Apply()
        {
            if (!zone || !zone.gameObject.activeInHierarchy)
            {
                Shader.SetGlobalVector("_TreeZone", Vector4.zero);
                return;
            }
            bool radial = zone.mode == WindZoneMode.Spherical;
            Vector3 axis = radial ? zone.transform.position : zone.transform.forward;
            Shader.SetGlobalVector("_TreeOrigin", new Vector4(axis.x,axis.y,axis.z,radial ? Mathf.Max(.001f,zone.radius) : 0));
            Shader.SetGlobalVector("_TreeZone", new Vector4(zone.windMain,zone.windTurbulence,zone.windPulseMagnitude,1));
            Shader.SetGlobalFloat("_TreePulse", zone.windPulseFrequency);
        }
    }
}
