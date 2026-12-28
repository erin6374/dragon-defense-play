// Run with the game directory as cwd. Host admission and cooldown logic only.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const get=p=>import(pathToFileURL(resolve(p)));
const T=await get('vendor/three/build/three.module.js');
const {ACTIONS,createInputState}=await get('src/input/actions.js');
const {createGamepadInput}=await get('src/input/gamepad.js');
const {shotProfile}=await get('src/dragon/paulo-fire.js');
const src=readFileSync('src/game.js','utf8');
function part(a,b){const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);return src.slice(i,j)}
const run=Function('THREE','input','ACTIONS','shotProfile','wave','mode','pad','mouse',`
 const campaignOnboarding={},dragonEnabled=true,sandboxBlocksWeapons=()=>false,active=true,waterDisable=0,easyMode=()=>false,
  megaFireBreathUntil=mode==='mega'?100:0,fireStreamUntil=mode==='stream'?100:0,rapidFireUntil=mode==='rapid'?100:0,blueFireballUntil=0,
  activeMouseButtons=mouse?1:0,getBreathMouthWorld=v=>v,pointer=new THREE.Vector3(30,0,0),camera={position:new THREE.Vector3(0,0,181)},
  E08_FINALE_WAVE=17,centerCityActive=()=>wave>=17,guardianActive=()=>true,paved=false,facing=1,padHeading=pad?{x:1,y:0}:null;
 let dragonVelX,dragonVelY,paused,dragonStun,cooldown=0,elapsed=0,count=0;
 ${part('function shotHeading','sessionStats.shots++;')}
 count++;}
 return (dt,vx,vy,p=false,stun=0)=>{
  dragonVelX=vx;dragonVelY=vy;paused=p;dragonStun=stun;elapsed+=dt;
  ${part('const isFiringContinuous=','soundEngine.setFlameStreamAudio(isFiringContinuous')}
  ${part('cooldown=Math.max(0,cooldown-dt);const move=', 'const move=dragonStun>0?0:Number(input.isDown(ACTIONS.RIGHT))')}
  return count;
 };`);
let cases=0;
for(const hz of [30,60,120])for(let wave=1;wave<=22;wave++)for(const mode of ['standard','rapid','stream','mega']){
 const counts=[];
 for(const device of ['key','pad','mouse']){
  const input=createInputState(),ctrl=createGamepadInput(input),pad={mapping:'standard',index:0,id:'Xbox',connected:true,axes:[0,0,1,0],buttons:[]};
  pad.axes[2]=0;ctrl.poll([pad]);pad.axes[2]=1;
  if(device==='pad'){pad.buttons[7]={value:1};ctrl.poll([pad]);}
  if(device==='key')input.keyDown('Space');
  const step=run(T,input,ACTIONS,shotProfile,wave,mode,device==='pad',device==='mouse');
  const held=device!=='mouse'||mode!=='standard';
  let total=0;
  for(const [x,y] of [[36,0],[45,-126],[65,24],[-30,0],[0,0],[52,0]]){
   const start=total;
   for(let i=0;i<hz;i++)total=step(1/hz,x,y);
   assert(held?total-start>=9:total===0);
  }
  counts.push(total);
  for(let i=0;i<hz;i++)assert.equal(step(1/hz,0,0,i<hz/2,i>=hz/2?1:0),total);
  cases++;
 }
 assert.equal(counts[0],counts[1]);if(mode!=='standard')assert.equal(counts[1],counts[2]);
}
console.log('PASS',cases,'input / wave / mode / Hz combinations, including paused and stunned gates');
