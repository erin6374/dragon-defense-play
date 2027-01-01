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

const {poseFlight}=await load('src/dragon/advanced-flight.js');
for(const hz of [30,60,120]){
 const dt=1/hz;
 function climb(noise){
  const input=createInputState(),controller=createGamepadInput(input),flight=createAdvancedFlight();
  const pad={connected:true,mapping:'standard',index:0,id:'probe',buttons:[],axes:[0,0,0,0]};
  controller.poll([pad]);
  let y=220,v=[36,0,0],banks=0;
  for(let i=0;i<hz/2;i++){
   pad.axes=[noise,-1,1,0];controller.poll([pad]);
   const x=+input.isDown(ACTIONS.RIGHT)-input.isDown(ACTIONS.LEFT);
   if(x<0)banks++;
   v=fly(T,flight,stepAirFlight,trimThrust,settleFlight,dt,x,1,controller.stick,...v,false,y);y+=v[1]*dt;
  }
  return {vx:v[0],banks};
 }
 const ref=climb(0),slip=climb(-.06),deliberate=climb(-.16);
 let flight=createAdvancedFlight(),y=300,v=[36,0,0],prev,pitchStep=0,wingStep=0;
 for(let i=0;i<hz*1.3;i++){
  const t=i/hz,rise=t<.8?-1:t<.9?1:-1;
  v=fly(T,flight,stepAirFlight,trimThrust,settleFlight,dt,1,rise,{x:0,y:0},...v,false,y);y+=v[1]*dt;
  const body=new T.Group(),wing={shoulder:new T.Group(),elbow:new T.Group(),wrist:new T.Group(),side:1};
  body.rotation.z=Math.min(.88,Math.max(-1.2,v[1]*.025));
  poseFlight(flight.pose(),body,{wings:[wing]},1);
  const next=[body.rotation.z,wing.shoulder.rotation.y];
  if(prev&&t>=.79&&t<1.03){
   pitchStep=Math.max(pitchStep,Math.abs(next[0]-prev[0]));
   wingStep=Math.max(wingStep,Math.abs(next[1]-prev[1]));
  }
  prev=next;
 }
 console.log(JSON.stringify({hz,ref,slip,deliberate,pitchStep,wingStep}));
 if(!process.argv.includes('--baseline')){
  assert.deepEqual(slip,ref);assert.equal(deliberate.banks,hz/2);assert(deliberate.vx<0);
  assert(pitchStep<.14&&wingStep*hz<14);
 }
}
if(!process.argv.includes('--baseline')){
 for(const sign of [-1,1])for(const vertical of [false,true]){
  const input=createInputState(),ctr=createGamepadInput(input),p={connected:true,mapping:'standard',index:0,id:'pad',axes:[0,0,0,0],buttons:[]};
  ctr.poll([p]);
  const action=vertical?(sign>0?ACTIONS.DOWN:ACTIONS.UP):(sign>0?ACTIONS.RIGHT:ACTIONS.LEFT);
  for(const [tilt,expected] of [[.06,false],[.1,true],[.06,true],[.04,false],[.07,false],[.71,true],[-.06,false]]){
   p.axes=vertical?[1,tilt*sign,1,0]:[tilt*sign,-1,1,0];ctr.poll([p]);
   assert.equal(input.isDown(action),expected);
  }
  ctr.clear();p.axes=[0,0,0,0];ctr.poll([p]);
  p.axes=[.06,-1,1,0];ctr.poll([p]);assert.equal(ctr.stick.x,0);
 }
 console.log('PASS mirrored secondary-axis hysteresis, deliberate engagement and reset');
}
