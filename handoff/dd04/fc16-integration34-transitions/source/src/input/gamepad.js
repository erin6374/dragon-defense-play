import {ACTIONS} from './actions.js';
export const GAMEPAD_MAPPING='Xbox · LS fly · hold LS click hover · RS aim · RT fire · RB burst · LB Call the Block · X gas · LT tap Gale · A sustained fire · B shield · Y flight · Menu pause';

/**
 * FC10: Pure radial deadzone + smooth non-linear response curve.
 * Eliminates square-deadzone diagonal notches while giving fine micro-aim
 * control near center and full 1.0 authority at outer rim.
 */
export function shapeAnalogStick(x=0,y=0,{inner=.15,outer=.95,curve=1.35}={}){
 const fx=Number.isFinite(x)?x:0,fy=Number.isFinite(y)?y:0;
 const length=Math.hypot(fx,fy);
 if(length<=inner||outer<=inner)return [0,0];
 const norm=Math.min(1,(length-inner)/(outer-inner));
 const shaped=Math.pow(norm,curve);
 const scale=shaped/length;
 return [fx*scale,fy*scale];
}

export function shapeAimVector(x=0,y=0,{inner=.13,outer=.95,curve=1.65}={}){
 const [ax,ay]=shapeAnalogStick(x,y,{inner,outer,curve});
 const mag=Math.hypot(ax,ay);
 return mag>1e-5?{x:ax,y:ay,mag:Math.min(1,mag),active:true}:{x:0,y:0,mag:0,active:false};
}

// Soft cardinal assist avoids accidental tiny drift without creating a hard notch on diagonals.
function softAxisGate(v,other,previous,ratio=.085){
 const a=Math.abs(v),b=Math.abs(other);
 // Even a small secondary axis becomes a digital direction in the
 // host. Suppress cross-axis noise during partial climbs and descents.
 if(b===0)return v;
 const edge=b*ratio;
 // The host treats any signed value as a steering command. Require
 // a deliberate crossing to engage, then keep fine trim until release.
 if(a<=edge*(previous*v>0?.55:1))return 0;
 if(a>=edge)return v;
 const t=(a-edge*.55)/(edge*.45);
 return v*t*t*(3-2*t);
}

const buttons=[[10,ACTIONS.HOVER],[7,ACTIONS.FIRE],[5,ACTIONS.DASH],[4,"call-block"],[2,ACTIONS.GAS],[6,ACTIONS.WIND],[0,"guardian-fire"],[1,"guardian-shield"],[3,"guardian-flight"],[12,ACTIONS.UP],[13,ACTIONS.DOWN],[14,ACTIONS.LEFT],[15,ACTIONS.RIGHT]];
export function createGamepadInput(input,{onMenu=()=>{},onPress=()=>{},onRelease=()=>{},onAim=()=>{},onCancel=()=>{}}={}){
 const stick={x:0,y:0};
 let menuId=null,menuDown=true;
 let id=null,held=new Set(),armed=false;
 const source='gamepad:standard';
 function clear(){stick.x=stick.y=0;for(const action of held)input.release(action,source);if(held.size||id!==null)onCancel();held.clear();id=null;armed=false;}
 function poll(pads,enabled=true,menuEnabled=enabled){
  const pad=Array.from(pads??[]).find(p=>p?.connected&&p.mapping==='standard');
  const device=pad?pad.index+":"+pad.id:null;
  const down=!!pad?.buttons?.[9]?.pressed;
  const menu=menuEnabled&&device&&device===menuId&&down&&!menuDown;
  menuId=menuEnabled?device:null;menuDown=down;
  if(menu){clear();onMenu();return true;}
  if(!enabled||!pad){clear();return false;}
  const nextId=`${pad.index}:${pad.id}`;
  if(id!==nextId){clear();id=nextId;}
  const [lx,ly]=shapeAnalogStick(pad.axes?.[0],pad.axes?.[1],{inner:.15,outer:.95,curve:1.28});
  const aim=shapeAimVector(pad.axes?.[2],pad.axes?.[3],{inner:.13,outer:.95,curve:1.65});
  const aiming=aim.active&&aim.mag>.012;
  const x=pad.buttons?.[14]?.pressed||pad.buttons?.[15]?.pressed?0:softAxisGate(lx,ly,stick.x);
  const y=pad.buttons?.[12]?.pressed||pad.buttons?.[13]?.pressed?0:softAxisGate(ly,lx,-stick.y);
  const next=new Set();
  if(x<0)next.add(ACTIONS.LEFT);if(x>0)next.add(ACTIONS.RIGHT);
  if(y<0)next.add(ACTIONS.UP);if(y>0)next.add(ACTIONS.DOWN);
  for(const [i,action] of buttons)if(pad.buttons?.[i]?.pressed||pad.buttons?.[i]?.value>((i===6||i===7)?(held.has(action)?.10:.24):.5))next.add(action);
  // Require neutral after connect/resume, preventing held triggers firing on resume.
  if(!armed){armed=next.size===0&&!aiming;return true;}
  stick.x=pad.buttons?.[14]?.pressed||pad.buttons?.[15]?.pressed?0:x;
  stick.y=pad.buttons?.[12]?.pressed||pad.buttons?.[13]?.pressed?0:-y;
  // Sample the aim before trigger edges. A stick returning to center
  // should keep the last intentional vector, not magnify sensor noise.
  if(aiming)onAim(aim.x,aim.y,aim.mag);
  for(const action of held)if(!next.has(action)){input.release(action,source);onRelease(action);}
  for(const action of next)if(!held.has(action)){input.press(action,source);onPress(action);}
  held=next;return true;
 }
 return {poll,clear,stick};
}
