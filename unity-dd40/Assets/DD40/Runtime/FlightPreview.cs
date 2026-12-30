using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
namespace DD40 {
 public sealed class FlightPreview:MonoBehaviour {
  const float Step=.02f;
  FlightState state;FlightCommand command;CameraState view;float accumulator,fxTimer,stageLight,visualTime;FlightAttitude attitude;
  Transform player,visual,world;PauloModel model;Camera cam;VisualDebris debris;CinematicFx fx;CityBackdrop city;MissionCore mission;
  Light sun;VolumeProfile profile;Volume atmosphere;UniversalAdditionalCameraData cameraData;bool previousPostProcessing,postProcessingCaptured;Material meteor,meteorCluster,meteorPrism,trail,auroraTrail,lantern,skyMaterial,previousSky;Vector2 aim=Vector2.right;
  bool paused,focused=true,sceneReady,showInputReview;Gamepad lastPad;int sequence;PadReading inputReview;
  readonly HashSet<string> presentationFailures=new HashSet<string>();
  public int PresentationFailureCount=>presentationFailures.Count;
  public bool ReflectionReady=>city&&city.ReflectionReady;
  public bool ParticleEffectsReady=>fx&&fx.Ready;
  public bool DebrisReady=>debris&&debris.Ready;
  public bool PostProcessingReady=>profile&&cameraData&&cameraData.renderPostProcessing;
  public bool SkyReady=>skyMaterial&&RenderSettings.skybox==skyMaterial;
  readonly AuroraCharge aurora=new AuroraCharge();MissionPlan demoPlan;ChapterOneCourse chapterOne;
  public bool FirstContactMode{get;private set;}
  public int FirstContactWaves=>chapterOne==null?0:ChapterOneCourse.WaveCount;
  public bool AuroraActive=>aurora.Active;public float AuroraFraction=>aurora.Charge;public int AuroraActivations=>aurora.Activations;
  public int AdditionalScenicAlbedos=>city&&city.Palette!=null?city.Palette.AdditionalAlbedos:0;
  public int ImportedParticleMasks=>fx?fx.ImportedMasks:0;
  readonly SparkCadenceCore cadence=new SparkCadenceCore();readonly WardDisplayCore wards=new WardDisplayCore();CampaignCatalog campaign;
  public int ImportedScenicAlbedos=>city&&city.Palette!=null?city.Palette.ImportedAlbedos:0;
  public bool CrystalAlbedoReady=>meteor&&meteorCluster&&meteorPrism&&Resources.Load<Texture2D>("ScenicTextures/Crystal")==meteor.GetTexture(meteor.HasProperty("_BaseMap")?"_BaseMap":"_MainTex");
  public int CampaignSlots=>campaign==null?0:campaign.Count;
  public int CrackedChallenges{get;private set;}
  public float WardGlow=>wards.Glow;
  readonly AimInputCore aimInput=new AimInputCore();
  readonly GuardianHud hud=new GuardianHud();readonly PracticeGuideCore practice=new PracticeGuideCore();readonly FlightPoseCore poses=new FlightPoseCore();readonly PreviewSessionCore session=new PreviewSessionCore();readonly ControllerInputCore padGate=new ControllerInputCore();
  readonly List<Orb> orbs=new List<Orb>();readonly List<Bolt> bolts=new List<Bolt>();readonly List<Transform> lanterns=new List<Transform>();
  struct Orb {public Transform T;public SpawnTicket Ticket;public CrystalChallenge Crystal;public float Speed,Radius;}
  struct Bolt {public Transform T;public Vector3 Velocity;public float Life;}
  public MissionCore Mission=>mission;
  public FlightState PlayerState=>state;
  public bool Initialized=>sceneReady&&cam&&cam.isActiveAndEnabled&&player&&model&&model.Ready&&mission!=null;
  public bool IsPaused=>paused;
  public int SimulationTicks {get;private set;}
  public int ModelMembranes=>model?model.MembraneCount:0;
  public Camera PreviewCamera=>cam;
  public int ScenicBuildings=>city?city.Buildings:0;
  public int ScenicDetails=>city?city.DetailPieces:0;
  public bool FreeFlight=>session.FreeFlight;
  public int PracticeCompleted=>practice.Completed;
  public MissionOverview Overview=>MissionOverview.Read(mission);
  public int ScenicPromenade=>city?city.PromenadePieces:0;
  public int ActiveDebris=>debris?debris.ActiveCount:0;
  public int LiveParticles=>fx?fx.Count:0;
  public int ActiveOrbs=>orbs.Count;
  public int ActiveSparks=>bolts.Count;
  public LocomotionPose CurrentPose=>poses.Pose;
  public float AnimationClock=>model?model.AnimationClock:0;
  public float FireLayerWeight=>model?model.FireLayerWeight:0;
  // Explicit test-only input adapter; never active in a release player.
#if UNITY_EDITOR
  public System.Func<FlightPreview,(FlightCommand command,Vector2 aim)> EditorAutomation;
  // Editor-only fault injection for actual startup regression tests.
  public Action<string> EditorPresentationFault;
  public Vector2? FirstOrbPosition=>orbs.Count>0?(Vector2?)(Vector2)orbs[0].T.position:null;
#endif
  void Start(){
   state=FlightState.Start;view=CameraState.Start(state.X,state.Y);
   var plan=Resources.Load<TextAsset>("GuardianMission");if(!plan)throw new InvalidOperationException("Mission asset missing");
   demoPlan=JsonUtility.FromJson<MissionPlan>(plan.text);mission=new MissionCore(demoPlan);
   var roadmap=Resources.Load<TextAsset>("CampaignRoadmap");if(!roadmap)throw new InvalidOperationException("Campaign roadmap missing");campaign=new CampaignCatalog(JsonUtility.FromJson<CampaignRoadmap>(roadmap.text));
   var course=Resources.Load<TextAsset>("FirstContact");if(!course)throw new InvalidOperationException("First Contact asset missing");chapterOne=new ChapterOneCourse(JsonUtility.FromJson<MissionPlan>(course.text),campaign);
   // A valid, independently usable camera exists before any optional graphics.
   cam=Camera.main;if(!cam||cam.gameObject.scene!=gameObject.scene){cam=new GameObject("DD40 camera").AddComponent<Camera>();cam.transform.SetParent(transform);cam.tag="MainCamera";cam.gameObject.AddComponent<AudioListener>();}
   cam.orthographic=false;cam.fieldOfView=36;cam.clearFlags=CameraClearFlags.SolidColor;cam.backgroundColor=new Color(.38f,.48f,.64f);cam.nearClipPlane=.2f;cam.farClipPlane=700;cam.allowHDR=true;
   ApplyCamera(0);
   player=new GameObject("Paulo flight root").transform;player.SetParent(transform);player.position=new Vector3(state.X,state.Y,0);
   visual=new GameObject("Paulo FC14 original rig").transform;visual.SetParent(player,false);visual.localScale=Vector3.one*1.25f;
   model=visual.gameObject.AddComponent<PauloModel>();model.Initialize();
   world=new GameObject("Fictional guardian arena").transform;world.SetParent(transform);
   city=new GameObject("Static scenic backdrop").AddComponent<CityBackdrop>();city.transform.SetParent(world);city.Initialize();
   Block("Arena ground",new Vector3(0,-.65f,4),new Vector3(1200,1.3f,260),city.Palette[CityMaterials.Street],true);
   meteor=CityMaterials.Lit(new Color(.98f,.51f,.19f),.34f,.03f,new Color(.88f,.18f,.035f));
   meteorCluster=CityMaterials.Lit(new Color(.46f,.8f,1),.46f,.09f,new Color(.08f,.56f,.95f));
   meteorPrism=CityMaterials.Lit(new Color(.86f,.48f,1),.51f,.12f,new Color(.52f,.13f,.95f));
   var crystalTexture=Resources.Load<Texture2D>("ScenicTextures/Crystal");
   if(crystalTexture)foreach(var m in new[]{meteor,meteorCluster,meteorPrism})m.SetTexture(m.HasProperty("_BaseMap")?"_BaseMap":"_MainTex",crystalTexture);
   trail=CityMaterials.Lit(new Color(1,.72f,.22f),.48f,0,new Color(1.8f,.65f,.13f));
   auroraTrail=CityMaterials.Lit(new Color(.54f,.92f,1),.6f,.05f,new Color(.18f,1.15f,1.65f));
   lantern=CityMaterials.Lit(new Color(.8f,.52f,.23f),.55f,.1f,new Color(1,.4f,.12f));
   for(int i=-8;i<=8;i++){Block("Floating lantern pedestal",new Vector3(i*48,.65f,8),new Vector3(1.6f,1.3f,1.6f),city.Palette[CityMaterials.Stone],false);lanterns.Add(Sphere("Guardian lantern",new Vector3(i*48,2.4f,8),.85f,lantern));}
   // Mandatory gameplay and scenery are ready. Each embellishment is independent.
   sceneReady=true;
   Optional("lighting",InitializeLighting);
   Optional("reflection",()=>{InjectPresentationFault("reflection");city.InitializeReflection();},city.ReleaseReflection);
   Optional("sky",InitializeSky,ReleaseSky);
   Optional("post-processing",InitializePostProcessing,ReleasePostProcessing);
   Optional("particles",InitializeParticles,ReleaseParticles);
   Optional("decorative debris",InitializeDebris,ReleaseDebris);
   Optional("lighting",()=>UpdateLighting(1));
  }
  // Record and disable a failed visual subsystem once; never suppress mandatory
  // asset/model/mission failures. Full native smoke still requires every effect.
  void Optional(string name,Action action,Action cleanup=null){
   if(presentationFailures.Contains(name))return;
   try{action();}
   catch(Exception e){
    presentationFailures.Add(name);Debug.LogWarning("DD40 optional "+name+" unavailable: "+e.GetType().Name+" ("+e.Message+")");
    if(cleanup!=null)try{cleanup();}catch(Exception c){Debug.LogWarning("DD40 optional "+name+" cleanup: "+c.Message);}
   }
  }
  void InjectPresentationFault(string name){
#if UNITY_EDITOR
   EditorPresentationFault?.Invoke(name);
#endif
  }
  void InitializeLighting(){
   InjectPresentationFault("lighting");
   sun=new GameObject("Dusk key light").AddComponent<Light>();sun.transform.SetParent(transform);sun.type=LightType.Directional;sun.shadows=LightShadows.Soft;sun.shadowStrength=.8f;sun.transform.rotation=Quaternion.Euler(36,-30,0);
   RenderSettings.ambientMode=AmbientMode.Flat;RenderSettings.fog=true;RenderSettings.fogMode=FogMode.ExponentialSquared;
  }
  void InitializeSky(){
   InjectPresentationFault("sky");
   var shader=Resources.Load<Shader>("GuardianSky");if(!shader||!shader.isSupported)throw new InvalidOperationException("Guardian sky shader unavailable");
   previousSky=RenderSettings.skybox;skyMaterial=new Material(shader);RenderSettings.skybox=skyMaterial;cam.clearFlags=CameraClearFlags.Skybox;
  }
  void ReleaseSky(){
   try{if(skyMaterial&&RenderSettings.skybox==skyMaterial)RenderSettings.skybox=previousSky;}
   finally{CityMaterials.Release(skyMaterial);skyMaterial=null;if(cam)cam.clearFlags=CameraClearFlags.SolidColor;}
  }
  void InitializePostProcessing(){
   InjectPresentationFault("post-processing");
   cameraData=cam.GetUniversalAdditionalCameraData();previousPostProcessing=cameraData.renderPostProcessing;postProcessingCaptured=true;
   atmosphere=new GameObject("Atmospheric post processing").AddComponent<Volume>();atmosphere.transform.SetParent(transform);atmosphere.isGlobal=true;
   profile=ScriptableObject.CreateInstance<VolumeProfile>();atmosphere.profile=profile;
   var bloom=profile.Add<Bloom>(true);bloom.intensity.Override(.42f);bloom.threshold.Override(.85f);bloom.scatter.Override(.68f);
   profile.Add<Tonemapping>(true).mode.Override(TonemappingMode.ACES);
   var grade=profile.Add<ColorAdjustments>(true);grade.postExposure.Override(.12f);grade.contrast.Override(4f);
   cameraData.renderPostProcessing=true;
  }
  void ReleasePostProcessing(){
   if(postProcessingCaptured&&cameraData)cameraData.renderPostProcessing=previousPostProcessing;postProcessingCaptured=false;
   if(atmosphere){atmosphere.gameObject.SetActive(false);CityMaterials.Release(atmosphere.gameObject);atmosphere=null;}
   CityMaterials.Release(profile);profile=null;
  }
  void InitializeParticles(){
   InjectPresentationFault("particles");
   fx=new GameObject("Native cinematic particles").AddComponent<CinematicFx>();fx.transform.SetParent(transform);fx.Initialize();
  }
  void ReleaseParticles(){if(fx){if(debris)debris.Fx=null;fx.gameObject.SetActive(false);CityMaterials.Release(fx.gameObject);fx=null;}}
  void InitializeDebris(){
   InjectPresentationFault("decorative debris");
   debris=new GameObject("Cosmetic PhysX sink").AddComponent<VisualDebris>();debris.transform.SetParent(transform);debris.Fx=fx;debris.Initialize();
  }
  void ReleaseDebris(){if(debris){debris.gameObject.SetActive(false);CityMaterials.Release(debris.gameObject);debris=null;}}
  void EmitTrail(Vector3 p,int seed){if(fx)Optional("particles",()=>fx.Trail(p,seed),ReleaseParticles);}
  void EmitIntercept(Vector3 p,int seed){if(fx)Optional("particles",()=>fx.Intercept(p,seed),ReleaseParticles);}
  void EmitDebris(CosmeticBurst burst){if(debris)Optional("decorative debris",()=>debris.Play(burst),ReleaseDebris);}
  GameObject Block(string name,Vector3 p,Vector3 size,Material m,bool collider){
   var g=GameObject.CreatePrimitive(PrimitiveType.Cube);g.name=name;g.transform.SetParent(world);g.transform.position=p;g.transform.localScale=size;g.GetComponent<Renderer>().sharedMaterial=m;
   if(!collider){var c=g.GetComponent<Collider>();c.enabled=false;Destroy(c);}return g;
  }
  Transform Sphere(string name,Vector3 p,float size,Material m){
   var g=GameObject.CreatePrimitive(PrimitiveType.Sphere);g.name=name;g.transform.SetParent(world);g.transform.position=p;g.transform.localScale=Vector3.one*size;
   g.GetComponent<Renderer>().sharedMaterial=m;var c=g.GetComponent<Collider>();c.enabled=false;Destroy(c);return g.transform;
  }
  public bool SelectFirstContact(bool enabled){
   if(!Initialized||!ChapterOneCourse.CanSwitch(mission.Phase,session.FreeFlight))return false;
   if(FirstContactMode==enabled)return false;
   mission=enabled?chapterOne.NewMission():new MissionCore(demoPlan);FirstContactMode=enabled;ResetArena();return true;
  }
  public void BeginMission(){
   if(mission==null||mission.Phase!=MissionPhase.Briefing)return;
   // Practice sparks are strictly session-local; none can resolve a scored encounter.
   ClearSparks();cadence.Reset();aurora.Reset();session.StartMission();mission.Begin();
  }
  public bool ToggleFreeFlight(){
   if(mission==null)return false;
   bool changed=session.ToggleFreeFlight(mission.Phase);
   if(changed){ClearSparks();cadence.Reset();aurora.Reset();if(session.FreeFlight)practice.Reset();}
   return changed;
  }
  public void SetPause(bool value){paused=value;Time.timeScale=value?0:1;accumulator=0;command=default;padGate.Reset();}
  void ReadInput(){
   command=default;inputReview=default;
#if UNITY_EDITOR
   if(EditorAutomation!=null){var result=EditorAutomation(this);command=result.command;aim=result.aim.normalized;return;}
#endif
   if(PlayerSmokeProbe.Active||!focused)return;
   var k=Keyboard.current;var m=Mouse.current;var pad=Gamepad.current;
   if(pad!=lastPad){lastPad=pad;padGate.Reset();}
   PadReading padRead=default;
   if(pad!=null){
    var l=pad.leftStick.ReadValue();var r=pad.rightStick.ReadValue();
    bool digital=pad.leftShoulder.isPressed||pad.rightStickButton.isPressed||pad.rightShoulder.isPressed||pad.leftStickButton.isPressed||pad.dpad.up.isPressed||pad.dpad.down.isPressed||
     pad.dpad.left.isPressed||pad.dpad.right.isPressed||pad.buttonNorth.isPressed||pad.buttonWest.isPressed||pad.buttonEast.isPressed||pad.startButton.isPressed;
    padRead=padGate.Read(l.x,l.y,r.x,r.y,pad.rightTrigger.ReadValue(),pad.buttonSouth.isPressed,digital);
   }
   inputReview=padRead;
   if(k!=null&&k.f8Key.wasPressedThisFrame)showInputReview=!showInputReview;
   if((k!=null&&(k.escapeKey.wasPressedThisFrame||k.pKey.wasPressedThisFrame))||(padRead.Accepted&&pad.startButton.wasPressedThisFrame)){SetPause(!paused);return;}
   if(k!=null&&k.rKey.wasPressedThisFrame){ResetArena();return;}
   if(paused)return;
   if((k!=null&&k.tKey.wasPressedThisFrame)||(padRead.Accepted&&pad.buttonWest.wasPressedThisFrame)){if(ToggleFreeFlight())return;}
   if((k!=null&&k.vKey.wasPressedThisFrame)||(padRead.Accepted&&pad.rightStickButton.wasPressedThisFrame)){if(SelectFirstContact(!FirstContactMode))return;}
   if(k!=null){
    if(k.enterKey.wasPressedThisFrame){if(mission.Phase==MissionPhase.Victory||mission.Phase==MissionPhase.Defeat)ResetArena();BeginMission();}
    if(k.f9Key.wasPressedThisFrame)Capture();
    command.X=(k.dKey.isPressed||k.rightArrowKey.isPressed?1:0)-(k.aKey.isPressed||k.leftArrowKey.isPressed?1:0);
    command.Y=(k.wKey.isPressed||k.upArrowKey.isPressed?1:0)-(k.sKey.isPressed||k.downArrowKey.isPressed?1:0);
    command.Boost=k.leftShiftKey.isPressed||k.rightShiftKey.isPressed;command.Hover=k.cKey.isPressed;command.Brake=k.xKey.isPressed;command.Fire=k.spaceKey.isPressed;command.Focus=k.qKey.isPressed;
    if(k.fKey.wasPressedThisFrame)EmitDebris(new CosmeticBurst{Position=player.position+Vector3.down*2,Count=12,Seed=sequence++});
   }
   if(m!=null){
    var pos=m.position.ReadValue();bool mouseAim=aimInput.ObserveMouse(pos.x,pos.y,m.leftButton.wasPressedThisFrame);
    command.Fire|=m.leftButton.isPressed;
    if(mouseAim&&cam){Ray ray=cam.ScreenPointToRay(pos);if(new Plane(Vector3.forward,Vector3.zero).Raycast(ray,out float hit)){Vector2 v=(Vector2)(ray.GetPoint(hit)-player.position);if(v.sqrMagnitude>.04f)aim=v.normalized;}}
   }
   if(padRead.Accepted){
    if(pad.buttonNorth.wasPressedThisFrame){if(mission.Phase==MissionPhase.Victory||mission.Phase==MissionPhase.Defeat)ResetArena();BeginMission();}
    if(Mathf.Abs(command.X)<.01f)command.X=padRead.X;if(Mathf.Abs(command.Y)<.01f)command.Y=padRead.Y;
    if(pad.dpad.left.isPressed)command.X=-1;if(pad.dpad.right.isPressed)command.X=1;if(pad.dpad.up.isPressed)command.Y=1;if(pad.dpad.down.isPressed)command.Y=-1;
    command.Boost|=pad.rightShoulder.isPressed;command.Hover|=pad.leftStickButton.isPressed;command.Brake|=pad.buttonEast.isPressed;command.Fire|=padRead.Fire;command.Focus|=pad.leftShoulder.isPressed;
    if(padRead.AimX*padRead.AimX+padRead.AimY*padRead.AimY>.0001f){aim=new Vector2(padRead.AimX,padRead.AimY).normalized;aimInput.UseController();}
   }
   if(session.ShouldAutoStart(mission.Phase,command.X,command.Y,command.Fire))BeginMission();
  }
  void Update(){
   if(!Initialized)return;ReadInput();if(paused)return;
   float frame=Mathf.Min(Time.unscaledDeltaTime,.1f);accumulator+=frame;while(accumulator>=Step){Tick(Step);accumulator-=Step;}
   player.position=new Vector3(state.X,state.Y,0);
   float yaw=state.Facing<0?180:0;attitude=attitude.Step(state,frame);
   visual.localRotation=Quaternion.Slerp(visual.localRotation,Quaternion.Euler(0,yaw,attitude.Pitch*state.Facing+attitude.Roll),1-Mathf.Exp(-frame*9));
   string clip=FlightPoseCore.Clip(poses.Update(state,command,frame));
   model.AnimateFlight(clip,command.Fire,frame);visualTime+=frame;wards.Step(mission.Shield,mission.Plan.reserve,frame);
   Optional("lighting",()=>UpdateLighting(frame));
   for(int i=0;i<lanterns.Count;i++){var l=lanterns[i];var p=l.position;p.y=2.4f+Mathf.Sin(visualTime*1.5f+i)*.24f;l.position=p;l.Rotate(0,frame*15,0);}
  }
  void LateUpdate(){if(cam&&!paused)ApplyCamera(Mathf.Min(Time.unscaledDeltaTime,.1f));}
  void ApplyCamera(float dt){
   view=CameraCore.Step(view,state,cam.aspect,dt,mission.Stage.lighting);float d=view.Size/Mathf.Tan(cam.fieldOfView*Mathf.Deg2Rad*.5f);
   cam.transform.position=new Vector3(view.X,view.Y,-d);cam.transform.rotation=Quaternion.identity;
  }
  void UpdateLighting(float dt){
   if(lantern)lantern.SetColor("_EmissionColor",Color.Lerp(new Color(.12f,.08f,.04f),new Color(1.15f,.58f,.16f),wards.Glow)+new Color(.35f,.04f,.09f)*wards.Ripple);
   stageLight=Mathf.Lerp(stageLight,mission.Stage.lighting/2f,1-Mathf.Exp(-dt*.7f));
   if(sun){sun.color=Color.Lerp(new Color(1,.76f,.54f),new Color(.60f,.74f,1),stageLight);sun.intensity=Mathf.Lerp(2.1f,1.02f,stageLight);}
   RenderSettings.ambientLight=Color.Lerp(new Color(.48f,.52f,.66f),new Color(.24f,.29f,.44f),stageLight);
   var sky=Color.Lerp(new Color(.38f,.48f,.64f),new Color(.075f,.11f,.22f),stageLight);
   RenderSettings.fogColor=sky;RenderSettings.fogDensity=Mathf.Lerp(.005f,.0034f,stageLight);cam.backgroundColor=sky;city.SetNight(stageLight);if(skyMaterial)skyMaterial.SetFloat("_Night",stageLight);
  }
  void Tick(float dt){
   SimulationTicks++;state=FlightCore.Step(state,command,dt);if(state.X>440||state.X<-440){state.X=Mathf.Clamp(state.X,-440,440);state.Vx=0;}
   if(session.FreeFlight)practice.Observe(state,command,dt);
   if(mission.Phase==MissionPhase.Victory||mission.Phase==MissionPhase.Defeat)return;mission.Tick(dt);fxTimer-=dt;
   if(mission.TryAdmit(out var ticket))SpawnOrb(ticket);
   bool abilityAllowed=session.CanEmitSpark(mission.Phase);aurora.Step(dt,command.Focus,abilityAllowed);
   if(cadence.Step(dt*aurora.SparkClockScale,command.Fire,bolts.Count<64&&abilityAllowed)){var start=new Vector3(state.X,state.Y,0)+new Vector3(aim.x,aim.y,0)*2;bolts.Add(new Bolt{T=Sphere("Guardian spark",start,.75f,aurora.Active?auroraTrail:trail),Velocity=new Vector3(aim.x,aim.y,0)*92,Life=1.5f});}
   bool emit=fxTimer<=0;if(emit)fxTimer=.12f;
   for(int i=orbs.Count-1;i>=0;i--){
    var o=orbs[i];o.T.position+=Vector3.down*o.Speed*dt;o.T.Rotate(22*dt,33*dt,18*dt);
    if(emit)EmitTrail(o.T.position+Vector3.up*o.Radius*.75f,sequence++);
    if(o.T.position.y<=1){var p=o.T.position;Destroy(o.T.gameObject);orbs.RemoveAt(i);if(mission.Resolve(o.Ticket.Id,Resolution.Passed)){wards.Miss();EmitTrail(p,o.Ticket.Id);EmitDebris(new CosmeticBurst{Position=p,Count=5,Seed=sequence++});}if(mission.Phase==MissionPhase.Defeat){ClearActors();return;}}
   }
   for(int i=bolts.Count-1;i>=0;i--){
    var b=bolts[i];var start=b.T.position;var end=start+b.Velocity*dt;b.Life-=dt;bool hit=false;
    for(int j=orbs.Count-1;j>=0;j--){
     var o=orbs[j];var delta=end-start;float t=Mathf.Clamp01(Vector3.Dot(o.T.position-start,delta)/Mathf.Max(.0001f,delta.sqrMagnitude));
     if((o.T.position-(start+delta*t)).sqrMagnitude>o.Radius*o.Radius)continue;
     var pos=o.T.position;
     var pulse=o.Crystal.Pulse();
     if(pulse==CrystalPulse.Cracked){
      CrackedChallenges++;o.Radius=o.Ticket.Definition.radius*o.Crystal.VisualScale;o.T.localScale=Vector3.one*o.Radius*2;orbs[j]=o;
      EmitIntercept(pos,sequence++);EmitDebris(new CosmeticBurst{Position=pos,Count=4,Seed=sequence++,Tint=CrystalTint(o.Crystal.Kind)});
     }else if(pulse==CrystalPulse.Dissolved){
      Destroy(o.T.gameObject);orbs.RemoveAt(j);
      if(mission.Resolve(o.Ticket.Id,Resolution.Intercepted)){aurora.OnClear();EmitIntercept(pos,sequence++);EmitDebris(new CosmeticBurst{Position=pos,Count=9+3*(int)o.Crystal.Kind,Seed=sequence++,Tint=CrystalTint(o.Crystal.Kind)});}
     }
     hit=true;break;
    }
    if(hit||b.Life<=0){Destroy(b.T.gameObject);bolts.RemoveAt(i);}else{b.T.position=end;bolts[i]=b;}
   }
   if(emit)foreach(var l in lanterns)if(Mathf.Abs(l.position.x-state.X)<70)EmitTrail(l.position,sequence++);
   if(mission.Phase==MissionPhase.Victory||mission.Phase==MissionPhase.Defeat)ClearActors();
  }
  static Color CrystalTint(CrystalKind kind)=>kind==CrystalKind.Prism?new Color(.62f,.28f,.86f):kind==CrystalKind.Cluster?new Color(.22f,.65f,.93f):new Color(.78f,.42f,.16f);
  void SpawnOrb(SpawnTicket t){
   float x=Mathf.Clamp(state.X+Mathf.Sin((t.Stage*31+t.Ordinal+1)*2.399f)*33,-432,432),y=Mathf.Min(208,state.Y+t.Definition.spawnHeight);
   var crystal=CrystalChallenge.For(t.Stage,t.Ordinal);
   var mat=crystal.Kind==CrystalKind.Prism?meteorPrism:crystal.Kind==CrystalKind.Cluster?meteorCluster:meteor;
   var body=Sphere("Fantasy "+crystal.Kind+" "+t.Id,new Vector3(x,y,0),t.Definition.radius*2,mat);
   orbs.Add(new Orb{T=body,Ticket=t,Crystal=crystal,Speed=t.Definition.fallSpeed,Radius=t.Definition.radius});
  }
  void ClearSparks(){foreach(var b in bolts)if(b.T)Destroy(b.T.gameObject);bolts.Clear();}
  void ClearActors(){foreach(var o in orbs)if(o.T)Destroy(o.T.gameObject);orbs.Clear();ClearSparks();}
  public void ResetArena(){
   ClearActors();if(debris)Optional("decorative debris",debris.Clear,ReleaseDebris);if(fx)Optional("particles",fx.Clear,ReleaseParticles);mission.Reset();session.Reset();practice.Reset();poses.Reset();model.ResetAnimation();state=FlightState.Start;view=CameraState.Start(state.X,state.Y);
   aimInput.Reset();inputReview=default;sequence=SimulationTicks=CrackedChallenges=0;cadence.Reset();aurora.Reset();wards.Reset();attitude=default;fxTimer=visualTime=stageLight=0;aim=Vector2.right;SetPause(false);player.position=new Vector3(state.X,state.Y,0);
  }
  void Capture(){var dir=Path.Combine(Application.persistentDataPath,"DD40-Captures");Directory.CreateDirectory(dir);ScreenCapture.CaptureScreenshot(Path.Combine(dir,"DD40-"+System.DateTime.UtcNow.ToString("yyyyMMdd-HHmmss")+".png"));}
  void OnGUI(){
   if(!Initialized)return;hud.Draw(mission,state,paused,session.FreeFlight,practice,cadence.Fraction,CrackedChallenges,campaign?.RepresentativeSlot(mission.Stage.id)??0,FirstContactMode,aurora.Charge,aurora.Remaining);
   if(showInputReview)hud.DrawInputReview(aimInput.Device,lastPad!=null,padGate.Armed,inputReview,command,CurrentPose);
   if(cam&&!paused){
    var p=cam.WorldToScreenPoint(player.position+new Vector3(aim.x,aim.y,0)*12);if(p.z>0)GUI.Label(new Rect(p.x-7,Screen.height-p.y-11,20,22),"+");
    foreach(var o in orbs){var s=cam.WorldToViewportPoint(o.T.position);if(s.x>=.02f&&s.x<=.98f&&s.y>=.02f&&s.y<=.98f){if(o.Crystal.Original>1&&s.z>0)GUI.Label(new Rect(s.x*Screen.width-14,(1-s.y)*Screen.height-24,48,25),new string('◇',o.Crystal.Remaining));continue;}GUI.Label(new Rect(Mathf.Clamp(s.x,.04f,.96f)*Screen.width-12,Mathf.Clamp((1-s.y)*Screen.height,144,Screen.height-58)-12,32,24),"◇");}
   }
  }
  void OnApplicationFocus(bool focus){focused=focus;if(!focus&&Initialized&&!PlayerSmokeProbe.Active){
#if UNITY_EDITOR
   if(EditorAutomation!=null)return;
#endif
   SetPause(true);}}
  void OnDestroy(){if(paused)Time.timeScale=1;try{ReleaseSky();}catch(Exception e){Debug.LogWarning("DD40 sky cleanup: "+e.Message);}try{ReleasePostProcessing();}catch(Exception e){Debug.LogWarning("DD40 post-processing cleanup: "+e.Message);}CityMaterials.Release(meteor);CityMaterials.Release(meteorCluster);CityMaterials.Release(meteorPrism);CityMaterials.Release(trail);CityMaterials.Release(auroraTrail);CityMaterials.Release(lantern);}
 }
}
