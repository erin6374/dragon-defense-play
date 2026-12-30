#if UNITY_EDITOR
using System.Collections;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;
namespace DD40 {
 public class Preview10PlayTests {
  [UnityTest] public IEnumerator FirstContactSelectPlayAndReturn(){
   var p=Object.FindFirstObjectByType<FlightPreview>();GameObject g=null;
   if(!p){g=new GameObject("Preview 10 course test");p=g.AddComponent<FlightPreview>();}
   bool background=Application.runInBackground;Application.runInBackground=true;
   try{
    yield return null;yield return null;Assert.IsTrue(p.Initialized);p.ResetArena();
    if(p.FirstContactMode)Assert.IsTrue(p.SelectFirstContact(false));
    Assert.AreEqual(27,p.Overview.Total);Assert.AreEqual(4,p.FirstContactWaves);
    Assert.AreEqual(3,p.AdditionalScenicAlbedos);Assert.AreEqual(3,p.ImportedParticleMasks);
    Assert.IsTrue(p.SelectFirstContact(true));Assert.AreEqual(4,p.Overview.StageCount);Assert.AreEqual(33,p.Overview.Total);
    p.BeginMission();Assert.IsFalse(p.SelectFirstContact(false));
    p.EditorAutomation=host=>{var a=host.FirstOrbPosition;var f=host.PlayerState;return(new FlightCommand{Hover=true,Fire=a.HasValue,Focus=true},a.HasValue?(a.Value-new Vector2(f.X,f.Y)).normalized:Vector2.right);};
    float end=Time.realtimeSinceStartup+12;
    while(p.Mission.Intercepted==0&&Time.realtimeSinceStartup<end)yield return null;
    Assert.Greater(p.Mission.Intercepted,0);Assert.AreEqual(1,p.AuroraActivations);Assert.Greater(p.AuroraFraction,0);
    p.EditorAutomation=null;p.ResetArena();Assert.AreEqual(0,p.AuroraActivations);Assert.AreEqual(1,p.AuroraFraction);Assert.Zero(p.Mission.Score);
    Assert.IsTrue(p.FirstContactMode);Assert.IsTrue(p.SelectFirstContact(false));Assert.AreEqual(27,p.Overview.Total);Assert.Zero(p.Mission.Admitted);
   }finally{Time.timeScale=1;Application.runInBackground=background;if(p){p.EditorAutomation=null;if(p.Initialized){p.ResetArena();if(p.FirstContactMode)p.SelectFirstContact(false);}}if(g)Object.Destroy(g);}
   yield return null;
  }
  [UnityTest] public IEnumerator AuroraDuringFlightIsPracticeOnly(){
   var p=Object.FindFirstObjectByType<FlightPreview>();GameObject g=null;
   if(!p){g=new GameObject("Preview 10 flight test");p=g.AddComponent<FlightPreview>();}
   bool background=Application.runInBackground;Application.runInBackground=true;
   try{
    yield return null;yield return null;Assert.IsTrue(p.Initialized);p.ResetArena();Assert.IsTrue(p.ToggleFreeFlight());
    p.EditorAutomation=host=>(new FlightCommand{X=1,Y=1,Boost=true,Fire=true,Focus=true},Vector2.right);
    float end=Time.realtimeSinceStartup+5;
    while((p.SimulationTicks<25||p.ActiveSparks<2)&&Time.realtimeSinceStartup<end)yield return null;
    Assert.GreaterOrEqual(p.SimulationTicks,25);Assert.GreaterOrEqual(p.ActiveSparks,2);Assert.IsTrue(p.AuroraActive);Assert.AreEqual(1,p.AuroraActivations);
    Assert.Greater(p.PlayerState.Y,24);Assert.Zero(p.Mission.Score);Assert.Zero(p.Mission.Admitted);
    Assert.IsFalse(p.SelectFirstContact(!p.FirstContactMode));p.SetPause(true);float clock=p.AnimationClock;
    yield return new WaitForSecondsRealtime(.2f);Assert.AreEqual(clock,p.AnimationClock);
    p.EditorAutomation=null;p.ResetArena();Assert.IsFalse(p.AuroraActive);Assert.Zero(p.ActiveSparks);
   }finally{Time.timeScale=1;Application.runInBackground=background;if(p){p.EditorAutomation=null;if(p.Initialized)p.ResetArena();}if(g)Object.Destroy(g);}
   yield return null;
  }
 }
}
#endif
