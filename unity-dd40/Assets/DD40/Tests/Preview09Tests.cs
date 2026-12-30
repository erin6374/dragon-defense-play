using System;
using NUnit.Framework;
using UnityEngine;
namespace DD40 {
 public class Preview09Tests {
  [Test] public void GlideReleaseAndExplicitBrake(){
   var f=FlightState.Start;f.Y=80;f.Vx=36;
   for(int i=0;i<50;i++)f=FlightCore.Step(f,default,.02f);
   Assert.Greater(f.Vx,24);Assert.Greater(f.X,25);
   for(int i=0;i<50;i++)f=FlightCore.Step(f,new FlightCommand{Brake=true},.02f);
   Assert.Less(Math.Abs(f.Vx),.01f);
  }
  [Test] public void CadenceIsContinuousAndGated(){
   var c=new SparkCadenceCore();int fired=0;
   for(int i=0;i<50;i++)if(c.Step(.02f,true,true))fired++;
   Assert.AreEqual(9,fired);
   for(int i=0;i<20;i++)Assert.IsFalse(c.Step(.02f,true,false));
   Assert.IsTrue(c.Step(.02f,true,true));Assert.IsFalse(c.Step(.02f,true,true));c.Reset();
   Assert.IsTrue(c.Step(.02f,true,true));Assert.That(c.Fraction,Is.InRange(0f,1f));
  }
  [Test] public void CrystalStagesRemainDistinct(){
   for(int i=0;i<3;i++)Assert.AreEqual(CrystalKind.Ember,CrystalChallenge.For(i,0).Kind);
   Assert.AreEqual(CrystalKind.Cluster,CrystalChallenge.For(1,1).Kind);
   Assert.AreEqual(CrystalKind.Prism,CrystalChallenge.For(2,3).Kind);
  }
  [Test] public void MultiPulseResolvesExactlyOneTicket(){
   var plan=JsonUtility.FromJson<MissionPlan>(Resources.Load<TextAsset>("GuardianMission").text);
   var m=new MissionCore(plan);m.Begin();Assert.IsTrue(m.TryAdmit(out var ticket));
   var c=CrystalChallenge.For(2,3);
   Assert.AreEqual(CrystalPulse.Cracked,c.Pulse());Assert.AreEqual(CrystalPulse.Cracked,c.Pulse());Assert.Less(c.VisualScale,1);
   Assert.Zero(m.Score);Assert.AreEqual(1,m.Outstanding);Assert.AreEqual(CrystalPulse.Dissolved,c.Pulse());
   Assert.IsTrue(m.Resolve(ticket.Id,Resolution.Intercepted));Assert.AreEqual(1,m.Intercepted);Assert.AreEqual(100,m.Score);
   Assert.AreEqual(CrystalPulse.NoChange,c.Pulse());Assert.IsFalse(m.Resolve(ticket.Id,Resolution.Intercepted));Assert.AreEqual(100,m.Score);
  }
  [Test] public void WardPresentationFollowsReserveWithoutOwningIt(){
   var w=new WardDisplayCore();w.Miss();for(int i=0;i<100;i++)w.Step(7,8,.02f);
   Assert.That(w.Glow,Is.InRange(.874f,.879f));Assert.Zero(w.Ripple);w.Reset();Assert.AreEqual(1,w.Glow);
  }
  [Test] public void CampaignIndexHasNoFalseMigrationClaims(){
   var doc=JsonUtility.FromJson<CampaignRoadmap>(Resources.Load<TextAsset>("CampaignRoadmap").text);var c=new CampaignCatalog(doc);
   Assert.AreEqual(22,c.Count);Assert.Zero(c.MigratedCount);Assert.AreEqual(1,c.RepresentativeSlot("dusk"));Assert.AreEqual(2,c.RepresentativeSlot("storm"));Assert.AreEqual(3,c.RepresentativeSlot("upper"));Assert.Zero(c.RepresentativeSlot("missing"));
   Assert.AreEqual(5,c.At(22).chapter);c.At(1).wave=99;doc.waves[0].wave=99;Assert.AreEqual(1,c.At(1).wave);
   Assert.Throws<ArgumentException>(()=>new CampaignCatalog(doc));
  }
  [Test] public void FourScenicTexturesImport(){
   foreach(var n in new[]{"Brick","Stone","Pavement","Crystal"}){
    var tex=Resources.Load<Texture2D>("ScenicTextures/"+n);Assert.IsNotNull(tex,n);Assert.Greater(tex.width,16);Assert.Greater(tex.height,16);
   }
  }
  [Test] public void AttitudeSmoothsWithinBounds(){
   var f=FlightState.Start;f.Vy=-66;f.Bank=1;var a=new FlightAttitude();a=a.Step(f,.02f);
   Assert.That(a.Pitch,Is.InRange(-39f,0f));Assert.That(a.Roll,Is.InRange(0f,14f));Assert.Greater(a.Pitch,-39);
   for(int i=0;i<200;i++)a=a.Step(f,.02f);
   Assert.That(a.Pitch,Is.InRange(-39f,-38f));Assert.That(a.Roll,Is.InRange(13f,14f));
  }
 }
}
