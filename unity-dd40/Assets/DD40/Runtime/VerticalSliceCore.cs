using System;
namespace DD40 {
 // Read-only projection of the mission ledger. Resolved encounters, not admissions,
 // determine progress; unresolved tickets remain uncounted on defeat.
 public struct MissionOverview {
  public int Total,Resolved,Intercepted,Passed,Score,Reserve,Stage,StageCount;
  public float Fraction;
  public string NextTitle;
  public static MissionOverview Read(MissionCore m){
   int total=0;foreach(var s in m.Plan.stages)total+=s.count;
   int resolved=m.Intercepted+m.Passed;
   return new MissionOverview{Total=total,Resolved=resolved,Intercepted=m.Intercepted,Passed=m.Passed,Score=m.Score,Reserve=m.Shield,
    Stage=m.StageIndex+1,StageCount=m.Plan.stages.Length,Fraction=total==0?0:(float)resolved/total,
    NextTitle=m.StageIndex+1<m.Plan.stages.Length?m.Plan.stages[m.StageIndex+1].title:null};
  }
 }
 public enum PracticeManeuver { Climb,Glide,Dive,Pullout,Brake,Complete }
 // An optional skills checklist. Never affects mission admission, reserve, score,
 // movement commands, or access to the campaign.
 public sealed class PracticeGuideCore {
  public PracticeManeuver Maneuver {get;private set;}
  public float Held {get;private set;}
  public const int GoalCount=5;
  public int Completed=>(int)Maneuver;
  static readonly float[] Durations={.55f,.75f,.45f,.45f,.35f};
  public float Fraction=>Maneuver==PracticeManeuver.Complete?1:Math.Min(1,Held/Durations[(int)Maneuver]);
  public string Hint {
   get{
    switch(Maneuver){
     case PracticeManeuver.Climb:return "Climb with up / left stick up";
     case PracticeManeuver.Glide:return "Move sideways and release vertical input";
     case PracticeManeuver.Dive:return "Dive from the open sky";
     case PracticeManeuver.Pullout:return "Climb to pull out of your dive";
     case PracticeManeuver.Brake:return "Hover or use the brake";
     default:return "Flight practice complete — keep exploring or start the mission";
    }
   }
  }
  public void Reset(){Maneuver=PracticeManeuver.Climb;Held=0;}
  public void Observe(FlightState state,FlightCommand command,float dt){
   if(!(dt>0&&dt<=.05f))throw new ArgumentOutOfRangeException(nameof(dt));
   if(Maneuver==PracticeManeuver.Complete)return;
   bool match=false;
   switch(Maneuver){
    case PracticeManeuver.Climb: match=command.Y>.35f&&state.Vy>7;break;
    case PracticeManeuver.Glide: match=Math.Abs(state.Vx)>15&&Math.Abs(command.Y)<.1f&&!command.Boost&&!command.Hover&&!command.Brake;break;
    case PracticeManeuver.Dive: match=command.Y<-.35f&&state.Vy<-12&&state.Y>7;break;
    case PracticeManeuver.Pullout: match=command.Y>.35f&&state.Vy>4;break;
    case PracticeManeuver.Brake: match=(command.Hover||command.Brake)&&Math.Abs(state.Vx)<5&&Math.Abs(state.Vy)<5;break;
   }
   Held=match?Held+dt:0;
   if(Held>=Durations[(int)Maneuver]){Maneuver=(PracticeManeuver)((int)Maneuver+1);Held=0;}
  }
 }
 public enum LocomotionPose { Hover,Glide,Climb,Dive,Boost,BankLeft,BankRight }
 // Fire is deliberately absent: it is a separate head/jaw animation layer.
 public sealed class FlightPoseCore {
  public LocomotionPose Pose {get;private set;}=LocomotionPose.Hover;
  float dwell;
  public void Reset(){Pose=LocomotionPose.Hover;dwell=0;}
  public LocomotionPose Update(FlightState f,FlightCommand c,float dt){
   if(!(dt>=0&&dt<=.1f))throw new ArgumentOutOfRangeException(nameof(dt));
   var bank=Pose==LocomotionPose.BankLeft||Pose==LocomotionPose.BankRight;
   var wanted=c.Hover||c.Brake?LocomotionPose.Hover:c.Boost?LocomotionPose.Boost:
    Math.Abs(f.Bank)>(bank ? .27f : .46f)?(f.Bank<0?LocomotionPose.BankLeft:LocomotionPose.BankRight):
    f.Vy<(Pose==LocomotionPose.Dive?-3:-7)?LocomotionPose.Dive:
    f.Vy>(Pose==LocomotionPose.Climb?2:5)?LocomotionPose.Climb:
    Math.Abs(f.Vx)>(Pose==LocomotionPose.Glide?6:11)?LocomotionPose.Glide:LocomotionPose.Hover;
   dwell+=dt;if(wanted!=Pose&&(dwell>=.12f||c.Hover||c.Brake||c.Boost)){Pose=wanted;dwell=0;}return Pose;
  }
  public static string Clip(LocomotionPose p){
   switch(p){case LocomotionPose.BankLeft:return "bankLeft";case LocomotionPose.BankRight:return "bankRight";default:return p.ToString().ToLowerInvariant();}
  }
 }
 // Static decorative streetscape geometry only. One layout per existing front chunk.
 public static class PromenadeCore {
  public const int PiecesPerChunk=14;
  public static float Center(int chunk)=>-460+80*chunk;
  public static bool IsFrontChunk(int chunk)=>chunk>=0&&chunk<=12;
 }
}
