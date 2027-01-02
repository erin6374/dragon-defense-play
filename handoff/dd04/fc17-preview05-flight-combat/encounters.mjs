// Synthetic opportunity probes only. No imported encounter authority or runtime aim assist.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const load=p=>import(pathToFileURL(resolve(p)));
const T=await load('vendor/three/build/three.module.js');
const {shotProfile}=await load('src/dragon/paulo-fire.js');
const {createInputState,ACTIONS}=await load('src/input/actions.js');
const {createGamepadInput}=await load('src/input/gamepad.js');
const {steerAim}=await load('src/dragon/fc15-flight.js');
const stock=process.argv.includes('--baseline');
const source=readFileSync('src/game.js','utf8');
const part=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert(i>0&&j>i);return source.slice(i,j)};
const make=Function('THREE','camera','mouth','steerAim','shotProfile',`
 const getBreathMouthWorld=v=>v.copy(mouth),pointer=new THREE.Vector3(),ray=new THREE.Raycaster();
 function aimFromScreen(x,y){
  ray.setFromCamera({x,y},camera);
  ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,0,1),-mouth.z),pointer);
 }
 ${part('let padHeading=null','function aim(e)')}
 const campaignOnboarding={},dragonEnabled=true,sandboxBlocksWeapons=()=>false,active=true,paused=false,dragonStun=0,waterDisable=0,easyMode=()=>false,
  megaFireBreathUntil=99,fireStreamUntil=0,rapidFireUntil=0,blueFireballUntil=0,elapsed=1,dragonVelX=0,dragonVelY=0,wave=21,
  E08_FINALE_WAVE=17,centerCityActive=()=>true,guardianActive=()=>true,paved=false,facing=1;
 let cooldown=0;
 ${part('function shotHeading','sessionStats.shots++;')}
 return {dir,profile,start};}
 return {onAim:(x,y,mag)=>{const n=Math.hypot(x,y);padAimTarget={x:x/n,y:y/n,mag};if(!padHeading)padHeading={...padAimTarget}},
 cool(dt){cooldown=Math.max(0,cooldown-dt)},
 tick(dt,mouseAngle=null){
 if(mouseAngle!==null){
  padHeading=null;pointer.copy(mouth);pointer.x+=60*Math.cos(mouseAngle);pointer.y+=60*Math.sin(mouseAngle)
 }else followPadAim(dt,true);
 cooldown=Math.max(0,cooldown-dt);const shot=shoot();
 const aim=shotHeading(mouth,pointer,camera.position,1);
 return {shot,rayError:!padHeading?0:Math.hypot(aim.x-padHeading.x,aim.y+padHeading.y)}},pointer};`);
