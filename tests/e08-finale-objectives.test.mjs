import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import {createFinaleObjectives} from '../src/simulation/e08-finale-objectives.js';
import {requiredRescueGate} from '../src/simulation/e08-rescue-gate.js';
import {classifyWaveGates} from '../src/simulation/meteor-admission.js';

const roster={armada:['central-colossus','west','east','midground','background'],
 satellites:Array.from({length:12},(_,index)=>`satellite-${index+1}`),warships:['dread-1','dread-2','ship-1','ship-2']};
const clear=(tracker,ids,player=true)=>ids.forEach(id=>tracker.retire(id,player?'projectile':'ground',player,3));

test('Wave 17 objective roster survives first-contact attribution, diagnostics and retry',()=>{
 const objective=createFinaleObjectives();
 objective.start(roster);
 clear(objective,roster.satellites);
 assert.equal(objective.gate({bossDefeated:true}),'final-armada');
 clear(objective,roster.armada.slice(1),false);
 clear(objective,['central-colossus']);
 assert.equal(objective.gate({bossDefeated:true}),'final-warships');
 clear(objective,roster.warships);
 assert.equal(objective.gate({bossDefeated:false}),'final-armada');
 for(const state of [{airborne:true},{escort:true},{pendingContacts:true}]){
  assert.equal(objective.gate({bossDefeated:true,...state}),'final-threat-drain');
 }
 assert.equal(objective.gate({bossDefeated:true}),'final-recovery');
 assert.equal(objective.retire('central-colossus','ground',false,9),false);
 assert.deepEqual(objective.snapshot().targets[0].outcome,{source:'projectile',player:true,at:3});
 objective.reset();assert.equal(objective.gate({bossDefeated:true}),'final-objectives');
 objective.start(roster);clear(objective,['central-colossus'],false);
 assert.equal(objective.gate({bossDefeated:true}),'final-objective-failed');
});

test('The production Wave 17 progression holds incomplete or pending objectives and defeats a missed Colossus',()=>{
 const source=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
 const start=source.indexOf('function updateWaveProgress('),end=source.indexOf('\nfunction newWave(',start);
 assert.ok(start>=0&&end>start);
 function run(gate){
  const state={active:true,paused:false,wave:17,E08_FINALE_WAVE:17,rallyLoop:false,
   referenceCampaignFixture:false,freeFlightMode:false,trainingMissions:{isActive:()=>false},chapterSettlement:{active:false},
   tacticalTrialActive:false,patrolCampaign:()=>false,patrolDefense:{isDestroyed:false},
   dd04Contacts:{size:0},dd04DeferredInputs:new Set(),guardianActive:()=>false,
   isChapterEnd:()=>false,waveStats:[],orbitalTheater:{allSatellitesDestroyed:()=>true,setBattery(){}},
   finalSquadron:{clear(){}},satellitesCleared:false,shots:[],sound(){},message(){},elapsed:0,between:0,
   finaleAscentPrompted:false,currentFinaleGate:()=>gate,won:false,reason:null,
   winGame(){state.won=true;},gameOver(reason){state.reason=reason;state.active=false;}};
  runInNewContext(source.slice(start,end)+'\nfor(let tick=0;tick<60;tick++)updateWaveProgress(.05);',state,{timeout:1000});
  return state;
 }
 for(const gate of ['final-armada','satellites','final-warships','final-threat-drain']){
  assert.equal(run(gate).won,false);
 }
 assert.equal(run('final-objective-failed').reason,'finale');
 assert.equal(run('final-recovery').won,true);
});


test('Production progression distinguishes required normal rescue from reference fixture',()=>{
 const source=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
 const start=source.indexOf('function updateWaveProgress('),end=source.indexOf('\nfunction newWave(',start);
 const update=source.slice(start,end);
 function run(wave,progress,{reference=false,live=false}={}){
  const state={active:true,paused:false,wave,E08_FINALE_WAVE:17,rallyLoop:false,
   referenceCampaignFixture:reference,freeFlightMode:false,trainingMissions:{isActive:()=>false},
   chapterSettlement:{active:false},tacticalTrialActive:false,patrolCampaign:()=>false,
   patrolDefense:{isDestroyed:false},dd04Contacts:{size:0},dd04DeferredInputs:new Set(),
   requiredRescueGate,classifyWaveGates,evacuationChapter:{requiredProgress:()=>progress,isActive:()=>live},
   guardianActive:()=>false,isChapterEnd:()=>false,waveStats:[],orbitalTheater:{getBattery:()=>0},
   remaining:0,meteors:[],updateMeteorEncounter(){},sound(){},message(){},
   between:0,elapsed:0,rallyRecoveryChoice:false,rallyShieldQueued:false,updateHud(){},newWave(){},
   readCampaignDifficulty:()=> 'normal',reason:null,gameOver(reason){state.reason=reason;state.active=false;}};
  runInNewContext(update+'\nfor(let tick=0;tick<60;tick++)updateWaveProgress(.05);',state,{timeout:1000});
  return state;
 }
 for(let wave=9;wave<=12;wave++){
  const required=wave-8;
  const complete={started:true,completed:true,required,retired:required,escaped:required};
  assert.equal(run(wave,{...complete,completed:false,retired:required-1}).wave,wave);
  for(const escaped of new Set([0,required-1,required])){
   const result=run(wave,{...complete,escaped});
   assert.equal(result.reason,null);assert.equal(result.wave,wave+1);
  }
  assert.equal(run(wave,null).wave,wave);
  assert.equal(run(wave,complete).wave,wave+1);
  assert.equal(run(wave,null,{reference:true}).wave,wave+1);
  assert.equal(run(wave,null,{reference:true,live:true}).wave,wave);
 }
});
