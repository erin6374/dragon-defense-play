using UnityEngine;
namespace DD40 {
 // Compact resolution-aware HUD. The simulation owns mission/flight data.
 public sealed class GuardianHud {
  GUIStyle heading,body,small,right,center;bool ready;
  static readonly Color Panel=new Color(.035f,.06f,.09f,.87f),Line=new Color(.20f,.28f,.36f,.85f),Accent=new Color(.46f,.77f,.93f),Warm=new Color(.96f,.68f,.28f);
  void Setup(){
   if(ready)return;ready=true;
   heading=new GUIStyle(GUI.skin.label){fontSize=16,fontStyle=FontStyle.Bold,normal={textColor=Color.white}};
   body=new GUIStyle(GUI.skin.label){fontSize=13,normal={textColor=new Color(.86f,.91f,.96f)}};
   small=new GUIStyle(body){fontSize=11,normal={textColor=new Color(.70f,.8f,.88f)}};
   right=new GUIStyle(body){alignment=TextAnchor.MiddleRight};
   center=new GUIStyle(heading){alignment=TextAnchor.MiddleCenter};
  }
  static void RectFill(Rect r,Color c){var old=GUI.color;GUI.color=c;GUI.DrawTexture(r,Texture2D.whiteTexture);GUI.color=old;}
  static void Label(Rect r,string text,GUIStyle style)=>GUI.Label(r,text,style);
  // Optional owner-facing panel for physical-controller validation; display only.
  public void DrawInputReview(AimDevice source,bool connected,bool armed,PadReading pad,FlightCommand command,LocomotionPose pose){
   Setup();var old=GUI.matrix;float scale=Mathf.Clamp(Mathf.Min(Screen.width/960f,Screen.height/540f),.55f,1.5f);
   GUI.matrix=Matrix4x4.TRS(Vector3.zero,Quaternion.identity,new Vector3(scale,scale,1))*old;
   try{
    float w=Screen.width/scale,h=Screen.height/scale;float width=Mathf.Min(252,w-28),x=w-width-14,y=Mathf.Max(160,h-184);
    RectFill(new Rect(x,y,width,128),Panel);
    Label(new Rect(x+12,y+5,width-24,23),"INPUT REVIEW  /  F8",heading);
    Label(new Rect(x+12,y+31,width-24,19),$"Aim: {source}  |  Pad: {(!connected?"none":armed?"ready":"neutral first")}",small);
    Label(new Rect(x+12,y+50,width-24,19),$"LS {pad.X:+0.00;-0.00;0.00}, {pad.Y:+0.00;-0.00;0.00}   RT/A {(pad.Fire?"ON":"off")}",small);
    Label(new Rect(x+12,y+69,width-24,19),$"RS {pad.AimX:+0.00;-0.00;0.00}, {pad.AimY:+0.00;-0.00;0.00}",small);
    Label(new Rect(x+12,y+88,width-24,19),$"Pose {pose}   Spark {(command.Fire?"ON":"off")}",small);
    Label(new Rect(x+12,y+107,width-24,19),"F9 capture for owner test evidence",small);
   }finally{GUI.matrix=old;}
  }
  public void Draw(MissionCore mission,FlightState flight,bool paused,bool free,PracticeGuideCore practice,float sparkReady,int cracked,int demoSlot,bool chapterOne,float charge,float activeSeconds){
   Setup();var old=GUI.matrix;float scale=Mathf.Clamp(Mathf.Min(Screen.width/960f,Screen.height/540f),.55f,1.5f);
   GUI.matrix=Matrix4x4.TRS(Vector3.zero,Quaternion.identity,new Vector3(scale,scale,1))*old;
   try {
   float w=Screen.width/scale,h=Screen.height/scale;var total=MissionOverview.Read(mission);
   RectFill(new Rect(14,14,304,141),Panel);RectFill(new Rect(14,14,3,141),Accent);
   string stage=free?"FREE FLIGHT":$"{(chapterOne?"WAVE":"STAGE")} {mission.StageIndex+1}/{mission.Plan.stages.Length}  ·  {mission.Stage.title}";
   Label(new Rect(28,21,272,23),stage,heading);
   Label(new Rect(28,48,270,20),$"Reserve {mission.Shield}/{mission.Plan.reserve}   Score {mission.Score:N0}",body);
   float gap=3,bar=(270-(mission.Plan.reserve-1)*gap)/mission.Plan.reserve;
   for(int i=0;i<mission.Plan.reserve;i++)RectFill(new Rect(28+i*(bar+gap),70,bar,7),i<mission.Shield?Warm:Line);
   if(free){
    Label(new Rect(28,81,270,20),$"Flight skills  {practice.Completed}/{PracticeGuideCore.GoalCount}",body);
    RectFill(new Rect(28,104,270,5),Line);RectFill(new Rect(28,104,270*practice.Fraction,5),Accent);
    Label(new Rect(28,117,270,19),"Practice only · no mission score or reserve changes",small);
   }
   else{
    RectFill(new Rect(28,88,270,5),Line);RectFill(new Rect(28,88,270*Mathf.Clamp01((float)mission.Resolved/mission.Stage.count),5),Accent);
    Label(new Rect(28,100,270,18),$"{mission.Resolved}/{mission.Stage.count} · {total.Intercepted} intercepted · {cracked} cracks",small);
    RectFill(new Rect(28,120,270,5),Line);RectFill(new Rect(28,120,270*Mathf.Clamp01(total.Fraction),5),Warm);
    Label(new Rect(28,127,270,18),$"Mission {total.Resolved}/{total.Total} resolved",small);
   }
   RectFill(new Rect(w-174,14,160,143),Panel);
   Label(new Rect(w-160,21,132,21),$"ALT   {flight.Y:0}",right);
   Label(new Rect(w-160,44,132,22),$"SPD   {Mathf.Sqrt(flight.Vx*flight.Vx+flight.Vy*flight.Vy):0}",right);
   RectFill(new Rect(w-160,72,132,5),Line);RectFill(new Rect(w-160,72,132*Mathf.Clamp01(flight.Energy/44f),5),Accent);
   Label(new Rect(w-160,80,132,17),"SPARK",small);RectFill(new Rect(w-160,103,132,5),Line);RectFill(new Rect(w-160,103,132*Mathf.Clamp01(sparkReady),5),Warm);
   Label(new Rect(w-160,112,132,19),activeSeconds>0?$"AURORA {activeSeconds:0.0}s":"AURORA Q / LB",small);
   RectFill(new Rect(w-160,137,132,5),Line);RectFill(new Rect(w-160,137,132*Mathf.Clamp01(activeSeconds>0?activeSeconds/AuroraCharge.Duration:charge),5),Accent);
   string banner=paused?"PAUSED":free?"FLIGHT PRACTICE":mission.Phase==MissionPhase.Briefing?"READY":mission.Phase==MissionPhase.Interlude?"STAGE CLEAR":mission.Phase==MissionPhase.Victory?"GUARDIAN VICTORY":mission.Phase==MissionPhase.Defeat?"RESERVE DEPLETED":null;
   if(banner!=null){
    string hint=paused?"Esc / Menu to resume":free?practice.Hint:mission.Phase==MissionPhase.Briefing?"Enter / Y or fly · T / X for free flight":mission.Phase==MissionPhase.Interlude?$"Next: {total.NextTitle} · {mission.InterludeRemaining:0.0}s":$"{total.Intercepted} intercepted · {total.Passed} passed · {total.Score:N0} points";
    float bw=Mathf.Min(w-28,460),bx=(w-bw)*.5f,by=166;
    RectFill(new Rect(bx,by,bw,77),Panel);Label(new Rect(bx,by+4,bw,23),banner,center);
    var oldAlign=small.alignment;small.alignment=TextAnchor.MiddleCenter;Label(new Rect(bx,by+29,bw,20),hint,small);
    if(free||mission.Phase==MissionPhase.Victory||mission.Phase==MissionPhase.Defeat)
     Label(new Rect(bx,by+49,bw,20),free?"Enter / Y to start mission · T / X to exit practice":"Enter / Y to retry",small);
    if(!free&&!paused&&mission.Phase==MissionPhase.Briefing)Label(new Rect(bx,by+49,bw,20),chapterOne?"First Contact · 4 waves · V / RS click for demo":"Guardian demo · 3 stages · V / RS click for First Contact",small);
    small.alignment=oldAlign;
   }
   float footer=Mathf.Min(w-28,910);RectFill(new Rect(14,h-59,footer,45),Panel);
   Label(new Rect(24,h-57,footer-16,22),"Move WASD / LS  ·  Aim mouse / RS  ·  Spark Space / RT  ·  Boost Shift / RB  ·  Hover C / LS click  ·  Brake X / B",small);
   Label(new Rect(24,h-37,footer-16,20),"Aurora Q / LB  ·  V / RS click course selection at briefing  ·  T / X free flight",small);
   }finally{GUI.matrix=old;}
  }
 }
}
