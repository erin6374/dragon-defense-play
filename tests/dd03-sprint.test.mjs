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
  const e=paceGuardianEncounter(base,wave,mode,seed);
  assert.deepEqual(e,paceGuardianEncounter(base,wave,mode,seed));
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
