using System;
namespace DD40 {
 public struct CameraState {public float X,Y,Size;public static CameraState Start(float x,float y)=>new CameraState{X=x,Y=Math.Max(20,y+3),Size=30};}
 public static class CameraCore {
  static float Clamp(float v,float a,float b)=>Math.Max(a,Math.Min(b,v));
  public static CameraState Step(CameraState c,FlightState f,float aspect,float dt,int stage){
   if(!(dt>=0&&dt<=.1f))throw new ArgumentOutOfRangeException(nameof(dt));
   aspect=Clamp(aspect,1.25f,2.5f);
   float size=Clamp(Math.Max(29,51/aspect)+Math.Abs(f.Vx)*.105f+Math.Abs(f.Vy)*.055f+(stage==2?5:0),29,48);
   float x=f.X+Clamp(f.Vx*.17f,-13,13),y=Math.Max(size*.58f,f.Y+Clamp(f.Vy*.1f+5,-4,10));
   float a=1-(float)Math.Exp(-4.6*dt);c.X+=(x-c.X)*a;c.Y+=(y-c.Y)*a;c.Size+=(size-c.Size)*a;
   c.X=Clamp(c.X,f.X-c.Size*aspect*.65f,f.X+c.Size*aspect*.65f);
   c.Y=Clamp(c.Y,f.Y-c.Size*.69f,f.Y+c.Size*.69f);return c;
  }
 }
}
