// Explorer-only path following, pedestrian routes and input/camera helpers.
import {clamp,forward,CAR} from './driving.mjs';
export const PASS_OFFSET=2.65;
export function lanePose(track,s,offset=0){
 const p=track.at(s),f=forward(p.yaw);
 return {...p,x:p.x-f.z*offset,z:p.z+f.x*offset};
}
export function straightAhead(track,s,dist=12){
 const a=track.at(s-3),b=track.at(s+dist),c=track.at(s);
 const angle=(u,v)=>Math.abs(Math.atan2(Math.sin(u-v),Math.cos(u-v)));
 return angle(a.yaw,c.yaw)<.04&&angle(b.yaw,c.yaw)<.04;
}
export function stepRacer(a,track,dt,blocked,surface){
 dt=clamp(dt,0,.1);
 const lane=a.lane??0,prev={...a},pass=a.pass??false;
 const targetLane=choosePassLane(a,track,blocked,surface),centerBlocked=targetLane!==0;
 // Lateral movement is rate-limited and continuously sampled, not a teleport.
 const lateralRate=Math.min(1.25,Math.abs(a.speed)*.5);const nextLane=lane+clamp(targetLane-lane,-lateralRate*dt,lateralRate*dt);
 const ahead=track.at(a.s+Math.max(3,a.speed*.8)),now=track.at(a.s),curve=Math.abs(Math.atan2(Math.sin(ahead.yaw-now.yaw),Math.cos(ahead.yaw-now.yaw)));
 const target=Math.min(a.target,curve>.08?Math.sqrt(track.radius*4.5):a.target);
 let speed=a.speed>target?Math.max(target,a.speed-4.8*dt):Math.min(target,a.speed+2.6*dt);
 const look=Math.max(1,speed*speed/10+1.5);
 let danger=false;
 for(let d=.5;d<=look;d+=.5){
  const offset=lane+clamp(targetLane-lane,-1.25*d/Math.max(speed,1),1.25*d/Math.max(speed,1)),q=lanePose(track,a.s+d,offset);
  if(surface(q.x,q.z)!=='road'||blocked(q,prev)){danger=true;break;}
 }
 if(danger)speed=Math.max(0,a.speed-6.5*dt);
 const distance=speed*dt,n=Math.max(1,Math.ceil(Math.max(distance,Math.abs(nextLane-lane))/.12));
 let pose=lanePose(track,a.s,lane),moved=0,offset=lane;
 for(let i=1;i<=n;i++){
  const t=i/n,q=lanePose(track,a.s+distance*t,lane+(nextLane-lane)*t);
  if(surface(q.x,q.z)!=='road'||blocked(q,prev)){speed=0;break;}
  pose=q;moved=distance*t;offset=lane+(nextLane-lane)*t;
 }
 // Offset may remain nonzero near a bend if blocked; the sweeps still enforce clearance.
 return {...a,...pose,s:a.s+moved,speed,lane:offset,pass:Math.abs(targetLane)>0||Math.abs(offset)>.05,distance:a.distance+moved,stalled:moved<.001?(a.stalled||0)+dt:0,passes:(a.passes||0)+Number(Math.abs(lane)>.3&&Math.abs(offset)<=.3&&!centerBlocked)};
}
export function makePedRoutes(parts,ox,oz,blocked,limit=14){
 const routes=[];
 for(const p of parts.filter(p=>/^sidewalk-(west|east)$/.test(p.kind)).sort((a,b)=>Math.abs((a.x0+a.x1)/2+ox)-Math.abs((b.x0+b.x1)/2+ox))){
  const z=(p.z0+p.z1)/2+oz,lo=p.x0+ox+.8,hi=p.x1+ox-.8;
  if(hi-lo<6||p.z1-p.z0<1.2)continue;
  let start=null;
  for(let x=lo;x<=hi+.001;x+=.4){
   const good=!blocked(x,z)&&!blocked(x,z-.32)&&!blocked(x,z+.32);
   if(good&&start===null)start=x;
   if((!good||x+.4>hi)&&start!==null){const end=good?x:x-.4;if(end-start>=6){routes.push({id:'walk-'+routes.length,x0:start,x1:end,z});if(routes.length>=limit)return routes;}start=null;}
  }
 }
 return routes;
}
export function makePed(route,i=0){return {id:'ped-'+i,route,x:route.x0+(route.x1-route.x0)*(.25+(i%3)*.2),z:route.z,dir:i%2?-1:1,phase:0,moving:false,panicked:false};}
export function stepPed(p,dt,blocked,hazards=[]){
 dt=clamp(dt,0,.1);const close=hazards.filter(h=>Math.hypot(p.x-h.x,p.z-h.z)<h.radius+14).sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))[0],panicked=!!close;
 let dir=close?(p.x>=close.x?1:-1):p.dir, speed=panicked?2.35:1.15;
 if(p.x+dir*speed*dt>p.route.x1||p.x+dir*speed*dt<p.route.x0){if(panicked){const edge=dir>0?p.route.x1:p.route.x0;if(Math.abs(edge-p.x)<.001||blocked(edge,p.z))return {...p,moving:false,panicked};return {...p,x:edge,dir,phase:p.phase+Math.abs(edge-p.x)*6,moving:true,panicked,wait:0};}dir=-dir;}
 const x=clamp(p.x+dir*speed*dt,p.route.x0,p.route.x1);
 if(blocked(x,p.z)){const wait=(p.wait||0)+dt,back=p.x-dir*speed*dt;if(!panicked&&wait>1.2&&back>=p.route.x0&&back<=p.route.x1&&!blocked(back,p.z))return {...p,x:back,dir:-dir,phase:p.phase+speed*dt*6,moving:true,panicked,wait:0};return {...p,dir,moving:false,panicked,wait};}
 return {...p,x,dir,phase:p.phase+speed*dt*6,moving:Math.abs(x-p.x)>.0001,panicked,wait:0};
}
export function smoothControl(previous,target,dt,rate=8){const desired=clamp(target,-1,1),value=previous+(desired-previous)*(1-Math.exp(-Math.max(0,dt)*rate));return Math.abs(value-desired)<.012?desired:value;}
// Releasing the gas must invoke coasting, not a decaying positive throttle forever.
export function throttleControl(previous,target,dt,brake=false){return brake||target===0?0:smoothControl(Math.sign(previous)!==Math.sign(target)?0:previous,target,dt,12);}
export function exitHeading(car,walker){return Math.atan2(car.x-walker.x,car.z-walker.z);}
export function contactFeedback(car,previous){if(car.hits<=previous.hits)return null;return {kind:car.scrapes>previous.scrapes?'Scrape':'Collision',strength:Math.min(1,Math.max(.1,(car.impact||0)/18))};}
export function agentVisual(previous,next,dt){const angle=Math.atan2(Math.sin(next.yaw-previous.yaw),Math.cos(next.yaw-previous.yaw));return {braking:next.speed<previous.speed-.05,steer:clamp(-angle/Math.max(dt,.001)*CAR.wheelbase/Math.max(Math.abs(next.speed),1),-.55,.55)};}
export function cameraClip(origin,target,blocked,padding=.55){
 const dx=target.x-origin.x,dz=target.z-origin.z,len=Math.hypot(dx,dz);
 if(len<.001)return {...target};
 for(let i=1,n=Math.ceil(len/.25);i<=n;i++){const d=len*i/n;if(blocked(origin.x+dx*d/len,origin.z+dz*d/len)){const t=Math.max(0,d-padding)/len;return {x:origin.x+dx*t,z:origin.z+dz*t};}}
 return {...target};
}
export function retryDelay(failures){return Math.min(8000,1000*2**Math.min(3,Math.max(0,failures)));}
export function observerEstimate(payload,sent,received){const rtt=Math.max(0,received-sent);return {...payload,elapsed:payload.elapsed+Math.min(.5,rtt/2000)};}

