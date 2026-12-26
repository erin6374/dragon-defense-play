using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace DD40 {
    public sealed class FlightPreview : MonoBehaviour {
        const float Step=.02f;
        FlightState state; FlightCommand command; float accumulator,shootTimer,spawnTimer;
        Transform player,visual,world; PauloModel model; Camera cam; VisualDebris debris;
        float cameraX,cameraY; Vector2 aim=Vector2.right; Vector2 padAim; Vector2 mousePosition;
        bool mouseKnown,controllerArmed; Gamepad lastPad; int intercepted,missed,sequence;
        Material ground,skyline,amber,meteor,trail;
        readonly List<Orb> orbs=new List<Orb>();
        readonly List<Bolt> bolts=new List<Bolt>();
        struct Orb { public Transform T; public float Speed; }
        struct Bolt { public Transform T; public Vector3 Velocity; public float Life; }
        void Start(){
            state=FlightState.Start;
            ground=Mat(new Color(.16f,.21f,.25f));skyline=Mat(new Color(.34f,.42f,.53f));
            amber=Mat(new Color(.95f,.72f,.35f)); meteor=Mat(new Color(.93f,.30f,.11f));trail=Mat(new Color(1,.72f,.15f));
            world=new GameObject("Fictional flight arena").transform;
            world.SetParent(transform);
            Block("Arena ground",new Vector3(0,-.65f,0),new Vector3(1200,1.3f,180),ground,true);
            var rand=new System.Random(40);
            for(int i=-30;i<=30;i++){
                float h=6+(float)rand.NextDouble()*22;
                Block("Scenic silhouette",new Vector3(i*15,h/2,25),new Vector3(11,h,12),skyline,false);
                for(int k=1;k<h/5;k++)Block("Window band",new Vector3(i*15,k*5,18.93f),new Vector3(8,.5f,.15f),amber,false);
            }
            for(int i=-12;i<=12;i++)Block("Flight marker",new Vector3(i*40,1,6),new Vector3(.5f,2,.5f),amber,false);
            var light=new GameObject("Warm key light").AddComponent<Light>();light.type=LightType.Directional;light.intensity=1.65f;light.transform.rotation=Quaternion.Euler(42,-35,0);
            RenderSettings.ambientLight=new Color(.58f,.62f,.75f);RenderSettings.fog=true;RenderSettings.fogColor=new Color(.23f,.31f,.43f);RenderSettings.fogMode=FogMode.Linear;RenderSettings.fogStartDistance=65;RenderSettings.fogEndDistance=250;
            player=new GameObject("Paulo flight root").transform;player.SetParent(transform);player.position=new Vector3(0,state.Y,0);
            visual=new GameObject("Paulo FC12 original rig").transform;visual.SetParent(player,false);visual.localScale=Vector3.one*1.25f;
            model=visual.gameObject.AddComponent<PauloModel>();model.Initialize();
            cam=Camera.main;if(!cam){cam=new GameObject("DD40 camera").AddComponent<Camera>();cam.tag="MainCamera";cam.gameObject.AddComponent<AudioListener>();}
            cam.orthographic=true;cam.orthographicSize=27;cam.clearFlags=CameraClearFlags.SolidColor;cam.backgroundColor=new Color(.20f,.27f,.38f);cam.nearClipPlane=.1f;cam.farClipPlane=300;
            cameraX=state.X;cameraY=state.Y;
            debris=new GameObject("Cosmetic PhysX sink").AddComponent<VisualDebris>();debris.transform.SetParent(transform);debris.Initialize();
            SpawnOrb();SpawnOrb();
        }
        static Material Mat(Color c){var m=new Material(Shader.Find("Universal Render Pipeline/Lit")??Shader.Find("Standard"));m.color=c;return m;}
        GameObject Block(string name,Vector3 pos,Vector3 scale,Material mat,bool collider){
            var g=GameObject.CreatePrimitive(PrimitiveType.Cube);g.name=name;g.transform.SetParent(world);g.transform.position=pos;g.transform.localScale=scale;
            g.GetComponent<Renderer>().sharedMaterial=mat;if(!collider)Destroy(g.GetComponent<Collider>());return g;
        }
        Transform Sphere(string name,Vector3 pos,float size,Material mat){
            var g=GameObject.CreatePrimitive(PrimitiveType.Sphere);g.name=name;g.transform.SetParent(world);g.transform.position=pos;g.transform.localScale=Vector3.one*size;g.GetComponent<Renderer>().sharedMaterial=mat;Destroy(g.GetComponent<Collider>());return g.transform;
        }
        void ReadInput(){
            command=default;
            var k=Keyboard.current;var m=Mouse.current;var pad=Gamepad.current;
            if(k!=null){
                command.X=(k.dKey.isPressed||k.rightArrowKey.isPressed?1:0)-(k.aKey.isPressed||k.leftArrowKey.isPressed?1:0);
                command.Y=(k.wKey.isPressed||k.upArrowKey.isPressed?1:0)-(k.sKey.isPressed||k.downArrowKey.isPressed?1:0);
                command.Boost=k.leftShiftKey.isPressed||k.rightShiftKey.isPressed;command.Hover=k.cKey.isPressed;command.Brake=k.xKey.isPressed;
                command.Fire=k.spaceKey.isPressed;
                if(k.rKey.wasPressedThisFrame)ResetArena();
                if(k.fKey.wasPressedThisFrame)debris.Play(new CosmeticBurst{Position=player.position+Vector3.down*2,Count=12,Seed=sequence++});
            }
            if(m!=null){
                Vector2 pos=m.position.ReadValue();
                if(mouseKnown&&Vector2.Distance(pos,mousePosition)>1&&cam){Ray ray=cam.ScreenPointToRay(pos);if(new Plane(Vector3.forward,Vector3.zero).Raycast(ray,out float hit)){Vector3 p=ray.GetPoint(hit)-player.position;aim=new Vector2(p.x,p.y).normalized;}}
                mousePosition=pos;mouseKnown=true;command.Fire|=m.leftButton.isPressed;
            }
            if(pad!=lastPad){lastPad=pad;controllerArmed=false;}
            if(pad==null)return;
            Vector2 l=pad.leftStick.ReadValue(),r=pad.rightStick.ReadValue();
            FlightCore.ShapeStick(l.x,l.y,.15f,.95f,1.28f,out float x,out float y);
            FlightCore.ShapeStick(r.x,r.y,.13f,.95f,1.65f,out float ax,out float ay);
            bool fire=pad.rightTrigger.ReadValue()>.24f||pad.buttonSouth.isPressed;
            if(!controllerArmed){controllerArmed=Mathf.Abs(x)+Mathf.Abs(y)+Mathf.Abs(ax)+Mathf.Abs(ay)<.01f&&!fire&&!pad.rightShoulder.isPressed&&!pad.leftStickButton.isPressed;return;}
            if(Mathf.Abs(command.X)<.01f)command.X=x;if(Mathf.Abs(command.Y)<.01f)command.Y=y;
            if(pad.dpad.left.isPressed)command.X=-1;if(pad.dpad.right.isPressed)command.X=1;
            if(pad.dpad.up.isPressed)command.Y=1;if(pad.dpad.down.isPressed)command.Y=-1;
            command.Boost|=pad.rightShoulder.isPressed;command.Hover|=pad.leftStickButton.isPressed;command.Fire|=fire;
            if(ax*ax+ay*ay>.0001f)aim=new Vector2(ax,ay).normalized;
        }
        void Update(){
            if(!player)return;
            ReadInput();float frame=Mathf.Min(Time.unscaledDeltaTime,.1f);accumulator+=frame;
            while(accumulator>=Step){Tick(Step);accumulator-=Step;}
            player.position=new Vector3(state.X,state.Y,0);
            float direction=state.Facing<0?180:0;float pitch=Mathf.Clamp(state.Vy/66,-1,1)*28*state.Facing;
            visual.localRotation=Quaternion.Slerp(visual.localRotation,Quaternion.Euler(0,direction,pitch),1-Mathf.Exp(-frame*9));
            string clip=command.Fire?"fire":command.Boost?"boost":state.Vy<-6?"dive":state.Vy>4?"climb":Mathf.Abs(state.Vx)>10?"glide":"hover";
            model.Animate(clip,frame);
        }
        void LateUpdate(){
            if(!cam)return;float dt=Mathf.Min(Time.unscaledDeltaTime,.1f),blend=1-Mathf.Exp(-dt*4.5f);
            cameraX=Mathf.Lerp(cameraX,state.X+state.Vx*.18f,blend);cameraY=Mathf.Lerp(cameraY,Mathf.Max(17,state.Y+3),blend);
            cam.transform.position=new Vector3(cameraX,cameraY,-75);cam.transform.rotation=Quaternion.identity;
            cam.orthographicSize=Mathf.Lerp(cam.orthographicSize,26+Mathf.Abs(state.Vx)*.10f,blend);
        }
        void Tick(float dt){
            state=FlightCore.Step(state,command,dt);
            if(state.X>440||state.X<-440){state.X=Mathf.Clamp(state.X,-440,440);state.Vx=0;}
            shootTimer-=dt;spawnTimer-=dt;
            if(command.Fire&&shootTimer<=0&&bolts.Count<80){shootTimer=.16f;Vector3 start=new Vector3(state.X,state.Y,0)+new Vector3(aim.x,aim.y,0)*2;bolts.Add(new Bolt{T=Sphere("Magic spark",start,.75f,trail),Velocity=new Vector3(aim.x,aim.y,0)*92,Life=1.5f});}
            if(spawnTimer<=0&&orbs.Count<10){spawnTimer=2.5f;SpawnOrb();}
            for(int i=orbs.Count-1;i>=0;i--){
                var o=orbs[i];o.T.position+=Vector3.down*o.Speed*dt;o.T.Rotate(22*dt,33*dt,18*dt);
                if(o.T.position.y<=1||Mathf.Abs(o.T.position.x-state.X)>150){Destroy(o.T.gameObject);orbs.RemoveAt(i);missed++;}
            }
            for(int i=bolts.Count-1;i>=0;i--){
                var b=bolts[i];Vector3 start=b.T.position,end=start+b.Velocity*dt;b.Life-=dt;
                bool hit=false;
                for(int j=orbs.Count-1;j>=0;j--){
                    var o=orbs[j];float t=Mathf.Clamp01(Vector3.Dot(o.T.position-start,end-start)/(end-start).sqrMagnitude);
                    if((o.T.position-(start+(end-start)*t)).sqrMagnitude>3.8f*3.8f)continue;
                    var pos=o.T.position;Destroy(o.T.gameObject);orbs.RemoveAt(j);intercepted++;
                    debris.Play(new CosmeticBurst{Position=pos,Count=9,Seed=++sequence});hit=true;break;
                }
                if(hit||b.Life<=0){Destroy(b.T.gameObject);bolts.RemoveAt(i);}else{b.T.position=end;bolts[i]=b;}
            }
        }
        void SpawnOrb(){
            float x=state.X+Mathf.Sin((sequence+1)*2.399f)*32;sequence++;
            orbs.Add(new Orb{T=Sphere("Fantasy meteor",new Vector3(x,state.Y+45,0),5,meteor),Speed=8+sequence%5});
        }
        void ResetArena(){
            foreach(var o in orbs)Destroy(o.T.gameObject);orbs.Clear();
            foreach(var b in bolts)Destroy(b.T.gameObject);bolts.Clear();
            debris.Clear();state=FlightState.Start;intercepted=missed=sequence=0;shootTimer=spawnTimer=0;aim=Vector2.right;cameraX=state.X;cameraY=state.Y;
        }
        void OnGUI(){
            GUI.Box(new Rect(12,12,390,104),"DD40 / FLIGHT LAB — FC12 reference");
            GUI.Label(new Rect(24,39,366,20),$"Intercepted {intercepted}   Missed {missed}   Alt {state.Y:0}   Speed {Mathf.Sqrt(state.Vx*state.Vx+state.Vy*state.Vy):0}");
            GUI.Label(new Rect(24,60,366,20),"WASD / LS fly · Shift / RB boost · C / LS click hover");
            GUI.Label(new Rect(24,80,366,20),"Mouse / RS aim · Space / RT fire · R reset · F debris demo");
            if(cam){Vector3 p=cam.WorldToScreenPoint(player.position+new Vector3(aim.x,aim.y,0)*12);GUI.Label(new Rect(p.x-7,Screen.height-p.y-11,20,22),"+");}
        }
        void OnApplicationFocus(bool focus){if(!focus){controllerArmed=false;command=default;}}
        void OnDestroy(){foreach(var m in new[]{ground,skyline,amber,meteor,trail})if(m)Destroy(m);}
    }
}
