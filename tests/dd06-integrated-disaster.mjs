import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createDisasterRealism} from '../src/rendering/disaster-realism-exp.js';
test('distinct contacts are not spatial duplicates; reset clears telemetry',()=>{
 const dr=createDisasterRealism(new THREE.Scene(),{enabled:true});
 const hit=id=>dr.onImpact(0,8,0,1,{surfaceType:'roof',surfaceY:8,eventId:id});
 hit('a');const n=dr.stats().spawnCounts.impact;assert.ok(n>0);
 hit('a');assert.equal(dr.stats().spawnCounts.impact,n);
 hit('b');assert.equal(dr.stats().spawnCounts.impact,2*n);
 assert.equal(dr.stats().dedupedEvents,1);
 dr.reset();assert.equal(dr.stats().dedupedEvents,0);assert.equal(dr.stats().lastSurfaceType,'none');assert.equal(dr.stats().spawnCounts.impact,0);dr.dispose();
});
test('repair below threshold permits subsequent cool damage dust; absent owners pruned',()=>{
 const dr=createDisasterRealism(new THREE.Scene(),{enabled:true});
 const camera=new THREE.PerspectiveCamera();camera.position.set(0,26,114);
 const b={id:'a',damage:.6,x:0,z:0,w:10,d:10,h:10};
 const tick=(buildings=[b])=>{for(let i=0;i<20;i++)dr.update(.06,{camera,buildings});};
 tick();b.damage=0;tick();b.damage=.4;tick();
 assert.equal(dr.stats().spawnCounts.damageDust,1);assert.equal(dr.stats().spawnCounts.heatedDamage,0);
 tick([]);b.damage=.8;tick();assert.equal(dr.stats().spawnCounts.damageDust,1);dr.dispose();
});
test('air intercepts produce no surface rings, opt-out clears stale pools',()=>{
 const dr=createDisasterRealism(new THREE.Scene(),{enabled:true});
 const camera=new THREE.PerspectiveCamera();camera.position.set(0,26,114);
 dr.onBlast(0,30,0,4,true,{surfaceType:'air',surfaceY:30,eventId:'air'});
 dr.update(.06,{camera});assert.equal(dr.stats().ringsAndCraterHalos,0);assert.ok(dr.stats().streaks>0);
 dr.setEnabled(false);dr.setEnabled(true);dr.update(.06,{camera});assert.equal(dr.stats().streaks,0);dr.dispose();
});
