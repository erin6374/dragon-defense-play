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
for(const hz of [30,60,120]){
 const dt=1/hz;
 function run(sim){
  const input=createInputState(),controller=createGamepadInput(input),flight=createAdvancedFlight();
  const pad={connected:true,mapping:'standard',index:0,id:'probe',buttons:[],axes:[0,0,0,0]};
  controller.poll([pad]);
  let y=230,v=[0,0,0],samples=[];
  for(const [duration,x,r] of [[1,1,0],[1,0,0],[1,1,-1],[.6,1,1],[1,0,1],[1,-1,0],[1,0,0]]){
   for(let i=0;i<Math.round(duration*hz);i++){
    const len=Math.hypot(x,r)||1;
    if(sim){pad.axes=[x/len,-r/len,0,0];controller.poll([pad]);}
    else for(const [key,on] of [['KeyA',x<0],['KeyD',x>0],['KeyW',r>0],['KeyS',r<0]])input[on?'keyDown':'keyUp'](key);
    const move=+input.isDown(ACTIONS.RIGHT)-input.isDown(ACTIONS.LEFT),rise=+input.isDown(ACTIONS.UP)-input.isDown(ACTIONS.DOWN);
    assert(!input.isDown(ACTIONS.FIRE));
    v=fly(T,flight,stepAirFlight,trimThrust,settleFlight,dt,move,rise,controller.stick,...v,false,y);
    const q=atmosphericVertical(y,v[1],dt,floor,680);
    y=q.y;v[1]=q.vy;
    samples.push([y,...v]);
   }
  }
  return samples;
 }
 const a=run(false),b=run(true);
 assert.deepEqual(a,b);
 assert(a[2*hz-1][1]>24&&a[3*hz-1][2]<-60&&a[Math.round(3.6*hz)-1][2]>30&&a.at(-1)[1]<-20);
 console.log('PASS unarmed',hz,'Hz',a.length,'matched frames. Coast vx, dive vy, exit vy',a[2*hz-1][1],a[3*hz-1][2],a[Math.round(3.6*hz)-1][2]);
}
