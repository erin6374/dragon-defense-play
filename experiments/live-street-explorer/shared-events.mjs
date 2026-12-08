// Standalone synthetic shared-world timeline. Never reads/writes authoritative gameplay.
import {MAP_ID} from './street-simulation.mjs';
import {CAR,capsuleSamples,clamp} from './driving.mjs';
export const SHARED_SCHEMA='lse.shared/1', SESSION_SCHEMA='lse.observer/1';
const TYPES=new Set(['dragon','impact','damage','emergency']);
const num=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
const point=p=>p&&num(p.x,-460,642)&&num(p.z,-208,127)&&num(p.y,0,100);
export function validateShared(doc){
 if(doc?.schema!==SHARED_SCHEMA||doc.map!==MAP_ID||!num(doc.period,20,600)||!Array.isArray(doc.events)||doc.events.length>96)throw Error('shared event schema/map mismatch');
 const ids=new Set();let prior=-1;
 for(const e of doc.events){
  if(!e||typeof e.id!=='string'||!e.id||e.id.length>64||ids.has(e.id)||!TYPES.has(e.type)||!num(e.at,0,doc.period)||e.at<prior||!num(e.duration,.5,doc.period-e.at))throw Error('invalid shared event');
  if(e.type==='dragon'&&(!point(e.from)||!point(e.to)))throw Error('invalid dragon path');
  if(e.type==='impact'&&(!num(e.x,-460,642)||!num(e.z,-208,127)||!num(e.radius,.5,4)))throw Error('invalid impact');
  if(e.type==='damage'&&(typeof e.buildingId!=='string'||!e.buildingId||!num(e.severity,.05,1)))throw Error('invalid damage overlay');
  if(e.type==='emergency'&&(!num(e.fromX,-460,642)||!num(e.toX,-460,642)||!num(e.z,-208,127)||!['police','ambulance'].includes(e.kind)||Math.abs(e.toX-e.fromX)/e.duration>15))throw Error('invalid emergency path');
  ids.add(e.id);prior=e.at;
 }
 return doc;
}
// Absolute sampling permits reconnect/late join without replaying historical side effects.
export function sampleShared(doc,elapsed){
 const clock=((Math.max(0,elapsed)%doc.period)+doc.period)%doc.period,cycle=Math.floor(Math.max(0,elapsed)/doc.period);
 const hazards=[],meteors=[],dragons=[],damage=[],emergency=[];
 for(const e of doc.events){
  const age=clock-e.at,active=age>=0&&age<e.duration;
  if(e.type==='impact'){
   if(age<0&&age>=-2)meteors.push({...e,remaining:-age,y:Math.max(.5,-age*19),x:e.x+age*5});
   if(active)hazards.push({...e,age,until:e.at+e.duration,shared:true});
  }else if(active&&e.type==='dragon'){
   const t=clamp(age/e.duration,0,1),dx=e.to.x-e.from.x,dz=e.to.z-e.from.z;
   dragons.push({...e,x:e.from.x+dx*t,y:e.from.y+(e.to.y-e.from.y)*t,z:e.from.z+dz*t,yaw:Math.atan2(-dz,dx),age});
  }else if(active&&e.type==='damage')damage.push({...e,age});
  else if(active&&e.type==='emergency'){
   const t=age/e.duration;emergency.push({...e,x:e.fromX+(e.toX-e.fromX)*t,yaw:e.toX>=e.fromX?0:Math.PI,age});
  }
 }
 return {clock,cycle,hazards,meteors,dragons,damage,emergency};
}
// An impact may appear underneath a local car. Permit escape, not entry/deeper penetration.
export function sharedHazardBlocked(p,from,hazards){
 const gap=(q,h)=>Math.min(...capsuleSamples(q).map(s=>Math.hypot(s.x-h.x,s.z-h.z)))-h.radius-CAR.radius;
 return hazards.some(h=>{const g=gap(p,h);if(g>=0)return false;if(!from)return true;const old=gap(from,h);return old>=0||g<old-1e-6;});
}
export function sharedEmergencyBlocked(p,from,responders){
 const gap=(q,e)=>Math.min(...capsuleSamples(q).flatMap(a=>capsuleSamples(e).map(b=>Math.hypot(a.x-b.x,a.z-b.z))))-2*CAR.radius;
 return responders.some(e=>{const g=gap(p,e);if(g>=0)return false;if(!from)return true;const old=gap(from,e);return old>=0||g<old-1e-6;});
}
export function acceptSession(previous,payload,received,estimate=payload?.elapsed){
 if(payload?.schema!==SESSION_SCHEMA||payload.map!==MAP_ID||typeof payload.generation!=='string'||!payload.generation||!num(payload.elapsed,0,1e9)||!Number.isFinite(received)||!Number.isFinite(estimate)||estimate<payload.elapsed||estimate>payload.elapsed+.500001)throw Error('observer protocol mismatch');
 validateShared(payload.document);
 // Compare raw host time, not the latency-adjusted estimate. A lower RTT on
 // the next reply must not make an otherwise valid sample look out of order.
 if(previous&&previous.generation===payload.generation&&(payload.elapsed<=(previous.rawElapsed??previous.elapsed)||received<previous.received))return previous;
 return {generation:payload.generation,rawElapsed:payload.elapsed,elapsed:estimate,received,document:payload.document};
}
export function observerClock(session,now){return session.elapsed+clamp((now-session.received)/1000,0,2.5);}
export const SHARED_DEMO=Object.freeze({schema:SHARED_SCHEMA,map:MAP_ID,period:48,events:[
 {id:'dragon-pass',type:'dragon',at:0,duration:22,from:{x:-150,y:27,z:17},to:{x:170,y:34,z:17}},
 {id:'impact-a',type:'impact',at:4,duration:12,x:42,z:11.5,radius:1.8},
 {id:'fire-a',type:'damage',at:5,duration:24,buildingId:'1007134',severity:.55},
 {id:'police',type:'emergency',at:8,duration:24,kind:'police',fromX:-125,toX:115,z:14.6},
 {id:'impact-b',type:'impact',at:12,duration:15,x:-35,z:22,radius:2.2},
 {id:'ambulance',type:'emergency',at:15,duration:25,kind:'ambulance',fromX:125,toX:-125,z:18.9},
 {id:'impact-c',type:'impact',at:23,duration:10,x:75,z:22,radius:1.5},
 {id:'dragon-return',type:'dragon',at:24,duration:23,from:{x:170,y:34,z:17},to:{x:-150,y:27,z:17}}
]});

// Longer independent host demo. Classic recording stays unchanged for v0.6 compatibility.
export const EXTENDED_DEMO=Object.freeze({schema:SHARED_SCHEMA,map:MAP_ID,period:72,events:[
 ...SHARED_DEMO.events,
 {id:'second-fire',type:'damage',at:32,duration:27,buildingId:'1007133',severity:.72},
 {id:'late-impact',type:'impact',at:40,duration:17,x:42,z:11.5,radius:2.3},
 {id:'late-police',type:'emergency',at:42,duration:22,kind:'police',fromX:-90,toX:125,z:14.6},
 {id:'late-dragon',type:'dragon',at:48,duration:23,from:{x:-150,y:34,z:17},to:{x:170,y:27,z:17}},
 {id:'late-debris',type:'impact',at:54,duration:13,x:-35,z:22,radius:2.4}
].sort((a,b)=>a.at-b.at)});
