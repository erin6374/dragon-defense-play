#if UNITY_EDITOR
using System.Collections;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;
namespace DD40 {
 public class GuardianPlayTests {
  // Drives the ordinary player movement update through all optional practice steps.
  // The editor-only adapter does not exist in the standalone player.
  [UnityTest] public IEnumerator PracticeManeuversAndSessionIsolation(){
   var p=Object.FindFirstObjectByType<FlightPreview>();GameObject g=null;
   if(!p){g=new GameObject("Native flight practice test");p=g.AddComponent<FlightPreview>();}
   bool background=Application.runInBackground;Application.runInBackground=true;
   try{
    yield return null;yield return null;Assert.IsTrue(p.Initialized);
    p.ResetArena();Assert.IsTrue(p.ToggleFreeFlight());
    var moves=new[]{new FlightCommand{Y=1},new FlightCommand{X=1,Fire=true},new FlightCommand{X=1,Y=-1},new FlightCommand{X=1,Y=1},new FlightCommand{Brake=true}};
    float lastClock=p.AnimationClock;bool fireLayerSeen=false;
    for(int i=0;i<moves.Length;i++){
     var move=moves[i];p.EditorAutomation=host=>(move,Vector2.right);
     float end=Time.realtimeSinceStartup+12;
     while(p.PracticeCompleted<=i&&Time.realtimeSinceStartup<end){
      yield return null;
      Assert.IsTrue(p.FreeFlight);Assert.AreEqual(MissionPhase.Briefing,p.Mission.Phase);Assert.Zero(p.Mission.Score);Assert.Zero(p.Mission.Admitted);Assert.Zero(p.ActiveOrbs);
      Assert.GreaterOrEqual(p.AnimationClock,lastClock);lastClock=p.AnimationClock;
      if(i==1&&p.FireLayerWeight>.05f)fireLayerSeen=true;
      var f=p.PlayerState;var v=p.PreviewCamera.WorldToViewportPoint(new Vector3(f.X,f.Y,0));
      Assert.That(v.x,Is.InRange(.01f,.99f));Assert.That(v.y,Is.InRange(.01f,.99f));Assert.Greater(v.z,0);
     }
     Assert.GreaterOrEqual(p.PracticeCompleted,i+1,"Maneuver not recognized: "+i);
    }
    Assert.IsTrue(fireLayerSeen,"Fire layer never blended during free flight");
    Assert.AreEqual(5,p.PracticeCompleted);
    p.EditorAutomation=host=>(new FlightCommand{Hover=true,Fire=true},Vector2.right);
    float sparkDeadline=Time.realtimeSinceStartup+4;
    while(p.ActiveSparks==0&&Time.realtimeSinceStartup<sparkDeadline)yield return null;
    Assert.Greater(p.ActiveSparks,0);p.EditorAutomation=null;
    Assert.IsTrue(p.ToggleFreeFlight());Assert.Zero(p.ActiveSparks);Assert.IsTrue(p.ToggleFreeFlight());
    p.EditorAutomation=host=>(new FlightCommand{Hover=true,Fire=true},Vector2.right);
    sparkDeadline=Time.realtimeSinceStartup+4;
    while(p.ActiveSparks==0&&Time.realtimeSinceStartup<sparkDeadline)yield return null;
    Assert.Greater(p.ActiveSparks,0);p.EditorAutomation=null;p.BeginMission();
    Assert.IsFalse(p.FreeFlight);Assert.Zero(p.ActiveSparks);Assert.Zero(p.Mission.Score);Assert.AreEqual(MissionPhase.Active,p.Mission.Phase);
   }finally{Time.timeScale=1;Application.runInBackground=background;if(p){p.EditorAutomation=null;if(p.Initialized)p.ResetArena();}if(g)Object.Destroy(g);}
   yield return null;
  }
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