// Preserve same generation/document while permitting immediate re-poll after reconnect.
export function observerRetryDue(now,last,failures,pending){return !pending&&now-last>=retryDelay(failures);}

// Input ownership is per pointer, not per button. Losing one finger must not
// cancel a second held finger or leave a visually stuck button.
export function setPointerKey(map,id,key){if(key===null)map.delete(id);else map.set(id,key);return map;}
export function heldKeys(map){return new Set(map.values());}
export function inputAxes(keyboard,pointers){const active=new Set([...keyboard,...pointers.values()]);const any=(...keys)=>keys.some(k=>active.has(k));return {throttle:Number(any('KeyW','ArrowUp'))-Number(any('KeyS','ArrowDown')),steer:Number(any('KeyD','ArrowRight'))-Number(any('KeyA','ArrowLeft')),brake:any('Space'),fast:any('ShiftLeft','ShiftRight')};}
// Progress is gated by ordered checkpoints: position only breaks ties within
// the same leg. A shortcut cannot advance an unearned gate or lap.
export function legProgress(r,pose){
 if(!pose||!r?.gates?.length||r.finished)return 0;
 const b=r.gates[r.index],a=r.gates[(r.index+r.gates.length-1)%r.gates.length];
 if(!a||!b)return 0;const dx=b.x-a.x,dz=b.z-a.z;
 return clamp(((pose.x-a.x)*dx+(pose.z-a.z)*dz)/(dx*dx+dz*dz||1),0,.999);
}
export function competitiveRank(player,pose,opponents,poses){
 const progress=(r,p)=>(r.lap-1)*r.gates.length+r.index+legProgress(r,p);
 return 1+opponents.filter((r,i)=>r.finished?(player.finished?r.elapsed<player.elapsed:true):!player.finished&&progress(r,poses[i])>progress(player,pose)+1e-7).length;
}
// Soft local warning, never authoritative damage or teleport. Moving away
// from an occupied emergency/hazard envelope is allowed by the shared layer.
export function nearbyHazard(p,hazards,responders){
 let best=null;
 for(const h of hazards){const distance=Math.max(0,Math.hypot(p.x-h.x,p.z-h.z)-h.radius);if(distance<18&&(!best||distance<best.distance))best={label:'Debris ahead',distance};}
 for(const v of responders){const distance=Math.max(0,Math.hypot(p.x-v.x,p.z-v.z)-2.3);if(distance<16&&(!best||distance<best.distance))best={label:'Emergency vehicle nearby',distance};}
 return best;
}
export function observerFreshness(session,now){if(!session)return 'connecting';return now-session.received>2500?'stale':'connected';}

