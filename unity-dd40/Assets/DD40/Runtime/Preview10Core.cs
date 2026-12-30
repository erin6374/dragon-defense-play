using System;
namespace DD40 {
 // Movement axes are independent. Keep the input system's radial deadzone
 // but map its shaped disc onto the square keyboard command envelope.
 public static class AxisParity {
  public static void IndependentAxes(float x,float y,out float sx,out float sy){
   float max=Math.Max(Math.Abs(x),Math.Abs(y));
   if(max<=.00001f){sx=sy=0;return;}
   float scale=Math.Min(1,(float)Math.Sqrt(x*x+y*y))/max;
   sx=x*scale;sy=y*scale;
  }
 }
 // A reusable visual phase clock, independent of the gameplay clock and spark layer.
 public struct WingCycle {
  public float Phase{get;private set;}
  public void Advance(float dt,float duration){
   if(!(dt>=0&&dt<=.1f)||!(duration>0)||float.IsInfinity(duration))throw new ArgumentOutOfRangeException();
   float t=Phase+dt/duration;Phase=t-(float)Math.Floor(t);
  }
  public void Reset(){Phase=0;}
 }
 // Charge is a fictional reward for completing existing abstract sky challenges.
 // This changes the spark cadence only, never ticket availability or the score ledger.
 public sealed class AuroraCharge {
  public const float Duration=3.6f,RechargePerClear=.34f;
  public float Charge{get;private set;}=1;
  public float Remaining{get;private set;}
  public int Activations{get;private set;}
  bool held;
  public bool Active=>Remaining>0;
  public float SparkClockScale=>Active?1.5f:1;
  public void Reset(){Charge=1;Remaining=0;Activations=0;held=false;}
  public void OnClear(){Charge=Math.Min(1,Charge+RechargePerClear);}
  public bool Step(float dt,bool pressed,bool available){
   if(!(dt>0&&dt<=.05f))throw new ArgumentOutOfRangeException(nameof(dt));
   Remaining=Math.Max(0,Remaining-dt);
   bool start=pressed&&!held&&available&&!Active&&Charge>=.9999f;held=pressed;
   if(start){Charge=0;Remaining=Duration;Activations++;}
   return start;
  }
 }
 // Separate playable Chapter I adapter. The original three-stage demo stays default.
 // Four representative waves align with the roadmap identity, not browser parity.
 public sealed class ChapterOneCourse {
  readonly MissionPlan plan;
  public const int WaveCount=4;
  public ChapterOneCourse(MissionPlan p,CampaignCatalog catalog){
   if(p==null||p.stages==null||p.stages.Length!=WaveCount||catalog==null)throw new ArgumentException("Expected four First Contact waves");
   for(int i=0;i<WaveCount;i++)
    if(catalog.At(i+1).chapter!=1||p.stages[i]==null||p.stages[i].id!="wave-"+(i+1)||p.stages[i].lighting<0||p.stages[i].lighting>2)throw new ArgumentException("Invalid First Contact mapping");
   new MissionCore(p);plan=Copy(p);
  }
  static MissionPlan Copy(MissionPlan p)=>new MissionPlan{schema=p.schema,title=p.title,reserve=p.reserve,interlude=p.interlude,
   stages=Array.ConvertAll(p.stages,s=>new MissionStage{id=s.id,title=s.title,count=s.count,lighting=s.lighting,interval=s.interval,fallSpeed=s.fallSpeed,spawnHeight=s.spawnHeight,radius=s.radius})};
  public MissionCore NewMission()=>new MissionCore(Copy(plan));
  public static bool CanSwitch(MissionPhase phase,bool practice)=>!practice&&(phase==MissionPhase.Briefing||phase==MissionPhase.Victory||phase==MissionPhase.Defeat);
 }
}
