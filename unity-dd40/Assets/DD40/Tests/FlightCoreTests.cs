using NUnit.Framework;
using UnityEngine;
namespace DD40 {
 public class FlightCoreTests {
   static FlightState Run(FlightState s,FlightCommand c,int count){for(int i=0;i<count;i++)s=FlightCore.Step(s,c,.02f);return s;}
   [Test] public void SustainedClimb(){var s=Run(FlightState.Start,new FlightCommand{X=1,Y=1},100);Assert.Greater(s.Y,55);Assert.Greater(s.Vx,30);}
   [Test] public void DiveAndPullout(){var s=FlightState.Start;s.Y=130;s.Vx=30;s=Run(s,new FlightCommand{X=1,Y=-1},65);Assert.Less(s.Vy,-35);Assert.Greater(s.Energy,15);float x=s.Vx;s=Run(s,new FlightCommand{X=1,Y=1},20);Assert.Greater(s.Vx,x*.8f);Assert.Greater(s.Vy,-10);}
   [Test] public void NoGroundPenetration(){var s=Run(FlightState.Start,new FlightCommand{Y=-1},1000);Assert.GreaterOrEqual(s.Y,3);Assert.GreaterOrEqual(s.Vy,-.01f);}
   [Test] public void ReversalAndHover(){var s=Run(FlightState.Start,new FlightCommand{X=1},100);s=Run(s,new FlightCommand{X=-1},100);Assert.Less(s.Vx,-30);s=Run(s,new FlightCommand{Hover=true},100);Assert.Less(Mathf.Abs(s.Vx),.01f);}
   [Test] public void RadialDeadzone(){FlightCore.ShapeStick(.02f,.04f,.15f,.95f,1.28f,out float x,out float y);Assert.AreEqual(0,x);Assert.AreEqual(0,y);FlightCore.ShapeStick(.8f,.8f,.15f,.95f,1.28f,out x,out y);Assert.AreEqual(1,Mathf.Sqrt(x*x+y*y),.0001f);}
   [Test] public void OriginalModelImports(){var g=new GameObject("Import test");try{var m=g.AddComponent<PauloModel>();m.Initialize();Assert.IsTrue(m.Ready);Assert.NotNull(m.Mouth);Assert.Greater(g.GetComponentsInChildren<MeshRenderer>().Length,100);m.Animate("climb",.02f);}finally{Object.DestroyImmediate(g);}}
 }
}
