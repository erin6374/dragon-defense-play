// Offline transition clips use the exact existing flat-pavement IK, not a second gait solver.
import {advanceGroundPhase,PAVEMENT_HEIGHT} from './paulo-ground.js';
export function createPauloGroundTransition(rig,parent,{kind='landing',speed=6}={}){
 if(!['landing','takeoff'].includes(kind)||!Number.isFinite(speed)||speed<0||speed>17)throw RangeError('invalid transition');
 let phase=0,lastX=0;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 function signals(t){return kind==='landing'?{moving:true,landing:t>=.35&&t<.85,ground:t>=.7,verticalVelocity:t<.7?-8:0,horizontalVelocity:speed}:{ground:t<.4,moving:true,takingOff:t>=.3&&t<.9,verticalVelocity:t>=.4?10:0,horizontalVelocity:speed};}
 function afterPose(g,t){
  const x=t*speed,blend=kind==='landing'?smooth((t-.35)/.35):1-smooth((t-.4)/.35),lift=kind==='landing'?3*(1-smooth(t/.7)):3*smooth((t-.4)/.6);
  phase=advanceGroundPhase(phase,x-lastX);lastX=x;parent.position.set(x,PAVEMENT_HEIGHT+lift,0);
  g.placePavementFeet({x,heading:1,phase,speed,turn:0,blend});
 }
 return {signals,afterPose,rootMotion:{axis:'+X',speed,groundHeight:PAVEMENT_HEIGHT,kind,vertical:'cubic smoothstep, 3 world-unit lift',units:'host world units'}};
}
