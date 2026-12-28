using NUnit.Framework;
using UnityEngine;
namespace DD40 {
 public class PresentationCoreTests {
  [Test] public void FreeFlightDoesNotAdmitMission(){
   var s=new PreviewSessionCore();Assert.IsTrue(s.ToggleFreeFlight(MissionPhase.Briefing));Assert.IsTrue(s.FreeFlight);
   Assert.IsFalse(s.ShouldAutoStart(MissionPhase.Briefing,1,1,true));Assert.IsTrue(s.CanEmitSpark(MissionPhase.Briefing));
   s.StartMission();Assert.IsFalse(s.FreeFlight);Assert.IsTrue(s.ShouldAutoStart(MissionPhase.Briefing,1,0,false));Assert.IsFalse(s.CanEmitSpark(MissionPhase.Briefing));
  }
  [Test] public void FreeFlightDoesNotInterruptMission(){
   var s=new PreviewSessionCore();Assert.IsFalse(s.ToggleFreeFlight(MissionPhase.Active));Assert.IsFalse(s.ToggleFreeFlight(MissionPhase.Interlude));
   Assert.IsTrue(s.ToggleFreeFlight(MissionPhase.Briefing));s.Reset();Assert.IsFalse(s.FreeFlight);
  }
  [Test] public void NeutralControllerArming(){
   var gate=new ControllerInputCore();
   Assert.IsFalse(gate.Read(1,0,0,0,0,false,false).Accepted);Assert.IsFalse(gate.Armed);
   Assert.IsFalse(gate.Read(0,0,0,0,.2f,false,false).Accepted);Assert.IsFalse(gate.Armed);
   Assert.IsFalse(gate.Read(0,0,0,0,0,false,true).Accepted);Assert.IsFalse(gate.Armed);
   Assert.IsFalse(gate.Read(0,0,0,0,0,false,false).Accepted);Assert.IsTrue(gate.Armed);
   Assert.IsTrue(gate.Read(1,0,0,0,0,false,false).Accepted);gate.Reset();Assert.IsFalse(gate.Read(0,0,0,0,0,true,false).Accepted);
  }
  [Test] public void ControllerTriggerHysteresis(){
   var gate=new ControllerInputCore();gate.Read(0,0,0,0,0,false,false);
   Assert.IsFalse(gate.Read(0,0,0,0,.2f,false,false).Fire);Assert.IsTrue(gate.Read(0,0,0,0,.25f,false,false).Fire);
   Assert.IsTrue(gate.Read(0,0,0,0,.15f,false,false).Fire);Assert.IsFalse(gate.Read(0,0,0,0,.09f,false,false).Fire);
   Assert.IsFalse(gate.Read(0,0,0,0,.15f,false,false).Fire);
  }
  [Test] public void AimDeviceIgnoresMouseJitter(){
   var input=new AimInputCore();Assert.IsTrue(input.ObserveMouse(100,100,false));input.UseController();
   Assert.AreEqual(AimDevice.Controller,input.Device);
   Assert.IsFalse(input.ObserveMouse(102,101,false));Assert.IsFalse(input.ObserveMouse(104,102,false));
   Assert.IsTrue(input.ObserveMouse(106,100,false));Assert.AreEqual(AimDevice.Mouse,input.Device);
  }
  [Test] public void AimDeviceExplicitSwitchAndReset(){
   var input=new AimInputCore();input.UseController();Assert.IsFalse(input.ObserveMouse(700,400,false));
   Assert.IsTrue(input.ObserveMouse(700,400,true));Assert.AreEqual(AimDevice.Mouse,input.Device);
   input.UseController();Assert.IsFalse(input.ObserveMouse(701,401,false));input.UseController();
   Assert.IsFalse(input.ObserveMouse(706,401,false));input.Reset();Assert.AreEqual(AimDevice.Mouse,input.Device);
   Assert.IsTrue(input.ObserveMouse(20,30,false));
  }
  [Test] public void CameraWidthIndependentOfSpeed(){
   var calm=FlightState.Start;var moving=calm;moving.Vx=68;moving.Vy=-60;
   var a=CameraState.Start(0,24);var b=a;
   for(int i=0;i<120;i++){a=CameraCore.Step(a,calm,16f/9,.02f,1);b=CameraCore.Step(b,moving,16f/9,.02f,1);}
   Assert.AreEqual(a.Size,b.Size,.0001f);Assert.AreNotEqual(a.X,b.X);
  }
  [Test] public void FacadeGroundOpeningsStayClear(){
   var plan=JsonUtility.FromJson<CityLayout>(Resources.Load<TextAsset>("CityPlan").text);
   foreach(var b in plan.buildings){
    var style=ArchitectureCore.Choose(b.typ,b.windowSeed).Style;int cols=Mathf.Max(2,Mathf.FloorToInt(b.width/(style==FacadeStyle.Glass?2.4f:style==FacadeStyle.Rowhouse?3:3.7f)));float nominal=b.width/(cols+1)*.61f;
    float last=-b.width*.5f;
    for(int c=0;c<cols;c++){var a=ArchitectureCore.GroundWindow(style,b.width,cols,c,nominal);Assert.Greater(a.Width,0);Assert.Greater(a.X-a.Width*.5f,last);Assert.Less(a.X+a.Width*.5f,b.width*.5f);last=a.X+a.Width*.5f;
     if(style==FacadeStyle.Rowhouse)Assert.Greater(a.X-a.Width*.5f,-b.width*.5f+2.5f);
     else Assert.Greater(Mathf.Abs(a.X)-a.Width*.5f,(style==FacadeStyle.Glass?b.width*.25f+1.5f:Mathf.Min(4.2f,b.width*.26f)+1.2f)*.5f);
    }
   }
  }
  [Test] public void ArchitectureVariationIsStable(){
   var plan=JsonUtility.FromJson<CityLayout>(Resources.Load<TextAsset>("CityPlan").text);var styles=new System.Collections.Generic.HashSet<FacadeStyle>();int count=0;
   foreach(var b in plan.buildings){
    var a=ArchitectureCore.Choose(b.typ,b.windowSeed);var again=ArchitectureCore.Choose(b.typ,b.windowSeed);Assert.AreEqual(a,again);styles.Add(a.Style);
    Assert.That(a.TrimVariant,Is.InRange(0,2));Assert.That(a.RoofVariant,Is.InRange(0,2));Assert.That(a.DoorVariant,Is.InRange(0,2));
    if(a.Style!=FacadeStyle.Rowhouse)Assert.IsFalse(a.Planter);
    count+=4+(a.RoofAccent?2:0)+(a.Style==FacadeStyle.Glass?6:7)+(a.Awning?1:0)+(a.Planter?4:0);
   }
   Assert.AreEqual(3,styles.Count);Assert.AreEqual(1818,count);
  }
 }
}
