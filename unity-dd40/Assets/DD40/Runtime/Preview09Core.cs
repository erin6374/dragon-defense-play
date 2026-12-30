using System;
using System.Collections.Generic;
namespace DD40 {
 // Fixed-step ability cadence. No dependency on locomotion pose or input device.
 public sealed class SparkCadenceCore {
  public const float Interval=.12f;
  public float Remaining{get;private set;}
  public float Fraction=>1-Math.Min(1,Remaining/Interval);
  public void Reset(){Remaining=0;}
  public bool Step(float dt,bool held,bool available){
   if(!(dt>0&&dt<=.05f))throw new ArgumentOutOfRangeException(nameof(dt));
   Remaining=Math.Max(0,Remaining-dt);
   if(!held||!available||Remaining>.00001f)return false;
   Remaining=Interval;return true;
  }
 }
 public enum CrystalKind { Ember, Cluster, Prism }
 public enum CrystalPulse { NoChange, Cracked, Dissolved }
 // Abstract fantasy puzzle state; one mission ticket regardless of decorative
 // crystal fragments, no real-world physical material/structure calculation.
 public struct CrystalChallenge {
  public CrystalKind Kind {get;private set;}
  public int Remaining{get;private set;}
  public int Original{get;private set;}
  public float VisualScale=>Original==0?1:.68f+.32f*Remaining/Original;
  public static CrystalChallenge For(int stage,int ordinal){
   // First encounter is always one pulse, then introduce visibly distinct shapes.
   var kind=ordinal==0?CrystalKind.Ember:stage>=2&&ordinal%4==3?CrystalKind.Prism:
      stage>=1&&ordinal%3==1?CrystalKind.Cluster:CrystalKind.Ember;
   int count=1+(int)kind;
   return new CrystalChallenge{Kind=kind,Remaining=count,Original=count};
  }
  public CrystalPulse Pulse(){
   if(Remaining<=0)return CrystalPulse.NoChange;
   Remaining--;return Remaining==0?CrystalPulse.Dissolved:CrystalPulse.Cracked;
  }
 }
 // Read-only presentation of the guardian reserve. The original MissionCore
 // remains the sole authoritative ticket/reserve/score ledger.
 public sealed class WardDisplayCore {
  public float Glow{get;private set;}=1;
  public float Ripple{get;private set;}
  public void Reset(){Glow=1;Ripple=0;}
  public void Miss(){Ripple=1;}
  public void Step(int reserve,int capacity,float dt){
   if(!(dt>=0&&dt<=.1f)||capacity<1)throw new ArgumentOutOfRangeException();
   float target=Math.Max(0,Math.Min(1,(float)reserve/capacity));
   Glow+=(target-Glow)*(1-(float)Math.Exp(-dt*3.6f));Ripple=Math.Max(0,Ripple-dt*.8f);
  }
 }
 // Browser/native campaign boundary. Slots describe identity and migration
 // readiness, not scripted content or real-world locations.
 [Serializable] public sealed class CampaignRoadmap {public int schema;public string title;public CampaignSlot[] waves;}
 [Serializable] public sealed class CampaignSlot {public int wave,chapter;public string objective,referenceStage;public bool migrated;}
 public sealed class CampaignCatalog {
  readonly CampaignSlot[] slots;
  public int Count=>slots.Length;
  public CampaignCatalog(CampaignRoadmap roadmap){
   if(roadmap==null||roadmap.schema!=1||roadmap.waves==null||roadmap.waves.Length!=22)throw new ArgumentException("Expected 22 campaign slots");
   slots=Array.ConvertAll(roadmap.waves,s=>s==null?null:Copy(s));var refs=new HashSet<string>();
   for(int i=0;i<slots.Length;i++){
    var s=slots[i];if(s==null||s.wave!=i+1||s.chapter<1||s.chapter>5||string.IsNullOrWhiteSpace(s.objective))throw new ArgumentException("Invalid campaign slot");
    if(!string.IsNullOrEmpty(s.referenceStage)&&!refs.Add(s.referenceStage))throw new ArgumentException("Duplicate representative stage mapping");
   }
  }
  public CampaignSlot At(int wave){if(wave<1||wave>Count)throw new ArgumentOutOfRangeException(nameof(wave));return Copy(slots[wave-1]);}
  static CampaignSlot Copy(CampaignSlot s)=>new CampaignSlot{wave=s.wave,chapter=s.chapter,objective=s.objective,referenceStage=s.referenceStage,migrated=s.migrated};
  public int RepresentativeSlot(string stageId){foreach(var s in slots)if(!string.IsNullOrEmpty(s.referenceStage)&&s.referenceStage==stageId)return s.wave;return 0;}
  public int MigratedCount{get{int n=0;foreach(var s in slots)if(s.migrated)n++;return n;}}
 }
 // Bounded visual attitude rather than fighting or replacing flight simulation.
 public struct FlightAttitude {
  public float Pitch,Roll;
  public FlightAttitude Step(FlightState f,float dt){
   float p=Math.Max(-39,Math.Min(25,f.Vy<0?39*f.Vy/66:25*f.Vy/40));
   float r=Math.Max(-14,Math.Min(14,14*f.Bank));
   float a=1-(float)Math.Exp(-dt*7);
   return new FlightAttitude{Pitch=Pitch+(p-Pitch)*a,Roll=Roll+(r-Roll)*a};
  }
 }
}
