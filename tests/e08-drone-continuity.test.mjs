import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createPoliceDrones} from '../src/simulation/police-drones.js';
test('drone reinforcements stagger, preserve engaged actors across same-class waves and reduce surplus for evacuation',()=>{
 let wave=6,t=0;const scene=new THREE.Scene(),dragon={position:new THREE.Vector3(0,18,15)};
 const ctrl=createPoliceDrones({scene,dragon,getWave:()=>wave,minWave:6,maxWave:17});
 const step=seconds=>{for(let i=0;i<seconds*20;i++){t+=.05;ctrl.update(.05,t,[],[],false)}};
 const live=()=>ctrl.getDrones().filter(d=>!['disengage','crashing','crashed'].includes(d.state));
 step(2.1);assert.equal(live().length,1);step(2);assert.equal(live().length,1);step(3);assert.equal(live().length,2);
 wave=7;const old=live()[0];step(.1);assert.ok(live().includes(old));
 old.loiterTime=1;old.state='pursuit';old.engagementReserve=18;
 dragon.position.copy(old.model.root.position).add(new THREE.Vector3(10,0,0));step(1.5);
 assert.ok(live().includes(old));assert.ok(old.engagementReserve<18);
 wave=9;step(.1);assert.equal(live().length,1);assert.ok(ctrl.getDrones().some(d=>d.state==='disengage'));
 wave=13;step(8);assert.ok(live().length>0);assert.ok(live().every(d=>d.variant==='military'));
 ctrl.reset();assert.equal(ctrl.getDrones().length,0);assert.equal(ctrl.spawnDrone(13).id,1);
});
