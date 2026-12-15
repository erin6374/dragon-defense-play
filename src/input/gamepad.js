import {ACTIONS} from './actions.js';
export const GAMEPAD_MAPPING='Xbox (experimental): LS flight · RS aim · RT fire · RB burst · X gas · LT hold/release Gale';
const dead=(v=0)=>Math.abs(v)<=.22?0:Math.sign(v)*(Math.abs(v)-.22)/.78;
const buttons=[[7,ACTIONS.FIRE],[5,ACTIONS.DASH],[2,ACTIONS.GAS],[6,ACTIONS.WIND]];
export function createGamepadInput(input,{onPress=()=>{},onRelease=()=>{},onAim=()=>{},onCancel=()=>{}}={}){
 let id=null,held=new Set(),armed=false;
 const source='gamepad:standard';
 function clear(){for(const action of held)input.release(action,source);if(held.size||id!==null)onCancel();held.clear();id=null;armed=false;}
 function poll(pads,enabled=true){
  const pad=Array.from(pads??[]).find(p=>p?.connected&&p.mapping==='standard');
  if(!enabled||!pad){clear();return false;}
  const nextId=`${pad.index}:${pad.id}`;
  if(id!==nextId){clear();id=nextId;}
  const [x,y,ax,ay]=[0,1,2,3].map(i=>dead(pad.axes?.[i]));
  const next=new Set();
  if(x<0)next.add(ACTIONS.LEFT);if(x>0)next.add(ACTIONS.RIGHT);
  if(y<0)next.add(ACTIONS.UP);if(y>0)next.add(ACTIONS.DOWN);
  for(const [i,action] of buttons)if(pad.buttons?.[i]?.pressed||pad.buttons?.[i]?.value>.5)next.add(action);
  // Require neutral after connect/resume, preventing held triggers firing on resume.
  if(!armed){armed=next.size===0&&!ax&&!ay;return true;}
  if(ax||ay)onAim(ax,ay);
  for(const action of held)if(!next.has(action)){input.release(action,source);onRelease(action);}
  for(const action of next)if(!held.has(action)){input.press(action,source);onPress(action);}
  held=next;return true;
 }
 return {poll,clear};
}
