import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMeteorEncounter,encounterFragmentPlan} from '../src/simulation/meteor-encounters.js';
import {paceGuardianEncounter} from '../src/simulation/guardian-campaign.js';
import {stormRegion,constantStormLaunch} from '../src/simulation/meteor-storm-plan.js';
import {e08PhaseRules} from '../src/simulation/e08-campaign-schedule.js';
import {createFleetEvacuationChapter} from '../src/simulation/rescue-fleet-adapter.js';
import * as THREE from 'three';

// Evaluate actual encounter schedule and constant ballistic flight time, not
// an assumed threat count. Prior af5e0cf used two simultaneous parent entries
// per front (0.72 s apart), PLUS independently targeted per-aircraft streams.
test('sparse corridor fronts are large, breakable, spaced and deterministic across matched seeds',()=>{
 const seeds=[20261201,20261207,20261219];
 for(const difficulty of ['easy','normal','hard'])for(const seed of seeds){
  let previous=0;
  for(let wave=9;wave<=12;wave++){
   const encounter=paceGuardianEncounter(createMeteorEncounter(wave,difficulty,{campaign:'e08',physical:true}),wave,difficulty,seed);
   const parents=encounter.entries.filter(e=>e.stage==='parent');
   assert.ok(parents.length>=previous);previous=parents.length;
   assert.ok(parents.every(e=>e.size>=11&&e.fragmentDepth>=1&&e.lane==='evacuation'));
   assert.ok(new Set(parents.map(e=>stormRegion(wave,e).offset)).size===parents.length);
   assert.ok(parents.every((e,i)=>!i||e.time-parents[i-1].time>=12));
   assert.equal(e08PhaseRules(wave).hunterMeteors,false);
   const flights=parents.map(e=>{
    const region=stormRegion(wave,e);
    const launch=constantStormLaunch(e,{x:region.offset,y:.7,z:16.25+e.corridorZ},difficulty==='easy');
    assert.ok(launch.velocity.y<0&&Math.abs(launch.velocity.x)<2);
    assert.ok(encounterFragmentPlan({...e,encounterStage:e.stage,vel:launch.velocity})?.spread.length===2);
    return {start:e.time,end:e.time+launch.seconds};
   });
   const peak=Math.max(...flights.map(({start})=>flights.filter(f=>f.start<=start&&start<f.end).length));
   assert.ok(peak<=2);assert.equal(encounter.barrages.length,parents.length);
  }
 }
});

test('normal fleet adapter never requests an aircraft-specific meteor, even through actual escort',()=>{
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-470,470,150,-150,.1,1600);
 camera.position.set(0,100,600);camera.lookAt(0,100,0);camera.updateMatrixWorld();
 let targeted=0;const chapter=createFleetEvacuationChapter({scene,campaign:()=> 'e08',fleetWave:()=>12,
  landingClear:()=>true,message(){},sound(){},ignite(){},emitImpact(){},flashAt(){},spawnEscortThreat(){targeted++;}});
 assert.equal(chapter.start(),true);
 for(let tick=1;tick<=3600&&!chapter.requiredProgress().completed;tick++){
  chapter.update(1/30,tick/30,[]);chapter.observePlayerView(camera);
 }
 assert.equal(targeted,0);
 assert.equal(chapter.requiredProgress().escaped,4);
 assert.equal(chapter.requiredProgress().completed,true);
 chapter.reset();
});
