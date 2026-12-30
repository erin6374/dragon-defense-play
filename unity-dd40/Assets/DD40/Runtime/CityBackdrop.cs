using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
namespace DD40 {
 [Serializable] public sealed class CityLayout {public int schema,seed;public bool isGeographic;public string title,units;public CityBuilding[] buildings;}
 [Serializable] public sealed class CityBuilding {public string id,typ;public int chunk,floors,palette,windowSeed;public float x,z,width,depth,floorHeight;}
 // Scenery only: fictional non-geographic plan and no building gameplay ownership/collision.
 public sealed class CityBackdrop:MonoBehaviour {
  CityMaterials materials;readonly List<Mesh> owned=new List<Mesh>();Cubemap reflection;Texture oldReflection;DefaultReflectionMode oldReflectionMode;float oldReflectionIntensity;bool reflectionSnapshot;
  public bool ReflectionReady=>reflection&&RenderSettings.customReflectionTexture==reflection&&RenderSettings.defaultReflectionMode==DefaultReflectionMode.Custom&&Mathf.Approximately(RenderSettings.reflectionIntensity,.75f);
  public CityMaterials Palette=>materials;
  public int Buildings {get;private set;}public int Chunks {get;private set;}public int Windows {get;private set;}public int DetailPieces {get;private set;}public int PromenadePieces {get;private set;}
  sealed class Geo {
   public readonly List<Vector3> V=new List<Vector3>(),N=new List<Vector3>();public readonly List<Vector2> U=new List<Vector2>();public readonly List<int> I=new List<int>();
   public void Quad(Vector3 a,Vector3 b,Vector3 c,Vector3 d,Vector3 n,float u,float v){
    int s=V.Count;V.AddRange(new[]{a,b,c,d});N.AddRange(new[]{n,n,n,n});U.AddRange(new[]{Vector2.zero,new Vector2(u,0),new Vector2(u,v),new Vector2(0,v)});
    I.AddRange(Vector3.Dot(Vector3.Cross(b-a,c-a),n)>0?new[]{s,s+1,s+2,s,s+2,s+3}:new[]{s,s+2,s+1,s,s+3,s+2});
   }
   public void Front(float x,float y,float z,float w,float h)=>Quad(new Vector3(x-w/2,y-h/2,z),new Vector3(x+w/2,y-h/2,z),new Vector3(x+w/2,y+h/2,z),new Vector3(x-w/2,y+h/2,z),Vector3.back,1,1);
   public void Tri(Vector3 a,Vector3 b,Vector3 c,Vector3 outside){
    var n=Vector3.Cross(b-a,c-a).normalized;if(Vector3.Dot(n,outside)<0){var q=b;b=c;c=q;n=-n;}
    int v=V.Count;V.AddRange(new[]{a,b,c});N.AddRange(new[]{n,n,n});U.AddRange(new[]{Vector2.zero,Vector2.right,Vector2.up});I.AddRange(new[]{v,v+1,v+2});
   }
   public void Crown(float x,float y,float z,float radius,float height){
    const int steps=8;var center=new Vector3(x,y,z);var top=center+Vector3.up*height*.57f;var bottom=center-Vector3.up*height*.43f;
    for(int i=0;i<steps;i++){float a=i*Mathf.PI*2/steps,b=(i+1)*Mathf.PI*2/steps;var r=new Vector3(Mathf.Cos(a),0,Mathf.Sin(a))*radius;var s=new Vector3(Mathf.Cos(b),0,Mathf.Sin(b))*radius;Tri(center+r,center+s,top,r+s+Vector3.up);Tri(center+s,center+r,bottom,r+s-Vector3.up);}
   }
   public void Box(float x,float y,float z,float w,float h,float d,float tile){
    float l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z-d/2,k=z+d/2;
    Quad(new Vector3(l,b,f),new Vector3(r,b,f),new Vector3(r,t,f),new Vector3(l,t,f),Vector3.back,w/tile,h/tile);
    Quad(new Vector3(r,b,k),new Vector3(l,b,k),new Vector3(l,t,k),new Vector3(r,t,k),Vector3.forward,w/tile,h/tile);
    Quad(new Vector3(l,b,k),new Vector3(l,b,f),new Vector3(l,t,f),new Vector3(l,t,k),Vector3.left,d/tile,h/tile);
    Quad(new Vector3(r,b,f),new Vector3(r,b,k),new Vector3(r,t,k),new Vector3(r,t,f),Vector3.right,d/tile,h/tile);
    Quad(new Vector3(l,t,f),new Vector3(r,t,f),new Vector3(r,t,k),new Vector3(l,t,k),Vector3.up,w/tile,d/tile);
   }
  }
  public void Initialize(){
   var asset=Resources.Load<TextAsset>("CityPlan");if(!asset)throw new InvalidOperationException("CityPlan missing");
   var p=JsonUtility.FromJson<CityLayout>(asset.text);if(p.schema!=1||p.isGeographic||p.buildings==null)throw new InvalidOperationException("CityPlan invalid");
   materials=new CityMaterials();var chunks=new SortedDictionary<int,SortedDictionary<int,Geo>>();
   foreach(var b in p.buildings){if(!chunks.TryGetValue(b.chunk,out var map)){map=new SortedDictionary<int,Geo>();chunks.Add(b.chunk,map);}Build(b,map);Buildings++;}
   foreach(var pair in chunks){if(PromenadeCore.IsFrontChunk(pair.Key))BuildPromenade(pair.Key,pair.Value);MakeChunk(pair.Key,pair.Value);Chunks++;}
   if(DetailPieces>Buildings*24)throw new InvalidOperationException("Scenic detail budget exceeded");
  }
  static Geo G(SortedDictionary<int,Geo> m,int i){if(!m.TryGetValue(i,out var g)){g=new Geo();m.Add(i,g);}return g;}
  void Build(CityBuilding b,SortedDictionary<int,Geo> p){
   float h=b.floors*b.floorHeight,f=b.z-b.depth/2;bool glass=b.typ=="glass",row=b.typ=="rowhouse";
   int wall=row?b.palette:glass?CityMaterials.Glass:CityMaterials.Stone;
   G(p,wall).Box(b.x,h/2,b.z,b.width,h,b.depth,row?4:glass?8:5);
   G(p,CityMaterials.Roof).Box(b.x,h+.15f,b.z,b.width+.25f,.3f,b.depth+.25f,3);
   if(!glass){G(p,CityMaterials.Stone).Box(b.x,h-.22f,f-.12f,b.width+.3f,.48f,.36f,4);G(p,CityMaterials.Stone).Front(b.x,.48f,f-.018f,b.width,.96f);}
   int cols=Mathf.Max(2,Mathf.FloorToInt(b.width/(glass?2.4f:row?3:3.7f)));float spacing=b.width/(cols+1),nominal=spacing*(glass?.83f:.61f);
   var facade=ArchitectureCore.Choose(b.typ,b.windowSeed).Style;
   for(int floor=0;floor<b.floors;floor++){
    float y=(floor+.52f)*b.floorHeight,wh=b.floorHeight*(glass?.79f:.58f);
    int frame=glass?CityMaterials.Metal:CityMaterials.Stone;
    if(glass||!row)G(p,frame).Front(b.x,(floor+1)*b.floorHeight-.12f,f-.013f,b.width,.15f);
    for(int col=0;col<cols;col++){
     float x=b.x-b.width/2+spacing*(col+1),ww=nominal;
     if(floor==0){var opening=ArchitectureCore.GroundWindow(facade,b.width,cols,col,nominal);x=b.x+opening.X;ww=opening.Width;}
     G(p,frame).Front(x,y,f-.025f,ww+.19f,wh+.2f);
     G(p,WindowPane(b.windowSeed,floor,col,glass)).Front(x,y,f-.041f,ww,wh);
     G(p,frame).Front(x,y,f-.055f,.065f,wh);
     if(row)G(p,frame).Front(x,y-wh/2-.09f,f-.06f,ww+.3f,.1f);
     Windows++;
    }
   }
   BuildDetails(b,p,h,f);
  }
  // Solid modular accents share the existing material/chunk mesh batches; no extra
  // building gameplay colliders, rigidbodies or individual detail render objects.
  void BuildDetails(CityBuilding b,SortedDictionary<int,Geo> p,float h,float f){
   var a=ArchitectureCore.Choose(b.typ,b.windowSeed);
   int trim=a.TrimVariant==0?CityMaterials.Stone:a.TrimVariant==1?CityMaterials.TrimStone:CityMaterials.Metal;
   float parapet=.23f+a.RoofVariant*.17f,w=b.width,d=b.depth,x=b.x,z=b.z;
   void Box(int mat,float px,float py,float pz,float sx,float sy,float sz,float tile=2){G(p,mat).Box(px,py,pz,sx,sy,sz,tile);DetailPieces++;}
   void Crown(float px,float py,float pz,float r,float ht){G(p,CityMaterials.Green).Crown(px,py,pz,r,ht);DetailPieces++;}
   Box(trim,x,h+parapet*.5f,f,w+.25f,parapet,.28f);
   Box(trim,x,h+parapet*.5f,z+d*.5f,w+.25f,parapet,.28f);
   Box(trim,x-w*.5f,h+parapet*.5f,z,.25f,parapet,d);
   Box(trim,x+w*.5f,h+parapet*.5f,z,.25f,parapet,d);
   if(a.RoofAccent){
    float capHeight=a.Style==FacadeStyle.Glass?2.1f+a.RoofVariant*.4f:.65f+a.RoofVariant*.2f;
    Box(CityMaterials.Roof,x+w*.14f,h+capHeight*.5f,z+d*.1f,w*.28f,capHeight,d*.30f,3);
    Box(trim,x+w*.14f,h+capHeight+.09f,z+d*.1f,w*.31f,.18f,d*.34f);
   }
   if(a.Style==FacadeStyle.Rowhouse){
    float doorX=x-w*.5f+1.12f,doorW=1.22f+a.DoorVariant*.12f;
    Box(trim,doorX,1.55f,f-.10f,doorW+.32f,2.80f,.22f);
    Box(CityMaterials.Door,doorX,1.54f,f-.23f,doorW,2.55f,.12f);
    Box(trim,doorX,2.92f,f-.22f,doorW+.48f,.18f,.4f);
    Box(CityMaterials.Stone,doorX,.12f,f-.75f,doorW+.6f,.24f,1.30f);
    Box(trim,doorX,.31f,f-.42f,doorW+.32f,.18f,.67f);
    Box(trim,x,h-.62f,f-.20f,w+.34f,.22f,.46f);
    Box(CityMaterials.Stone,x,.22f,f-2.0f,w,.25f,3.3f,4);
    if(a.Awning)Box(CityMaterials.Awning,doorX,3.12f,f-.64f,doorW+.68f,.16f,1.10f);
    if(a.Planter){
     float tx=x+w*.31f,tz=f-2.2f;
     Box(CityMaterials.TrimStone,tx,.55f,tz,1.42f,.55f,1.42f);
     Box(CityMaterials.Trunk,tx,1.85f,tz,.25f,2.4f,.25f);
     Crown(tx,3.33f,tz,1.32f,2.3f);Crown(tx,4.18f,tz,.85f,1.75f);
    }
   }else if(a.Style==FacadeStyle.Masonry){
    float entryW=Mathf.Min(4.2f,w*.26f);
    Box(trim,x,2.0f,f-.18f,entryW+.55f,3.65f,.38f);
    Box(CityMaterials.Door,x,1.78f,f-.40f,entryW,3.05f,.16f);
    Box(trim,x,3.91f,f-.31f,entryW+1f,.32f,.70f);
    Box(trim,x,.17f,f-.95f,entryW+1.2f,.34f,1.65f);
    Box(trim,x-w*.43f,h*.5f,f-.15f,.40f,h,.31f,3);
    Box(trim,x+w*.43f,h*.5f,f-.15f,.40f,h,.31f,3);
    Box(trim,x,h-.53f,f-.23f,w+.45f,.33f,.53f);
    if(a.Awning)Box(CityMaterials.Awning,x,4.22f,f-.78f,entryW+1.45f,.20f,1.42f);
   }else{
    float entryW=w*.25f;
    Box(CityMaterials.Metal,x,2.05f,f-.17f,entryW+.32f,4.1f,.32f);
    Box(CityMaterials.Glass,x,1.95f,f-.37f,entryW,3.8f,.13f);
    Box(CityMaterials.Metal,x,4.3f,f-.97f,entryW+1.5f,.27f,1.9f);
    Box(CityMaterials.Metal,x-w*.45f,h*.5f,f-.18f,.22f,h,.36f);
    Box(CityMaterials.Metal,x+w*.45f,h*.5f,f-.18f,.22f,h,.36f);
    Box(trim,x,h-.34f,f-.18f,w+.28f,.24f,.38f);
   }
  }
  // Fictional scenic promenade: continuous paving rhythm, curb, rail lamps and benches.
  // The original buildings, windows, chunk count and gameplay boundaries are unchanged.
  void BuildPromenade(int chunk,SortedDictionary<int,Geo> p){
   float x=PromenadeCore.Center(chunk);int pieces=0;
   void Piece(int mat,float px,float py,float pz,float sx,float sy,float sz,float tile=2){G(p,mat).Box(px,py,pz,sx,sy,sz,tile);pieces++;}
   Piece(CityMaterials.TrimStone,x,.10f,18,79.96f,.2f,5.8f,4);
   Piece(CityMaterials.Stone,x,.15f,15.02f,79.96f,.30f,.34f,3);
   for(int i=-1;i<=1;i+=2){
    float lx=x+i*20;
    Piece(CityMaterials.Stone,lx,.28f,16,.68f,.56f,.68f);
    Piece(CityMaterials.Metal,lx,2.5f,16,.19f,4.5f,.19f);
    Piece(CityMaterials.Metal,lx,4.68f,16,.64f,.20f,.64f);
    Piece(CityMaterials.Gold,lx,4.94f,16,.46f,.38f,.46f);
    Piece(CityMaterials.Metal,lx,5.20f,16,.67f,.14f,.67f);
   }
   Piece(CityMaterials.Stone,x,.44f,19.1f,3.4f,.34f,.95f);
   Piece(CityMaterials.Door,x,.66f,19.1f,3.3f,.10f,.90f);
   if(pieces!=PromenadeCore.PiecesPerChunk)throw new InvalidOperationException("Promenade piece inventory mismatch");
   PromenadePieces+=pieces;
  }
  public static int WindowPane(int seed,int floor,int col,bool glass){unchecked{uint n=(uint)(seed+floor*374761393+col*668265263);n=(n^(n>>13))*1274126177u;n^=n>>16;return n%100<43?CityMaterials.Warm+(int)((n>>8)%3):glass&&(n>>16)%2==0?CityMaterials.Glass:CityMaterials.Dark;}}
  void MakeChunk(int id,SortedDictionary<int,Geo> parts){
   var v=new List<Vector3>();var n=new List<Vector3>();var uv=new List<Vector2>();var indices=new List<int[]>();var mats=new List<Material>();
   foreach(var p in parts){int off=v.Count;v.AddRange(p.Value.V);n.AddRange(p.Value.N);uv.AddRange(p.Value.U);indices.Add(p.Value.I.ConvertAll(i=>i+off).ToArray());mats.Add(materials[p.Key]);}
   var m=new Mesh{name="Scenic chunk "+id,indexFormat=IndexFormat.UInt32};m.SetVertices(v);m.SetNormals(n);m.SetUVs(0,uv);m.subMeshCount=indices.Count;
   for(int i=0;i<indices.Count;i++)m.SetTriangles(indices[i],i,false);
   m.RecalculateBounds();m.RecalculateTangents();m.UploadMeshData(true);owned.Add(m);
   var go=new GameObject(m.name);go.transform.SetParent(transform,false);go.AddComponent<MeshFilter>().sharedMesh=m;
   var r=go.AddComponent<MeshRenderer>();r.sharedMaterials=mats.ToArray();r.shadowCastingMode=ShadowCastingMode.On;r.receiveShadows=true;
  }
  // Reflection is installed only after essential scene startup. The texture API
  // accepts a missing value or non-Cubemap texture without the legacy getter cast.
  public void InitializeReflection(){
   if(reflection)return;
   try{
    oldReflection=RenderSettings.customReflectionTexture;
    oldReflectionMode=RenderSettings.defaultReflectionMode;
    oldReflectionIntensity=RenderSettings.reflectionIntensity;reflectionSnapshot=true;
    const int n=16;reflection=new Cubemap(n,TextureFormat.RGBA32,true){name="DD40 scenic reflection"};
    foreach(CubemapFace f in new[]{CubemapFace.PositiveX,CubemapFace.NegativeX,CubemapFace.PositiveY,CubemapFace.NegativeY,CubemapFace.PositiveZ,CubemapFace.NegativeZ}){
     var c=new Color[n*n];for(int y=0;y<n;y++)for(int x=0;x<n;x++){float t=f==CubemapFace.PositiveY?1:f==CubemapFace.NegativeY?0:(float)y/(n-1);c[y*n+x]=Color.Lerp(new Color(.15f,.18f,.23f),new Color(.49f,.65f,.85f),t);}reflection.SetPixels(c,f);
    }
    reflection.Apply(true,false);
    RenderSettings.customReflectionTexture=reflection;
    RenderSettings.defaultReflectionMode=DefaultReflectionMode.Custom;RenderSettings.reflectionIntensity=.75f;
   }catch{ReleaseReflection();throw;}
  }
  public void ReleaseReflection(){
   // Restore the full previous state only while our texture is still installed.
   // Never destroy an external texture or let optional cleanup abort teardown.
   try{
    if(reflectionSnapshot&&reflection&&RenderSettings.customReflectionTexture==reflection){
     RenderSettings.defaultReflectionMode=oldReflectionMode;
     RenderSettings.customReflectionTexture=oldReflection;
     RenderSettings.reflectionIntensity=oldReflectionIntensity;
    }
   }catch(Exception e){
    Debug.LogWarning("DD40 optional reflection cleanup: "+e.Message);
    // If restoration itself fails, fall back to skybox sampling instead of
    // retaining a custom reference to a texture that is about to be released.
    try{if(reflection&&RenderSettings.customReflectionTexture==reflection){RenderSettings.defaultReflectionMode=DefaultReflectionMode.Skybox;RenderSettings.customReflectionTexture=null;RenderSettings.reflectionIntensity=oldReflectionIntensity;}}
    catch(Exception fallback){Debug.LogWarning("DD40 optional reflection fallback: "+fallback.Message);}
   }
   finally{CityMaterials.Release(reflection);reflection=null;oldReflection=null;reflectionSnapshot=false;}
  }
  public void SetNight(float a)=>materials.SetNight(a);
  void OnDestroy(){ReleaseReflection();materials?.Dispose();foreach(var m in owned)CityMaterials.Release(m);}
 }
}
