#if UNITY_EDITOR
using System.Collections;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;
namespace DD40 {
 public class GuardianPlayTests {
  [UnityTest] public IEnumerator InterceptionPauseAndRetry(){
   var g=new GameObject("Native integration test");var p=g.AddComponent<FlightPreview>();
   try{
    yield return null;yield return null;
    Assert.IsTrue(p.Initialized);Assert.AreEqual(130,p.ScenicBuildings);p.SetPause(false);p.BeginMission();
    p.EditorAutomation=host=>{var a=host.FirstOrbPosition;var f=host.PlayerState;return(new FlightCommand{Hover=true,Fire=a.HasValue},a.HasValue?(a.Value-new Vector2(f.X,f.Y)).normalized:Vector2.right);};
    float limit=Time.realtimeSinceStartup+12;
    while(p.Mission.Intercepted==0&&Time.realtimeSinceStartup<limit)yield return null;
    Assert.Greater(p.Mission.Intercepted,0,"Virtual challenge interception not observed");
    Assert.Greater(p.ActiveDebris,0);Assert.LessOrEqual(p.ActiveDebris,64);Assert.LessOrEqual(p.LiveParticles,1080);
    p.SetPause(true);int admitted=p.Mission.Admitted;yield return new WaitForSecondsRealtime(.3f);Assert.AreEqual(admitted,p.Mission.Admitted);
    p.EditorAutomation=null;p.ResetArena();Assert.Zero(p.Mission.Score);Assert.Zero(p.ActiveDebris);Assert.Zero(p.ActiveOrbs);Assert.AreEqual(MissionPhase.Briefing,p.Mission.Phase);
   }finally{Time.timeScale=1;Object.Destroy(g);}
   yield return null;
  }
 }
}
#endif
