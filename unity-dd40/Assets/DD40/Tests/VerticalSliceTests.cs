using NUnit.Framework;
using UnityEngine;
using System.Collections.Generic;
namespace DD40 {
 public class VerticalSliceTests {
  static MissionCore Mission()=>new MissionCore(JsonUtility.FromJson<MissionPlan>(Resources.Load<TextAsset>("GuardianMission").text));
  [Test] public void MissionOverviewPreservesLedger(){
   var m=Mission();Assert.AreEqual(27,MissionOverview.Read(m).Total);m.Begin();
   Assert.IsTrue(m.TryAdmit(out var t));Assert.AreEqual(0,MissionOverview.Read(m).Resolved);
   Assert.IsTrue(m.Resolve(t.Id,Resolution.Intercepted));Assert.IsFalse(m.Resolve(t.Id,Resolution.Intercepted));
   var o=MissionOverview.Read(m);Assert.AreEqual(1,o.Resolved);Assert.AreEqual(1,o.Intercepted);Assert.AreEqual(100,o.Score);Assert.AreEqual("Meteor front",o.NextTitle);
   Assert.AreEqual(1f/27,o.Fraction,.00001f);m.Reset();Assert.Zero(MissionOverview.Read(m).Resolved);
  }
  [Test] public void MissionOverviewAcrossStages(){
   var m=Mission();m.Begin();int last=0;
   for(int i=0;i<15000&&m.Phase!=MissionPhase.Victory;i++){
    m.Tick(.02f);if(m.TryAdmit(out var t))Assert.IsTrue(m.Resolve(t.Id,Resolution.Intercepted));
    var o=MissionOverview.Read(m);Assert.GreaterOrEqual(o.Resolved,last);last=o.Resolved;
   }
   var end=MissionOverview.Read(m);Assert.AreEqual(MissionPhase.Victory,m.Phase);Assert.AreEqual(27,end.Resolved);
   Assert.AreEqual(3525,end.Score);Assert.AreEqual(1,end.Fraction,.00001f);Assert.IsNull(end.NextTitle);
  }
  static void Hold(PracticeGuideCore g,FlightState f,FlightCommand c,int ticks){for(int i=0;i<ticks;i++)g.Observe(f,c,.02f);}
  [Test] public void PracticeOnlyRecognizesHeldManeuvers(){
   var g=new PracticeGuideCore();var f=FlightState.Start;f.Vy=12;var climb=new FlightCommand{Y=1};
   Hold(g,f,climb,10);Assert.Zero(g.Completed);Assert.Greater(g.Fraction,0);g.Observe(f,default,.02f);Assert.Zero(g.Fraction);
   Hold(g,f,climb,40);Assert.AreEqual(1,g.Completed);
   f.Vx=26;Hold(g,f,default,40);Assert.AreEqual(2,g.Completed);
   f.Vy=-22;Hold(g,f,new FlightCommand{Y=-1},30);Assert.AreEqual(3,g.Completed);
   f.Vy=11;Hold(g,f,climb,30);Assert.AreEqual(4,g.Completed);
   f.Vx=0;f.Vy=0;Hold(g,f,new FlightCommand{Brake=true},25);Assert.AreEqual(5,g.Completed);Assert.AreEqual(1,g.Fraction);
   g.Observe(f,default,.02f);Assert.AreEqual(5,g.Completed);g.Reset();Assert.Zero(g.Completed);Assert.Zero(g.Fraction);
  }
  [Test] public void LocomotionIndependentOfFire(){
   var a=new FlightPoseCore();var b=new FlightPoseCore();var f=FlightState.Start;f.Vx=24;
   for(int i=0;i<20;i++)Assert.AreEqual(a.Update(f,default,.02f),b.Update(f,new FlightCommand{Fire=true},.02f));
   Assert.AreEqual(LocomotionPose.Glide,a.Pose);Assert.AreEqual(LocomotionPose.Boost,a.Update(f,new FlightCommand{Boost=true},.02f));
   Assert.AreEqual(LocomotionPose.Hover,a.Update(f,new FlightCommand{Hover=true},.02f));
  }
  [Test] public void LayeredFirePreservesAnimationClock(){
   var obj=new GameObject("Layered animation validation");
   try{var m=obj.AddComponent<PauloModel>();m.Initialize();Assert.IsTrue(m.Ready);
    m.AnimateFlight("glide",false,.02f);float start=m.AnimationClock;
    m.AnimateFlight("glide",true,.02f);Assert.Greater(m.AnimationClock,start);float weight=m.FireLayerWeight;Assert.Greater(weight,0);
    m.AnimateFlight("bankLeft",false,.02f);Assert.Less(m.FireLayerWeight,weight);Assert.Greater(m.AnimationClock,start+.02f);
    m.ResetAnimation();Assert.Zero(m.AnimationClock);Assert.Zero(m.FireLayerWeight);
   }finally{Object.DestroyImmediate(obj);}
  }
  [Test] public void PromenadeCoherentChunkInventory(){
   var plan=JsonUtility.FromJson<CityLayout>(Resources.Load<TextAsset>("CityPlan").text);var ids=new HashSet<int>();
   foreach(var b in plan.buildings)if(PromenadeCore.IsFrontChunk(b.chunk))ids.Add(b.chunk);
   Assert.AreEqual(13,ids.Count);Assert.AreEqual(182,ids.Count*PromenadeCore.PiecesPerChunk);
   for(int i=1;i<13;i++)Assert.AreEqual(80,PromenadeCore.Center(i)-PromenadeCore.Center(i-1));
   Assert.IsFalse(PromenadeCore.IsFrontChunk(-1));Assert.IsFalse(PromenadeCore.IsFrontChunk(13));
  }
 }
}
