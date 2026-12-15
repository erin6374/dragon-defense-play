import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createEvacuationChapter} from '../src/simulation/evacuation-chapter.js';
import {createRescueFleet,rescueFleetPlan} from '../src/simulation/rescue-fleet.js';
import {planEscortMeteor,stepEscortFlight} from '../src/simulation/escort-flight.js';

const noop=()=>{};
const dt=1/30;

for(const wave of [3,7,9,13])test(`Wave ${wave} boards and releases a widening formation on one tick`,()=>{
 const scene=new THREE.Scene(),events=[],shots=[];
 const plan=rescueFleetPlan(wave);
 const fleet=createRescueFleet({plan,onEvent:e=>events.push(e),makeActor:(spec,cb)=>createEvacuationChapter({
  scene,fleetSpec:spec,sound:noop,message:noop,ignite:noop,flashAt:noop,emitImpact:noop,
  onChopperEscaped:cb.escaped,onChopperCrashed:cb.crashed,onChopperAborted:cb.aborted,
  spawnEscortThreat:spec.role==='evacuation'?((p,d,g,id,lane)=>shots.push({p:p.toArray(),d,id,lane})):undefined
 })});
 fleet.start();
 let waited=false;
 for(let i=1;i<=2400;i++){
  fleet.update(dt,i*dt,[]);
  const s=fleet.snapshot();
  if(!s.release&&s.aircraft.some(r=>r.flight?.phase==='ready'))waited=true;
  if(s.release&&new Set(shots.map(s=>s.id)).size===s.required)break;
 }
 const result=fleet.snapshot(),formation=result.aircraft.filter(r=>r.role==='evacuation');
 assert.equal(result.release.ids.length,formation.length);
 assert.equal(events.filter(e=>e.event==='formation-takeoff').length,1);
 assert.equal(new Set(formation.map(r=>r.flight.takeoffAt)).size,1);
 assert.equal(new Set(formation.map(r=>r.flight.direction)).size,1);
 assert.equal(new Set(formation.map(r=>r.flight.departureZ)).size,formation.length);
 assert.ok(formation.every(r=>r.flight.pickupCompleted&&r.flight.boardedCount===r.flight.boardingCapacity&&r.flight.boardedCount>0));
 assert.ok(result.release.span>=({3:0,7:48,9:208,13:692})[wave]);
 if(wave!==3)assert.ok(waited,'the first ready transport must wait');
 assert.equal(new Set(shots.map(s=>s.id)).size,formation.length);
});

test('A dead transport and an unreachable pad cannot block ready survivors',()=>{
 const plan=rescueFleetPlan(9);
 const failed=plan.find(row=>row.role==='evacuation'&&row.index===2);
 const downed=plan.find(row=>row.role==='evacuation'&&row.index===1);
 const outcomes=[];
 const fleet=createRescueFleet({plan,resolveSite:s=>s===failed?null:s,onComplete:r=>outcomes.push(r),makeActor:(spec,callbacks)=>{
  let active=true,phase='ready',takeoffAt=null;
  return {start(){if(spec===downed){phase='crashing';}},update(){
    if(active&&spec===downed){phase='crashed';active=false;callbacks.crashed();}
    if(active&&takeoffAt!==null){active=false;callbacks.escaped();}
   },releaseTakeoff(time){takeoffAt=time;return true;},getStats(){return {phase,active,takeoffAt,landingPoint:[spec.landingX,1,18]};}};
 }});
 fleet.start();for(let i=0;i<60;i++)fleet.update(1,i,[]);
 assert.deepEqual(outcomes,[{escaped:1,crashed:1,aborted:1}]);
 assert.equal(fleet.snapshot().release.ids.length,1);
});

test('A meteor intercept forecast follows the same lateral lane at constant world-space speed',()=>{
 const aircraft={x:-104,y:5,z:14},origin={x:28,y:375,z:14},gust={x:2,y:5,z:-3},lane=18,convoy={anchorX:104,slotOffsetX:-20,rate:0.038};
 const forecast=planEscortMeteor(aircraft,1,gust,origin,38,lane,convoy);
 assert.ok(Math.abs(Math.hypot(...Object.values(forecast.velocity))-38)<1e-6);
 let position=aircraft,remaining=gust,convoyState=convoy;
 for(let n=0;n<120;n++)({position,gust:remaining,convoy:convoyState}=stepEscortFlight(position,1,remaining,forecast.seconds/120,lane,convoyState));
 assert.ok(Math.hypot(...Object.keys(position).map(axis=>position[axis]-forecast.target[axis]))<1e-8);
});

test('Airborne convoy tightens span in flight and optional escort loss cannot block passenger completion',()=>{
 const scene=new THREE.Scene(),completions=[];
 const plan=rescueFleetPlan(12);
 const fleet=createRescueFleet({plan,onComplete:r=>completions.push(r),makeActor:(spec,cb)=>createEvacuationChapter({
  scene,fleetSpec:spec,sound:noop,message:noop,ignite:noop,flashAt:noop,emitImpact:noop,
  beginCrash:()=>({}),flyCrash:()=>true,landCrash:noop,
  onChopperEscaped:cb.escaped,onChopperCrashed:cb.crashed,onChopperAborted:cb.aborted,
  supportFire:spec.role==='support'?()=>({x:0,y:18,z:17}):undefined
 })});
 fleet.start();
 let launchSpan=null,tightSpan=Infinity;
 for(let i=1;i<=1800;i++){
  fleet.update(dt,i*dt,[]);
  const s=fleet.snapshot();
  if(s.release&&launchSpan===null){
   launchSpan=s.release.span;
   // Crash one optional escort immediately after takeoff and leave it crashing
   const sup=s.aircraft.find(r=>r.role==='support'&&r.state==='live');
   if(sup)fleet.actorFor(sup.id)?.crashChopper?.({mode:'tail-rotor',fatal:true,lift:0.2,yawRate:2,bank:0.3,impulse:[0,-2,0]});
  }
  const evacs=s.aircraft.filter(r=>r.role==='evacuation'&&r.state==='live'&&r.flight?.phase==='escort');
  if(evacs.length>=2){
   const xs=evacs.map(r=>r.flight.chopperPos[0]);
   tightSpan=Math.min(tightSpan,Math.max(...xs)-Math.min(...xs));
  }
  fleet.observePlayerView({matrixWorldInverse:new THREE.Matrix4(),projectionMatrix:new THREE.Matrix4(),updateMatrixWorld(){}});
  if(s.completed)break;
 }
 const finalSnap=fleet.snapshot();
 assert.ok(finalSnap.completed,'Required completion gate must close even after support loss');
 assert.equal(completions.length,1);
 assert.ok(launchSpan>=300&&tightSpan<launchSpan*0.65,`Expected airborne span to tighten noticeably: launch=${launchSpan}, tight=${tightSpan}`);
});
