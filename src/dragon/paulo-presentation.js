// DD41 presentation-only intent; never modifies authoritative state.
export function createPauloPresentation(){
 const finite=(v,f=0)=>Number.isFinite(v)?v:f;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 let lastHealth=null, recoil=0, recovery=0, climb=0, speed=0, bank=0, defeated=0;
 const frame={climb:0,speed:0,bank:0,recoil:0,recovery:0,defeated:0};
 function reset(){lastHealth=null;recoil=0;recovery=0;climb=0;speed=0;bank=0;defeated=0;Object.assign(frame,{climb:0,speed:0,bank:0,recoil:0,recovery:0,defeated:0});return frame;}
 function update(dt,s={}){
  if(s.paused)return frame;
  if(!Number.isFinite(dt)||dt<0)throw new RangeError('Invalid presentation step');
  const step=Math.min(dt,.05), air=!s.ground&&!s.perched&&s.active!==false;
  const alpha=1-Math.exp(-step*9);
  const h=Number.isFinite(s.health)?s.health:null;
  if(h!==null&&lastHealth!==null&&step>0&&!s.defeated){
   if(h<lastHealth){recoil=Math.max(recoil,clamp((lastHealth-h)/Math.max(1,finite(s.healthMax,3))*3,.2,1));recovery=0;}
   else if(h>lastHealth&&s.regenerating===true)recovery=Math.min(1,recovery+.15);
  }
  if(h!==null)lastHealth=h;else lastHealth=null;
  if(s.impactPulse===true&&step>0&&!s.defeated){recoil=1;recovery=0;}
  if(s.defeated===true){defeated=Math.min(1,defeated+step*1.7);recovery=0;}
  else defeated=0;
  climb+=(air?clamp(finite(s.verticalVelocity)/18,-1,1)-climb:-climb)*alpha;
  speed+=(air?Math.max(s.burst?1:0,s.boosting?.75:0,clamp(Math.abs(finite(s.horizontalVelocity))/32,0,1))-speed:-speed)*alpha;
  bank+=(air?clamp(finite(s.steer)*.65+finite(s.horizontalVelocity)/48,-1,1)-bank:-bank)*alpha;
  recoil*=Math.exp(-step*5.5);
  recovery*=Math.exp(-step*2.2);
  if(!air){climb=0;speed=0;bank=0;}
  Object.assign(frame,{climb,speed,bank,recoil,recovery,defeated});
  return frame;
 }
 return {update,reset};
}
