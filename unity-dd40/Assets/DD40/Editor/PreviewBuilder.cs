using System;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEditor.Build.Reporting;
namespace DD40.Editor {
 public static class PreviewBuilder {
  const string ScenePath="Assets/DD40/FlightLab.unity", Generated="Assets/DD40/Generated",Template="Assets/DD40/Resources/DD40LitTemplate.mat";
  [MenuItem("DD40/Prepare Guardian Preview")]
  public static void Prepare(){
#if !ENABLE_INPUT_SYSTEM
   throw new InvalidOperationException("Enable Input System Package (New) or Both under Player > Active Input Handling; restart Unity and retry.");
#endif
   Directory.CreateDirectory(Generated);AssetDatabase.Refresh();
   var current=GraphicsSettings.defaultRenderPipeline;
   if(current&&!(current is UniversalRenderPipelineAsset))throw new InvalidOperationException("Project has a non-URP render pipeline. Use the isolated DD40 project.");
   var pipeline=current as UniversalRenderPipelineAsset;
   if(!pipeline){
    var renderer=AssetDatabase.LoadAssetAtPath<UniversalRendererData>(Generated+"/DD40Renderer.asset");
    if(!renderer){renderer=ScriptableObject.CreateInstance<UniversalRendererData>();AssetDatabase.CreateAsset(renderer,Generated+"/DD40Renderer.asset");}
    pipeline=AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(Generated+"/DD40URP.asset");
    if(!pipeline){pipeline=UniversalRenderPipelineAsset.Create(renderer);AssetDatabase.CreateAsset(pipeline,Generated+"/DD40URP.asset");}
    GraphicsSettings.defaultRenderPipeline=pipeline;
   }
   QualitySettings.renderPipeline=pipeline;
   // Preserve Lit variants used by procedural runtime materials.
   var shader=Shader.Find("Universal Render Pipeline/Lit");if(!shader)throw new InvalidOperationException("URP Lit shader unavailable");
   for(int i=0;i<4;i++){
    var path=i==0?Template:Generated+"/DD40LitVariant"+i+".mat";
    var mat=AssetDatabase.LoadAssetAtPath<Material>(path);
    if(!mat){mat=new Material(shader);AssetDatabase.CreateAsset(mat,path);}
    if((i&1)!=0){mat.SetTexture("_BumpMap",Texture2D.normalTexture);mat.EnableKeyword("_NORMALMAP");}
    if((i&2)!=0){mat.SetColor("_EmissionColor",Color.white);mat.EnableKeyword("_EMISSION");}
    EditorUtility.SetDirty(mat);
   }
   // Variants referenced by actual scene renderers to preserve relevant player shader variants.
   var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
   var root=new GameObject("DD40 Guardian Preview 02");root.AddComponent<FlightPreview>();
   for(int i=1;i<4;i++){var reference=GameObject.CreatePrimitive(PrimitiveType.Quad);reference.name="Build shader variant "+i;reference.transform.SetParent(root.transform);reference.transform.position=new Vector3(0,-1000,0);reference.GetComponent<Renderer>().sharedMaterial=AssetDatabase.LoadAssetAtPath<Material>(Generated+"/DD40LitVariant"+i+".mat");UnityEngine.Object.DestroyImmediate(reference.GetComponent<Collider>());}
   EditorSceneManager.SaveScene(scene,ScenePath);
   EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(ScenePath,true)};
   PlayerSettings.companyName="Dragon Defense";PlayerSettings.productName="DD40 Guardian Preview 02";
   AssetDatabase.SaveAssets();Debug.Log("DD40 Guardian Preview prepared. Press Play to test.");
  }
  [MenuItem("DD40/Build Windows Guardian Preview")]
  public static void Build(){
   if(!File.Exists(ScenePath)||!AssetDatabase.LoadAssetAtPath<Material>(Template))Prepare();
   Directory.CreateDirectory("Builds/Windows");
   var report=BuildPipeline.BuildPlayer(new[]{ScenePath},"Builds/Windows/DD40-GuardianPreview02.exe",BuildTarget.StandaloneWindows64,BuildOptions.None);
   if(report.summary.result!=BuildResult.Succeeded)throw new Exception("Windows build failed: "+report.summary.result);
   Debug.Log("DD40 build succeeded: "+report.summary.outputPath);
  }
 }
}
