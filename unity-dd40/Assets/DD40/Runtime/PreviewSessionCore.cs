namespace DD40 {
 // Engine-independent presentation/session choice; mission scoring stays in MissionCore.
 public sealed class PreviewSessionCore {
  public bool FreeFlight {get;private set;}
  public bool ToggleFreeFlight(MissionPhase phase){
   if(phase!=MissionPhase.Briefing)return false;
   FreeFlight=!FreeFlight;return true;
  }
  public bool ShouldAutoStart(MissionPhase phase,float moveX,float moveY,bool fire){
   return !FreeFlight&&phase==MissionPhase.Briefing&&(System.Math.Abs(moveX)+System.Math.Abs(moveY)>.15f||fire);
  }
  public bool CanEmitSpark(MissionPhase phase)=>phase==MissionPhase.Active||(FreeFlight&&phase==MissionPhase.Briefing);
  public void StartMission(){FreeFlight=false;}
  public void Reset(){FreeFlight=false;}
 }
 public enum AimDevice { Mouse,Controller }
 // Keep the selected aim device across resting-stick frames. Tiny mouse jitter cannot
 // silently take control from Xbox. Meaningful cumulative movement or a click can.
 public sealed class AimInputCore {
  public AimDevice Device {get;private set;}
  bool known;float lastX,lastY,anchorX,anchorY;
  const float MouseSwitchRadius=6;
  public bool ObserveMouse(float x,float y,bool click){
   if(!known){known=true;anchorX=x;anchorY=y;}
   lastX=x;lastY=y;
   float dx=x-anchorX,dy=y-anchorY;
   if(click||Device==AimDevice.Mouse||dx*dx+dy*dy>=MouseSwitchRadius*MouseSwitchRadius){
    Device=AimDevice.Mouse;anchorX=x;anchorY=y;return true;
   }
   return false;
  }
  public void UseController(){Device=AimDevice.Controller;if(known){anchorX=lastX;anchorY=lastY;}}
  public void Reset(){Device=AimDevice.Mouse;known=false;lastX=lastY=anchorX=anchorY=0;}
 }
 public struct PadReading {public bool Accepted,Fire;public float X,Y,AimX,AimY;}
 // A disconnected, newly connected or paused pad must return to neutral before actions are accepted.
 public sealed class ControllerInputCore {
  public bool Armed {get;private set;}
  bool triggerHeld;
  public void Reset(){Armed=false;triggerHeld=false;}
  public PadReading Read(float x,float y,float ax,float ay,float trigger,bool fireButton,bool anyDigital){
   FlightCore.ShapeStick(x,y,.15f,.95f,1.28f,out var sx,out var sy);
   FlightCore.ShapeStick(ax,ay,.13f,.95f,1.65f,out var rx,out var ry);
   if(!Armed){
    if(System.Math.Abs(sx)+System.Math.Abs(sy)+System.Math.Abs(rx)+System.Math.Abs(ry)<.01f&&trigger<=.10f&&!fireButton&&!anyDigital)Armed=true;
    return default;
   }
   triggerHeld=trigger>(triggerHeld?.10f:.24f);
   AxisParity.IndependentAxes(sx,sy,out sx,out sy);
   return new PadReading{Accepted=true,Fire=fireButton||triggerHeld,X=sx,Y=sy,AimX=rx,AimY=ry};
  }
 }
}
