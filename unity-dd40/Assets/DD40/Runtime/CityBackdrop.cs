using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
namespace DD40 {
 [Serializable] public sealed class CityLayout {public int schema,seed;public bool isGeographic;public string title,units;public CityBuilding[] buildings;}
 [Serializable] public sealed class CityBuilding {public string id,typ;public int chunk,floors,palette,windowSeed;public float x,z,width,depth,floorHeight;}
 // Scenery only: fictional non-geographic plan and no building gameplay ownership/collision.
 public sealed class CityBackdrop:MonoBehaviour {
  CityMaterials materials;readonly List<Mesh> owned=new List<Mesh>();Cubemap reflection;Cubemap oldReflection;
  public CityMaterials Palette=>materials;
  public int Buildings {get;private set;}public int Chunks {get;private set;}public int Windows {get;private set;}
  sealed class Geo {
   public readonly List<Vector3> V=new List<Vector3>(),N=new List<Vector3>();public readonly List<Vector2> U=new List<Vector2>();public readonly List<int> I=new List<int>();
   public void Quad(Vector3 a,Vector3 b,Vector3 c,Vector3 d,Vector3 n,float u,float v){
    int s=V.Count;V.AddRange(new[]{a,b,c,d});N.AddRange(new[]{n,n,n,n});U.AddRange(new[]{Vector2.zero,new Vector2(u,0),new Vector2(u,v),new Vector2(0,v)});
    I.AddRange(Vector3.Dot(Vector3.Cross(b-a,c-a),n)>0?new[]{s,s+1,s+2,s,s+2,s+3}:new[]{s,s+2,s+1,s,s+3,s+2});
   }
   public void Front(float x,float y,float z,float w,float h)=>Quad(new Vector3(x-w/2,y-h/2,z),new Vector3(x+w/2,y-h/2,z),new Vector3(x+w/2,y+h/2,z),new Vector3(x-w/2,y+h/2,z),Vector3.back,1,1);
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
   foreach(var pair in chunks){MakeChunk(pair.Key,pair.Value);Chunks++;}
   MakeReflection();
  }
  static Geo G(SortedDictionary<int,Geo> m,int i){if(!m.TryGetValue(i,out var g)){g=new Geo();m.Add(i,g);}return g;}
  void Build(CityBuilding b,SortedDictionary<int,Geo> p){
   float h=b.floors*b.floorHeight,f=b.z-b.depth/2;bool glass=b.typ=="glass",row=b.typ=="rowhouse";
   int wall=row?b.palette:glass?CityMaterials.Glass:CityMaterials.Stone;
   G(p,wall).Box(b.x,h/2,b.z,b.width,h,b.depth,row?4:glass?8:5);
   G(p,CityMaterials.Roof).Box(b.x,h+.15f,b.z,b.width+.25f,.3f,b.depth+.25f,3);
   if(!glass){G(p,CityMaterials.Stone).Box(b.x,h-.22f,f-.12f,b.width+.3f,.48f,.36f,4);G(p,CityMaterials.Stone).Front(b.x,.48f,f-.018f,b.width,.96f);}
   int cols=Mathf.Max(2,Mathf.FloorToInt(b.width/(glass?2.4f:row?3:3.7f)));float spacing=b.width/(cols+1),ww=spacing*(glass?.83f:.61f);
   for(int floor=0;floor<b.floors;floor++){
    float y=(floor+.52f)*b.floorHeight,wh=b.floorHeight*(glass?.79f:.58f);
    int frame=glass?CityMaterials.Metal:CityMaterials.Stone;
    if(glass||!row)G(p,frame).Front(b.x,(floor+1)*b.floorHeight-.12f,f-.013f,b.width,.15f);
    for(int col=0;col<cols;col++){
     float x=b.x-b.width/2+spacing*(col+1);G(p,frame).Front(x,y,f-.025f,ww+.19f,wh+.2f);
     G(p,WindowPane(b.windowSeed,floor,col,glass)).Front(x,y,f-.041f,ww,wh);
     G(p,frame).Front(x,y,f-.055f,.065f,wh);
     if(row)G(p,frame).Front(x,y-wh/2-.09f,f-.06f,ww+.3f,.1f);
     Windows++;
    }
   }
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
  void MakeReflection(){
   const int n=16;reflection=new Cubemap(n,TextureFormat.RGBA32,true);
   foreach(CubemapFace f in new[]{CubemapFace.PositiveX,CubemapFace.NegativeX,CubemapFace.PositiveY,CubemapFace.NegativeY,CubemapFace.PositiveZ,CubemapFace.NegativeZ}){
    var c=new Color[n*n];for(int y=0;y<n;y++)for(int x=0;x<n;x++){float t=f==CubemapFace.PositiveY?1:f==CubemapFace.NegativeY?0:(float)y/(n-1);c[y*n+x]=Color.Lerp(new Color(.15f,.18f,.23f),new Color(.49f,.65f,.85f),t);}reflection.SetPixels(c,f);
   }
   reflection.Apply(true,false);oldReflection=RenderSettings.customReflection;RenderSettings.defaultReflectionMode=DefaultReflectionMode.Custom;RenderSettings.customReflection=reflection;RenderSettings.reflectionIntensity=.75f;
  }
  public void SetNight(float a)=>materials.SetNight(a);
  void OnDestroy(){if(reflection&&RenderSettings.customReflection==reflection)RenderSettings.customReflection=oldReflection;CityMaterials.Release(reflection);materials?.Dispose();foreach(var m in owned)CityMaterials.Release(m);}
 }
}
