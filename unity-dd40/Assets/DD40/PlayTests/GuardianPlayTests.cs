#if UNITY_EDITOR
using System.Collections;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;
namespace DD40 {
 public class GuardianPlayTests {
  [UnityTest] public IEnumerator InterceptionPauseAndRetry(){
   var p=Object.FindFirstObjectByType<FlightPreview>();GameObject g=null;
   if(!p){g=new GameObject("Native integration test");p=g.AddComponent<FlightPreview>();}
   bool background=Application.runInBackground;Application.runInBackground=true;
   try{
    yield return null;yield return null;
    Assert.IsTrue(p.Initialized);Assert.AreEqual(130,p.ScenicBuildings);Assert.AreEqual(1818,p.ScenicDetails);Assert.AreEqual(12,p.ModelMembranes);Assert.IsNotNull(p.PreviewCamera);p.ResetArena();p.SetPause(false);Assert.IsTrue(p.ToggleFreeFlight());Assert.IsTrue(p.FreeFlight);Assert.Zero(p.Mission.Admitted);p.BeginMission();Assert.IsFalse(p.FreeFlight);
    p.EditorAutomation=host=>{var a=host.FirstOrbPosition;var f=host.PlayerState;return(new FlightCommand{Hover=true,Fire=a.HasValue},a.HasValue?(a.Value-new Vector2(f.X,f.Y)).normalized:Vector2.right);};
    float limit=Time.realtimeSinceStartup+12;
    while(p.Mission.Intercepted==0&&Time.realtimeSinceStartup<limit)yield return null;
    Assert.Greater(p.Mission.Intercepted,0,"Virtual challenge interception not observed");
    Assert.Greater(p.ActiveDebris,0);Assert.LessOrEqual(p.ActiveDebris,64);Assert.LessOrEqual(p.LiveParticles,1080);
    p.SetPause(true);int admitted=p.Mission.Admitted,ticks=p.SimulationTicks;yield return new WaitForSecondsRealtime(.3f);Assert.IsTrue(p.IsPaused);Assert.AreEqual(admitted,p.Mission.Admitted);Assert.AreEqual(ticks,p.SimulationTicks);
    p.EditorAutomation=null;p.ResetArena();Assert.Zero(p.Mission.Score);Assert.Zero(p.SimulationTicks);Assert.IsFalse(p.IsPaused);Assert.Zero(p.ActiveDebris);Assert.Zero(p.ActiveOrbs);Assert.AreEqual(MissionPhase.Briefing,p.Mission.Phase);
   }finally{Time.timeScale=1;Application.runInBackground=background;if(p){p.EditorAutomation=null;if(p.Initialized)p.ResetArena();}if(g)Object.Destroy(g);}
   yield return null;
  }
 }
}
#endif
