// Reuse the shipped host-flight extractor without loading a renderer or mission.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const anchor=pathToFileURL(resolve('dd04-sprint03-test.mjs'));
const original=readFileSync(anchor,'utf8');
const start=original.indexOf(' const source='),end=original.indexOf(' const dt=1/hz');
assert(start>0&&end>start);
const setup=original.slice(start,end);
const load=name=>import(new URL(name,anchor));
const T=await load('vendor/three/build/three.module.js');
const {settleFlight}=await load('src/dragon/idle-landing.js');
const {atmosphericVertical}=await load('src/simulation/final-chapter04.js');
const {createGamepadInput}=await load('src/input/gamepad.js');
const {ACTIONS,createInputState}=await load('src/input/actions.js');
const factory=Object.getPrototypeOf(async function(){}).constructor;
const get=new factory('readFileSync','resolve','pathToFileURL','assert','root','patched',setup+
 'return {stepAirFlight,createAdvancedFlight,trimThrust,fly}');
const {stepAirFlight,createAdvancedFlight,trimThrust,fly}=await get(readFileSync,resolve,pathToFileURL,assert,'.',true);
const floor=15.346666666666668;
// Align with each initial marker in XY. No target motion, hit or damage inference.
const map=readFileSync('src/rendering/center-city-map.js','utf8');
const markers=JSON.parse(map.match(/const satCoords = (\[[\s\S]+?\]);/)[1]);
assert.equal(markers.length,4);
for(const hz of [30,60,120])for(const [tx,ty] of markers){
 const dt=1/hz;
 function run(sim){
  const input=createInputState(),controller=createGamepadInput(input),flight=createAdvancedFlight();
  const pad={connected:true,mapping:'standard',index:0,id:'probe',buttons:[],axes:[0,0,0,0]};
  controller.poll([pad]);
  let y=110,x=-18,v=[0,0,0],samples=[];
  const direction=Math.sign(tx-x),start=ty-38*(Math.abs(tx-x)/36+.11);
  for(let i=1;i<=hz*7;i++){
   const dx=y>=start?direction:0,len=Math.hypot(dx,1);
   if(sim){pad.axes=[dx/len,-1/len,direction,0];controller.poll([pad]);}
   else {input.keyDown('KeyW');if(dx)input.keyDown(dx<0?'KeyA':'KeyD');}
   const move=+input.isDown(ACTIONS.RIGHT)-input.isDown(ACTIONS.LEFT),rise=+input.isDown(ACTIONS.UP);
   v=fly(T,flight,stepAirFlight,trimThrust,settleFlight,dt,move,rise,controller.stick,...v,false,y);
   const q=atmosphericVertical(y,v[1],dt,floor,680);
   y=q.y;v[1]=q.vy;x+=dt*v[0];samples.push([x,y,...v]);
   if(y>=ty)return {samples,offset:x-tx,time:i/hz};
  }
  throw Error('not reached');
 }
 const a=run(false);assert.deepEqual(a,run(true));
 assert(Math.abs(a.offset)<1&&a.time<=5.1);console.log(JSON.stringify({hz,tx,ty,offset:a.offset,time:a.time}));
}
