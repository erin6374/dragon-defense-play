// Explorer-only fixed-step arcade vehicle. Metres, seconds, radians. +X model nose.
export const CAR=Object.freeze({length:4.4,width:1.9,wheelbase:2.65,radius:1.02,axle:1.25,maxSpeed:25,maxReverse:7});
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const forward=yaw=>({x:Math.cos(yaw),z:-Math.sin(yaw)});
export const makeCar=(x,z,yaw=0)=>({x,z,yaw,speed:0,steer:0,heave:0,heaveV:0,roll:0,pitch:0,hits:0,contact:false,contactX:x,contactZ:z,damage:0,impact:0,slip:0,scrapes:0});
export function capsuleSamples(p){const f=forward(p.yaw);return [-CAR.axle,-CAR.axle/2,0,CAR.axle/2,CAR.axle].map(d=>({x:p.x+d*f.x,z:p.z+d*f.z}));}
export function carBlocked(p,solid,bounds,others=[]){
 const samples=capsuleSamples(p);
 for(const s of samples){if(s.x-CAR.radius<bounds[0]||s.x+CAR.radius>bounds[1]||s.z-CAR.radius<bounds[2]||s.z+CAR.radius>bounds[3]||solid(s.x,s.z))return true;}
 return others.some(o=>capsuleSamples(o).some(t=>samples.some(s=>Math.hypot(s.x-t.x,s.z-t.z)<2*CAR.radius)));
}
export function stepCar(s,input,dt,world){
 dt=clamp(dt,0,.05);
 const throttle=clamp(input.throttle||0,-1,1),turn=clamp(input.turn||0,-1,1),brake=!!input.brake;
 const profile=world.profile||{},f=forward(s.yaw),surface=world.surface(s.x,s.z),grip=(surface==='road'?1:surface==='curb'?.60:.53)*(profile.grip??1),health=1-clamp(s.damage||0,0,1)*.55;
 let speed=s.speed,acc=0;
 if(brake)acc=-Math.sign(speed)*(profile.brake??11)*Math.min(1,grip+.2);
 else if(throttle>0)acc=speed<-.15?8*throttle:(profile.accel??5.3)*throttle*health*Math.min(1,grip+.2);
 else if(throttle<0)acc=speed>.15?8*throttle:3.5*throttle;
 else acc=-Math.sign(speed)*(1.1+.055*speed*speed);
 let nextSpeed=clamp(speed+acc*dt,-CAR.maxReverse,(profile.maxSpeed??CAR.maxSpeed)*health);
 if((brake||!throttle)&&Math.sign(nextSpeed)!==Math.sign(speed))nextSpeed=0;
 if(surface!=='road')nextSpeed=clamp(nextSpeed,-5,13);
 const targetSteer=turn*.66/(1+Math.abs(nextSpeed)*.065);
 const steer=s.steer+(targetSteer-s.steer)*(1-Math.exp(-dt*(Math.abs(turn)>.01?9:13)));
 // Bound lateral acceleration at speed; low-speed turning radius remains responsive.
 const rawYaw=-Math.tan(steer)*nextSpeed/CAR.wheelbase*grip, maxYaw=8.5*grip/Math.max(.5,Math.abs(nextSpeed));
 const deltaYaw=clamp(rawYaw,-maxYaw,maxYaw)*dt;
 // Mild speed-sensitive sideslip; bounded and swept with chassis movement.
 const slipTarget=clamp((rawYaw-clamp(rawYaw,-maxYaw,maxYaw))*nextSpeed*.17,-1.6,1.6),slip=brake&&Math.abs(nextSpeed)<.05?0:(s.slip||0)+(slipTarget-(s.slip||0))*(1-Math.exp(-dt*6));
 let x=s.x,z=s.z,yaw=s.yaw,hit=false,impact=0,scrape=false;
 const steps=Math.max(1,Math.ceil(Math.max(Math.hypot(nextSpeed,slip)*dt/.17,Math.abs(deltaYaw)/.035)));
 for(let i=0;i<steps;i++){
  const a=yaw+deltaYaw/steps,v=forward((a+yaw)/2);
  const q={x:x+(v.x*nextSpeed-v.z*slip)*dt/steps,z:z+(v.z*nextSpeed+v.x*slip)*dt/steps,yaw:a};
  const grade=world.floor(q.x,q.z)-world.floor(x,z);
  if(world.blocked(q,{x,z,yaw})||grade>.34||grade<-.46){
   hit=true;impact=Math.abs(nextSpeed);
   // Glancing contacts can retain tangential motion along a clear axis, never through the obstacle.
   // Grade barriers still stop, as do head-on collisions. Keep the current yaw for the scrape.
   const dx=q.x-x,dz=q.z-z,candidates=[{x:q.x,z,yaw},{x,z:q.z,yaw}].sort((u,w)=>Math.hypot(w.x-x,w.z-z)-Math.hypot(u.x-x,u.z-z));
   const slide=grade<=.34&&grade>=-.46&&Math.abs(nextSpeed)>2&&Math.min(Math.abs(dx),Math.abs(dz))>1e-5&&candidates.find(c=>Math.hypot(c.x-x,c.z-z)>=Math.hypot(dx,dz)*.80&&!world.blocked(c,{x,z,yaw})&&Math.abs(world.floor(c.x,c.z)-world.floor(x,z))<=.34);
   if(slide){x=slide.x;z=slide.z;nextSpeed*=.68;scrape=true;impact*=.35;}else nextSpeed=0;
   break;
  }
  // curb contact slows forward motion; suspension follows the sampled grade.
  if(grade>.085&&Math.abs(nextSpeed)>3)nextSpeed*=.72;
  x=q.x;z=q.z;yaw=a;
 }
 const ahead=forward(yaw),right={x:-ahead.z,z:ahead.x};
 const front=world.floor(x+ahead.x*1.2,z+ahead.z*1.2),rear=world.floor(x-ahead.x*1.2,z-ahead.z*1.2);
 const left=world.floor(x-right.x*.8,z-right.z*.8),r=world.floor(x+right.x*.8,z+right.z*.8);
 const target=(front+rear+left+r)/4,vy=(s.heaveV+(target-s.heave)*45*dt)*Math.exp(-9*dt);
 const held=s.contact&&Math.hypot(x-s.contactX,z-s.contactZ)<.5&&!( !hit && Math.abs(nextSpeed)>.15 && Math.sign(nextSpeed)===-(s.contactDirection||1)),damage=clamp((s.damage||0)+(hit&&!held?Math.max(0,impact-1.5)*.018:0),0,1),blend=1-Math.exp(-dt*10);
 return {...s,x,z,yaw,speed:nextSpeed,steer,heave:s.heave+vy*dt,heaveV:vy,pitch:s.pitch+(clamp(Math.atan2(front-rear,2.4)+acc*.005,-.15,.15)-s.pitch)*blend,roll:s.roll+(clamp(Math.atan2(r-left,1.6)-steer*nextSpeed*.004,-.16,.16)-s.roll)*blend,damage,slip:hit?slip*.25:slip,scrapes:(s.scrapes||0)+Number(scrape&&!held),impact:Math.max(impact,(s.impact||0)*Math.exp(-dt*5)),hits:s.hits+Number(hit&&!held),contact:hit||held,contactDirection:hit&&!held?Math.sign(speed||throttle):s.contactDirection,contactX:hit&&!held?x:s.contactX,contactZ:hit&&!held?z:s.contactZ};
}
export function recoverCar(points,blocked,floor){for(const p of points){if(!blocked(p)){const c=makeCar(p.x,p.z,p.yaw);c.heave=floor(c.x,c.z);return c;}}return null;}
export function makeRace(gates){return {gates,index:0,active:false,finished:false,elapsed:0,best:null};}
export function startRace(r,now){return {...r,index:0,active:true,finished:false,started:now,elapsed:0};}
export function cancelRace(r){return {...r,index:0,active:false,finished:false,elapsed:0};}
export function updateRace(r,car,now){if(!r.active)return r;let index=r.index;const gate=r.gates[index];if(gate&&Math.hypot(car.x-gate.x,car.z-gate.z)<=gate.radius)index++;const elapsed=Math.max(0,(now-r.started)/1000);if(index===r.gates.length)return {...r,index,active:false,finished:true,elapsed,best:r.best===null?elapsed:Math.min(r.best,elapsed)};return {...r,index,elapsed};}
