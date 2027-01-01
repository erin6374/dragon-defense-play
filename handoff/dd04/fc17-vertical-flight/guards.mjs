import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {createAdvancedFlight}=await import(pathToFileURL(resolve('src/dragon/advanced-flight.js')));
const src=readFileSync('src/game.js','utf8');
const opt=src.match(/extendedClimb:([^,]+),/)[1];
const gate=Function('ccFlight','guardianActive','flightProfile','return '+opt);
for(const city of [true,false])for(const guard of [true,false])for(const profile of ['classic','assisted'])
 assert.equal(gate(city,()=>guard,profile),city&&guard&&profile==='assisted');
const block=src.slice(src.indexOf('function cancelChapterCinematic()'),src.indexOf('return true;',src.indexOf('function closeChapterTransition('))+12);
const close=Function('document',`
 let cinematicGeneration=10,cinematicTimeout=null,paused=true,cinematicActive=true,postCutsceneWave=null;
 const updateGuardianHud=()=>{};
 ${block}
 }
 return id=>[closeChapterTransition(id),paused,cinematicActive,cinematicGeneration];`)({getElementById:()=>({classList:{remove(){}}})});
assert.deepEqual(close(9),[false,true,true,10]);
assert.deepEqual(close(10),[true,false,false,11]);
assert.deepEqual(close(10),[false,false,false,11]);
for(const hz of [30,60,120]){
 const flight=createAdvancedFlight(),dt=1/hz;
 function climb(sec,extra={}){
  let vy=0;
  for(let i=0;i<Math.round(sec*hz);i++){
   flight.prepare(dt,{enabled:true,rise:1,move:0});
   const y=24+(vy-24)*Math.exp(-9.2*dt);
   const o=flight.step(dt,{airFloor:true,extendedClimb:true,x:0,vx:0,y,vy,rise:1,move:0,alt:240,ceiling:680,gap:220,energy:0,...extra});
   assert.equal(o.energy,0);vy=o.y;
  }
  return vy;
 }
 for(const override of [{airFloor:false},{extendedClimb:false},{throttleY:.5}]){
  flight.reset();assert(climb(4,override)<=24);
 }
 for(const stop of [()=>flight.reset(),()=>flight.prepare(dt,{enabled:false}),()=>flight.prepare(dt,{enabled:true,burst:1})]){
  assert(climb(3)>37);stop();assert(climb(.7)<=24);
 }
}
console.log('PASS mode gates, short climb, shallow trim, no energy grant, reset, disabled, burst and current closeChapterTransition with stub UI incl stale/duplicate close');
