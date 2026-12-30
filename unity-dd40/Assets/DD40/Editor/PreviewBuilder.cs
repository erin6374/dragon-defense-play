using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.PackageManager;
namespace DD40.Editor {
 public static class PreviewBuilder {
  const string ScenePath="Assets/DD40/FlightLab.unity", Generated="Assets/DD40/Generated",Template="Assets/DD40/Resources/DD40LitTemplate.mat";
  const string Version="6000.6.10f1",PlayerName="DD40-GuardianPreview08-R2.exe";
  [Serializable] sealed class NativeReceipt {
   public int schema=1,totalErrors,totalWarnings;
   public long bytes;public bool inputSystem,urp;
   public string runId,stage,unityVersion,target,result,outputPath,urpVersion,inputVersion,testVersion,scriptingBackend;
  }
  static string Env(string name)=>Environment.GetEnvironmentVariable(name);
  static NativeReceipt Snapshot(string stage){
   var packages=UnityEditor.PackageManager.PackageInfo.GetAllRegisteredPackages();
   string P(string name)=>packages.FirstOrDefault(p=>p.name==name)?.version??"missing";
   var n=new NativeReceipt{stage=stage,runId=Env("DD40_RUN_ID")??"manual",unityVersion=Application.unityVersion,
    target=EditorUserBuildSettings.activeBuildTarget.ToString(),urp=GraphicsSettings.defaultRenderPipeline is UniversalRenderPipelineAsset,
    urpVersion=P("com.unity.render-pipelines.universal"),inputVersion=P("com.unity.inputsystem"),testVersion=P("com.unity.test-framework"),
    scriptingBackend=PlayerSettings.GetScriptingBackend(NamedBuildTarget.Standalone).ToString()};
#if ENABLE_INPUT_SYSTEM
   n.inputSystem=true;
#endif
   return n;
  }
  static void Verify(NativeReceipt n){
   if(n.unityVersion!=Version)throw new InvalidOperationException("DD40 acceptance requires Unity "+Version+"; found "+n.unityVersion);
   if(n.urpVersion!="17.6.0"||n.inputVersion!="1.20.1"||n.testVersion!="1.8.0")throw new InvalidOperationException("DD40 package versions do not match the source manifest. Found URP "+n.urpVersion+", Input "+n.inputVersion+", Test "+n.testVersion+". Expected 17.6.0 / 1.20.1 / 1.8.0.");
   if(!n.inputSystem)throw new InvalidOperationException("Enable Input System Package (New) or Both in Player Settings; restart Unity before running acceptance.");
   if(!BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.Standalone,BuildTarget.StandaloneWindows64))throw new InvalidOperationException("Windows Build Support is not installed.");
   if(Application.isBatchMode&&n.target!="StandaloneWindows64")throw new InvalidOperationException("Start Unity with -buildTarget Win64.");
  }
  static void Write(NativeReceipt n){
   var dir=Env("DD40_RECEIPT_DIR");if(string.IsNullOrWhiteSpace(dir))return;
   Directory.CreateDirectory(dir);File.WriteAllText(Path.Combine(dir,n.stage+".json"),JsonUtility.ToJson(n,true));
  }
  [MenuItem("DD40/Prepare Guardian Preview")]
  public static void Prepare(){
   Verify(Snapshot("prepare"));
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
   var shader=Shader.Find("Universal Render Pipeline/Lit");if(!shader)throw new InvalidOperationException("URP Lit shader unavailable");
   foreach(var shaderName in new[]{"PauloVertex","SoftParticle","GuardianSky"})if(!Resources.Load<Shader>(shaderName))throw new InvalidOperationException("Missing shader "+shaderName);
   for(int i=0;i<4;i++){
    var path=i==0?Template:Generated+"/DD40LitVariant"+i+".mat";
    var mat=AssetDatabase.LoadAssetAtPath<Material>(path);
    if(!mat){mat=new Material(shader);AssetDatabase.CreateAsset(mat,path);}
    if((i&1)!=0){mat.SetTexture("_BumpMap",Texture2D.normalTexture);mat.EnableKeyword("_NORMALMAP");}
    if((i&2)!=0){mat.SetColor("_EmissionColor",Color.white);mat.EnableKeyword("_EMISSION");}
    EditorUtility.SetDirty(mat);
   }
   var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
   var root=new GameObject("DD40 Guardian Preview 08-R2");root.AddComponent<FlightPreview>();
   for(int i=1;i<4;i++){var reference=GameObject.CreatePrimitive(PrimitiveType.Quad);reference.name="Build shader variant "+i;reference.transform.SetParent(root.transform);reference.transform.position=new Vector3(0,-1000,0);reference.GetComponent<Renderer>().sharedMaterial=AssetDatabase.LoadAssetAtPath<Material>(Generated+"/DD40LitVariant"+i+".mat");UnityEngine.Object.DestroyImmediate(reference.GetComponent<Collider>());}
   if(!EditorSceneManager.SaveScene(scene,ScenePath))throw new IOException("Generated scene was not saved.");
   EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(ScenePath,true)};
   PlayerSettings.companyName="Dragon Defense";PlayerSettings.productName="DD40 Guardian Preview 08-R2";PlayerSettings.bundleVersion="0.8.2";
   PlayerSettings.SetScriptingBackend(NamedBuildTarget.Standalone,ScriptingImplementation.Mono2x);
   PlayerSettings.fullScreenMode=FullScreenMode.Windowed;PlayerSettings.defaultScreenWidth=1280;PlayerSettings.defaultScreenHeight=720;
   AssetDatabase.SaveAssets();var receipt=Snapshot("prepare");if(!receipt.urp)throw new InvalidOperationException("URP not assigned.");receipt.result="prepared";Write(receipt);
   Debug.Log("DD40 Guardian Preview prepared. Press Play to test.");
  }
  [MenuItem("DD40/Build Windows Guardian Preview")]
  public static void Build(){
   Verify(Snapshot("build"));
   if(!File.Exists(ScenePath)||!AssetDatabase.LoadAssetAtPath<Material>(Template)) {
    if(Application.isBatchMode)throw new InvalidOperationException("Prepare and test the scene before building.");
    Prepare();
   }
   var output=Env("DD40_BUILD_OUTPUT");if(string.IsNullOrWhiteSpace(output))output=Path.GetFullPath(Path.Combine("Builds/Windows",PlayerName));
   output=Path.GetFullPath(output);Directory.CreateDirectory(Path.GetDirectoryName(output));
   var report=BuildPipeline.BuildPlayer(new[]{ScenePath},output,BuildTarget.StandaloneWindows64,BuildOptions.None);
   var s=report.summary;var receipt=Snapshot("build");receipt.outputPath=s.outputPath;receipt.result=s.result.ToString();receipt.totalErrors=s.totalErrors;receipt.totalWarnings=s.totalWarnings;receipt.bytes=(long)s.totalSize;Write(receipt);
   if(s.result!=BuildResult.Succeeded||s.totalErrors!=0)throw new Exception("Windows build failed: "+s.result);
   Debug.Log("DD40 build succeeded: "+s.outputPath);
  }
 }
}
