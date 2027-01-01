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
const {createCityView}=await load('src/dragon/fc15-flight.js');
const stock=process.argv.includes('--baseline');
for(const hz of [30,60,120]){
 const dt=1/hz;
 function run(sim,boost=false){
  const input=createInputState(),controller=createGamepadInput(input),flight=createAdvancedFlight(),cam=createCityView(floor);
  const pad={connected:true,mapping:'standard',index:0,id:'probe',buttons:[],axes:[0,0,0,0]};
  controller.poll([pad]);
  let y=110,v=[0,0,0],samples=[],peak=0;
  const legs={};
  for(const [leg,duration,x,r] of [['up',26,0,1],['down',8,0,-1],['launch',3,0,1],['dive',.6,1,-1],['pull',.6,1,1],['glide',1,1,0],['restart',.6,0,1]]){
   const trace=legs[leg]=[];
   for(let i=0;i<Math.round(duration*hz);i++){
    const len=Math.hypot(x,r)||1;
    if(sim){pad.axes=[x/len,-r/len,0,0];controller.poll([pad]);}
    else for(const [key,on] of [['KeyA',x<0],['KeyD',x>0],['KeyW',r>0],['KeyS',r<0]])input[on?'keyDown':'keyUp'](key);
    const move=+input.isDown(ACTIONS.RIGHT)-input.isDown(ACTIONS.LEFT),rise=+input.isDown(ACTIONS.UP)-input.isDown(ACTIONS.DOWN);
    v=fly(T,flight,stepAirFlight,trimThrust,settleFlight,dt,move,rise,controller.stick,...v,boost,y);
    const q=atmosphericVertical(y,v[1],dt,floor,680);
    assert(q.y>=floor&&q.y<=680&&q.vy>=-126&&q.vy<=40);
    if(leg==='up'){assert(q.y>=y);peak=Math.max(peak,(v[1]-q.vy)*hz);}
    if(leg==='down')assert(q.y<=y);
    y=q.y;v[1]=q.vy;
    const eye=cam.track({x:0,y},v[0],v[1],dt);
    assert(eye.z===15&&Math.abs(eye.y-y-6)<=8.00001);
    trace.push([y,...v,eye.y]);samples.push(trace.at(-1));
   }
  }
  return {legs,samples,peak};
 }
 for(const boost of [false,true]){
  const a=run(false,boost);assert.deepEqual(a,run(true,boost));
  const {up,down,dive,pull,glide}=a.legs;
  const at=h=>(up.findIndex(f=>f[0]>=h)+1)/hz;
  assert(up.at(-1)[0]===680&&down.at(-1)[0]<floor+.01);
  assert(dive.at(-1)[2]<-57&&pull.at(-1)[2]>20&&glide.at(-1)[1]>20);
  const decel=Math.max(...up.slice(1).map((f,i)=>(up[i][2]-f[2])*hz));
  if(!stock&&!boost)assert(at(260)>4&&at(260)<4.8&&decel<100);
  console.log(JSON.stringify({hz,boost,matched:a.samples.length,to260:at(260),to280:at(280),to680:at(680),peakDecel:decel,vy5:up[5*hz-1][2],dive:dive.at(-1)[2],pull:pull.at(-1)[2],glide:glide.at(-1)[1]}));
 }
}
