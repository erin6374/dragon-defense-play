using System;
namespace DD40 {
 // Stable non-geographic scenic vocabulary. Variation is a deterministic presentation concern.
 public enum FacadeStyle { Rowhouse,Masonry,Glass }
 public struct ArchitectureDetail {
  public FacadeStyle Style;
  public int TrimVariant,RoofVariant,DoorVariant;
  public bool Planter,RoofAccent,Awning;
 }
 public struct FacadeWindow {public float X,Width;}
 public static class ArchitectureCore {
  // Ground floor windows remain clear of entrances. Coordinates are facade-local.
  public static FacadeWindow GroundWindow(FacadeStyle style,float width,int cols,int col,float nominal){
   if(cols<2||col<0||col>=cols||width<=5||nominal<=0)throw new ArgumentException("Invalid facade opening");
   float start,end;int slots,index;
   if(style==FacadeStyle.Rowhouse){start=-width*.5f+2.6f;end=width*.5f-.35f;slots=cols;index=col;}
   else{
    float opening=style==FacadeStyle.Glass?width*.25f+1.5f:Math.Min(4.2f,width*.26f)+1.2f;
    int left=(cols+1)/2;
    if(col<left){start=-width*.5f+.35f;end=-opening*.5f-.25f;slots=left;index=col;}
    else{start=opening*.5f+.25f;end=width*.5f-.35f;slots=cols-left;index=col-left;}
   }
   float spacing=(end-start)/slots;
   if(spacing<=0)throw new ArgumentException("Facade too narrow for openings");
   return new FacadeWindow{X=start+(index+.5f)*spacing,Width=Math.Min(nominal,spacing*.70f)};
  }
  static uint Mix(uint n){unchecked{n=(n^(n>>13))*1274126177u;return n^(n>>16);}}
  public static ArchitectureDetail Choose(string kind,int seed){
   FacadeStyle style=kind=="rowhouse"?FacadeStyle.Rowhouse:kind=="masonry"?FacadeStyle.Masonry:kind=="glass"?FacadeStyle.Glass:throw new ArgumentException("Unknown scenic facade");
   uint n=Mix(unchecked((uint)seed+2654435761u));
   return new ArchitectureDetail{Style=style,TrimVariant=(int)(n%3),RoofVariant=(int)((n>>4)%3),DoorVariant=(int)((n>>8)%3),
    Planter=style==FacadeStyle.Rowhouse&&(n>>12)%3!=0,RoofAccent=(n>>16)%4!=0,Awning=style!=FacadeStyle.Glass&&(n>>20)%3==0};
  }
 }
}
