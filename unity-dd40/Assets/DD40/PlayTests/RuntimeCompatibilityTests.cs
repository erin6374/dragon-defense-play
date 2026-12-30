#if UNITY_EDITOR
using System;
using System.Collections;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using Object=UnityEngine.Object;
namespace DD40 {
 public class RuntimeCompatibilityTests {
  // Use isolated active scenes: Unity RenderSettings is scene-local.
  [UnityTest] public IEnumerator ReflectionStartsWithNoTextureAndRestoresState(){
   var prior=SceneManager.GetActiveScene();var scene=SceneManager.CreateScene("DD40 reflection null regression");
   SceneManager.SetActiveScene(scene);var root=new GameObject("Reflection test");
   try{
    RenderSettings.defaultReflectionMode=DefaultReflectionMode.Skybox;RenderSettings.customReflectionTexture=null;RenderSettings.reflectionIntensity=.42f;
    var city=root.AddComponent<CityBackdrop>();city.InitializeReflection();
    Assert.IsTrue(city.ReflectionReady);Assert.IsInstanceOf<Cubemap>(RenderSettings.customReflectionTexture);
    Assert.AreEqual(DefaultReflectionMode.Custom,RenderSettings.defaultReflectionMode);Assert.AreEqual(.75f,RenderSettings.reflectionIntensity,.001f);
    Object.Destroy(root);yield return null;
    Assert.IsTrue(RenderSettings.customReflectionTexture==null);Assert.AreEqual(DefaultReflectionMode.Skybox,RenderSettings.defaultReflectionMode);Assert.AreEqual(.42f,RenderSettings.reflectionIntensity,.001f);
   }finally{if(root)Object.DestroyImmediate(root);SceneManager.SetActiveScene(prior);}
   yield return SceneManager.UnloadSceneAsync(scene);
  }
  [UnityTest] public IEnumerator ReflectionRestoresCubeRenderTextureAndRespectsReplacement(){
   var prior=SceneManager.GetActiveScene();var scene=SceneManager.CreateScene("DD40 reflection ownership regression");SceneManager.SetActiveScene(scene);
   var rt=new RenderTexture(16,16,0){dimension=TextureDimension.Cube,useMipMap=true};
   var replacement=new Cubemap(16,TextureFormat.RGBA32,false);var root=new GameObject("Reflection ownership test");
   try{
    Assert.IsTrue(rt.Create());RenderSettings.customReflectionTexture=rt;RenderSettings.defaultReflectionMode=DefaultReflectionMode.Custom;RenderSettings.reflectionIntensity=.31f;
    var city=root.AddComponent<CityBackdrop>();city.InitializeReflection();Assert.IsTrue(city.ReflectionReady);
    city.ReleaseReflection();Assert.AreEqual(rt,RenderSettings.customReflectionTexture);Assert.AreEqual(DefaultReflectionMode.Custom,RenderSettings.defaultReflectionMode);Assert.AreEqual(.31f,RenderSettings.reflectionIntensity,.001f);
    city.InitializeReflection();RenderSettings.customReflectionTexture=replacement;RenderSettings.reflectionIntensity=.61f;city.ReleaseReflection();
    Assert.AreEqual(replacement,RenderSettings.customReflectionTexture);Assert.AreEqual(.61f,RenderSettings.reflectionIntensity,.001f);
   }finally{RenderSettings.defaultReflectionMode=DefaultReflectionMode.Skybox;RenderSettings.customReflectionTexture=null;Object.DestroyImmediate(root);rt.Release();Object.DestroyImmediate(rt);Object.DestroyImmediate(replacement);SceneManager.SetActiveScene(prior);}
   yield return SceneManager.UnloadSceneAsync(scene);
  }
  [UnityTest] public IEnumerator OptionalFailuresLeaveCameraAndMissionPlayable(){
   var prior=SceneManager.GetActiveScene();var scene=SceneManager.CreateScene("DD40 degraded presentation regression");SceneManager.SetActiveScene(scene);
   var root=new GameObject("DD40 fallback host");var p=root.AddComponent<FlightPreview>();bool background=Application.runInBackground;Application.runInBackground=true;
   p.EditorAutomation=host=>(new FlightCommand{Hover=true},Vector2.right);
   p.EditorPresentationFault=name=>throw new InvalidOperationException("injected native regression");
   foreach(var name in new[]{"lighting","reflection","sky","post-processing","particles","decorative debris"})
    LogAssert.Expect(LogType.Warning,"DD40 optional "+name+" unavailable: InvalidOperationException (injected native regression)");
   try{
    yield return null;yield return null;
    Assert.IsTrue(p.Initialized);Assert.IsTrue(p.PreviewCamera.isActiveAndEnabled);Assert.AreEqual(CameraClearFlags.SolidColor,p.PreviewCamera.clearFlags);
    Assert.AreEqual(6,p.PresentationFailureCount);Assert.IsFalse(p.ReflectionReady);Assert.IsFalse(p.SkyReady);Assert.IsFalse(p.PostProcessingReady);Assert.IsFalse(p.ParticleEffectsReady);Assert.IsFalse(p.DebrisReady);
    Assert.AreEqual(130,p.ScenicBuildings);Assert.AreEqual(12,p.ModelMembranes);
    var f=p.PlayerState;var point=p.PreviewCamera.WorldToViewportPoint(new Vector3(f.X,f.Y,0));
    Assert.That(point.x,Is.InRange(.01f,.99f));Assert.That(point.y,Is.InRange(.01f,.99f));Assert.Greater(point.z,0);
    p.ResetArena();Assert.IsTrue(p.ToggleFreeFlight());p.BeginMission();
    p.EditorAutomation=host=>{var a=host.FirstOrbPosition;var state=host.PlayerState;return(new FlightCommand{Hover=true,Fire=a.HasValue},a.HasValue?(a.Value-new Vector2(state.X,state.Y)).normalized:Vector2.right);};
    float deadline=Time.realtimeSinceStartup+12;
    while(p.Mission.Intercepted==0&&Time.realtimeSinceStartup<deadline)yield return null;
    Assert.Greater(p.SimulationTicks,0);Assert.Greater(p.Mission.Admitted,0);Assert.Greater(p.Mission.Intercepted,0);Assert.Zero(p.ActiveDebris);Assert.Zero(p.LiveParticles);
    p.SetPause(true);int ticks=p.SimulationTicks;yield return new WaitForSecondsRealtime(.15f);Assert.AreEqual(ticks,p.SimulationTicks);
    p.ResetArena();Assert.AreEqual(MissionPhase.Briefing,p.Mission.Phase);Assert.IsFalse(p.IsPaused);
   }finally{Time.timeScale=1;Application.runInBackground=background;if(root)Object.DestroyImmediate(root);SceneManager.SetActiveScene(prior);}
   yield return SceneManager.UnloadSceneAsync(scene);
  }
 }
}
#endif
