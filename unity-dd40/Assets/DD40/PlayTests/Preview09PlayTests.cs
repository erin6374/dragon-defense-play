#if UNITY_EDITOR
using System.Collections;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;
namespace DD40 {
 public class Preview09PlayTests {
  [UnityTest] public IEnumerator ScenicAssetsAndContinuousFlight(){
   var p=Object.FindFirstObjectByType<FlightPreview>();GameObject g=null;
   if(!p){g=new GameObject("Preview 09 native test");p=g.AddComponent<FlightPreview>();}
   bool background=Application.runInBackground;Application.runInBackground=true;
   try{
    yield return null;yield return null;
    Assert.IsTrue(p.Initialized);Assert.AreEqual(3,p.ImportedScenicAlbedos);Assert.IsTrue(p.CrystalAlbedoReady);Assert.AreEqual(22,p.CampaignSlots);
    p.ResetArena();Assert.IsTrue(p.ToggleFreeFlight());
    p.EditorAutomation=host=>(new FlightCommand{X=1,Y=1,Boost=true,Fire=true},Vector2.right);
    float end=Time.realtimeSinceStartup+5;
    while((p.SimulationTicks<30||p.ActiveSparks<2)&&Time.realtimeSinceStartup<end)yield return null;
    Assert.GreaterOrEqual(p.SimulationTicks,30);Assert.GreaterOrEqual(p.ActiveSparks,2);Assert.Greater(p.PlayerState.Y,24);Assert.Greater(p.PlayerState.Vx,0);
    p.EditorAutomation=host=>(new FlightCommand{Y=-1,Fire=true},Vector2.right);
    int n=p.SimulationTicks;end=Time.realtimeSinceStartup+4;
    while(p.SimulationTicks<n+25&&Time.realtimeSinceStartup<end)yield return null;
    Assert.GreaterOrEqual(p.SimulationTicks,n+25);Assert.Greater(p.ActiveSparks,0);
    Assert.AreEqual(MissionPhase.Briefing,p.Mission.Phase);Assert.Zero(p.Mission.Score);Assert.Zero(p.Mission.Admitted);
    p.EditorAutomation=null;p.ResetArena();Assert.Zero(p.ActiveSparks);Assert.Zero(p.CrackedChallenges);Assert.AreEqual(1,p.WardGlow);
   }finally{Time.timeScale=1;Application.runInBackground=background;if(p){p.EditorAutomation=null;if(p.Initialized)p.ResetArena();}if(g)Object.Destroy(g);}
   yield return null;
  }
 }
}
#endif
