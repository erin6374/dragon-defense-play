import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {createEvacuationChapter} from '../src/simulation/evacuation-chapter.js';
import {verifyRescueFrame} from '../src/core/evaluation-rescue-trace.js';
import {planEscortMeteor,stepEscortFlight} from '../src/simulation/escort-flight.js';

test('Chinook lands, boards and remains visible in a following camera after safe credit',()=>{
 const scene=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(42,16/9,.1,800);
 const events=[];
 const chapter=createEvacuationChapter({scene,playerCamera:()=>camera,message(){},sound(){},ignite(){},flashAt(){},
  emitImpact(){},onChopperEscaped:(run,secondary)=>events.push({run,secondary})});
 const view=(position,xOffset=0)=>{
  camera.position.set(position[0]+xOffset,position[1]+5,position[2]+35);
  camera.lookAt(position[0]+xOffset,position[1],position[2]);camera.updateMatrixWorld(true);
  return chapter.observePlayerView(camera);
 };
 let elapsed=0;
 function step(){elapsed+=1/60;chapter.update(1/60,elapsed,[]);return chapter.getStats();}
 view([0,8,18]);
 chapter.startSecondaryEscort(1);
 const arrival=chapter.getStats();
 assert.equal(arrival.phase,'approach');assert.ok(arrival.chopperPos[1]>20);
 assert.equal(chapter.observePlayerView(camera),false);
 let previous=arrival;
 const phases=new Set([arrival.phase]);
 let visibleApproach=false;
 for(let frame=0;frame<2700&&!previous.departure.active;frame++){
  const sample=step();phases.add(sample.phase);
  if(sample.phase==='approach')visibleApproach ||= chapter.observePlayerView(camera);
  assert.equal(sample.aircraftId,arrival.aircraftId);
  assert.ok(Math.hypot(...sample.chopperPos.map((value,i)=>value-previous.chopperPos[i]))<.4);
  previous=sample;
 }
 assert.deepEqual([...phases],['approach','loading','escort','safe_escaped']);
 assert.ok(visibleApproach);
 assert.deepEqual(events,[{run:1,secondary:true}]);
 assert.ok(previous.departure.active);
 chapter.startSecondaryEscort(2);
 assert.ok(chapter.isActive(),'Queued escort must keep the gate closed');
 for(let frame=0;frame<360;frame++){
  const sample=step();
  assert.equal(sample.aircraftId,arrival.aircraftId);
  assert.ok(view(sample.chopperPos));
  assert.ok(chapter.getStats().departure.visible);
 }
 const departure=chapter.getStats();
 assert.ok(departure.chopperPos[1]>arrival.chopperPos[1]+90);
 assert.equal(view(departure.chopperPos,170),false);
 const next=chapter.getStats();
 assert.equal(next.phase,'approach');
 assert.equal(next.aircraftId,arrival.aircraftId+1);
 assert.deepEqual(events,[{run:1,secondary:true}]);
});

test('an escort meteor keeps one velocity from the world ceiling to the aircraft forecast',()=>{
 const speed=38;
 for(const dir of [-1,1])for(const altitude of [2,45,89]){
  const start={x:dir*14,y:altitude,z:18},gust={x:8,y:-7,z:4},origin={x:start.x+6,y:375,z:start.z};
  const intercept=planEscortMeteor(start,dir,gust,origin,speed);
  const motion=stepEscortFlight(start,dir,gust,intercept.seconds);
  assert.ok(Math.abs(Math.hypot(...Object.values(intercept.velocity))-speed)<1e-6);
  for(const axis of ['x','y','z']){
   assert.ok(Math.abs(origin[axis]+intercept.velocity[axis]*intercept.seconds-motion.position[axis])<1e-6);
  }
 }
});

test('the monitored retirement frame preserves aircraft identity and world continuity',()=>{
 const last={aircraftId:7,elapsed:48,chopperPos:[150,93,18],view:[76,40,105],
  departure:{active:true,visible:true},inFrustum:true,totalCrashed:0};
 const retired={...last,elapsed:48+1/30,chopperPos:[151.6,93.3,18],view:[76.2,40,105],
  departure:{active:false,visible:false},inFrustum:false,retirementReason:'outside-player-view'};
 assert.doesNotThrow(()=>verifyRescueFrame(last,retired));
 assert.throws(()=>verifyRescueFrame(last,{...retired,chopperPos:[350,93,18]}),/position jumped/);
 assert.throws(()=>verifyRescueFrame(last,{...retired,view:[-124,40,105]}),/camera jumped/);
 assert.throws(()=>verifyRescueFrame(last,{...retired,inFrustum:true}),/disappeared/);
 assert.throws(()=>verifyRescueFrame(last,{...retired,aircraftId:8}),/identity changed/);
});
