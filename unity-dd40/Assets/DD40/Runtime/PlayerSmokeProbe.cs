using System;
using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
namespace DD40 {
 // Explicit local diagnostic mode only. No scripted aim or control is enabled in the player.
 // The exact executable tested here is the ordinary distributable player.
 public sealed class PlayerSmokeProbe:MonoBehaviour {
  public static bool Active {get;private set;}
  [Serializable] sealed class Receipt {
   public int schema=1,buildings,scenicDetails,promenade,totalChallenges,membranes,ticks,admitted,width,height,colors,errors,presentationFailures,scenicAlbedos,campaignSlots,extraAlbedos,particleMasks,firstContactWaves;
   public bool initialized,overview,urp,shaders,sky,practice,paused,reset,camera,reflection,postProcessing,particles,debris,crystalTexture,courseSwitch;
   public string runId,unityVersion,graphicsDevice,result,detail;
  }
  static string directory,runId;int errors;string firstError;
  [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
  static void Attach(){
#if !UNITY_EDITOR
   var args=Environment.GetCommandLineArgs();int i=Array.IndexOf(args,"-dd40-smoke");
   if(i<0)return;
   if(i+2>=args.Length){Debug.LogError("DD40 smoke requires receipt directory and run ID.");Application.Quit(4);return;}
   directory=Path.GetFullPath(args[i+1]);runId=args[i+2];Active=true;
   Application.runInBackground=true;
   var g=new GameObject("DD40 Explicit Smoke Probe");DontDestroyOnLoad(g);g.AddComponent<PlayerSmokeProbe>();
#endif
  }
  void Awake(){Application.logMessageReceived+=OnLog;}
  void OnDestroy(){Application.logMessageReceived-=OnLog;Active=false;}
  void OnLog(string message,string stack,LogType type){if(type==LogType.Error||type==LogType.Exception||type==LogType.Assert){errors++;if(firstError==null)firstError=message;}}
  void Finish(Receipt r,string failure){
   r.errors=errors;r.result=failure==null&&errors==0?"passed":"failed";r.detail=failure??firstError??"Startup, live frame, mission admission, pause and reset verified.";
   try{Directory.CreateDirectory(directory);File.WriteAllText(Path.Combine(directory,"smoke.json"),JsonUtility.ToJson(r,true));}
   catch(Exception e){Debug.LogError(e);Application.Quit(5);return;}
   Application.Quit(r.result=="passed"?0:3);
  }
  IEnumerator Start(){
   var r=new Receipt{runId=runId,unityVersion=Application.unityVersion,graphicsDevice=SystemInfo.graphicsDeviceType.ToString()};
   float end=Time.realtimeSinceStartup+20;
   FlightPreview p=null;
   while(Time.realtimeSinceStartup<end){p=FindFirstObjectByType<FlightPreview>();if(p&&p.Initialized)break;yield return null;}
   r.initialized=p&&p.Initialized;
   if(!r.initialized){Finish(r,"Scene startup or model initialization failed.");yield break;}
   r.scenicAlbedos=p.ImportedScenicAlbedos;r.campaignSlots=p.CampaignSlots;r.crystalTexture=p.CrystalAlbedoReady;
   r.extraAlbedos=p.AdditionalScenicAlbedos;r.particleMasks=p.ImportedParticleMasks;r.firstContactWaves=p.FirstContactWaves;
   r.urp=GraphicsSettings.currentRenderPipeline is UniversalRenderPipelineAsset;
   r.presentationFailures=p.PresentationFailureCount;r.reflection=p.ReflectionReady;r.postProcessing=p.PostProcessingReady;r.particles=p.ParticleEffectsReady;r.debris=p.DebrisReady;
   var view=p.PreviewCamera;var f=p.PlayerState;
   if(view&&view.isActiveAndEnabled){var point=view.WorldToViewportPoint(new Vector3(f.X,f.Y,0));r.camera=point.z>0&&point.x>0&&point.x<1&&point.y>0&&point.y<1;}
   r.buildings=p.ScenicBuildings;r.scenicDetails=p.ScenicDetails;r.membranes=p.ModelMembranes;r.promenade=p.ScenicPromenade;r.totalChallenges=p.Overview.Total;r.overview=p.Overview.Resolved==0;
   var paulo=Resources.Load<Shader>("PauloVertex");var particle=Resources.Load<Shader>("SoftParticle");var lit=Resources.Load<Material>("DD40LitTemplate");
   r.shaders=paulo&&paulo.isSupported&&particle&&particle.isSupported&&lit&&lit.shader.isSupported;
   var sky=Resources.Load<Shader>("GuardianSky");r.sky=sky&&sky.isSupported&&RenderSettings.skybox&&RenderSettings.skybox.shader==sky;
   if(r.extraAlbedos!=3||r.particleMasks!=3||r.firstContactWaves!=4||r.scenicAlbedos!=3||r.campaignSlots!=22||!r.crystalTexture||r.presentationFailures!=0||!r.camera||!r.reflection||!r.postProcessing||!r.particles||!r.debris||!r.urp||!r.shaders||!r.sky||r.buildings!=130||r.scenicDetails!=1818||r.promenade!=182||r.totalChallenges!=27||!r.overview||r.membranes!=12||!p.PreviewCamera||SystemInfo.graphicsDeviceType==GraphicsDeviceType.Null){Finish(r,"Required pipeline, camera, full presentation, assets or graphics device missing; optional fallbacks are diagnostic only.");yield break;}
   p.SetPause(false);p.ResetArena();
   r.courseSwitch=p.SelectFirstContact(true)&&p.FirstContactMode&&p.Overview.StageCount==4&&p.Overview.Total==33&&p.SelectFirstContact(false)&&!p.FirstContactMode&&p.Overview.Total==27;
   if(!r.courseSwitch){Finish(r,"First Contact course selection or return failed.");yield break;}
   bool entered=p.ToggleFreeFlight();yield return new WaitForSecondsRealtime(.35f);
   r.practice=entered&&p.FreeFlight&&p.Mission.Phase==MissionPhase.Briefing&&p.Mission.Admitted==0&&p.Mission.Score==0&&p.ActiveOrbs==0&&p.PracticeCompleted==0&&p.Overview.Resolved==0;
   if(!r.practice){Finish(r,"Free flight changed mission state.");yield break;}p.BeginMission();if(p.FreeFlight){Finish(r,"Mission did not leave free-flight mode.");yield break;}
   end=Time.realtimeSinceStartup+12;
   while(Time.realtimeSinceStartup<end&&(p.SimulationTicks<25||p.ActiveOrbs<1))yield return null;
   r.ticks=p.SimulationTicks;r.admitted=p.Mission.Admitted;
   if(r.ticks<25||r.admitted<1){Finish(r,"Mission did not advance.");yield break;}
   yield return new WaitForEndOfFrame();
   Texture2D capture=null;string captureError=null;
   try{
    Directory.CreateDirectory(directory);capture=ScreenCapture.CaptureScreenshotAsTexture();
    r.width=capture.width;r.height=capture.height;var pixels=capture.GetPixels32();var colors=new System.Collections.Generic.HashSet<int>();
    for(int i=0;i<pixels.Length;i+=Math.Max(1,pixels.Length/4096)){var c=pixels[i];colors.Add((c.r>>3)<<10|(c.g>>3)<<5|(c.b>>3));}
    r.colors=colors.Count;File.WriteAllBytes(Path.Combine(directory,"smoke.png"),ImageConversion.EncodeToPNG(capture));
   }catch(Exception e){captureError=e.Message;}finally{if(capture)Destroy(capture);}
   if(captureError!=null||r.width<640||r.height<360||r.colors<16){Finish(r,"Frame capture failed or lacks visual variation: "+captureError);yield break;}
   p.SetPause(true);int ticks=p.SimulationTicks;yield return new WaitForSecondsRealtime(.25f);r.paused=p.IsPaused&&p.SimulationTicks==ticks;
   p.ResetArena();r.reset=!p.FreeFlight&&!p.IsPaused&&p.Mission.Phase==MissionPhase.Briefing&&p.SimulationTicks==0&&p.ActiveOrbs==0&&p.ActiveDebris==0&&p.CrackedChallenges==0&&p.WardGlow==1&&p.AuroraFraction==1&&!p.AuroraActive&&p.AuroraActivations==0;
   Finish(r,r.paused&&r.reset?null:"Pause/reset contract failed.");
  }
 }
}
