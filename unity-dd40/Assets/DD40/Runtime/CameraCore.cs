using System;
namespace DD40 {
 public struct CameraState {public float X,Y,Size;public static CameraState Start(float x,float y)=>new CameraState{X=x,Y=Math.Max(20,y+3),Size=34};}
 public static class CameraCore {
  static float Clamp(float v,float a,float b)=>Math.Max(a,Math.Min(b,v));
  public static CameraState Step(CameraState c,FlightState f,float aspect,float dt,int stage){
   if(!(dt>=0&&dt<=.1f))throw new ArgumentOutOfRangeException(nameof(dt));
   aspect=Clamp(aspect,1.25f,2.5f);
   // Fixed wide composition within a stage; velocity changes look-ahead, not zoom.
   float size=Clamp(Math.Max(33,60/aspect)+(stage==2?4:0),33,48);
   float x=f.X+Clamp(f.Vx*.20f,-14,14),y=Math.Max(size*.58f,f.Y+Clamp(f.Vy*.13f+5,-5,11));
   float a=1-(float)Math.Exp(-4.9*dt);c.X+=(x-c.X)*a;c.Y+=(y-c.Y)*a;c.Size+=(size-c.Size)*(1-(float)Math.Exp(-1.25*dt));
   c.X=Clamp(c.X,f.X-c.Size*aspect*.65f,f.X+c.Size*aspect*.65f);
   c.Y=Clamp(c.Y,f.Y-c.Size*.69f,f.Y+c.Size*.69f);return c;
  }
 }
}
