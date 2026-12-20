import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createEvacuationChapter} from '../src/simulation/evacuation-chapter.js';
import {createRescueFleet,rescueFleetPlanE08} from '../src/simulation/rescue-fleet.js';
import {createHelicopterRescue} from '../src/simulation/helicopter-crash.js';
import {requiredRescueGate} from '../src/simulation/e08-rescue-gate.js';

// Real production aircraft/boarding/formation/frustum lifecycle in a protected
// scene. Threat launch requests are observed but their meteors are not admitted;
// this validates transport continuity, NOT combat difficulty or real player skill.
for(let wave=9;wave<=12;wave++)test('E08 W'+wave+' completes '+(wave-8)+' real passenger pickups, escapes and camera-exit retirements',()=>{
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-470,470,150,-150,.1,1600);
 camera.position.set(0,100,600);camera.lookAt(0,100,0);camera.updateMatrixWorld();
 const required=wave-8,completion=[],events=[],threats=new Set(),observed=new Map(),passengers=[];
 const fleet=createRescueFleet({plan:rescueFleetPlanE08(wave),onComplete:r=>completion.push(r),onEvent:e=>events.push(e),makeActor:(spec,cb)=>createEvacuationChapter({
  scene,fleetSpec:spec,sound(){},message(){},ignite(){},flashAt(){},emitImpact(){},
  onChopperEscaped:(run,secondary,rescue)=>{if(spec.role==='evacuation')passengers.push(rescue);cb.escaped();},
  onChopperCrashed:cb.crashed,onChopperAborted:cb.aborted,
  spawnEscortThreat:spec.role==='evacuation'?((p,d,g,id)=>threats.add(id)):undefined
 })});
 assert.equal(requiredRescueGate(wave,fleet.requiredProgress()),'pending');
 fleet.start();
 const dt=1/30;let sawPendingAfterEscape=false;
 for(let i=1;i<=3600;i++){
  fleet.update(dt,i*dt,[]);fleet.observePlayerView(camera);
  const snapshot=fleet.snapshot(),progress=fleet.requiredProgress();
  if(progress.escaped===required&&!progress.completed){sawPendingAfterEscape=true;assert.equal(requiredRescueGate(wave,progress),'pending');}
  for(const aircraft of snapshot.aircraft.filter(a=>a.role==='evacuation'&&a.flight)){
   const flight=aircraft.flight,prior=observed.get(aircraft.id)??{phases:new Set(),flight:null,departureFrames:0};
   prior.phases.add(flight.phase);
   if(flight.departure.active&&prior.flight?.departure.active){
    assert.equal(flight.departure.visible,true,'aircraft vanished before leaving the camera');
    if(flight.inPlayerView&&prior.flight.inPlayerView&&Math.hypot(...flight.chopperPos.map((x,j)=>x-prior.flight.chopperPos[j]))>0.01)prior.departureFrames++;
   }
   prior.flight=flight;observed.set(aircraft.id,prior);
  }
  if(snapshot.completed)break;
 }
 const s=fleet.snapshot(),actors=s.aircraft.filter(a=>a.role==='evacuation');
 assert.equal(s.required,required);assert.equal(s.escaped,required);assert.equal(s.crashed,0);assert.equal(s.aborted,0);assert.ok(s.completed);
 assert.equal(requiredRescueGate(wave,fleet.requiredProgress()),'complete');assert.ok(sawPendingAfterEscape);
 assert.deepEqual(completion,[{escaped:required,crashed:0,aborted:0}]);
 assert.equal(passengers.length,required);assert.equal(new Set(passengers.map(r=>r.id)).size,required);
 assert.ok(passengers.every(r=>r.passengers>0));assert.equal(threats.size,required);
 assert.equal(s.release.ids.length,required);assert.equal(new Set(actors.map(a=>a.flight.takeoffAt)).size,1);
 for(const actor of actors){
  assert.equal(actor.state,'retired');assert.equal(actor.flight.retirementReason,'outside-player-view');assert.equal(actor.flight.departure.visible,false);
  assert.ok(actor.flight.pickupCompleted&&actor.flight.boardedCount===actor.flight.boardingCapacity);
  const proof=observed.get(actor.id);assert.ok(proof.phases.has('loading')&&proof.phases.has('escort')&&proof.phases.has('safe_escaped'));
  assert.ok(proof.departureFrames>0,'no continuous visible departure for '+actor.id);
 }
 assert.equal(events.filter(e=>e.event==='formation-takeoff').length,1);
 fleet.reset();assert.equal(requiredRescueGate(wave,fleet.requiredProgress()),'pending');assert.equal(fleet.snapshot().escaped,0);
});

// Physical, swept meteor contact drives the production crash/debris lifecycle;
// do not force crash callbacks or settle the fleet manually.
for(const losses of [1,4])test('W12 real physical collisions permit '+losses+' transport losses and resolve the operation',()=>{
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-470,470,150,-150,.1,1600);
 camera.position.set(0,100,600);camera.lookAt(0,100,0);camera.updateMatrixWorld();
 const completion=[],hitIds=new Set(),escaped=[],crashes=[];
 const rescue=createHelicopterRescue({scene,roofAt:()=>0,groundBlocked:()=>false,trafficBlocked:()=>false,particlesEnabled:()=>false});
 const fleet=createRescueFleet({plan:rescueFleetPlanE08(12),onComplete:r=>completion.push(r),
  makeActor:(spec,cb)=>createEvacuationChapter({scene,fleetSpec:spec,sound(){},message(){},ignite(){},flashAt(){},emitImpact(){},
   beginCrash:(root,velocity,damage,support)=>rescue.begin(root,velocity,{escort:!support,role:support?'fire-support':'escort-chinook',variant:support?2:0,damage}),
   flyCrash:(...args)=>rescue.fly(...args),landCrash:(plan,wreck,exits)=>rescue.land(plan,wreck,{exits,people:9}),
   onChopperEscaped:(run,secondary,rescue)=>{if(spec.role==='evacuation')escaped.push(rescue);cb.escaped();},
   onChopperCrashed:()=>{if(spec.role==='evacuation')crashes.push(spec.id);cb.crashed();},onChopperAborted:cb.aborted})});
 fleet.start();
 for(let tick=1;tick<=4200&&!fleet.requiredProgress().completed;tick++){
  const rocks=[];
  for(const {spec,actor} of fleet.activeActors()){
   const s=actor.getStats();
   if(spec.role!=='evacuation'||spec.index>=losses||s.phase!=='escort'||hitIds.has(spec.id))continue;
   // One physical contact deliberately staged through the rotor; exactly the
   // same swept collision pathway as an independent meteor in ordinary play.
   const position=new THREE.Vector3(...s.chopperPos).add(new THREE.Vector3(0,2,0));
   rocks.push({mesh:{position},vel:new THREE.Vector3(0,-40,0),size:12});
   hitIds.add(spec.id);
  }
  fleet.update(1/30,tick/30,rocks);fleet.observePlayerView(camera);
 }
 const s=fleet.snapshot();
 assert.equal(hitIds.size,losses);assert.equal(s.crashed,losses);assert.equal(s.escaped,4-losses);
 assert.equal(crashes.length,losses);assert.equal(escaped.length,4-losses);assert.ok(escaped.every(r=>r.passengers>0));
 assert.deepEqual(completion,[{escaped:4-losses,crashed:losses,aborted:0}]);assert.equal(requiredRescueGate(12,fleet.requiredProgress()),'complete');
 assert.ok(s.aircraft.filter(a=>a.role==='evacuation').every(a=>a.state==='retired'));
 rescue.clear();fleet.reset();
});
