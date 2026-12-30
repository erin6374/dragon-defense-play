using UnityEngine;
using System.Collections.Generic;
namespace DD40 {
 // Author-owned, tileable material prototypes. No external assets required.
 public sealed class CityMaterials {
  public const int Stone=3,Metal=4,Glass=5,Dark=6,Warm=7,Gold=8,Cool=9,Roof=10,Street=11,TrimStone=12,Door=13,Green=14,Trunk=15,Awning=16;
  readonly List<Material> mats=new List<Material>();readonly List<Texture2D> textures=new List<Texture2D>();
  public Material this[int i]=>mats[i];
  public int ImportedAlbedos{get;private set;}
  public int AdditionalAlbedos{get;private set;}
  static Color C(float r,float g,float b)=>new Color(r,g,b,1);
  public static Material Lit(Color color,float smooth=.25f,float metal=0,Color emission=default){
   var template=Resources.Load<Material>("DD40LitTemplate");
   var shader=Shader.Find("Universal Render Pipeline/Lit")??Shader.Find("Standard");
   var m=template?new Material(template):new Material(shader);
   m.SetColor(m.HasProperty("_BaseColor")?"_BaseColor":"_Color",color);
   m.SetFloat("_Smoothness",smooth);m.SetFloat("_Metallic",metal);
   if(emission.maxColorComponent>0){m.SetColor("_EmissionColor",emission);m.EnableKeyword("_EMISSION");}
   else{m.SetColor("_EmissionColor",Color.black);m.DisableKeyword("_EMISSION");}return m;
  }
  public CityMaterials(){
   var brick=Tile(0,"Brick");var stone=Tile(1,"Stone");var pavement=Tile(2,"Pavement");
   mats.Add(Surface(C(.65f,.32f,.23f),brick));mats.Add(Surface(C(.43f,.20f,.17f),brick));mats.Add(Surface(C(.70f,.44f,.30f),brick));
   mats.Add(Surface(C(.69f,.65f,.55f),stone));mats.Add(Lit(C(.37f,.39f,.43f),.61f,.55f));mats.Add(Lit(C(.16f,.28f,.4f),.89f,.35f));
   mats.Add(Lit(C(.09f,.12f,.17f),.79f,.13f));mats.Add(Lit(C(.85f,.51f,.23f),.69f,.05f,C(1.5f,.64f,.18f)));
   mats.Add(Lit(C(.91f,.72f,.43f),.66f,.04f,C(1.45f,1.03f,.39f)));mats.Add(Lit(C(.42f,.57f,.70f),.73f,.07f,C(.37f,.53f,.72f)));
   mats.Add(Surface(C(.25f,.26f,.28f),stone));mats.Add(Surface(C(.23f,.25f,.27f),pavement));
   mats.Add(Surface(C(.83f,.75f,.61f),stone));mats.Add(Lit(C(.20f,.115f,.085f),.42f));
   mats.Add(Lit(C(.17f,.32f,.18f),.21f));mats.Add(Lit(C(.28f,.19f,.12f),.19f));mats.Add(Lit(C(.17f,.28f,.32f),.45f,.10f));
   ApplyAdditional(mats[Metal],"Metal");ApplyAdditional(mats[Roof],"Roof");ApplyAdditional(mats[TrimStone],"Concrete");
   mats[Street].SetTextureScale("_BaseMap",new Vector2(120,25));mats[Street].SetTextureScale("_BumpMap",new Vector2(120,25));
  }
  void ApplyAdditional(Material m,string name){var tex=Resources.Load<Texture2D>("ScenicTextures/"+name);if(tex){m.SetTexture(m.HasProperty("_BaseMap")?"_BaseMap":"_MainTex",tex);AdditionalAlbedos++;}}
  struct Maps {public Texture2D Albedo,Normal;}
  Material Surface(Color c,Maps map){var m=Lit(c,.24f);m.SetTexture(m.HasProperty("_BaseMap")?"_BaseMap":"_MainTex",map.Albedo);m.SetTexture("_BumpMap",map.Normal);m.EnableKeyword("_NORMALMAP");m.SetFloat("_BumpScale",.6f);return m;}
  static float Hash(int x,int y){unchecked{uint n=(uint)(x*374761393+y*668265263);n=(n^(n>>13))*1274126177u;return (n^(n>>16))/4294967295f;}}
  Maps Tile(int kind,string asset){
   const int n=128;var color=new Color[n*n];var normals=new Color[n*n];var h=new float[n*n];
   var a=new Texture2D(n,n,TextureFormat.RGBA32,true,false){wrapMode=TextureWrapMode.Repeat,filterMode=FilterMode.Trilinear,anisoLevel=4};
   var b=new Texture2D(n,n,TextureFormat.RGBA32,true,true){wrapMode=TextureWrapMode.Repeat,filterMode=FilterMode.Trilinear,anisoLevel=4};
   for(int y=0;y<n;y++)for(int x=0;x<n;x++){
    int k=y*n+x;float grain=Hash(x,y),low=Hash(x/4,y/4);
    if(kind==0){int row=y/16,bx=(x+(row%2)*16)%n,edge=Mathf.Min(Mathf.Min(bx%32,31-bx%32),Mathf.Min(y%16,15-y%16));
     float bevel=Mathf.Clamp01((edge-1)/2f),v=Hash(bx/32,row)*.23f+.58f+grain*.11f+low*.08f;
     color[k]=Color.Lerp(C(.37f,.35f,.32f),C(v,v*.96f,v*.91f),bevel);h[k]=bevel*.8f+grain*.08f;
    }else if(kind==1){bool joint=x%64<2||y%32<2;float v=(joint?.57f:.84f)+low*.08f+grain*.05f;color[k]=C(v,v*.99f,v*.96f);h[k]=(joint?.08f:.5f)+grain*.08f;}
    else{float v=.64f+grain*.22f+low*.10f;color[k]=C(v,v,v);h[k]=grain*.16f;}
   }
   for(int y=0;y<n;y++)for(int x=0;x<n;x++){
    var v=new Vector3(-(h[y*n+(x+1)%n]-h[y*n+(x+n-1)%n])*.7f,-(h[((y+1)%n)*n+x]-h[((y+n-1)%n)*n+x])*.7f,1).normalized;
    normals[y*n+x]=C(v.x*.5f+.5f,v.y*.5f+.5f,v.z*.5f+.5f);
   }
   a.SetPixels(color);a.Apply(true,true);b.SetPixels(normals);b.Apply(true,true);textures.Add(a);textures.Add(b);
   var imported=Resources.Load<Texture2D>("ScenicTextures/"+asset);if(imported){ImportedAlbedos++;return new Maps{Albedo=imported,Normal=b};}
   return new Maps{Albedo=a,Normal=b};
  }
  public void SetNight(float t){mats[Warm].SetColor("_EmissionColor",C(1.5f,.64f,.18f)*Mathf.Lerp(.45f,1.4f,t));mats[Gold].SetColor("_EmissionColor",C(1.45f,1.03f,.39f)*Mathf.Lerp(.45f,1.4f,t));mats[Cool].SetColor("_EmissionColor",C(.37f,.53f,.72f)*Mathf.Lerp(.45f,1.4f,t));}
  public void Dispose(){foreach(var m in mats)Release(m);foreach(var t in textures)Release(t);}
  public static void Release(UnityEngine.Object o){if(!o)return;if(Application.isPlaying)UnityEngine.Object.Destroy(o);else UnityEngine.Object.DestroyImmediate(o);}
 }
}