// Collision envelope-aware pedestrian yielding: account for vehicle nose/tail.
export function vehicleClearance(p,v){const f=forward(v.yaw||0),along=clamp((p.x-v.x)*f.x+(p.z-v.z)*f.z,-CAR.axle,CAR.axle);return Math.hypot(p.x-v.x-f.x*along,p.z-v.z-f.z*along)-CAR.radius;}
// A responder may move into a waiting walker's envelope between snapshots.
// Never move farther inside, but permit a clear escape instead of trapping them.
export function pedestrianVehicleBlocked(from,to,vehicles,margin=.65){return vehicles.some(v=>{const before=vehicleClearance(from,v),after=vehicleClearance(to,v);return after<margin&&(before>=margin||after<before-1e-6);});}

// Exit candidates are tested against the oriented vehicle envelope rather
// than a center-distance sphere, which rejected both lateral door positions.
export function exitPositions(car){
 const f=forward(car.yaw),right={x:-f.z,z:f.x};
 return [{x:car.x+right.x*2.3,z:car.z+right.z*2.3},{x:car.x-right.x*2.3,z:car.z-right.z*2.3},{x:car.x-f.x*3.2,z:car.z-f.z*3.2},{x:car.x+f.x*3.2,z:car.z+f.z*3.2}];
}
export function canExitVehicle(p,vehicles,blocked,bounds){
 return p.x>=bounds[0]+.32&&p.x<=bounds[1]-.32&&p.z>=bounds[2]+.32&&p.z<=bounds[3]-.32&&!blocked(p.x,p.z)&&vehicles.every(v=>vehicleClearance(p,v)>=.42);
}
// Racing rank projection must not give a pre-start racer the next-lap score.
// Use distance along the actual stadium course when available, bounded to
// the currently earned gate leg. Preserve the existing gate-order authority.
export function gateLegProgress(r,pose,track){
 if(!track||!Number.isFinite(track.length)||!r?.gates?.length||!pose||r.finished)return legProgress(r,pose);
 const gate=r.gates[r.index],prev=r.index?r.gates[r.index-1].s:0;
 if(!Number.isFinite(gate?.s)||!Number.isFinite(prev)||gate.s<=prev)return legProgress(r,pose);
 const span=gate.s-prev,steps=Math.max(2,Math.ceil(span/2));let best=Infinity,t=0;
 for(let i=0;i<=steps;i++){const u=i/steps,q=track.at(prev+span*u),dist=(q.x-pose.x)**2+(q.z-pose.z)**2;if(dist<best){best=dist;t=u;}}
 // Off-course positions must not leap forward to an unrelated leg endpoint.
 return best>36?0:Math.min(.999,t);
}
export function trackRank(player,pose,opponents,poses,track){
 const progress=(r,p)=>(r.lap-1)*r.gates.length+r.index+gateLegProgress(r,p,track);
 return 1+opponents.filter((r,i)=>r.finished?(player.finished?r.elapsed<player.elapsed:true):!player.finished&&progress(r,poses[i])>progress(player,pose)+1e-7).length;
}

