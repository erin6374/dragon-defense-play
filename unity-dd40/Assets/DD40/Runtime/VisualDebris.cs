using UnityEngine;
using System.Collections.Generic;
namespace DD40 {
 public struct CosmeticBurst {public Vector3 Position;public int Count,Seed;public Color Tint;}
 public interface IVisualDebrisSink {void Play(CosmeticBurst burst);void Clear();}
 // Cosmetic fictional crystal fragments. No gameplay damage/collision ownership.
 public sealed class VisualDebris:MonoBehaviour,IVisualDebrisSink {
  sealed class Piece {public GameObject Obj;public Rigidbody Body;public Collider Collider;public float Born;public Vector3 InitialScale;public int Seed;public bool Settled;}
  readonly List<Piece> pieces=new List<Piece>();public int ActiveBudget=64,SettledBudget=96;public int ActiveCount{get;private set;}public int SettledCount{get;private set;}
  public CinematicFx Fx;Material rock,glint,slate;public bool Ready=>rock&&glint&&slate;
  public void Initialize(){if(rock)return;rock=CityMaterials.Lit(new Color(.37f,.33f,.45f),.31f);glint=CityMaterials.Lit(new Color(.98f,.58f,.18f),.72f,.31f,new Color(.22f,.09f,.02f));slate=CityMaterials.Lit(new Color(.18f,.22f,.29f),.49f,.13f);}
  public void Play(CosmeticBurst burst){
   Initialize();var r=new System.Random(burst.Seed);
   for(int j=0;j<Mathf.Clamp(burst.Count,0,20)&&ActiveCount<Mathf.Max(1,ActiveBudget);j++){
    float a=(float)r.NextDouble(),b=(float)r.NextDouble(),c=(float)r.NextDouble();
    var g=GameObject.CreatePrimitive(j%4==1?PrimitiveType.Sphere:j%4==2?PrimitiveType.Capsule:PrimitiveType.Cube);g.name="Fantasy decorative fragment";g.transform.SetParent(transform);
    g.transform.position=burst.Position+new Vector3(a-.5f,b-.5f,c-.5f)*1.7f;g.transform.localScale=new Vector3(.18f+a*.54f,.24f+b*.68f,.15f+c*.48f);
    g.transform.rotation=Quaternion.Euler(a*270,b*280,c*290);var renderer=g.GetComponent<Renderer>();renderer.sharedMaterial=j%5==0?glint:j%2==0?rock:slate;
    if(burst.Tint.a>0){var props=new MaterialPropertyBlock();props.SetColor("_BaseColor",Color.Lerp(renderer.sharedMaterial.GetColor("_BaseColor"),burst.Tint,.53f));renderer.SetPropertyBlock(props);}
    var body=g.AddComponent<Rigidbody>();body.mass=.22f+a*.54f;body.linearDamping=.22f+b*.4f;body.angularDamping=.42f+c*.4f;
    body.linearVelocity=new Vector3((a-.5f)*6,2+b*4,(c-.5f)*3);body.angularVelocity=new Vector3((b-.5f)*5,(c-.5f)*5,(a-.5f)*5);
    pieces.Add(new Piece{Obj=g,Body=body,Collider=g.GetComponent<Collider>(),Born=Time.time,InitialScale=g.transform.localScale,Seed=burst.Seed+j});ActiveCount++;
   }
  }
  void Remove(int i){var p=pieces[i];if(p.Settled)SettledCount--;else ActiveCount--;if(p.Obj)Destroy(p.Obj);pieces.RemoveAt(i);}
  void Update(){
   for(int i=pieces.Count-1;i>=0;i--){
    var p=pieces[i];if(!p.Obj){Remove(i);continue;}float age=Time.time-p.Born;
    if(age>55||p.Obj.transform.position.y<-8){Remove(i);continue;}
    if(p.Settled&&age>50)p.Obj.transform.localScale=p.InitialScale*Mathf.Lerp(1,.2f,Mathf.Clamp01((age-50)/5));
    if(!p.Settled&&p.Body&&age>1.5f&&p.Body.IsSleeping()){
     // Retain solved render transform while releasing solver and collider.
     p.Body.isKinematic=true;Destroy(p.Body);p.Body=null;if(p.Collider)p.Collider.enabled=false;
     p.Settled=true;ActiveCount--;SettledCount++;if(Fx&&Fx.Ready)Fx.Dust(p.Obj.transform.position,p.Seed);
    }else if(!p.Settled&&age>18)Remove(i);
   }
   while(SettledCount>Mathf.Max(0,SettledBudget)){int i=pieces.FindIndex(p=>p.Settled);if(i<0)break;Remove(i);}
  }
  public void Clear(){foreach(var p in pieces)if(p.Obj)Destroy(p.Obj);pieces.Clear();ActiveCount=SettledCount=0;}
  void OnDestroy(){Clear();CityMaterials.Release(rock);CityMaterials.Release(glint);CityMaterials.Release(slate);}
 }
}
