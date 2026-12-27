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
   return new PadReading{Accepted=true,Fire=fireButton||triggerHeld,X=sx,Y=sy,AimX=rx,AimY=ry};
  }
 }
}
