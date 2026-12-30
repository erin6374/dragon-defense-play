using System;
using NUnit.Framework;
using UnityEngine;
namespace DD40 {
 public class Preview10Tests {
  static CampaignCatalog Catalog()=>new CampaignCatalog(JsonUtility.FromJson<CampaignRoadmap>(Resources.Load<TextAsset>("CampaignRoadmap").text));
  static MissionPlan Plan()=>JsonUtility.FromJson<MissionPlan>(Resources.Load<TextAsset>("FirstContact").text);
  [Test] public void FullStickDiagonalMatchesKeyboard(){
   var gate=new ControllerInputCore();gate.Read(0,0,0,0,0,false,false);
   var pad=gate.Read(.7071068f,.7071068f,.7071068f,.7071068f,0,false,false);
   Assert.IsTrue(pad.Accepted);Assert.AreEqual(1,pad.X,.0001f);Assert.AreEqual(1,pad.Y,.0001f);
   Assert.AreEqual(1,Mathf.Sqrt(pad.AimX*pad.AimX+pad.AimY*pad.AimY),.0001f);
   var a=FlightState.Start;var b=a;a.Y=b.Y=125;
   for(int i=0;i<55;i++){a=FlightCore.Step(a,new FlightCommand{X=1,Y=-1},.02f);b=FlightCore.Step(b,new FlightCommand{X=pad.X,Y=-pad.Y},.02f);}
   for(int i=0;i<30;i++){a=FlightCore.Step(a,new FlightCommand{X=1,Y=1},.02f);b=FlightCore.Step(b,new FlightCommand{X=pad.X,Y=pad.Y},.02f);}
   Assert.AreEqual(a.X,b.X,.001f);Assert.AreEqual(a.Y,b.Y,.001f);Assert.AreEqual(a.Vx,b.Vx,.001f);Assert.AreEqual(a.Vy,b.Vy,.001f);
  }
  [Test] public void AnalogMovementRemainsProportional(){
   AxisParity.IndependentAxes(.3f,.4f,out var x,out var y);Assert.AreEqual(.375f,x,.0001f);Assert.AreEqual(.5f,y,.0001f);
   AxisParity.IndependentAxes(0,-.6f,out x,out y);Assert.Zero(x);Assert.AreEqual(-.6f,y,.0001f);
   AxisParity.IndependentAxes(0,0,out x,out y);Assert.Zero(x);Assert.Zero(y);
  }
  [Test] public void WingCyclePreservesNormalizedPhase(){
   var c=new WingCycle();c.Advance(.05f,.5f);Assert.AreEqual(.1f,c.Phase,.0001f);
   c.Advance(.04f,.8f);Assert.AreEqual(.15f,c.Phase,.0001f);
   for(int i=0;i<1000;i++){c.Advance(.02f,i%2==0?.5f:1.2f);Assert.That(c.Phase,Is.InRange(0f,1f));}
   c.Reset();Assert.Zero(c.Phase);
  }
  [Test] public void AuroraEdgeAndRewardAreBounded(){
   var a=new AuroraCharge();Assert.IsFalse(a.Step(.02f,true,false));Assert.IsFalse(a.Step(.02f,true,true));
   a.Step(.02f,false,true);Assert.IsTrue(a.Step(.02f,true,true));Assert.AreEqual(1.5f,a.SparkClockScale);Assert.Zero(a.Charge);
   for(int i=0;i<200;i++)Assert.IsFalse(a.Step(.02f,true,true));Assert.IsFalse(a.Active);Assert.AreEqual(1,a.Activations);
   a.OnClear();a.OnClear();Assert.That(a.Charge,Is.InRange(.67f,.69f));a.OnClear();Assert.AreEqual(1,a.Charge);
   Assert.IsFalse(a.Step(.02f,true,true));a.Step(.02f,false,true);Assert.IsTrue(a.Step(.02f,true,true));Assert.AreEqual(2,a.Activations);a.Reset();Assert.Zero(a.Activations);
  }
  [Test] public void FirstContactFourWavesResolveOnce(){
   var m=new ChapterOneCourse(Plan(),Catalog()).NewMission();m.Begin();int count=0;
   for(int i=0;i<30000&&m.Phase!=MissionPhase.Victory;i++){
    m.Tick(.02f);if(m.TryAdmit(out var ticket)){Assert.IsTrue(m.Resolve(ticket.Id,Resolution.Intercepted));Assert.IsFalse(m.Resolve(ticket.Id,Resolution.Intercepted));count++;}
   }
   Assert.AreEqual(MissionPhase.Victory,m.Phase);Assert.AreEqual(33,count);Assert.AreEqual(33,m.Intercepted);Assert.AreEqual(4750,m.Score);Assert.AreEqual(8,m.Shield);
   Assert.AreEqual(4,MissionOverview.Read(m).StageCount);m.Reset();Assert.Zero(m.Score);Assert.AreEqual(MissionPhase.Briefing,m.Phase);
  }
  [Test] public void CourseIsolatedAndSwitchGated(){
   var p=Plan();var course=new ChapterOneCourse(p,Catalog());p.stages[0].count=60;
   var a=course.NewMission();a.Plan.stages[0].count=2;var b=course.NewMission();Assert.AreEqual(6,b.Stage.count);
   Assert.IsTrue(ChapterOneCourse.CanSwitch(MissionPhase.Briefing,false));Assert.IsTrue(ChapterOneCourse.CanSwitch(MissionPhase.Defeat,false));
   Assert.IsFalse(ChapterOneCourse.CanSwitch(MissionPhase.Briefing,true));Assert.IsFalse(ChapterOneCourse.CanSwitch(MissionPhase.Active,false));Assert.IsFalse(ChapterOneCourse.CanSwitch(MissionPhase.Interlude,false));
   p.stages[1].id="invalid";Assert.Throws<ArgumentException>(()=>new ChapterOneCourse(p,Catalog()));
  }
  [Test] public void AdditionalScenicAndParticleTexturesImport(){
   foreach(var n in new[]{"Concrete","Metal","Roof","Cloud","Wisp","Flash"}){
    var tex=Resources.Load<Texture2D>("ScenicTextures/"+n);Assert.IsNotNull(tex,n);Assert.Greater(tex.width,16);Assert.Greater(tex.height,16);
   }
  }
 }
}
