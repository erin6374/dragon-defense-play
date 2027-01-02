// Run from either game root. Reuse the shipped movement host and the game's real input modules.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const lib=p=>import(pathToFileURL(resolve(p)));
const T=await lib('vendor/three/build/three.module.js');
const {createGamepadInput}=await lib('src/input/gamepad.js');
const {ACTIONS,createInputState}=await lib('src/input/actions.js');
const {createAdvancedFlight}=await lib('src/dragon/advanced-flight.js');
const {createCityView,steerAim,trimThrust}=await lib('src/dragon/fc15-flight.js');
const {settleFlight}=await lib('src/dragon/idle-landing.js');
const {stepAirFlight,createFlightBurst}=await lib('src/dragon/paulo-flight.js');
const {atmosphericVertical}=await lib('src/simulation/final-chapter04.js');
const src=readFileSync('src/game.js','utf8');
const part=(a,b)=>{const x=src.indexOf(a),y=src.indexOf(b,x);assert(x>=0&&y>x);return src.slice(x,y)};
const baseline=process.argv.includes('--baseline'),floor=15.346666666666668;
const prepare=part('const aerobaticEnabled=','if(!ccFlight&&dragonLeavingRoof').split('const launchCue=')[1].split(';')[0];
const moveTick=Function('THREE','stepAirFlight','trimThrust','settleFlight','aerobatics','dt','move','rise','stickInput','vx','vy','energy','alt','dashDirection',`
 const ccFlight=true,flightProfile='assisted',isBoosting=false,guardianActive=()=>true,
 dragon={position:{x:0,y:alt}},elapsed=1,superSpeedUntil=0,previousFlightX=vx,priorVertical=vy,beforeY=alt,
 neutral=!move&&!rise&&!dashDirection,aerobaticEnabled=true,CENTER_CITY_FLIGHT_FLOOR_Y=${floor},CENTER_CITY_CEILING_Y=680,
 gamepad={stick:stickInput},poweredHover=false,facing=1,paved=false,wasOnRoof=false;
 ${src.includes('const orbitalBurst=')?part('const orbitalBurst=','const launchCue='):''}
 const launchCue=${prepare};
 let dragonVelX=vx,dragonVelY=vy,diveEnergy=energy;
 ${part('const next=stepAirFlight(flightProfile',' if(prevDragonVelY<-13')}
 ${part(" if(neutral&&!['vault'","const nextFlightX=")}
 return [dragonVelX,dragonVelY,diveEnergy];`);