// Dynamic circle contacts permit escape from an already overlapping actor,
// but forbid further penetration. Evaluated per actual swept substep.
export function circleEntryBlocked(from,to,actors,margin=.65){
 return actors.some(a=>{const old=Math.hypot(from.x-a.x,from.z-a.z),next=Math.hypot(to.x-a.x,to.z-a.z),gap=margin+(a.radius||0);return next<gap&&(old>=gap||next<old-1e-6);});
}

// Engine-neutral local camera and hazard clearance helpers. No authoritative state.
export function cockpitPose(car,eye,look=0,tilt=0){const f=forward(car.yaw),g=forward(car.yaw+look);return {x:car.x+f.x*.55-f.z*.32,y:car.heave+eye+Math.sin(car.pitch||0)*.55-Math.sin(car.roll||0)*.32,z:car.z+f.z*.55+f.x*.32,gazeX:g.x,gazeZ:g.z,slope:Math.tan(tilt)+Math.sin(car.pitch||0)*.45};}
export function chasePosition(car,look,blocked){const f=forward(car.yaw+look),distance=6.8+Math.min(3,Math.abs(car.speed)*.12);return cameraClip(car,{x:car.x-f.x*distance,z:car.z-f.z*distance},blocked);}
export function hazardEscapeBlocked(from,to,hazards,margin=.32){return circleEntryBlocked(from,to,hazards,margin);}

// Local-only right-of-way policy. Responders are existing synthetic snapshots.
export function emergencyYield(p,responders){const f=forward(p.yaw);return responders.some(v=>{const g=forward(v.yaw),dx=p.x-v.x,dz=p.z-v.z,along=dx*g.x+dz*g.z,lateral=Math.abs(dx*g.z-dz*g.x);return along>0&&along<28&&lateral<4.2&&f.x*g.x+f.z*g.z>.5;});}
export function pedestrianAlert(p,responders){return responders.some(v=>vehicleClearance(p,v)<2.4);}
export function localVehicleTarget(agent,responders,hazards){const warning=nearbyHazard(agent,hazards,[]);const cap=warning?Math.max(2,Math.min(agent.target,warning.distance*.65)):agent.target;return emergencyYield(agent,responders)?0:cap;}
export function stepCivilian(a,track,dt,blocked,responders,hazards,step){const target=localVehicleTarget(a,responders,hazards);const n=step({...a,target},track,dt,blocked);return {...n,target:a.target,yielding:target===0&&a.target>0};}
export function stepStreetPedestrian(p,dt,blocked,hazards,responders){const n=stepPed(p,dt,blocked,hazards);if(!n.panicked&&pedestrianAlert(p,responders))return {...p,moving:false,yielding:true};return {...n,yielding:false};}
export function choosePassLane(a,track,blocked,surface){const look=Math.max(12,a.speed*a.speed/9+2),centerBlocked=Array.from({length:Math.ceil(look)},(_,i)=>i+1).some(d=>blocked(lanePose(track,a.s+d),a));const clearLane=o=>{for(let d=0;d<=look;d+=.5){const q=lanePose(track,a.s+d,o);if(surface(q.x,q.z)!=='road'||blocked(q,a))return false;}return true;};if(!straightAhead(track,a.s,Math.max(18,a.speed*2.5)))return 0;if(!centerBlocked&&clearLane(0))return 0;const preferred=(a.lane||0)<-.1?-PASS_OFFSET:PASS_OFFSET;for(const o of [preferred,-preferred])if(clearLane(o))return o;return 0;}

// Spread the visible crowd across the existing admitted sidewalks before adding density.
export function distributePedRoutes(routes,limit=14,sectorWidth=100){
 const bins=new Map();for(const r of routes){const k=Math.floor((r.x0+r.x1)/2/sectorWidth);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(r);}
 const ordered=[...bins.entries()].sort((a,b)=>a[0]-b[0]).map(([,v])=>v);const out=[];
 for(let i=0;out.length<limit&&ordered.some(v=>v[i]);i++)for(const v of ordered){if(v[i]&&out.length<limit)out.push(v[i]);}
 return out;
}
