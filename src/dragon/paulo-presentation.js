// DD41 visual observations only. No gameplay state mutation.
export function createPauloPresentation(){
 const finite=(v,f=0)=>Number.isFinite(v)?v:f, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,dt,k)=>a+(b-a)*(1-Math.exp(-dt*k));
 let lastHealth=null,lastLives=null,lastVelocity=null;
 const seenImpacts=new Set(),MAX_IMPACTS=8192;
 const frame={climbEffort:0,climb:0,speed:0,bank:0,wingover:0,aimPitch:0,aimYaw:0,recoil:0,recovery:0,defeated:0,fatigue:0,acceleration:0,brake:0,landing:0,takeoff:0,attack:0,followThrough:0,mourning:0};
 function reset(){lastHealth=lastLives=lastVelocity=null;seenImpacts.clear();for(const k of Object.keys(frame))frame[k]=0;return frame;}
 function update(dt,s={}){
  if(s.paused)return frame;
  if(!Number.isFinite(dt)||dt<0)throw new RangeError('Invalid presentation step');
  const step=Math.min(dt,.05);if(!step)return frame;
  const fatal=s.defeated===true, mourning=s.defeatReason==='school'||s.defeatReason==='defense';
  const air=!s.ground&&!s.perched&&s.active!==false&&!fatal&&!mourning;
  const max=Math.max(1,finite(s.healthMax,3)),h=Number.isFinite(s.health)?clamp(s.health,0,max):null,lives=Number.isFinite(s.lives)?s.lives:null;
  const lost=lives!==null&&lastLives!==null&&lives<lastLives, resetLife=lives!==null&&lastLives!==null&&lives>lastLives;
  // Fail closed at capacity until the existing session reset; no replay eviction.
  const key=typeof s.impactId==='string'&&s.impactId.length>0&&s.impactId.length<=256?'s:'+s.impactId:Number.isSafeInteger(s.impactId)?'n:'+s.impactId:null;
  const impact=key!==null&&!seenImpacts.has(key)&&seenImpacts.size<MAX_IMPACTS;
  if(impact)seenImpacts.add(key);
  const damaged=!resetLife&&h!==null&&lastHealth!==null&&h<lastHealth;
  if(!fatal&&!mourning&&(lost||damaged||s.impactPulse===true||impact)){
   frame.recoil=Math.max(frame.recoil,lost||s.impactPulse||impact?1:clamp((lastHealth-h)/max*3,.2,1));frame.recovery=0;
  }else if(!fatal&&!mourning&&!resetLife&&h!==null&&lastHealth!==null&&h>lastHealth&&s.regenerating===true){
   frame.recovery=Math.min(1,frame.recovery+(h-lastHealth)/max*8+.15);
  }
  if(resetLife){frame.recoil=0;frame.recovery=0;}
  lastHealth=h;lastLives=lives;
  frame.defeated=fatal?Math.min(1,frame.defeated+step*1.7):0;
  frame.mourning=mix(frame.mourning,mourning?1:0,step,3);
  frame.fatigue=mix(frame.fatigue,h!==null&&!fatal?1-h/max:0,step,3);
  const vx=finite(s.horizontalVelocity), vy=finite(s.verticalVelocity);
  const accel=lastVelocity===null?0:clamp((Math.abs(vx)-Math.abs(lastVelocity))/step/60,-1,1);lastVelocity=vx;
  frame.climb=mix(frame.climb,air?clamp(vy/18,-1,1):0,step,9);
  frame.climbEffort=mix(frame.climbEffort,air?clamp(finite(s.climbEffort),0,1):0,step,9);
  frame.speed=mix(frame.speed,air?Math.max(s.burst?1:0,s.boosting?.75:0,clamp(Math.abs(vx)/32,0,1)):0,step,9);
  frame.bank=mix(frame.bank,air?clamp(finite(s.steer)*.65+vx/48,-1,1):0,step,9);
  frame.wingover=mix(frame.wingover,air?clamp(finite(s.wingover),0,1):0,step,10);
  frame.aimPitch=mix(frame.aimPitch,clamp(finite(s.aimPitch),-0.55,0.55),step,12);
  frame.aimYaw=mix(frame.aimYaw,clamp(finite(s.aimYaw),-0.45,0.45),step,12);
  frame.acceleration=mix(frame.acceleration,air?Math.max(0,accel):0,step,7);
  frame.brake=mix(frame.brake,air?Math.max(s.braking?1:0,-accel):0,step,9);
  frame.landing=mix(frame.landing,s.landing?1:0,step,10);
  frame.takeoff=mix(frame.takeoff,s.takingOff?1:0,step,9);
  const attacking=!fatal&&!mourning&&(s.windGust||s.fireAttack||s.gasAttack||s.windCharging);
  frame.followThrough=mix(frame.followThrough,attacking?0:frame.attack,step,8);
  frame.attack=mix(frame.attack,attacking?1:0,step,attacking?12:5);
  frame.recoil*=Math.exp(-step*5.5);frame.recovery*=Math.exp(-step*2.2);
  if(fatal||mourning){frame.recovery=0;frame.attack=0;frame.followThrough=0;}
  if(!air){frame.climb=frame.speed=frame.bank=frame.wingover=frame.acceleration=frame.brake=0;}
  return frame;
 }
 return {update,reset};
}
export function canonicalPauloSignals({dragonHealth,dragonLives,dragonRegenDelay,defeatReason,impactId}={}){
 return {health:dragonHealth,healthMax:100,lives:dragonLives,regenerating:dragonRegenDelay===0&&dragonLives>0,defeated:defeatReason==='dragon',defeatReason,impactId};
}
