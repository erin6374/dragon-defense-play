using System;
namespace DD40 {
    // Engine-independent command and state. x is lateral, y altitude; metres and seconds in this POC.
    public struct FlightCommand {
        public float X, Y;
        public bool Boost, Hover, Fire, Brake, Focus;
    }
    public struct FlightState {
        public float X, Y, Vx, Vy, Energy, Facing, Bank;
        public static FlightState Start => new FlightState { Y = 24, Facing = 1 };
    }
    public static class FlightCore {
        static float Clamp(float v,float a,float b) => Math.Max(a,Math.Min(b,v));
        static float Exp(float x) => (float)Math.Exp(x);
        static float Sqrt(float x) => (float)Math.Sqrt(x);
        static float Approach(float a,float b,float d) => a + Math.Sign(b-a)*Math.Min(Math.Abs(b-a),d);
        public static FlightState Step(FlightState s, FlightCommand c, float dt) {
            if (!(dt > 0 && dt <= .05f)) throw new ArgumentOutOfRangeException(nameof(dt));
            float x=Clamp(c.X,-1,1), y=Clamp(c.Y,-1,1);
            float beforeVx=s.Vx;
            bool diving=y<-.05f, turning=x*s.Vx<-.05f;
            float clearance=Math.Max(0,s.Y-3);
            if(c.Hover || c.Brake) {
                s.Vx*=Exp(-(c.Brake?10:6)*dt);
                s.Vy*=Exp(-10*dt);
                s.Energy=Math.Max(0,s.Energy-8*dt);
            } else {
                float oldVy=s.Vy;
                if(diving) {
                    float terminal=Math.Min(66,Sqrt(2*38*clearance));
                    float g=(60+8*Math.Min(1,clearance/100)+(c.Boost?8:0))*Math.Abs(y);
                    float fall=Math.Max(0,-s.Vy), ratio=Math.Min(1,fall/66);
                    s.Vy=Math.Max(-terminal,s.Vy-g*(1-ratio*ratio)*dt);
                } else {
                    float target=y>.05f?y*((c.Boost?29:24)+Math.Min(15,s.Energy*.36f)):
                        -(s.Y<18?1.12f*.45f:1.12f)+Math.Min(1,Math.Abs(s.Vx)/36)*1.45f;
                    float response=y>.05f?9.2f:s.Vy<-5?4.8f:2.2f;
                    s.Vy+=(target-s.Vy)*(1-Exp(-response*dt));
                }
                float drop=diving?Math.Min(clearance,Math.Max(0,-(oldVy+s.Vy)*.5f*dt)):0;
                s.Energy=turning?Math.Max(0,s.Energy*Exp(-4.8f*dt)-6*dt):diving?Math.Min(44,s.Energy+drop*.72f):
                    Math.Max(0,s.Energy-dt*(y>.05f?9.2f:oldVy<-5?2.4f:4.2f));
                float speed=36+(diving?7:0)+Math.Min(30,s.Energy*.74f);
                if(c.Boost)speed=Math.Max(46,speed+6);
                speed=Math.Min(70,speed);
                // No artificial stop when releasing lateral input during climb/dive.
                float desired=Math.Abs(x)>.05f?speed*x:
                    diving&&Math.Abs(s.Vx)>6?Math.Sign(s.Vx)*speed:0;
                if(Math.Abs(desired)>.01f) {
                    float reverse=156*(.58f+.42f*Math.Min(1,Math.Abs(s.Vx)/36));
                    s.Vx=Approach(s.Vx,desired,(turning?reverse:Math.Abs(s.Vx)>Math.Abs(desired)?11.5f:118)*dt);
                } else s.Vx*=Exp(-(s.Energy>3?.10f:y>.05f?.27f:.34f)*dt);
            }
            s.Vx=Clamp(s.Vx,-70,70);
            s.Vy=Clamp(s.Vy,-66,40);
            s.X+=s.Vx*dt; s.Y+=s.Vy*dt;
            if(s.Y<3){s.Y=3;s.Vy=Math.Max(0,s.Vy);}
            if(s.Y>165){s.Y=165;s.Vy=Math.Min(0,s.Vy);}
            if(Math.Abs(s.Vx)>2)s.Facing=Math.Sign(s.Vx);
            float bankTarget=c.Hover||c.Brake?0:Clamp((s.Vx-beforeVx)/(dt*110),-1,1)*.72f;
            if(turning)bankTarget=Clamp(x,-1,1);
            s.Bank=Clamp(s.Bank+(bankTarget-s.Bank)*(1-Exp(-dt*5)),-1,1);
            return s;
        }
        public static void ShapeStick(float x,float y,float inner,float outer,float curve,out float sx,out float sy){
            float length=Sqrt(x*x+y*y);
            if(length<=inner||outer<=inner){sx=sy=0;return;}
            float scale=(float)Math.Pow(Clamp((length-inner)/(outer-inner),0,1),curve)/length;
            sx=x*scale;sy=y*scale;
        }
    }
}
