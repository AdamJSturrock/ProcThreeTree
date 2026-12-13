using System;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using UnityEditor;
using UnityEngine;

namespace TreeGen
{
    public static class TreeGenStudio
    {
        const string Address = "http://127.0.0.1:47831/unity";
        static readonly HttpClient Client = new HttpClient(new HttpClientHandler {UseProxy=false, AllowAutoRedirect=false});
        [MenuItem("Tools/TreeGen/Open Studio")]
        public static void Open() => Application.OpenURL(Address);

        public static async Task<byte[]> Call(string name, string args = "{}")
        {
            if (!System.Text.RegularExpressions.Regex.IsMatch(name, @"^treegen_[a-z_]+$"))
                throw new ArgumentException("Unknown tool name");
            using var request=new HttpRequestMessage(HttpMethod.Post, Address+"/call");
            request.Headers.Add("X-TreeGen","1");
            request.Content=new StringContent("{\"name\":\""+name+"\",\"args\":"+args+"}", Encoding.UTF8, "application/json");
            using var response=await Client.SendAsync(request).ConfigureAwait(false);
            if (!response.IsSuccessStatusCode) throw new IOException(await response.Content.ReadAsStringAsync().ConfigureAwait(false));
            return await response.Content.ReadAsByteArrayAsync().ConfigureAwait(false);
        }

        [MenuItem("Tools/TreeGen/Import current tree")]
        static async void Import()
        {
            try
            {
                var bytes=await Call("treegen_pack");
                var file=AssetDatabase.GenerateUniqueAssetPath("Assets/Tree.treegen");
                File.WriteAllBytes(file,bytes);
                AssetDatabase.ImportAsset(file);
                Selection.activeObject=AssetDatabase.LoadMainAssetAtPath(file);
            }
            catch (Exception e) { Debug.LogError("Start npm run bridge and open Studio first. "+e.Message); }
        }

        [MenuItem("Tools/TreeGen/Bind Wind Zone")]
        static void Bind()
        {
            var go=Selection.activeGameObject;
            if (!go || !go.GetComponent<WindZone>())
            {
                go=new GameObject("TreeGen Wind",typeof(WindZone));
                Undo.RegisterCreatedObjectUndo(go,"Create Wind Zone");
            }
            if (!go.GetComponent<TreeGenWind>()) Undo.AddComponent<TreeGenWind>(go);
            Selection.activeGameObject=go;
        }
    }
}
