using NUnit.Framework;
using UnityEngine;
namespace DD40 {
 public class GuardianPreviewTests {
  static MissionCore NewMission()=>new MissionCore(JsonUtility.FromJson<MissionPlan>(Resources.Load<TextAsset>("GuardianMission").text));
  static void Resolve(MissionCore m,Resolution r){
   for(int i=0;i<15000&&m.Phase!=MissionPhase.Victory&&m.Phase!=MissionPhase.Defeat;i++){
    m.Tick(.02f);if(m.TryAdmit(out var ticket)){Assert.IsTrue(m.Resolve(ticket.Id,r));Assert.IsFalse(m.Resolve(ticket.Id,r));}
   }
  }
  [Test] public void PerfectMission(){var m=NewMission();m.Begin();Resolve(m,Resolution.Intercepted);Assert.AreEqual(MissionPhase.Victory,m.Phase);Assert.AreEqual(27,m.Intercepted);Assert.AreEqual(3525,m.Score);Assert.AreEqual(8,m.Shield);}
  [Test] public void MissedMission(){var m=NewMission();m.Begin();Resolve(m,Resolution.Passed);Assert.AreEqual(MissionPhase.Defeat,m.Phase);Assert.AreEqual(9,m.Passed);Assert.Zero(m.Outstanding);}
  [Test] public void RetryRejectsOldTicket(){var m=NewMission();m.Begin();Assert.IsTrue(m.TryAdmit(out var a));m.Reset();m.Begin();Assert.IsTrue(m.TryAdmit(out var b));Assert.AreNotEqual(a.Id,b.Id);Assert.IsFalse(m.Resolve(a.Id,Resolution.Intercepted));Assert.IsTrue(m.Resolve(b.Id,Resolution.Intercepted));}
  [Test] public void CameraAndBankBounded(){var f=FlightState.Start;var c=CameraState.Start(0,f.Y);for(int i=0;i<400;i++){f=FlightCore.Step(f,new FlightCommand{X=i%160<80?1:-1,Y=i%100<50?1:-1},.02f);c=CameraCore.Step(c,f,16f/9,.02f,2);Assert.LessOrEqual(Mathf.Abs(f.Bank),1);Assert.That(c.Size,Is.InRange(29,48));Assert.LessOrEqual(Mathf.Abs(c.Y-f.Y),c.Size*.70f);Assert.LessOrEqual(Mathf.Abs(c.X-f.X),c.Size*(16f/9)*.66f);}}
  [Test] public void ModularCityData(){var city=JsonUtility.FromJson<CityLayout>(Resources.Load<TextAsset>("CityPlan").text);Assert.IsFalse(city.isGeographic);Assert.AreEqual(130,city.buildings.Length);foreach(var b in city.buildings){Assert.Greater(b.floors,1);Assert.Greater(b.width,0);Assert.AreEqual(CityBackdrop.WindowPane(b.windowSeed,0,0,false),CityBackdrop.WindowPane(b.windowSeed,0,0,false));}}
  [Test] public void AnimatedMembranesImport(){var g=new GameObject("Rig validation");try{var m=g.AddComponent<PauloModel>();m.Initialize();Assert.AreEqual(12,m.MembraneCount);foreach(var pose in new[]{"hover","glide","climb","dive","fire","boost","bankLeft","bankRight"})m.Animate(pose,.02f);}finally{Object.DestroyImmediate(g);}}
 }
}