const tape=[['ascent',3,0,1],['pursue',.6,1,1],['bank',.6,-1,1],['evade',.6,1,1],['glide',.5,0,0],['dive',1.2,1,-1],['burst',.2,1,-1],['pull',.6,1,1],['low',3.5,-1,-1],['recover',1,0,1]];
for(const hz of [30,60,120]){
 function run(padMode){
  const dt=1/hz,input=createInputState(),flight=createAdvancedFlight(),camera=createCityView(floor),dash=createFlightBurst();
  const controller=createGamepadInput(input,{onPress:a=>{if(a===ACTIONS.DASH)dash.launch(1)}});
  const pad={connected:true,mapping:'standard',index:0,id:'DD04',buttons:[],axes:[0,0,0,0]};
  controller.poll([pad]);
  let y=110,x=-18,v=[0,0,0],trace=[],metrics={};
  for(const [name,seconds,h,r] of tape){
   const samples=[];
   for(let i=0;i<Math.round(seconds*hz);i++){
    if(padMode){
     const n=Math.hypot(h,r)||1;
     pad.axes=[h/n,-r/n,Math.cos(i*.07),Math.sin(i*.07)];
     pad.buttons[5]={pressed:name==='burst'};pad.buttons[7]={value:i%2?.34:1};
     controller.poll([pad]);
    }else{
     for(const [code,b] of Object.entries({Space:true,KeyA:h<0,KeyD:h>0,KeyW:r>0,KeyS:r<0,ShiftLeft:name==='burst'}))input[b?'keyDown':'keyUp'](code);
     if(name==='burst'&&!i)dash.launch(1);
    }
    assert(input.isDown(ACTIONS.FIRE));
    const move=+input.isDown(ACTIONS.RIGHT)-input.isDown(ACTIONS.LEFT),rise=+input.isDown(ACTIONS.UP)-input.isDown(ACTIONS.DOWN);
    const burst=dash.tick(dt,move);
    v=moveTick(T,stepAirFlight,trimThrust,settleFlight,flight,dt,move,rise,controller.stick,...v,y,burst);
    const q=atmosphericVertical(y,v[1],dt,floor,680);v[1]=q.vy;y=q.y;x+=v[0]*dt;
    const view=camera.track({x,y},v[0],v[1],dt);
    assert(y>=floor&&y<=680&&Math.abs(x)<330&&view.z===15&&Math.abs(view.y-y-6)<=8.00001,JSON.stringify({name,x,y,view,burst}));
    const f=[x,y,...v,view.x,view.y,flight.pose().tuckBlend,burst];samples.push(f);trace.push(f);
   }
   metrics[name]={x,y,firstVy:samples[0][3],minVy:Math.min(...samples.map(f=>f[3])),lastVy:v[1],tuck:samples[0][7]};
   if(name==='burst')assert(samples[0][8]);
  }
  return {trace,metrics};
 }
 const a=run(false),b=run(true);assert.deepEqual(a,b);
 const m=a.metrics;
 console.log(JSON.stringify({hz,matched:a.trace.length,...m}));
 assert(m.low.y<floor+.1&&m.recover.y>floor+16&&m.pull.lastVy>20);
 if(!baseline){assert(m.bank.minVy>37&&m.evade.minVy>37);assert(m.burst.firstVy<-120&&m.burst.tuck>.95)}
}
// Sustained RT hysteresis, disconnect/resume interlock and unmatched input sources.
{
 const state=createInputState(),aim=[],ctrl=createGamepadInput(state,{onAim:(x,y)=>aim.push([x,y])});
 const p={connected:true,mapping:'standard',index:0,id:'probe',buttons:[],axes:[0,0,0,0]};
 function poll(v,f,live=true){
  p.buttons[7]={value:v,pressed:false};ctrl.poll([p],live);
  assert.equal(state.isDown(ACTIONS.FIRE),f);
 }
 poll(0,false);p.axes=[.09,-.1,.12,0];poll(.20,false);
 assert(!state.isDown(ACTIONS.RIGHT)&&!state.isDown(ACTIONS.UP)&&!aim.length);
 p.axes=[-.71,-.71,1,0];poll(.25,true);poll(.11,true);poll(.09,false);
 assert(state.isDown(ACTIONS.LEFT)&&state.isDown(ACTIONS.UP));
 poll(.99,true);poll(.99,false,false);poll(.99,false);
 p.axes.fill(0);poll(0,false);poll(1,true);p.connected=false;poll(1,false);
 p.connected=true;poll(1,false);poll(0,false);poll(.9,true);
 state.keyDown('Space');ctrl.clear();assert(state.isDown(ACTIONS.FIRE));state.keyUp('Space');assert(!state.isDown(ACTIONS.FIRE));
}
// Dive into the raised floor and recover while bursting at various clearances.
for(const hz of [30,60,120]){
 for(const start of [3,7,14,35,70,100]){
  const dt=1/hz,flight=createAdvancedFlight(),burst=createFlightBurst();
  let y=floor+180,v=[20,0,0],sent=false,up=false,low=y;
  for(let i=0;i<hz*6;i++){
   if(!sent&&y-floor<=start){sent=burst.launch(1)}
   if(sent&&y-floor<=2)up=true;
   v=moveTick(T,stepAirFlight,trimThrust,settleFlight,flight,dt,1,up?1:-1,{x:0,y:0},...v,y,burst.tick(dt,1));
   const q=atmosphericVertical(y,v[1],dt,floor,680);y=q.y;v[1]=q.vy;low=Math.min(low,y);
   assert(y>=floor&&flight.pose().state!=='flare'&&v.every(Number.isFinite));
  }
  assert(sent&&up&&low<floor+2.01&&y>floor+45);
 }
}
