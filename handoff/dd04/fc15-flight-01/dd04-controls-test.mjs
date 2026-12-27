import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from './vendor/three/build/three.module.js';
import {createPauloRig} from './src/dragon/paulo-rig.js';
import {createPauloPoseDriver} from './src/dragon/paulo-pose-driver.js';
import {createAdvancedFlight,poseFlight} from './src/dragon/advanced-flight.js';
import {createWingFilter,steerAim,drawThroughBuildings} from './src/dragon/fc15-flight.js';
import {createFirelight} from './src/rendering/paulo-firelight.js';
import {ACTIONS,createInputState} from './src/input/actions.js';
import {createGamepadInput} from './src/input/gamepad.js';
import {supportAt,settleFlight} from './src/dragon/idle-landing.js';
import {GALE} from './src/dragon/paulo-flight.js';
import {shotProfile} from './src/dragon/paulo-fire.js';
const source=readFileSync('src/game.js','utf8');
function part(a,b){let i=source.indexOf(a),j=source.indexOf(b,i);assert(i>=0&&j>i);return source.slice(i,j);}
const input=createInputState(),pad={connected:true,mapping:'standard',index:0,id:'Xbox',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
let aim;const controller=createGamepadInput(input,{onAim:(x,y)=>aim=[x,y]});
pad.buttons[7].value=1;controller.poll([pad]);assert(!input.isDown(ACTIONS.FIRE));
pad.buttons[7].value=0;controller.poll([pad]);
pad.buttons[7].value=1;pad.axes=[.71,.71,-1,0];controller.poll([pad]);
assert(input.isDown(ACTIONS.FIRE)&&input.isDown(ACTIONS.DOWN)&&input.isDown(ACTIONS.RIGHT)&&aim[0]<-.99);
pad.buttons[14].pressed=true;controller.poll([pad]);assert(input.isDown(ACTIONS.LEFT)&&!input.isDown(ACTIONS.RIGHT));
input.keyDown('Space');controller.poll([]);assert(input.isDown(ACTIONS.FIRE));input.keyUp('Space');assert(!input.isDown(ACTIONS.FIRE));
for(const hz of [30,60,120]){
 const p={x:1,y:0,mag:1};steerAim(p,{x:-1,y:0,mag:1},1/hz);assert(p.x<-.99);
 const rig=createPauloRig(T),driver=createPauloPoseDriver(rig),filter=createWingFilter(),f=createAdvancedFlight(),body=new T.Group();
 let prev=null,max=0,min=2,high=-2;const seen=new Set();
 for(let i=0;i<3*hz;i++){
  const t=i/hz,rise=t<.7?-1:t<1.8?1:0,move=t<1.5?1:t<2?-1:0,hover=t>=2,dt=1/hz;
  f.prepare(dt,{enabled:true,move,rise,hover,facing:1});
  f.step(dt,{x:30,y:rise*20,vx:36,vy:rise*25,move,rise,facing:1,alt:300,ceiling:680,gap:270,hover,neutral:false,energy:15});
  driver.update(dt,{horizontalVelocity:36,verticalVelocity:rise*25,steer:move,diving:rise<0,fireAttack:i%12<5,turning:move<0,facing:1});
  body.rotation.set(0,0,0);poseFlight(f.pose(),body,rig,1);filter(rig,dt);seen.add(f.pose().state);
  const a=rig.wings.flatMap(w=>[w.shoulder,w.elbow,w.wrist].flatMap(j=>j.rotation.toArray().slice(0,3)));
  if(prev)max=Math.max(max,...a.map((v,k)=>Math.abs(v-prev[k])*hz));prev=a;
  min=Math.min(min,a[0]);high=Math.max(high,a[0]);
 }
 assert(max<14.001&&high-min>.4);for(const key of ['stoop','pull','turn','hover'])assert(seen.has(key));
 console.log('rig',hz,'Hz peak angular rate',max.toFixed(2),'rad/s');rig.dispose();
}
const fire=Function('THREE','shotProfile','padHeading','dragonVelX','wave','pointer',`
 const campaignOnboarding={},dragonEnabled=true,sandboxBlocksWeapons=()=>false,dragonStun=0,active=true,paused=false,waterDisable=0,elapsed=1,megaFireBreathUntil=0,fireStreamUntil=0,blueFireballUntil=0,rapidFireUntil=0;
 const guardianActive=()=>true,centerCityActive=()=>wave>=17,paved=false,facing=1,dragonVelY=0,easyMode=()=>false,getBreathMouthWorld=v=>v,E08_FINALE_WAVE=17,camera={position:new THREE.Vector3(0,0,181)};
 let cooldown=0;
 ${part('function shotHeading','cooldown=profile.cooldown;')}
 return {profile,dir};}return shoot();`);
for(let wave=1;wave<=22;wave++){
 for(const vx of [-60,0,60]){
  const {dir,profile}=fire(T,shotProfile,null,vx,wave,new T.Vector3(10,0,0));
  assert(dir.x===1&&dir.z===0&&profile.speed===(vx>0?144:128));
  assert.equal(fire(T,shotProfile,{x:0,y:-1},vx,wave,new T.Vector3()).dir.y,1);
 }
}
const roots=[-88,0,48].map(z=>({root:{position:new T.Vector3(0,5,z)},source:'ember'}));
const result=Function('schoolFire',`let score=0,blockCharge=0;const fireGroup={remove(){}},guardianAward=()=>{},updateBlockButton=()=>{};
 ${part('function radarFire','function syncWindMouth')}
 return [clearRadarFires(),clearRadarFires(),score];`)(roots);
assert.deepEqual(result,[3,0,750]);assert.equal(GALE.recharge,2);
const roof={x:0,z:-5,w:9,h:12,d:10};
assert.equal(supportAt(0,40,0,null,[roof,{...roof,h:25,oppositeFrontage:true}]).owner,roof);
assert(settleFlight(0,0,15,.1).y<0);
const style=createFirelight(T),mesh=new T.Mesh(),mats=new Set();mesh.userData.pooledShot={sprites:[]};
for(const mode of ['ordinary','mega','blue','isStream']){
 style({mesh,[mode]:true,vel:{x:0,y:1},baseSize:1},1);mats.add(mesh.material);assert.equal(mesh.rotation.z,Math.PI/2);
}
assert.equal(mats.size,4);assert(T.ShaderChunk.colorspace_fragment);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),light=new T.AmbientLight(),dragon=new T.Group();
dragon.add(mesh);scene.add(dragon,light);const bg=scene.background=new T.Color();
const renderer={autoClear:true,clearDepth(){},render(){throw Error('render probe')}};
assert.throws(()=>drawThroughBuildings(renderer,scene,camera,dragon,{isFlightClear:()=>false},[light]),/render probe/);
assert(renderer.autoClear&&scene.background===bg&&[mesh,dragon,camera,light].every(o=>o.layers.mask===1));
console.log('PASS input, rig, host shot profiles across 22 waves, radar fire at three depths, support, material selection and render state restoration');
