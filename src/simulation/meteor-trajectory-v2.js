// DD07 v2: deterministic geometry, no scheduler or mutable world state.
import {fragmentTransforms,travelLead} from './meteor-geometry-helpers.js';
const ok=(v,m)=>{if(!v)throw new RangeError(m);};
const finite=(...v)=>v.every(Number.isFinite);
const vec=v=>v&&finite(v.x,v.y,v.z);
const stages=['parent','shard','fireball','supply'];
function budget(dt,maxSeconds){ok(finite(dt,maxSeconds)&&dt>0&&maxSeconds>=dt&&maxSeconds/dt<=100000,'invalid budget');return Math.floor(maxSeconds/dt);}
export function stepMeteor(position,velocity,{stage,easy=false,dt=1/60}={}){
 ok(vec(position)&&vec(velocity)&&stages.includes(stage)&&finite(dt)&&dt>0,'invalid step');
 const terminal=stage==='parent'?(easy?12:16):34,gravity=stage==='parent'?1.35:8;
 const v={...velocity};if(v.y>-terminal)v.y=Math.max(-terminal,v.y-gravity*dt);
 return {velocity:v,position:{x:position.x+v.x*dt,y:position.y+v.y*dt,z:position.z+v.z*dt}};
}
const lerp=(a,b,f)=>({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f});
export function predictTrajectory({position,velocity,stage,easy=false,dt=1/60,maxSeconds=120,trace,velocityAtTick}){
 const n=budget(dt,maxSeconds);ok(vec(position)&&vec(velocity)&&stages.includes(stage)&&typeof trace==='function','invalid prediction');
 let p={...position},v={...velocity};const samples=[{seconds:0,position:p}];
 for(let i=0;i<n;i++){
  if(velocityAtTick){v=velocityAtTick({...v},i,{...p});ok(vec(v),'invalid velocity override');}
  const next=stepMeteor(p,v,{stage,easy,dt});const hit=trace({...p},{...next.position},i);
  if(hit){ok(finite(hit.fraction)&&hit.fraction>=0&&hit.fraction<=1&&typeof hit.regionId==='string'&&hit.regionId,'invalid contact');
   const impact={seconds:(i+hit.fraction)*dt,position:lerp(p,next.position,hit.fraction),regionId:hit.regionId,ownerId:hit.ownerId??null};
   samples.push({seconds:impact.seconds,position:impact.position});return {impact,samples};}
  p=next.position;v=next.velocity;samples.push({seconds:(i+1)*dt,position:p});
 }
 return {impact:null,samples};
}
export function aimedLaunch({worldTop,target,speed,offsetX=0,offsetZ=0,stage='parent',easy=false,dt=1/60,maxSeconds=120,maxHorizontalSpeed=Infinity}){
 ok(vec(target)&&finite(worldTop,speed,offsetX,offsetZ)&&worldTop>target.y&&speed>0&&maxHorizontalSpeed>0,'invalid launch');
 const position={x:target.x+offsetX,y:worldTop,z:target.z+offsetZ};
 const vertical={x:0,y:-speed,z:0};
 const plane=(a,b)=>b.y<=target.y?{fraction:(a.y-target.y)/(a.y-b.y),regionId:'target-plane'}:null;
 const {impact}=predictTrajectory({position,velocity:vertical,stage,easy,dt,maxSeconds,trace:plane});
 if(!impact)return null;
 const velocity={x:-offsetX/impact.seconds,y:-speed,z:-offsetZ/impact.seconds};
 if(Math.hypot(velocity.x,velocity.z)>maxHorizontalSpeed)return null;
 return {position,velocity,seconds:impact.seconds};
}
export function earliestIntercept({prediction,dragon,horizontalSpeed,verticalSpeed,reactionSeconds=0}){
 ok(prediction&&Array.isArray(prediction.samples)&&vec(dragon),'invalid intercept');
 for(const s of prediction.samples){
  if(prediction.impact&&s.seconds>=prediction.impact.seconds)break;
  const lead=travelLead({from:dragon,to:s.position,horizontalSpeed,verticalSpeed,reactionSeconds});
  if(lead<=s.seconds)return {seconds:s.seconds,position:{...s.position},lead,margin:s.seconds-lead};
 }
 return null;
}
// Host supplies verified laser contact, not a timer or a visual-only beam.
export function laserChildren(parent,contact){
 ok(parent&&parent.stage==='parent'&&contact&&contact.kind==='laser'&&contact.authoritative===true&&typeof contact.satelliteId==='string'&&contact.satelliteId&&parent.layer==='foreground','invalid laser contact');
 return fragmentTransforms(parent,contact).map(c=>({...c,layer:'foreground',satelliteId:contact.satelliteId}));
}
// Stateless region selection for existing scheduler entries; no timing or spawning.
export function regionPattern({wave,barrage,slot,regions,schoolId}){
 ok(Number.isInteger(wave)&&wave>=1&&wave<=14&&Number.isInteger(barrage)&&barrage>=0&&Number.isInteger(slot)&&slot>=0&&Array.isArray(regions)&&regions.length>0&&regions.every(r=>typeof r.id==='string'&&r.id&&vec(r.target))&&new Set(regions.map(r=>r.id)).size===regions.length,'invalid pattern');
 const school=regions.find(r=>r.id===schoolId);ok(school,'missing school');
 const others=regions.filter(r=>r.id!==schoolId);
 const selected=wave<=3||!others.length||slot===0?school:others[(wave-4+barrage+slot-1)%others.length];
 return {regionId:selected.id,target:{...selected.target}};
}