const speed=shotProfile({mega:true}).speed;
const fixtures=JSON.parse(readFileSync(new URL('fixture.json',import.meta.url)));
function padRig(hz){
 const camera=new T.PerspectiveCamera(56,16/9,.1,6000);
 camera.zoom=.9;camera.updateProjectionMatrix();camera.position.set(13,609,181);camera.lookAt(13,586,15);camera.updateMatrixWorld();
 const mouth=new T.Vector3(-1,580,14),state=make(T,camera,mouth,steerAim,shotProfile);
 const input=createInputState(),controller=createGamepadInput(input,state);
 const pad={connected:true,index:0,id:'Xbox simulated',mapping:'standard',axes:[0,0,0,0],buttons:[]};
 controller.poll([pad]);
 return (theta,mag=1)=>{
  pad.axes=[.7,-.7,Math.cos(theta)*mag,-Math.sin(theta)*mag];pad.buttons[7]={value:.95};
  controller.poll([pad]);assert(input.isDown(ACTIONS.FIRE)&&input.isDown(ACTIONS.UP)&&input.isDown(ACTIONS.RIGHT));
  const r=state.tick(1/hz);if(r.shot)assert(r.shot.start.equals(mouth));return r;
 };
}
for(const hz of [30,60,120]){
 const tick=padRig(hz);
 let peak=0,first=0,shots=0,late=0,cleared=0;
 for(const id of fixtures.orbit.order){
  const angle=id*Math.PI/6;let fired=false,hit=false;
  for(let i=0;i<Math.round(.2*hz);i++){
   const {shot,rayError}=tick(angle);peak=Math.max(peak,rayError);
   if(!shot)continue;
   shots++;
   const dot=shot.dir.x*Math.cos(angle)+shot.dir.y*Math.sin(angle);
   if(dot>0&&fixtures.orbit.distance*Math.sqrt(Math.max(0,1-dot*dot))<=fixtures.orbit.radius){
    if(!fired)first++;hit=true;
   }
   fired=true;
  }
  if(hit)cleared++;
 }
 // Track an agile opponent on a constant-radius arc. A provisional test pilot
 // supplies the exact lead to isolate device tracking lag from human error.
 for(const sign of [-1,1]){
  const run=padRig(hz),{radius,range,angularSpeed}=fixtures.defender;
  let fired=0,hits=0;
  for(let i=0;i<2*hz;i++){
   const theta=sign*angularSpeed*(i/hz+range/speed);
   const {shot}=run(theta);if(!shot)continue;
   fired++;
   if(range*Math.hypot(shot.dir.x-Math.cos(theta),shot.dir.y-Math.sin(theta))<=radius)hits++;
  }
  console.log(JSON.stringify({hz,sign,defenderHits:hits,fired}));
  assert(hits/fired>.9);
 }
 console.log(JSON.stringify({hz,slots:cleared,first,shots,peakRayError:peak}));
 assert(cleared===12);
 if(!stock){assert(first===12);assert(peak<1e-10)}
}
// Simultaneous descending targets. Test pilot switches after a fixed dwell,
// leads each one perfectly and fires once. No damage or score assumptions.
const {height,halfWidth,counts,speeds,firstResponse,dwell,delays}=fixtures.storm;
for(const n of counts)for(const fall of speeds)for(const delay of delays){
 let count=0,worst=Infinity;
 for(let i=0;i<n;i++){
  const x=(i%2?1:-1)*halfWidth*(1-Math.floor(i/2)/n);
  const t=firstResponse+delay+i*dwell;
  const y=height-fall*t;
  const a=speed**2-fall**2;
  const travel=(-y*fall+Math.sqrt(y*y*fall*fall+a*(x*x+y*y)))/a;
  const slack=height/fall-t-travel;worst=Math.min(worst,slack);
  if(slack>0)count++;
 }
 console.log(JSON.stringify({n,fall,delay,count,seconds:height/fall,margin:+worst.toFixed(3)}));
}
// Replay simultaneous falling threats through Preview 04's actual projected
// contact function, shot gating, aim filtering and viewport expiry.
// A synthetic pilot commits an aim slot for dwell seconds, then changes
// side. No target acquisition is added to the game.
const {createDefenseProjectionCache,projectDefensePoint,projectedMeteorHit}=await load('src/simulation/defense-zone.js');
const outside=Function('THREE',part('const shotNdc=new THREE.Vector3();','function shotHeading')+'return exitsView;')(T);
function sweep(hz,n,fall,delay,mode,firstMiss=false,seed=0){
 let state=seed;
 function jitter(){state=(Math.imul(state,1664525)+1013904223)>>>0;return seed?(state/4294967296-.5)*.55/n:0}
 const dt=1/hz,camera=new T.PerspectiveCamera(56,16/9,.1,6000);
 camera.zoom=.9;camera.updateProjectionMatrix();
 camera.position.set(0,329,181);camera.lookAt(0,306,15);camera.updateMatrixWorld();
 const mouth=new T.Vector3(0,300,15);
 const pilot=make(T,camera,mouth,steerAim,shotProfile);
 const meteors=Array.from({length:n},(_,id)=>({id,size:fixtures.storm.size,mesh:{
  position:new T.Vector3((id%2?1:-1)*halfWidth*(1-Math.floor(id/2)/n+jitter()),mouth.y+height/2,15)}}));
 const cache=createDefenseProjectionCache(),a=new T.Vector3(),b=new T.Vector3(),shots=[];
 const input=createInputState(),ctrl=createGamepadInput(input,pilot);
 const pad={index:0,id:'standard fixture',connected:true,mapping:'standard',buttons:[],axes:[0,0,0,0]};
 ctrl.poll([pad]);
 let hits=0,latest=0,emitted=0,peak=0;
 for(let frame=0;frame*dt<height/fall;frame++){
  const time=frame*dt,slot=Math.floor((time-firstResponse-delay)/dwell);
  const id=firstMiss?slot-1:slot;
  const rock=meteors[id];
  if(slot>=0&&id<n&&!rock?.done){
   let theta=Math.PI/2;
   if(rock){
    const {x,y}=rock.mesh.position,h=y-mouth.y,q=speed**2-fall**2;
    const t=(-h*fall+Math.sqrt(h*h*fall*fall+q*(x*x+h*h)))/q;
    theta=Math.atan2(h-fall*t,x);
   }
   if(mode==='pad'){
    pad.axes=[0,0,Math.cos(theta),-Math.sin(theta)];pad.buttons[7]={value:1};ctrl.poll([pad]);
    assert(input.isDown(ACTIONS.FIRE));
   }else input.keyDown('Space');
   const {shot}=pilot.tick(dt,mode==='mouse'?theta:null);
   if(shot){emitted++;shots.push({p:shot.start,v:shot.dir.multiplyScalar(shot.profile.speed)})}
  }else{
   pilot.cool(dt);
  }
  peak=Math.max(peak,shots.length);cache.begin(camera.position);
  for(let j=shots.length-1;j>=0;j--){
   const s=shots[j];projectDefensePoint(s.p,camera.position,a);
   s.p.addScaledVector(s.v,dt);projectDefensePoint(s.p,camera.position,b);
   let hit=null,min=Infinity;
   for(const m of meteors)if(!m.done){
    const t=projectedMeteorHit(a,b,cache.get(m));
    if(t<min){min=t;hit=m}
   }
   if(hit){hit.done=true;hits++;latest=time+min*dt}
   if(hit||outside(s.p,camera))shots.splice(j,1);
  }
  for(const m of meteors)m.mesh.position.y-=fall*dt;
 }
 assert(hits<=n&&hits===meteors.filter(m=>m.done).length);
 return {hz,n,fall,delay,mode,seed,firstMiss,hits,emitted,peak,lastHit:+latest.toFixed(3)};
}
for(const hz of [30,60,120])for(const n of counts)for(const fall of speeds)for(const delay of delays)for(const mode of ['mouse','pad']){
 const s=sweep(hz,n,fall,delay,mode);
 console.log(JSON.stringify(s));
 if(!stock&&n<=6&&fall<=40&&!delay)assert.equal(s.hits,n);
 if(n===6&&fall===40&&!delay)console.log(JSON.stringify(sweep(hz,n,fall,delay,mode,true)));
}

// Seeded variants keep the same deadlines and alternate sides with lane jitter.
for(const seed of fixtures.storm.seeds)for(const n of counts)for(const fall of speeds)for(const delay of delays)for(const mode of ['mouse','pad']){
 console.log(JSON.stringify(sweep(60,n,fall,delay,mode,false,seed)));
}
