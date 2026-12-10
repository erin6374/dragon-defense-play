// Isolated LSE simulation. No authoritative Dragon Defense imports or writes.
import {CAR,clamp,forward,carBlocked} from './driving.mjs';
export const VEHICLES=Object.freeze({
 sedan:{label:'Sedan',style:'sedan',color:0x206cb4,maxSpeed:25,accel:5.3,brake:11,grip:1,eye:1.28},
 wagon:{label:'Sport wagon',style:'wagon',color:0x9e3439,maxSpeed:28,accel:6.1,brake:11.5,grip:1.07,eye:1.28},
 crossover:{label:'Crossover',style:'crossover',color:0x55795b,maxSpeed:22,accel:4.6,brake:10,grip:1.12,eye:1.53}
});
export const COURSE_ID='broad-stadium-v2';
export function stadium(half=100,low=11.5,high=22,center=0,id=COURSE_ID){
 const r=(high-low)/2,mid=(high+low)/2,arc=Math.PI*r,straight=half*2,length=straight*2+arc*2;
 // s=0 is the start line at x=0 on the increasing-X lane.
 function atRaw(s){
  let d=((s+half)%length+length)%length;
  if(d<straight)return {x:-half+d,z:low,yaw:0};
  d-=straight;if(d<arc){const a=d/r;return {x:half+r*Math.sin(a),z:mid-r*Math.cos(a),yaw:-a};}
  d-=arc;if(d<straight)return {x:half-d,z:high,yaw:Math.PI};
  d-=straight;const a=d/r;return {x:-half-r*Math.sin(a),z:mid+r*Math.cos(a),yaw:Math.PI-a};
 }
 function at(s){const p=atRaw(s);return {...p,x:p.x+center};}
 const gates=[{s:half,name:'South approach'},{s:half+arc/2,name:'South turn'},{s:half+arc+straight,name:'North approach'},{s:half+arc+straight+arc/2,name:'North turn'},{s:length,name:'Finish'}].map(g=>({...at(g.s),s:g.s,name:g.name,radius:3.2}));
 return {id,length,at,gates,radius:r,half,center};
}
export function validateTrack(track,blocked,surface,spacing=.5){
 const n=Math.ceil(track.length/spacing),failures=[];
 for(let i=0;i<n;i++){const q=track.at(i*track.length/n);if(blocked(q)||surface(q.x,q.z)!=='road')failures.push({i,...q});}
 return {ok:!failures.length,samples:n,failures};
}
export function agent(id,track,s,speed,vehicle='sedan'){return {id,s,speed:0,target:speed,vehicle,...track.at(s),distance:0,stalled:0};}
export function updateAgent(a,track,dt,blocked){
 dt=clamp(dt,0,.1);const ahead=track.at(a.s+Math.max(2,a.speed*.75)),now=track.at(a.s),angle=Math.abs(Math.atan2(Math.sin(ahead.yaw-now.yaw),Math.cos(ahead.yaw-now.yaw))),target=Math.min(a.target,angle>.09?Math.sqrt(track.radius*4.5):a.target);
 let speed=a.speed>target?Math.max(target,a.speed-4.8*dt):Math.min(target,a.speed+2.4*dt),distance=speed*dt;
 // Look ahead by stopping distance to yield; never teleport or traverse a blocked envelope.
 const look=Math.max(2,speed*speed/9+2);let clearance=Infinity;
 for(let d=.5;d<=look;d+=.5){if(blocked(track.at(a.s+d))){clearance=d;break;}}
 if(Number.isFinite(clearance))speed=Math.min(speed,Math.sqrt(9*Math.max(0,clearance-1.5)),Math.max(0,a.speed-3*dt));
 distance=speed*dt;const n=Math.max(1,Math.ceil(distance/.20));let moved=0,pose=track.at(a.s);
 for(let i=1;i<=n;i++){const q=track.at(a.s+distance*i/n);if(blocked(q)){speed=0;break;}pose=q;moved=distance*i/n;}
 return {...a,...pose,s:a.s+moved,distance:a.distance+moved,speed,stalled:moved<.001?a.stalled+dt:0};
}
export function makeContest(gates,laps=2){return {gates,laps,index:0,lap:1,active:false,finished:false,elapsed:0,best:null,lapTimes:[],lapStart:0};}
export function startContest(r,now){return {...r,index:0,lap:1,active:true,finished:false,started:now,elapsed:0,lapStart:0,lapTimes:[],previous:null};}
export function cancelContest(r){return {...r,index:0,lap:1,active:false,finished:false,elapsed:0,lapTimes:[],previous:null};}
export function advanceContest(r,pose,now){
 if(!r.active)return r;
 const elapsed=Math.max(0,(now-r.started)/1000),gate=r.gates[r.index],previous=r.previous||pose;
 const dx=pose.x-previous.x,dz=pose.z-previous.z,travel=Math.hypot(dx,dz),f=forward(gate.yaw);
 const from=(previous.x-gate.x)*f.x+(previous.z-gate.z)*f.z,to=(pose.x-gate.x)*f.x+(pose.z-gate.z)*f.z;
 const t=from<0&&to>=0? -from/(to-from):0;
 const lateral=Math.hypot(previous.x+dx*t-gate.x,previous.z+dz*t-gate.z);
 // Require the forward swept segment to cross the gate plane inside its width.
 const reached=travel>.00001&&travel<8&&from<0&&to>=0&&lateral<=gate.radius;
 if(!reached)return {...r,elapsed,previous:{x:pose.x,z:pose.z}};
 const next={...r,elapsed,previous:{x:pose.x,z:pose.z},index:r.index+1};
 if(next.index<r.gates.length)return next;
 next.lapTimes=[...r.lapTimes,elapsed-r.lapStart];next.lapStart=elapsed;
 if(r.lap>=r.laps)return {...next,active:false,finished:true,best:r.best===null?elapsed:Math.min(r.best,elapsed)};
 return {...next,index:0,lap:r.lap+1};
}
export function raceRank(player,opponents){
 const score=r=>r.finished?Infinity:(r.lap-1)*r.gates.length+r.index;
 return 1+opponents.filter(r=>r.finished?(player.finished?r.elapsed<player.elapsed:true):!player.finished&&score(r)>score(player)).length;
}
export const EVENT_SCHEMA='lse.events/1';
export const MAP_ID='7c742f75d38bd4e02a4f4f5c021d7d877302f637:8c101b70:cb6bfe4e';
export function validateEvents(doc,map=MAP_ID){
 if(doc?.schema!==EVENT_SCHEMA||doc.map!==map||!Array.isArray(doc.events)||doc.events.length>128)throw Error('event schema/map mismatch');
 const ids=new Set();let prior=-1;
 for(const e of doc.events){if(typeof e.id!=='string'||!e.id||ids.has(e.id)||e.type!=='impact'||![e.at,e.x,e.z,e.radius,e.duration].every(Number.isFinite)||e.at<prior||e.at<0||e.at>600||e.radius<.5||e.radius>4||e.duration<1||e.duration>45)throw Error('invalid event');ids.add(e.id);prior=e.at;}
 return doc.events.map(e=>({...e}));
}
export function makePlayback(doc){return {events:validateEvents(doc),clock:0,next:0,hazards:[],skipped:0};}
export function playbackStep(s,dt,admit){
 const clock=s.clock+clamp(dt,0,.1),hazards=s.hazards.filter(e=>e.until>clock);let next=s.next,skipped=s.skipped;
 while(next<s.events.length&&s.events[next].at<=clock){const e=s.events[next++];if(admit(e))hazards.push({...e,until:clock+e.duration});else skipped++;}
 return {...s,clock,next,hazards,skipped};
}
export function hazardBlocked(p,hazards){const f=forward(p.yaw);return hazards.some(h=>[-CAR.axle,0,CAR.axle].some(d=>Math.hypot(p.x+f.x*d-h.x,p.z+f.z*d-h.z)<h.radius+CAR.radius));}
export const SYNTHETIC=Object.freeze({schema:EVENT_SCHEMA,map:MAP_ID,events:[{id:'demo-impact-1',type:'impact',at:4,x:42,z:11.5,radius:1.8,duration:12},{id:'demo-impact-2',type:'impact',at:12,x:-35,z:22,radius:2.2,duration:15},{id:'demo-impact-3',type:'impact',at:23,x:75,z:22,radius:1.5,duration:10}]});

