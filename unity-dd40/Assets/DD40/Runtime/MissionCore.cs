using System;
using System.Collections.Generic;
namespace DD40 {
 [Serializable] public sealed class MissionPlan {public int schema,reserve;public float interlude;public string title;public MissionStage[] stages;}
 [Serializable] public sealed class MissionStage {public string id,title;public int count,lighting;public float interval,fallSpeed,spawnHeight,radius;}
 public enum MissionPhase {Briefing,Active,Interlude,Victory,Defeat}
 public enum Resolution {Intercepted,Passed}
 public struct SpawnTicket {public int Id,Stage,Ordinal;public MissionStage Definition;}
 // Simulation owns only fictional challenge progress. Presentation never changes the ledger directly.
 public sealed class MissionCore {
  public readonly MissionPlan Plan;
  readonly HashSet<int> outstanding=new HashSet<int>();
  public MissionPhase Phase {get;private set;}
  public int StageIndex {get;private set;}
  public int Admitted {get;private set;}
  public int Resolved {get;private set;}
  public int Shield {get;private set;}
  public int Score {get;private set;}
  public int Intercepted {get;private set;}
  public int Passed {get;private set;}
  public int Outstanding=>outstanding.Count;
  public float InterludeRemaining {get;private set;}
  public MissionStage Stage=>Plan.stages[StageIndex];
  float timer;int nextId=1;
  public MissionCore(MissionPlan plan){
   if(plan==null||plan.schema!=1||plan.stages==null||plan.stages.Length==0||plan.reserve<1||float.IsNaN(plan.interlude)||float.IsInfinity(plan.interlude)||plan.interlude<0)throw new ArgumentException("Invalid mission");
   var ids=new HashSet<string>();
   foreach(var s in plan.stages)if(s==null||string.IsNullOrEmpty(s.id)||!ids.Add(s.id)||s.count<1||s.count>64||!Positive(s.interval)||!Positive(s.fallSpeed)||!Positive(s.spawnHeight)||!Positive(s.radius))throw new ArgumentException("Invalid stage");
   Plan=plan;Reset();
  }
  static bool Positive(float n)=>n>0&&!float.IsInfinity(n);
  public void Reset(){outstanding.Clear();StageIndex=Admitted=Resolved=Score=Intercepted=Passed=0;Shield=Plan.reserve;timer=InterludeRemaining=0;Phase=MissionPhase.Briefing;}
  public void Begin(){if(Phase==MissionPhase.Briefing)Phase=MissionPhase.Active;}
  public void Tick(float dt){
   if(!(dt>0&&dt<=.1f))throw new ArgumentOutOfRangeException(nameof(dt));
   if(Phase==MissionPhase.Active)timer-=dt;
   else if(Phase==MissionPhase.Interlude){InterludeRemaining=Math.Max(0,InterludeRemaining-dt);if(InterludeRemaining<=0){StageIndex++;Admitted=Resolved=0;timer=.6f;Shield=Math.Min(Plan.reserve,Shield+1);Phase=MissionPhase.Active;}}
  }
  public bool TryAdmit(out SpawnTicket t){
   t=default;if(Phase!=MissionPhase.Active||timer>0||Admitted>=Stage.count)return false;
   t=new SpawnTicket{Id=nextId++,Stage=StageIndex,Ordinal=Admitted,Definition=Stage};outstanding.Add(t.Id);Admitted++;timer=Stage.interval;return true;
  }
  public bool Resolve(int id,Resolution result){
   if((result!=Resolution.Intercepted&&result!=Resolution.Passed)||Phase!=MissionPhase.Active||!outstanding.Remove(id))return false;
   Resolved++;if(result==Resolution.Intercepted){Intercepted++;Score+=100+25*StageIndex;}else{Passed++;Shield=Math.Max(0,Shield-1);}
   if(Shield==0){Phase=MissionPhase.Defeat;outstanding.Clear();return true;}
   if(Admitted==Stage.count&&Outstanding==0){if(StageIndex+1==Plan.stages.Length)Phase=MissionPhase.Victory;else{Phase=MissionPhase.Interlude;InterludeRemaining=Plan.interlude;}}
   return true;
  }
 }
}
