import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url)),src=fs.readFileSync(path.join(root,'src/game.js'),'utf8');
const load=p=>import(pathToFileURL(path.join(root,'src',p)));
const {createMeteorEncounter,meteorBarrageWarning}=await load('simulation/meteor-encounters.js');
const {paceGuardianEncounter}=await load('simulation/guardian-campaign.js');
const {admitMeteorBatch}=await load('simulation/meteor-admission.js');
const i=src.indexOf('function updateMeteorEncounter('),j=src.indexOf('function spawnMeteor(',i);
const body=src.slice(i,j);
function harness(wave,difficulty,seed,{guardian=true,reference=false,rally=false,pending=0,escort=false}={}){
 const encounter=paceGuardianEncounter(createMeteorEncounter(wave,difficulty,{campaign:'e08',opening:true,physical:true}),wave,difficulty,seed);
 const state=new Function('meteorEncounter','wave','difficulty','guardian','referenceCampaignFixture','rallyLoop','pending','escort','meteorBarrageWarning','admitMeteorBatch',`
 const meteors=[],warnings=[],admitted=[],scene={children:[],add(o){this.children.push(o);o.parent=this},remove(o){this.children.splice(this.children.indexOf(o),1);o.parent=null}};
 let remaining=meteorEncounter.entries.length,spawnTimer=0,nextBarrageRockId=0;const patrolRoofsClaimed=new Set();
 const waveStats=[{progression:{admitted:0,pending:remaining,capacityWaitSeconds:0}}],MAX_PLAYABLE_METEORS=24,dd04Contacts={size:pending},dd04DeferredInputs=new Set();
 const guardianActive=()=>guardian,readCampaignDifficulty=()=>difficulty,evacuationChapter={isActive:()=>escort};
 const reservedMeteorSlots=()=>meteors.length+meteors.filter(m=>m.encounterStage==='parent').length;
 const sound=()=>warnings.push({at:meteorEncounter.clock,number:meteorEncounter.announced});
 const launchBarrageRock=entry=>{admitted.push({at:meteorEncounter.clock,barrage:entry.barrage,stage:entry.stage,lane:entry.lane});const mesh={};scene.add(mesh);meteors.push({mesh,encounterStage:entry.stage,entry});return true};
 ${body}
 return {meteors,scene,warnings,admitted,encounter:meteorEncounter,tick:dt=>updateMeteorEncounter(dt),get remaining(){return remaining},clear(){for(const m of meteors)scene.remove(m.mesh);meteors.length=0;}};`)(encounter,wave,difficulty,guardian,reference,rally,pending,escort,meteorBarrageWarning,admitMeteorBatch);
 return state;
}
const seeds=[20261201,20261207,20261213];
function run(wave,difficulty,seed,clearDelay){
 const h=harness(wave,difficulty,seed),original=h.encounter.entries.map(e=>({barrage:e.barrage,stage:e.stage,lane:e.lane}));const dt=.05;
 let lastAdmitted=0,emptyAt=null,maxIdle=0;
 for(let step=0;step<12000&&h.remaining;step++){
  h.tick(dt);
  if(h.admitted.length!==lastAdmitted){
   if(emptyAt!==null){maxIdle=Math.max(maxIdle,h.encounter.clock-emptyAt);emptyAt=null;}
   lastAdmitted=h.admitted.length;
  }
  if(h.meteors.length&&h.encounter.clock-h.admitted.at(-1).at>=clearDelay){h.clear();emptyAt=h.encounter.clock;}
 }
 assert.equal(h.remaining,0);assert.deepEqual(h.admitted.map(({barrage,stage,lane})=>({barrage,stage,lane})),original);
 return {wave,difficulty,seed,clearDelay,maxEmptyInterfrontSeconds:+maxIdle.toFixed(3),lastAdmission:+h.encounter.clock.toFixed(3),idleRecovered:+(h.encounter.idleSecondsRecovered??0).toFixed(3),admitted:h.admitted.length,warnings:h.warnings.length};
}
test('Wave 2 matched seed rapid-clear scheduler: no >6s empty interfront gap, unchanged roster and warnings',()=>{
 const rows=[];for(const seed of seeds)for(const difficulty of ['easy','normal','hard'])for(const clearDelay of [1.5,3,8])rows.push(run(2,difficulty,seed,clearDelay));
 console.log('PACING_TELEMETRY '+JSON.stringify(rows));
 assert.ok(rows.every(r=>r.maxEmptyInterfrontSeconds<=6.05));
 assert.ok(rows.every(r=>r.warnings===3));
});
test('opening initial telegraph/within-front timing and occupied, pending, reference, escort and later-wave schedules remain unchanged',()=>{
 for(const opts of [{guardian:false},{reference:true},{rally:true},{pending:1},{escort:true}]){
  const h=harness(2,'normal',20261201,opts);
  const times=h.encounter.entries.map(e=>e.time);
  for(let i=0;i<201;i++){h.tick(.05);h.clear();}
  assert.deepEqual(h.encounter.entries.map(e=>e.time),times);
 }
 const h=harness(10,'normal',20261201);const times=h.encounter.entries.map(e=>e.time);
 for(let i=0;i<600;i++){h.tick(.05);h.clear();}
 assert.deepEqual(h.encounter.entries.map(e=>e.time),times);
 const occupied=harness(2,'normal',20261201);const before=occupied.encounter.entries.map(e=>e.time);
 // Keep meteor and a pickup present; no compression while next front waits.
 for(let i=0;i<150;i++)occupied.tick(.05);
 assert.deepEqual(occupied.encounter.entries.map(e=>e.time),before);
 assert.ok(occupied.admitted[0].at>=before[0]);assert.ok(Math.abs(occupied.admitted[1].at-before[1])<=.05);
});
