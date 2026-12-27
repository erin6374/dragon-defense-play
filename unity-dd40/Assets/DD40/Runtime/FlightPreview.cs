using System.Collections.Generic;
using System.IO;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
namespace DD40 {
 public sealed class FlightPreview:MonoBehaviour {
  const float Step=.02f;
  FlightState state;FlightCommand command;CameraState view;float accumulator,shootTimer,fxTimer,stageLight,visualTime;
  Transform player,visual,world;PauloModel model;Camera cam;VisualDebris debris;CinematicFx fx;CityBackdrop city;MissionCore mission;
  Light sun;VolumeProfile profile;Material meteor,trail,lantern;Vector2 aim=Vector2.right,mousePosition;
  bool mouseKnown,mouseAim=true,controllerArmed,padFire,paused,focused=true,sceneReady;Gamepad lastPad;int sequence;
  readonly List<Orb> orbs=new List<Orb>();readonly List<Bolt> bolts=new List<Bolt>();readonly List<Transform> lanterns=new List<Transform>();
  struct Orb {public Transform T;public SpawnTicket Ticket;public float Speed,Radius;}
  struct Bolt {public Transform T;public Vector3 Velocity;public float Life;}
  public MissionCore Mission=>mission;
  public FlightState PlayerState=>state;
  public bool Initialized=>sceneReady&&player&&model&&model.Ready&&mission!=null;
  public bool IsPaused=>paused;
  public int SimulationTicks {get;private set;}
  public int ModelMembranes=>model?model.MembraneCount:0;
  public Camera PreviewCamera=>cam;
  public int ScenicBuildings=>city?city.Buildings:0;
  public int ActiveDebris=>debris?debris.ActiveCount:0;
  public int LiveParticles=>fx?fx.Count:0;
  public int ActiveOrbs=>orbs.Count;
  // Explicit test-only input adapter; never active in a release player.
#if UNITY_EDITOR
  public System.Func<FlightPreview,(FlightCommand command,Vector2 aim)> EditorAutomation;
  public Vector2? FirstOrbPosition=>orbs.Count>0?(Vector2?)(Vector2)orbs[0].T.position:null;
#endif
  void Start(){
   state=FlightState.Start;view=CameraState.Start(state.X,state.Y);
   var plan=Resources.Load<TextAsset>("GuardianMission");if(!plan)throw new System.InvalidOperationException("Mission asset missing");
   mission=new MissionCore(JsonUtility.FromJson<MissionPlan>(plan.text));
   world=new GameObject("Fictional guardian arena").transform;world.SetParent(transform);
   city=new GameObject("Static scenic backdrop").AddComponent<CityBackdrop>();city.transform.SetParent(world);city.Initialize();
   Block("Arena ground",new Vector3(0,-.65f,4),new Vector3(1200,1.3f,260),city.Palette[CityMaterials.Street],true);
   meteor=CityMaterials.Lit(new Color(.98f,.39f,.09f),.27f,.03f,new Color(.68f,.10f,.025f));
   trail=CityMaterials.Lit(new Color(1,.72f,.22f),.48f,0,new Color(1.8f,.65f,.13f));
   lantern=CityMaterials.Lit(new Color(.8f,.52f,.23f),.55f,.1f,new Color(1,.4f,.12f));
   for(int i=-8;i<=8;i++){Block("Floating lantern pedestal",new Vector3(i*48,.65f,8),new Vector3(1.6f,1.3f,1.6f),city.Palette[CityMaterials.Stone],false);lanterns.Add(Sphere("Guardian lantern",new Vector3(i*48,2.4f,8),.85f,lantern));}
   sun=new GameObject("Dusk key light").AddComponent<Light>();sun.transform.SetParent(transform);sun.type=LightType.Directional;sun.shadows=LightShadows.Soft;sun.shadowStrength=.8f;sun.transform.rotation=Quaternion.Euler(36,-30,0);
   RenderSettings.ambientMode=AmbientMode.Flat;RenderSettings.fog=true;RenderSettings.fogMode=FogMode.ExponentialSquared;
   player=new GameObject("Paulo flight root").transform;player.SetParent(transform);player.position=new Vector3(state.X,state.Y,0);
   visual=new GameObject("Paulo FC14 original rig").transform;visual.SetParent(player,false);visual.localScale=Vector3.one*1.25f;
   model=visual.gameObject.AddComponent<PauloModel>();model.Initialize();
   cam=Camera.main;if(!cam){cam=new GameObject("DD40 camera").AddComponent<Camera>();cam.transform.SetParent(transform);cam.tag="MainCamera";cam.gameObject.AddComponent<AudioListener>();}
   cam.orthographic=false;cam.fieldOfView=36;cam.clearFlags=CameraClearFlags.SolidColor;cam.nearClipPlane=.2f;cam.farClipPlane=700;cam.allowHDR=true;
   cam.GetUniversalAdditionalCameraData().renderPostProcessing=true;
   var vol=new GameObject("Atmospheric post processing").AddComponent<Volume>();vol.transform.SetParent(transform);vol.isGlobal=true;
   profile=ScriptableObject.CreateInstance<VolumeProfile>();vol.profile=profile;
   var bloom=profile.Add<Bloom>(true);bloom.intensity.Override(.36f);bloom.threshold.Override(.9f);bloom.scatter.Override(.68f);
   profile.Add<Tonemapping>(true).mode.Override(TonemappingMode.ACES);
   fx=new GameObject("Native cinematic particles").AddComponent<CinematicFx>();fx.transform.SetParent(transform);fx.Initialize();
   debris=new GameObject("Cosmetic PhysX sink").AddComponent<VisualDebris>();debris.transform.SetParent(transform);debris.Fx=fx;debris.Initialize();
   UpdateLighting(1);ApplyCamera(0);sceneReady=true;
  }
  GameObject Block(string name,Vector3 p,Vector3 size,Material m,bool collider){
   var g=GameObject.CreatePrimitive(PrimitiveType.Cube);g.name=name;g.transform.SetParent(world);g.transform.position=p;g.transform.localScale=size;g.GetComponent<Renderer>().sharedMaterial=m;
   if(!collider){var c=g.GetComponent<Collider>();c.enabled=false;Destroy(c);}return g;
  }
  Transform Sphere(string name,Vector3 p,float size,Material m){
   var g=GameObject.CreatePrimitive(PrimitiveType.Sphere);g.name=name;g.transform.SetParent(world);g.transform.position=p;g.transform.localScale=Vector3.one*size;
   g.GetComponent<Renderer>().sharedMaterial=m;var c=g.GetComponent<Collider>();c.enabled=false;Destroy(c);return g.transform;
  }
  public void BeginMission(){if(mission!=null)mission.Begin();}
  public void SetPause(bool value){paused=value;Time.timeScale=value?0:1;accumulator=0;command=default;controllerArmed=false;padFire=false;}
  void ReadInput(){
   command=default;
#if UNITY_EDITOR
   if(EditorAutomation!=null){var result=EditorAutomation(this);command=result.command;aim=result.aim.normalized;return;}
#endif
   if(PlayerSmokeProbe.Active||!focused)return;
   var k=Keyboard.current;var m=Mouse.current;var pad=Gamepad.current;
   if((k!=null&&(k.escapeKey.wasPressedThisFrame||k.pKey.wasPressedThisFrame))||(pad!=null&&pad.startButton.wasPressedThisFrame)){SetPause(!paused);return;}
   if(k!=null&&k.rKey.wasPressedThisFrame){ResetArena();return;}
   if(paused)return;
   if(k!=null){
    if(k.enterKey.wasPressedThisFrame){if(mission.Phase==MissionPhase.Victory||mission.Phase==MissionPhase.Defeat)ResetArena();BeginMission();}
    if(k.f9Key.wasPressedThisFrame)Capture();
    command.X=(k.dKey.isPressed||k.rightArrowKey.isPressed?1:0)-(k.aKey.isPressed||k.leftArrowKey.isPressed?1:0);
    command.Y=(k.wKey.isPressed||k.upArrowKey.isPressed?1:0)-(k.sKey.isPressed||k.downArrowKey.isPressed?1:0);
    command.Boost=k.leftShiftKey.isPressed||k.rightShiftKey.isPressed;command.Hover=k.cKey.isPressed;command.Brake=k.xKey.isPressed;command.Fire=k.spaceKey.isPressed;
    if(k.fKey.wasPressedThisFrame)debris.Play(new CosmeticBurst{Position=player.position+Vector3.down*2,Count=12,Seed=sequence++});
   }
   if(m!=null){
    var pos=m.position.ReadValue();if(!mouseKnown||Vector2.Distance(pos,mousePosition)>1||m.leftButton.wasPressedThisFrame)mouseAim=true;
    mousePosition=pos;mouseKnown=true;command.Fire|=m.leftButton.isPressed;
    if(mouseAim&&cam){Ray ray=cam.ScreenPointToRay(pos);if(new Plane(Vector3.forward,Vector3.zero).Raycast(ray,out float hit)){Vector2 v=(Vector2)(ray.GetPoint(hit)-player.position);if(v.sqrMagnitude>.04f)aim=v.normalized;}}
   }
   if(pad!=lastPad){lastPad=pad;controllerArmed=false;padFire=false;}
   if(pad!=null){
    var l=pad.leftStick.ReadValue();var r=pad.rightStick.ReadValue();FlightCore.ShapeStick(l.x,l.y,.15f,.95f,1.28f,out float x,out float y);
    FlightCore.ShapeStick(r.x,r.y,.13f,.95f,1.65f,out float ax,out float ay);
    padFire=pad.rightTrigger.ReadValue()>(padFire?.10f:.24f);bool fire=padFire||pad.buttonSouth.isPressed;
    bool neutral=Mathf.Abs(x)+Mathf.Abs(y)+Mathf.Abs(ax)+Mathf.Abs(ay)<.01f&&!fire&&!pad.rightShoulder.isPressed&&!pad.leftStickButton.isPressed&&!pad.dpad.up.isPressed&&!pad.dpad.down.isPressed&&!pad.dpad.left.isPressed&&!pad.dpad.right.isPressed&&!pad.buttonNorth.isPressed;
    if(!controllerArmed)controllerArmed=neutral;
    else{
     if(pad.buttonNorth.wasPressedThisFrame){if(mission.Phase==MissionPhase.Victory||mission.Phase==MissionPhase.Defeat)ResetArena();BeginMission();}
     if(Mathf.Abs(command.X)<.01f)command.X=x;if(Mathf.Abs(command.Y)<.01f)command.Y=y;
     if(pad.dpad.left.isPressed)command.X=-1;if(pad.dpad.right.isPressed)command.X=1;if(pad.dpad.up.isPressed)command.Y=1;if(pad.dpad.down.isPressed)command.Y=-1;
     command.Boost|=pad.rightShoulder.isPressed;command.Hover|=pad.leftStickButton.isPressed;command.Fire|=fire;
     if(ax*ax+ay*ay>.0001f){aim=new Vector2(ax,ay).normalized;mouseAim=false;}
    }
   }
   if(mission.Phase==MissionPhase.Briefing&&(Mathf.Abs(command.X)+Mathf.Abs(command.Y)>.15f||command.Fire))BeginMission();
  }
  void Update(){
   if(!Initialized)return;ReadInput();if(paused)return;
   float frame=Mathf.Min(Time.unscaledDeltaTime,.1f);accumulator+=frame;while(accumulator>=Step){Tick(Step);accumulator-=Step;}
   player.position=new Vector3(state.X,state.Y,0);
   float yaw=state.Facing<0?180:0,pitch=Mathf.Clamp(state.Vy/66,-1,1)*28*state.Facing;
   visual.localRotation=Quaternion.Slerp(visual.localRotation,Quaternion.Euler(0,yaw,pitch+state.Bank*8),1-Mathf.Exp(-frame*9));
   string clip=command.Fire?"fire":command.Boost?"boost":Mathf.Abs(state.Bank)>.45f?(state.Bank<0?"bankLeft":"bankRight"):state.Vy<-6?"dive":state.Vy>4?"climb":Mathf.Abs(state.Vx)>10?"glide":"hover";
   model.Animate(clip,frame);visualTime+=frame;UpdateLighting(frame);
   for(int i=0;i<lanterns.Count;i++){var l=lanterns[i];var p=l.position;p.y=2.4f+Mathf.Sin(visualTime*1.5f+i)*.24f;l.position=p;l.Rotate(0,frame*15,0);}
  }
  void LateUpdate(){if(cam&&!paused)ApplyCamera(Mathf.Min(Time.unscaledDeltaTime,.1f));}
  void ApplyCamera(float dt){
   view=CameraCore.Step(view,state,cam.aspect,dt,mission.Stage.lighting);float d=view.Size/Mathf.Tan(cam.fieldOfView*Mathf.Deg2Rad*.5f);
   cam.transform.position=new Vector3(view.X,view.Y,-d);cam.transform.rotation=Quaternion.identity;
  }
  void UpdateLighting(float dt){
   stageLight=Mathf.Lerp(stageLight,mission.Stage.lighting/2f,1-Mathf.Exp(-dt*.7f));
   sun.color=Color.Lerp(new Color(1,.76f,.54f),new Color(.60f,.74f,1),stageLight);sun.intensity=Mathf.Lerp(2.1f,.85f,stageLight);
   RenderSettings.ambientLight=Color.Lerp(new Color(.48f,.52f,.66f),new Color(.19f,.25f,.41f),stageLight);
   var sky=Color.Lerp(new Color(.38f,.48f,.64f),new Color(.075f,.11f,.22f),stageLight);
   RenderSettings.fogColor=sky;RenderSettings.fogDensity=Mathf.Lerp(.005f,.0034f,stageLight);cam.backgroundColor=sky;city.SetNight(stageLight);
  }
  void Tick(float dt){
   SimulationTicks++;state=FlightCore.Step(state,command,dt);if(state.X>440||state.X<-440){state.X=Mathf.Clamp(state.X,-440,440);state.Vx=0;}
   if(mission.Phase==MissionPhase.Victory||mission.Phase==MissionPhase.Defeat)return;mission.Tick(dt);shootTimer-=dt;fxTimer-=dt;
   if(mission.TryAdmit(out var ticket))SpawnOrb(ticket);
   if(command.Fire&&shootTimer<=0&&bolts.Count<64&&mission.Phase==MissionPhase.Active){shootTimer=.16f;var start=new Vector3(state.X,state.Y,0)+new Vector3(aim.x,aim.y,0)*2;bolts.Add(new Bolt{T=Sphere("Guardian spark",start,.75f,trail),Velocity=new Vector3(aim.x,aim.y,0)*92,Life=1.5f});}
   bool emit=fxTimer<=0;if(emit)fxTimer=.12f;
   for(int i=orbs.Count-1;i>=0;i--){
    var o=orbs[i];o.T.position+=Vector3.down*o.Speed*dt;o.T.Rotate(22*dt,33*dt,18*dt);
    if(emit)fx.Trail(o.T.position+Vector3.up*o.Radius*.75f,sequence++);
    if(o.T.position.y<=1){var p=o.T.position;Destroy(o.T.gameObject);orbs.RemoveAt(i);mission.Resolve(o.Ticket.Id,Resolution.Passed);fx.Intercept(p,o.Ticket.Id);if(mission.Phase==MissionPhase.Defeat){ClearActors();return;}}
   }
   for(int i=bolts.Count-1;i>=0;i--){
    var b=bolts[i];var start=b.T.position;var end=start+b.Velocity*dt;b.Life-=dt;bool hit=false;
    for(int j=orbs.Count-1;j>=0;j--){
     var o=orbs[j];var delta=end-start;float t=Mathf.Clamp01(Vector3.Dot(o.T.position-start,delta)/Mathf.Max(.0001f,delta.sqrMagnitude));
     if((o.T.position-(start+delta*t)).sqrMagnitude>o.Radius*o.Radius)continue;
     var pos=o.T.position;Destroy(o.T.gameObject);orbs.RemoveAt(j);
     if(mission.Resolve(o.Ticket.Id,Resolution.Intercepted)){fx.Intercept(pos,sequence++);debris.Play(new CosmeticBurst{Position=pos,Count=9,Seed=sequence++});}hit=true;break;
    }
    if(hit||b.Life<=0){Destroy(b.T.gameObject);bolts.RemoveAt(i);}else{b.T.position=end;bolts[i]=b;}
   }
   if(emit)foreach(var l in lanterns)if(Mathf.Abs(l.position.x-state.X)<70)fx.Trail(l.position,sequence++);
   if(mission.Phase==MissionPhase.Victory||mission.Phase==MissionPhase.Defeat)ClearActors();
  }
  void SpawnOrb(SpawnTicket t){
   float x=Mathf.Clamp(state.X+Mathf.Sin((t.Stage*31+t.Ordinal+1)*2.399f)*33,-432,432),y=Mathf.Min(208,state.Y+t.Definition.spawnHeight);
   orbs.Add(new Orb{T=Sphere("Fictional meteor "+t.Id,new Vector3(x,y,0),t.Definition.radius*2,meteor),Ticket=t,Speed=t.Definition.fallSpeed,Radius=t.Definition.radius});
  }
  void ClearActors(){foreach(var o in orbs)if(o.T)Destroy(o.T.gameObject);orbs.Clear();foreach(var b in bolts)if(b.T)Destroy(b.T.gameObject);bolts.Clear();}
  public void ResetArena(){
   ClearActors();debris.Clear();fx.Clear();mission.Reset();state=FlightState.Start;view=CameraState.Start(state.X,state.Y);
   sequence=SimulationTicks=0;shootTimer=fxTimer=visualTime=stageLight=0;aim=Vector2.right;SetPause(false);player.position=new Vector3(state.X,state.Y,0);
  }
  void Capture(){var dir=Path.Combine(Application.persistentDataPath,"DD40-Captures");Directory.CreateDirectory(dir);ScreenCapture.CaptureScreenshot(Path.Combine(dir,"DD40-"+System.DateTime.UtcNow.ToString("yyyyMMdd-HHmmss")+".png"));}
  void OnGUI(){
   if(!Initialized)return;GUI.Box(new Rect(12,12,426,126),"DRAGON DEFENSE / GUARDIAN PREVIEW 03");
   GUI.Label(new Rect(25,37,402,23),$"Stage {mission.StageIndex+1}/{mission.Plan.stages.Length} · {mission.Stage.title}");
   GUI.Label(new Rect(25,59,402,21),$"Shield {mission.Shield}/{mission.Plan.reserve}   Score {mission.Score}   Interceptions {mission.Intercepted}");
   GUI.Label(new Rect(25,80,402,21),$"Resolved {mission.Resolved}/{mission.Stage.count}   Alt {state.Y:0}   Speed {Mathf.Sqrt(state.Vx*state.Vx+state.Vy*state.Vy):0}");
   GUI.Label(new Rect(25,103,402,22),"WASD / LS · Mouse / RS · Space / RT · Shift / RB · Esc / Menu");
   if(paused||mission.Phase!=MissionPhase.Active){
    string msg=paused?"PAUSED — Esc / Menu":mission.Phase==MissionPhase.Briefing?"READY — Enter / Y or fly":
     mission.Phase==MissionPhase.Interlude?$"STAGE CLEAR — next front in {mission.InterludeRemaining:0.0}s":mission.Phase==MissionPhase.Victory?"GUARDIAN VICTORY — Enter / Y to retry":"RESERVE DEPLETED — Enter / Y to retry";
    GUI.Box(new Rect(Screen.width/2f-195,72,390,48),msg);
   }
   if(cam&&!paused){
    var p=cam.WorldToScreenPoint(player.position+new Vector3(aim.x,aim.y,0)*12);if(p.z>0)GUI.Label(new Rect(p.x-7,Screen.height-p.y-11,20,22),"+");
    foreach(var o in orbs){var s=cam.WorldToViewportPoint(o.T.position);if(s.x>=.02f&&s.x<=.98f&&s.y>=.02f&&s.y<=.98f)continue;GUI.Label(new Rect(Mathf.Clamp(s.x,.04f,.96f)*Screen.width-12,(1-Mathf.Clamp(s.y,.06f,.94f))*Screen.height-12,32,24),"◇");}
   }
  }
  void OnApplicationFocus(bool focus){focused=focus;if(!focus&&Initialized&&!PlayerSmokeProbe.Active){
#if UNITY_EDITOR
   if(EditorAutomation!=null)return;
#endif
   SetPause(true);}}
  void OnDestroy(){if(paused)Time.timeScale=1;CityMaterials.Release(meteor);CityMaterials.Release(trail);CityMaterials.Release(lantern);CityMaterials.Release(profile);}
 }
}
