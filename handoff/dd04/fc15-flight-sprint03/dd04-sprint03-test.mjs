// Evaluate the actual host flight and trim blocks with a deterministic input tape.
// Usage from package root: node dd04-match.mjs [path-to-unpatched-tree]
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import * as T from './vendor/three/build/three.module.js';
import {writeFileSync} from 'node:fs';
import {atmosphericVertical} from './src/simulation/final-chapter04.js';
import {createInputState,ACTIONS} from './src/input/actions.js';
import {createPauloRig} from './src/dragon/paulo-rig.js';
import {createPauloPoseDriver} from './src/dragon/paulo-pose-driver.js';
import {settleFlight} from './src/dragon/idle-landing.js';
async function run(root,hz,patched){
 const source=readFileSync(resolve(root,'src/game.js'),'utf8');
 function part(start,end){const i=source.indexOf(start),j=source.indexOf(end,i);assert(i>=0&&j>i);return source.slice(i,j);}
 const lib=name=>import(pathToFileURL(resolve(root,'src/dragon/'+name+'.js')));
 const {stepAirFlight}=await lib('paulo-flight'),{createAdvancedFlight}=await lib('advanced-flight');
 const {createCityView,trimThrust,createWingFilter,needsCover}=await lib('fc15-flight');
 const {poseFlight}=await lib('advanced-flight');
 const {createGamepadInput}=await import(pathToFileURL(resolve(root,'src/input/gamepad.js')));
 const fly=Function('THREE','aerobatics','stepAirFlight','trimThrust','settleFlight','dt','move','rise','stickInput','vx','vy','energy','powered','alt',`
  const ccFlight=true,flightProfile='assisted',isBoosting=false,dashDirection=0,guardianActive=()=>true,
  dragon={position:{x:0,y:alt}},elapsed=1,superSpeedUntil=powered?2:0,previousFlightX=vx,priorVertical=vy,beforeY=alt,
  neutral=!move&&!rise,aerobaticEnabled=true,CENTER_CITY_FLIGHT_FLOOR_Y=12.346666666666668,CENTER_CITY_CEILING_Y=680,
  gamepad={stick:stickInput},poweredHover=false,facing=1;
  const launchCue=aerobatics.prepare(dt,{enabled:true,move,rise,facing});
  let dragonVelX=vx,dragonVelY=vy,diveEnergy=energy;
  ${part('const next=stepAirFlight(flightProfile',' if(prevDragonVelY<-13')}
  ${part(' if(neutral&&!\u005b\u0027vault\u0027','const nextFlightX=')}
  return [dragonVelX,dragonVelY,diveEnergy];`);
 const dt=1/hz,floor=12.346666666666668;
 function replay(padMode){
  const input=createInputState(),controller=createGamepadInput(input),pad={connected:true,mapping:'standard',index:0,id:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  controller.poll([pad]);
  const f=createAdvancedFlight(),view=createCityView(floor),rig=createPauloRig(T),driver=createPauloPoseDriver(rig),filter=createWingFilter(),body=new T.Group();
  body.add(rig.root);
  let v=[46,-5,0],alt=72,x=0,prev,prevRate,acc=0,min=alt,maxShift=0,lastY,release,flare=0;
  const tape=[];
  for(let i=0;i<hz*5;i++){
   const t=i*dt,dx=t<1.5?1:t<2?0:t<3?1:t<4?-1:1,dy=t<1.5?-1:t>=2&&t<2.7?1:0;
   if(padMode){
    const len=Math.hypot(dx,dy)||1;
    pad.axes=[dx/len,-dy/len,-1,0];pad.buttons[7].value=1;controller.poll([pad]);
   }else{
    for(const [key,on] of [['KeyA',dx<0],['KeyD',dx>0],['KeyW',dy>0],['KeyS',dy<0],['Space',true]])input[on?'keyDown':'keyUp'](key);
   }
   const move=+input.isDown(ACTIONS.RIGHT)-input.isDown(ACTIONS.LEFT),rise=+input.isDown(ACTIONS.UP)-input.isDown(ACTIONS.DOWN);
   assert.equal(move,dx);assert.equal(rise,dy);assert(input.isDown(ACTIONS.FIRE));
   v=fly(T,f,stepAirFlight,trimThrust,settleFlight,dt,move,rise,controller.stick,...v,false,alt);
   const q=atmosphericVertical(alt,v[1],dt,floor,680);alt=q.y;v[1]=q.vy;x+=v[0]*dt;min=Math.min(min,alt);
   if(i===2*hz-1)release=v[0];
   const pose=f.pose();if(pose.state==='flare')flare++;
   const c=view.track({x,y:alt},v[0],v[1],dt);
   assert.equal(c.z,15);assert(alt>=floor&&alt<=680);
   const offset=c.y-alt;
   if(lastY!==undefined)maxShift=Math.max(maxShift,Math.abs(offset-lastY)*hz);
   lastY=offset;
   driver.update(dt,{horizontalVelocity:v[0],verticalVelocity:v[1],climbEffort:rise>0?.75:0,steer:move,diving:v[1]<-7,gliding:!rise&&Math.abs(v[0])>16,turning:move*v[0]<0,fireAttack:t%1<.4,moving:true,horizontal:move,facing:1});
   body.rotation.set(0,0,Math.max(-1.2,Math.min(.88,v[1]*.025)));
   poseFlight(pose,body,rig,1);filter(rig,dt);
   const angles=rig.wings.flatMap(w=>[w.shoulder,w.elbow,w.wrist].flatMap(j=>j.rotation.toArray().slice(0,3)));
   if(prev){
    const rate=angles.map((a,j)=>(a-prev[j])*hz);
    if(prevRate)acc=Math.max(acc,...rate.map((r,j)=>Math.abs(r-prevRate[j])*hz));
    prevRate=rate;
   }
   prev=angles;
   tape.push([t,alt,v[0],v[1],offset,angles[0],v[2]]);
  }
  rig.dispose();
  return {release,min,flare,acc,maxShift,tape};
 }
 const key=replay(false),pad=replay(true);
 const maxDelta=Math.max(...key.tape.map((r,i)=>Math.abs(r[2]-pad.tape[i][2])));
 const control=createInputState(),device=createGamepadInput(control);
 const sample={mapping:'standard',connected:true,id:'probe',index:1,axes:[0,0,0,0],buttons:[]};
 device.poll([sample]);sample.axes=[.01,-.35,0,0];device.poll([sample]);
 const drift=control.isDown(ACTIONS.RIGHT);
 const summary={hz,release:key.release,minY:key.min,flare:key.flare,maxWingAccel:key.acc,maxLeadRate:key.maxShift,maxDelta,drift};
 console.log(patched?'Sprint03':'integration.27',JSON.stringify(summary,(_,v)=>typeof v==='number'?+v.toFixed(4):v));
 if(hz===60&&process.env.DD04_TRACE)writeFileSync(process.env.DD04_TRACE+(patched?'after':'before')+'.json',JSON.stringify(key.tape));
 if(patched){
  for(const test of [key,pad]){
   assert(test.release>40&&test.min-floor<.15&&test.flare===0);
   assert(test.acc<180.01);
  }
  assert(maxDelta<.01&&!drift);
  const f=createAdvancedFlight();
  const low={move:0,rise:0,neutral:true,hover:false,x:30,y:-1,vx:30,vy:-1,energy:0,alt:floor,ceiling:680,gap:0,facing:1};
  f.prepare(dt,{...low,enabled:true});f.step(dt,low);assert.equal(f.pose().state,'flare');
  f.reset();f.prepare(dt,{...low,enabled:true,hover:true});f.step(dt,{...low,airFloor:true,hover:true,neutral:false});assert.equal(f.pose().state,'hover');
  const camera={position:{x:0,y:35,z:181}},p={x:0,y:20,z:15},map={isFlightClear:x=>Math.abs(x)<3};
  assert(needsCover(camera,p,map,dt));map.isFlightClear=()=>true;assert(needsCover(camera,p,map,dt));
  for(let j=0;j<hz;j++)needsCover(camera,p,map,dt);
  assert(!needsCover(camera,p,map,dt));
 }
}
for(const hz of [30,60,120]){
 if(process.argv[2])await run(process.argv[2],hz,false);
 await run('.',hz,true);
}
