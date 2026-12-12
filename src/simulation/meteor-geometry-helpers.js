import {crossEntryHeight} from './meteor-storm-plan.js';
import {encounterFragmentPlan} from './meteor-encounters.js';
// Pure geometry only. Host owns scheduling, collision resolution and IDs.
const finite=(...v)=>v.every(Number.isFinite);
const vec=v=>v&&finite(v.x,v.y,v.z);
const requireValue=(ok,msg)=>{if(!ok)throw new RangeError(msg);};
export function upperLaunch({worldTop,target,speed,offsetX=0,offsetZ=0}){
 requireValue(vec(target)&&finite(worldTop,speed,offsetX,offsetZ)&&worldTop>target.y&&speed>0,'invalid launch');
 const position={x:target.x+offsetX,y:worldTop,z:target.z+offsetZ};
 const t=(worldTop-target.y)/speed;
 return {position,velocity:{x:-offsetX/t,y:-speed,z:-offsetZ/t}};
}
export function fragmentTransforms(parent,event){
 requireValue(parent&&vec(parent.position)&&vec(parent.velocity)&&finite(parent.size)&&parent.size>0&&typeof parent.id==='string'&&parent.id&&typeof parent.runId==='string'&&parent.runId,'invalid parent');
 requireValue(event&&event.runId===parent.runId&&event.parentId===parent.id&&typeof event.id==='string'&&event.id&&['intercept','laser','roof','facade'].includes(event.kind)&&vec(event.position),'invalid breakup event');
 const plan=encounterFragmentPlan({encounterStage:parent.stage,vel:parent.velocity,encounterEasy:parent.easy});
 if(!plan)return [];
 return plan.spread.map((side,index)=>({id:JSON.stringify([parent.runId,parent.id,event.id,index]),runId:parent.runId,parentId:parent.id,rootId:parent.rootId??parent.id,eventId:event.id,stage:plan.stage,size:plan.size,hp:plan.hp,position:{...event.position,x:event.position.x+side*parent.size*.63},velocity:{x:parent.velocity.x*.45+side*2.7,y:-plan.speed,z:parent.velocity.z*.45}}));
}
// Caller supplies canonical swept contact query. No world mutation or RNG.
export function forecastImpact({position,velocity,stage,easy=false,dt=1/60,maxSeconds=120,trace,entry=null,constantFlight=false}){
 requireValue(vec(position)&&vec(velocity)&&finite(dt,maxSeconds)&&dt>0&&maxSeconds>0&&maxSeconds/dt<=100000&&typeof trace==='function'&&['parent','shard','fireball','supply'].includes(stage),'invalid forecast');
 let p={...position},v={...velocity};
 const terminal=stage==='parent'?(easy?12:16):34,gravity=stage==='parent'?1.35:8;
 for(let i=0;i<Math.floor(maxSeconds/dt);i++){
  const transition=crossEntryHeight(p.y,v.y,dt,entry);
  if(transition){v.y=transition.velocity;entry=null;}
  else if(!constantFlight&&v.y>-terminal)v.y=Math.max(-terminal,v.y-gravity*dt);
  const next={x:p.x+v.x*dt,y:transition?.y??p.y+v.y*dt,z:p.z+v.z*dt};
  const hit=trace(p,next);
  if(hit){requireValue(finite(hit.fraction)&&hit.fraction>=0&&hit.fraction<=1&&typeof hit.regionId==='string'&&hit.regionId,'invalid contact');
   const f=hit.fraction;return {regionId:hit.regionId,ownerId:hit.ownerId??null,seconds:(i+f)*dt,position:{x:p.x+(next.x-p.x)*f,y:p.y+(next.y-p.y)*f,z:p.z+(next.z-p.z)*f}};}
  p=next;
 }
 return null;
}
export function travelLead({from,to,horizontalSpeed,verticalSpeed,reactionSeconds=0}){
 requireValue(vec(from)&&vec(to)&&finite(horizontalSpeed,verticalSpeed,reactionSeconds)&&horizontalSpeed>0&&verticalSpeed>0&&reactionSeconds>=0,'invalid travel');
 return Math.hypot(to.x-from.x,to.z-from.z)/horizontalSpeed+Math.abs(to.y-from.y)/verticalSpeed+reactionSeconds;
}