export const CIRCUITS=Object.freeze([
 {name:'Broad Classic',track:stadium()},
 {name:'Tech Freire Sprint',track:stadium(55,11.5,22,-15,'broad-sprint')},
 {name:'North Broad Endurance',track:stadium(145,11.5,22,-10,'broad-endurance')}
]);
export const DIFFICULTY=Object.freeze({easy:[6.5,7.5],normal:[8,9.3],hard:[11,12.5]});
export function contestKey(track,vehicle,laps,kind,difficulty,weather){return [track,vehicle,laps,kind,kind==='solo'?'solo':difficulty,weather].join(':');}
export function countdownAt(now,start){return now<start?Math.max(1,Math.ceil(start-now)):0;}
export function loadBests(raw){try{const parsed=JSON.parse(raw||'{}');return new Map(Object.entries(parsed).filter(([k,v])=>k.length<160&&Number.isFinite(v)&&v>0&&v<36000));}catch{return new Map();}}
export function saveBest(map,key,time){if(!Number.isFinite(time)||time<=0||time>=36000)return false;const previous=map.get(key);if(previous!==undefined&&time>=previous)return false;map.set(key,time);return true;}
export function weatherGrip(weather){return weather==='wet'?.72:1;}

// Derive local traffic loops from the existing road surface and collision query.
// Candidate coordinates are not surveyed routes; every loop must pass admission.
export function corridorTrafficRoutes(bounds,blocked,surface){
 const routes=[],held=[];
 for(let center=Math.ceil((bounds[0]+65)/110)*110;center<=bounds[1]-65;center+=110){
  const track=stadium(50,11.5,22,center,'civil-sector-'+center);
  const evidence=validateTrack(track,blocked,surface);
  if(evidence.ok)routes.push(track);else held.push({id:track.id,samples:evidence.samples,failures:evidence.failures.length});
 }
 return {routes,held};
}
export function seedCorridorTraffic(routes,blocked,limit=12){
 const result=[];
 for(let round=0;round<2;round++)for(const track of routes){
  if(result.length>=limit)return result;
  const i=result.length,s=track.length*(round===0?.18:.68),a={...agent(track.id+'-'+round,track,s,7+(i%4)*.7,['sedan','wagon','crossover'][i%3]),routeId:track.id};
  if(!blocked(a,result))result.push(a);
 }
 return result;
}
