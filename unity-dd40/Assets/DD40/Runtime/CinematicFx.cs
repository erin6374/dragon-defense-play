using UnityEngine;
namespace DD40 {
 // Bounded reusable decorative particle systems, unrelated to structural state.
 public sealed class CinematicFx:MonoBehaviour {
  ParticleSystem flame,smoke,dust,embers;Material material;readonly System.Collections.Generic.List<Material> masks=new System.Collections.Generic.List<Material>();
  public int ImportedMasks{get;private set;}
  public bool Ready=>material&&flame&&smoke&&dust&&embers;
  public const int Budget=1080;public int Count=>(flame?flame.particleCount:0)+(smoke?smoke.particleCount:0)+(dust?dust.particleCount:0)+(embers?embers.particleCount:0);
  public void Initialize(){
   var shader=Resources.Load<Shader>("SoftParticle");if(!shader||!shader.isSupported)throw new System.InvalidOperationException("Soft particle shader unavailable");material=new Material(shader);
   flame=Create("Fantasy flame wisps",240,.7f,new Color(1,.68f,.17f,1),new Color(.9f,.14f,.04f,0),1.8f,-.16f);
   smoke=Create("Soft smoke",240,2.8f,new Color(.32f,.33f,.41f,.48f),new Color(.22f,.27f,.36f,0),3.8f,-.047f);
   dust=Create("Scenic dust",160,1.5f,new Color(.65f,.53f,.39f,.35f),new Color(.67f,.58f,.46f,0),3,.02f);
   embers=Create("Celestial embers",440,1.4f,new Color(1,.8f,.25f,1),new Color(.9f,.26f,.03f,0),.36f,.13f);
   UseMask(smoke,"Cloud");UseMask(dust,"Wisp");UseMask(embers,"Flash");
  }
  void UseMask(ParticleSystem p,string asset){
   var tex=Resources.Load<Texture2D>("ScenicTextures/"+asset);if(!tex)return;
   var m=new Material(material);m.SetTexture("_MaskTex",tex);m.SetFloat("_MaskStrength",.90f);masks.Add(m);p.GetComponent<ParticleSystemRenderer>().sharedMaterial=m;ImportedMasks++;
  }
  ParticleSystem Create(string name,int cap,float life,Color start,Color end,float size,float gravity){
   var g=new GameObject(name);g.transform.SetParent(transform,false);var p=g.AddComponent<ParticleSystem>();p.Stop(true,ParticleSystemStopBehavior.StopEmittingAndClear);
   var main=p.main;main.loop=true;main.playOnAwake=false;main.simulationSpace=ParticleSystemSimulationSpace.World;main.maxParticles=cap;
   main.startLifetime=new ParticleSystem.MinMaxCurve(life*.65f,life);main.startSize=new ParticleSystem.MinMaxCurve(size*.55f,size);main.startSpeed=0;main.gravityModifier=gravity;main.startColor=Color.white;
   var emission=p.emission;emission.enabled=false;var shape=p.shape;shape.enabled=false;
   var color=p.colorOverLifetime;color.enabled=true;var grad=new Gradient();
   grad.SetKeys(new[]{new GradientColorKey(start,0),new GradientColorKey(end,1)},new[]{new GradientAlphaKey(0,0),new GradientAlphaKey(start.a,.13f),new GradientAlphaKey(start.a*.7f,.54f),new GradientAlphaKey(0,1)});color.color=grad;
   var sz=p.sizeOverLifetime;sz.enabled=true;sz.size=new ParticleSystem.MinMaxCurve(1,new AnimationCurve(new Keyframe(0,.25f),new Keyframe(.24f,.75f),new Keyframe(.75f,1),new Keyframe(1,0)));
   var noise=p.noise;noise.enabled=true;noise.strength=.35f;noise.frequency=.45f;noise.scrollSpeed=.65f;
   var r=g.GetComponent<ParticleSystemRenderer>();r.sharedMaterial=material;r.renderMode=ParticleSystemRenderMode.Billboard;r.sortMode=ParticleSystemSortMode.Distance;p.Play();return p;
  }
  static void Emit(ParticleSystem p,Vector3 point,int count,float spread,float rise,int seed){
   if(!p)return;var r=new System.Random(seed);int cap=Mathf.Min(count,Mathf.Max(0,p.main.maxParticles-p.particleCount));
   for(int i=0;i<cap;i++){var ep=new ParticleSystem.EmitParams{position=point+new Vector3((float)r.NextDouble()-.5f,(float)r.NextDouble()-.5f,(float)r.NextDouble()-.5f)*spread*.24f,
    velocity=new Vector3(((float)r.NextDouble()-.5f)*spread,rise+(float)r.NextDouble()*spread*.4f,((float)r.NextDouble()-.5f)*spread*.55f),randomSeed=(uint)r.Next(1,int.MaxValue)};p.Emit(ep,1);}
  }
  public void Intercept(Vector3 p,int seed){Emit(flame,p,15,7,2,seed);Emit(smoke,p,9,4,1.4f,seed+1);Emit(embers,p,32,10,1.1f,seed+2);}
  public void Trail(Vector3 p,int seed){Emit(flame,p,3,.6f,1.4f,seed);Emit(smoke,p,1,.35f,1.2f,seed+7);Emit(embers,p,2,2,.6f,seed+8);}
  public void Dust(Vector3 p,int seed)=>Emit(dust,p,5,2.1f,.55f,seed);
  public void Clear(){foreach(var p in new[]{flame,smoke,dust,embers})if(p)p.Clear(true);}
  void OnDestroy(){foreach(var m in masks)CityMaterials.Release(m);CityMaterials.Release(material);}
 }
}
