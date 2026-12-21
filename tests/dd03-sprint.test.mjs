import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMeteorEncounter} from '../src/simulation/meteor-encounters.js';
import {paceGuardianEncounter} from '../src/simulation/guardian-campaign.js';
import {stormRegion,pendingStorm} from '../src/simulation/meteor-storm-plan.js';
import {createInputState,ACTIONS} from '../src/input/actions.js';
import {createGamepadInput} from '../src/input/gamepad.js';
import * as THREE from 'three';
test('144 plans keep every parent, pickup, forecast and independent evacuation route',()=>{
 for(const seed of [20261201,20261207,20261219])for(const mode of ['easy','normal','hard'])for(let wave=1;wave<=16;wave++){
  const base=createMeteorEncounter(wave,mode,{campaign:'e08',physical:true});
  const e=paceGuardianEncounter(base,wave,mode,seed,{campaign:'e08'});
  assert.deepEqual(e,paceGuardianEncounter(base,wave,mode,seed,{campaign:'e08'}));
  if(wave>=9&&wave<=12){assert.deepEqual(e.entries,base.entries);continue;}
  if(wave===2){assert.equal(e.entries.length,base.entries.length+2);continue;}
  assert.equal(e.entries.length,base.entries.length);
  for(const [i,entry] of e.entries.entries()){
   assert.ok(!i||entry.time>e.entries[i-1].time);
   const {time,routeStep,...actual}=entry,{time:old,...expected}=base.entries[i];assert.deepEqual(actual,expected);
   if(entry.stage!=='parent')continue;
   const front=e.barrages[entry.barrage-1];
   const forecast=pendingStorm({...e,clock:front.time-.01},wave);
   assert.ok(forecast.regions.some(r=>r.offset===stormRegion(wave,entry).offset));
   if(wave>=5&&i&&entry.barrage===e.entries[i-1].barrage)assert.ok(time-e.entries[i-1].time>.83);
  }
 }
});
test('Xbox trigger and right stick sustain fire through reversal and independent keyboard/touch releases',()=>{
 const state=createInputState();let aimed=false;
 const pad={mapping:'standard',connected:true,index:0,id:'fixture',axes:[0,0,0,0],buttons:[]};
 const controller=createGamepadInput(state,{onAim:()=>aimed=true});
 controller.poll([pad]);state.keyDown('Space');state.press(ACTIONS.FIRE,'touch');
 pad.buttons[7]={value:1};pad.axes=[1,-1,.6,0];controller.poll([pad]);state.keyUp('Space');state.release(ACTIONS.FIRE,'touch');
 assert.ok(aimed&&state.isDown(ACTIONS.RIGHT)&&state.isDown(ACTIONS.UP));
 pad.axes=[-1,1,0,0];controller.poll([pad]);assert.ok(state.isDown(ACTIONS.FIRE)&&state.isDown(ACTIONS.LEFT)&&state.isDown(ACTIONS.DOWN));
 controller.poll([]);assert.equal(state.pressed.size,0);
});
test('ordinary shot sweeps its final partial tick within finite range before expiry',()=>{
 const host=readFileSync('src/game.js','utf8');
 const block=host.slice(host.indexOf('const ordinaryStep='),host.indexOf('if(!s.hostile&&policeDrones.applyBreath'));
 const step=new Function('s','dt','wave','E08_FINALE_WAVE',block+'return ordinaryStep;');
 for(const speed of [128,144]){
  const s={life:.004,vel:new THREE.Vector3(speed,0,0),mesh:{position:new THREE.Vector3()}};
  assert.ok(step(s,1/60,12,17));assert.ok(s.life>0);assert.equal(s.mesh.position.x,.004*speed);
 }
 assert.ok(host.indexOf('if(ordinaryStep&&s.life>0)')>host.indexOf('const t=projectedMeteorHit(defensePrevious'));
});
import {guardianRecovery} from '../src/simulation/guardian-campaign.js';
test('recovery radar counts down to real Guardian front and suppresses unscheduled chapter choices',()=>{
 const host=readFileSync('src/game.js','utf8');
 const block=host.slice(host.indexOf('const nextWave=between>0'),host.indexOf('const warning=',host.indexOf('const nextWave=between>0')));
 const radar=new Function('wave','between','plannedMeteorEncounter','guardianRecovery','pendingStorm','readCampaignDifficulty',`
 const E08_FINALE_WAVE=17,canForecast=true,chapterSettlement={active:false},guardianActive=()=>true,isChapterEnd=w=>w%4===0;
 ${block}
 return forecast;`);
 for(const mode of ['easy','normal','hard'])for(let wave=1;wave<17;wave++){
  const plan=w=>paceGuardianEncounter(createMeteorEncounter(w,mode,{campaign:'e08',physical:true}),w,mode,314,{campaign:'e08'});
  const f=radar(wave,1,plan,guardianRecovery,pendingStorm,()=>mode);
  if(wave%4===0)assert.equal(f,null);
  else assert.equal(f.eta,guardianRecovery(wave,mode)-1+plan(wave+1).entries[0].time);
 }
});
test('vertical lead damps pullout, respects ground clearance and keeps fallback framing',()=>{
 const host=readFileSync('src/game.js','utf8'),start=host.indexOf('if(combatTracking){');
 const follow=new Function('THREE','combatLookY','dragonVelY','y','cameraDt','combatTracking',`
 const dragon={position:{y}},guardianActive=()=>true;
 ${host.slice(start,host.indexOf('const isWaveClearing=',start))}
 return verticalVelocityLead;`);
 const run=hz=>{let lead=0;for(let i=0;i<hz;i++)lead=follow(THREE,lead,-66,100,1/hz,true);return lead;};
 const dive=run(60);
 assert.ok(dive>=-6&&dive<-5.9);
 assert.ok(Math.abs(run(30)-run(120))<1e-6);
 const pullout=follow(THREE,dive,24,100,1/60,true);
 assert.ok(pullout>dive&&pullout-dive<1.5);
 assert.equal(follow(THREE,0,-66,4,1/60,true),0);
 assert.equal(follow(THREE,0,-66,100,1/60,false),-4.2);
});
import {createRescueFleet,rescueFleetPlanE08} from '../src/simulation/rescue-fleet.js';
test('W12 escape credit cannot finish a visible departure, even after a long gap in renders',()=>{
 let completions=0;
 const fleet=createRescueFleet({plan:rescueFleetPlanE08(12),onComplete:()=>completions++,
  makeActor(spec,events){
   let visible=true;
   return {start(){if(spec.requiredGate)events.escaped()},update(){},reset(){},
    getStats:()=>({active:!spec.requiredGate,phase:'departure',departure:{active:visible}}),
    observePlayerView(camera){visible=camera.has(spec.id)}};
  }});
 fleet.start();
 for(let t=1;t<=92;t++)fleet.update(1,t,[]);
 assert.deepEqual(fleet.requiredProgress(),{required:4,escaped:4,retired:0,completed:false,started:true});
 fleet.observePlayerView(new Set(['w12-evacuation-4']));fleet.update(1,93,[]);
 assert.equal(fleet.requiredProgress().retired,3);assert.equal(completions,0);
 fleet.observePlayerView(new Set());fleet.update(1,94,[]);fleet.update(1,95,[]);
 assert.equal(fleet.requiredProgress().retired,4);assert.equal(completions,1);
 fleet.reset();assert.equal(fleet.requiredProgress().retired,0);
});
