import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import * as T from './vendor/three/build/three.module.js';
import {FINAL_CHAPTER,finalChapterStatus,atmosphericVertical,nearestImpact} from './src/simulation/final-chapter04.js';
import {E08_CHAPTERS,E08_TOTAL_WAVES,e08PhaseRules} from './src/simulation/e08-campaign-schedule.js';
import {breakup} from './src/simulation/meteor-mass.js';
import {createCinematicEffects} from './src/rendering/cinematic-effects.js';
import {createCenterCityDestruction} from './src/rendering/center-city-destruction.js';
registerHooks({resolve(s,c,next){
 if(s==='three')return next(new URL('./vendor/three/build/three.module.js',import.meta.url).href,c);
 if(s.startsWith('three/addons/'))return next(new URL('./vendor/three/examples/jsm/'+s.slice(13),import.meta.url).href,c);
 return next(s,c);
}});
const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),getImageData:()=>({data:new Uint8ClampedArray(4)})},{get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx}),createElementNS:()=>({getContext:()=>ctx})};
T.TextureLoader.prototype.load=function(){return new T.Texture()};
const {GLTFLoader}=await import('./vendor/three/examples/jsm/loaders/GLTFLoader.js');
GLTFLoader.prototype.loadAsync=function(){const b=readFileSync('./CenterCity/CenterCity.glb');return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')};
globalThis.fetch=async(path)=>({json:async()=>JSON.parse(readFileSync(path,'utf8'))});
const {createCenterCityMap,CENTER_CITY_FLOOR_Y,CENTER_CITY_FLIGHT_FLOOR_Y,CENTER_CITY_CEILING_Y}=await import('./src/rendering/center-city-map.js');
assert.equal(E08_TOTAL_WAVES,22);assert.deepEqual(E08_CHAPTERS.slice(0,4).map(c=>[c.start,c.end]),[[1,4],[5,8],[9,12],[13,16]]);
assert.deepEqual([9,10,11,12].map(w=>e08PhaseRules(w).requiredRescueCount),[1,2,3,4]);
assert.deepEqual(FINAL_CHAPTER.flatMap(w=>w.sats),[0,1,2,3]);
for(const c of FINAL_CHAPTER){
 const g={wave:c.wave,loaded:true,spawned:c.meteors,satellites:0,craft:0,chunks:0,coreDestroyed:true,sectors:0,integrity:100,crushed:false};
 assert(finalChapterStatus(g).complete);assert(!finalChapterStatus({...g,chunks:1}).complete);assert(!finalChapterStatus({...g,loaded:false}).complete);assert(finalChapterStatus({...g,integrity:0}).failed);
 if(c.wave===22){assert(!finalChapterStatus({...g,sectors:1}).complete);assert(!finalChapterStatus({...g,coreDestroyed:false}).complete);}
 else {assert(!finalChapterStatus({...g,spawned:c.meteors-1}).complete);assert(!finalChapterStatus({...g,satellites:1}).complete);}
}
let y=300,vy=-120;
for(let i=0;i<600;i++){({y,vy}=atmosphericVertical(y,vy,1/60,CENTER_CITY_FLIGHT_FLOOR_Y,CENTER_CITY_CEILING_Y));assert(y>=CENTER_CITY_FLIGHT_FLOOR_Y);}
assert(y<CENTER_CITY_FLIGHT_FLOOR_Y+1);assert.equal(atmosphericVertical(200,-120,1/60,72,435).vy,-120);
assert.equal(nearestImpact({x:10,z:10},[{node:'a',x:0,z:0},{node:'b',x:11,z:10}],5).node,'b');
assert.equal(nearestImpact({x:100,z:100},[{x:0,z:0}],5),null);
let rock={size:14,breaksLeft:5},depth=0;
while(rock.breaksLeft>0){const split=breakup(rock,{position:{x:0,y:10,z:0},velocity:{x:2,y:-20,z:0}});assert(Math.abs(split.mass-split.live-split.grit)<1e-8);rock=split.children[0];depth++;}
assert.equal(depth,5);
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(60,16/9,.1,6000);
const tex=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1,T.RGBAFormat);
const fx=createCinematicEffects(T,scene,camera,{images:{flame:tex,smoke:tex,dust:tex,flash:tex}});
const destruction=createCenterCityDestruction(T,{cinematicFX:fx});
const map=createCenterCityMap({THREE:T,scene,destruction,createPlayableRock:size=>{const m=new T.Mesh(new T.DodecahedronGeometry(size),new T.MeshStandardMaterial());m.userData.testRock=true;return m;}});
map.setActive(true);await map.ensureLoaded();
import {visualScale} from './src/dragon/fc15-flight.js';
let lane=15;
function geometry(root,path,rig=false){
 root.updateMatrixWorld(true);
 const p=new T.Vector3(),n=new T.Vector3(),m=new T.Matrix3(),a=new Float32Array(rig?600000:18000000);
 let k=0;root.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh||!o.geometry?.attributes?.position)return;
  const g=o.geometry,c=o.material.color,att=g.attributes,idx=g.index;
  m.getNormalMatrix(o.matrixWorld);
  for(let j=0;j<(idx?.count??att.position.count);j++){
   const i=idx?idx.getX(j):j;
   p.fromBufferAttribute(att.position,i).applyMatrix4(o.matrixWorld);
   if(att.normal)n.fromBufferAttribute(att.normal,i).applyNormalMatrix(m);
   const l=.70+.48*(.76*n.y+.4*n.z-.55*n.x);
   a[k++]=p.x;a[k++]=p.y;a[k++]=p.z;
   if(rig){a[k++]=l*Math.sqrt(c?.r??.6);a[k++]=l*Math.sqrt(c?.g??.4);a[k++]=l*Math.sqrt(c?.b??.3);}
   else {a[k++]=l*.42;a[k++]=l*.56;a[k++]=l*.68;}
  }
 });
 assert(k<=a.length);writeFileSync('../frames/'+path,a.subarray(0,k));
}
map.beginWave(17);map.root.updateMatrixWorld(true);
geometry(map.root.getObjectByName('center-city-gis-group'),'city');
function snapshot(i,x,y,c,v,body,rig,dt,needsCover){
 lane=map.routeFlight({x,y,z:lane,vx:v[0],vy:v[1],dt}).z;
 body.position.set(x,y,lane);body.scale.set(Math.sign(body.scale.x)*1.1,1.1,1.1);rig.root.scale.setScalar(visualScale(lane,c.y+23-y));
 fx.begin(dt);map.update(dt,i*dt,body.position);
 camera.fov=56;camera.zoom=.9;camera.position.set(c.x,c.y+23,181);camera.lookAt(c.x,c.y,15);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 const draw=needsCover(camera,body.position,map,dt);
 if(i%2)return;
 const pos=body.position.clone().project(camera);
 writeFileSync('../frames/cam'+i/2,new Float32Array([...camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements,+draw,x,y,lane,v[0],v[1],pos.x,pos.y]));
 geometry(body,'d'+i/2,true);
}
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';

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
  neutral=!move&&!rise,aerobaticEnabled=true,CENTER_CITY_FLIGHT_FLOOR_Y=${patched?15.346666666666668:12.346666666666668},CENTER_CITY_CEILING_Y=680,
  gamepad={stick:stickInput},poweredHover=false,facing=1;
  const launchCue=aerobatics.prepare(dt,{enabled:true,move,rise,facing});
  let dragonVelX=vx,dragonVelY=vy,diveEnergy=energy;
  ${part('const next=stepAirFlight(flightProfile',' if(prevDragonVelY<-13')}
  ${part(' if(neutral&&!\u005b\u0027vault\u0027','const nextFlightX=')}
  return [dragonVelX,dragonVelY,diveEnergy];`);
 const dt=1/hz,floor=patched?15.346666666666668:12.346666666666668;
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
   body.rotation.set(-.22*move,0,Math.max(-1.2,Math.min(.88,v[1]*.025)));
   body.scale.x=move||1;poseFlight(pose,body,rig,1);filter(rig,dt);if(padMode)snapshot(i,x-100,alt,{...c,x:c.x-100},v,body,rig,dt,needsCover);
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
 console.log(patched?'Sprint04':'integration.28',JSON.stringify(summary,(_,v)=>typeof v==='number'?+v.toFixed(4):v));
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
await run('.',60,true);
