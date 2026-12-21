import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {createStructuralCity} from '../src/rendering/structural-city.js';

const materials=()=>({getBuilding:(_,color)=>new THREE.MeshStandardMaterial({color}),concrete:new THREE.MeshStandardMaterial(),roof:new THREE.MeshStandardMaterial(),blackMetal:new THREE.MeshStandardMaterial()});
const make=()=>{
 const scene=new THREE.Scene(),city=createStructuralCity(THREE,scene,materials(),{componentRubble:true,sparsePresentationRestore:true});
 const owners=Array.from({length:12},(_,i)=>{
  const x=i*32,w=12,d=16;
  return city.addBuilding({id:'dust-'+i,name:'dust-'+i,viewerParcel:true,rubbleArchetype:['rowhouse','concrete','steel'][i%3],x,z:0,w,d,h:12,stories:4,polys:[[[[x-w/2,-d/2],[x+w/2,-d/2],[x+w/2,d/2],[x-w/2,d/2],[x-w/2,-d/2]]]]});
 });
 city.finalize();
 return {scene,city,owners,mesh:scene.getObjectByName('structural-dust')};
};
test('no component dust without actual local detachment; actual damage emits bounded material-colored dust',()=>{
 const {city,owners,mesh}=make(),b=owners[0];
 city.impact(b,new THREE.Vector3(b.x,40,b.z),.6,.3,{budget:.001});
 city.update(1/60);
 assert.equal(city.stats().dustEmitted,0);
 city.impact(b,new THREE.Vector3(b.x,4,b.front-.02),4,2,{budget:.28});
 const pending=city.stats().dustPendingEvents;
 assert.ok(pending>0&&pending<=48);
 city.update(1/60);
 assert.ok(city.stats().dustEmitted>0&&city.stats().dustEmitted<=24);
 const matrix=new THREE.Matrix4(),position=new THREE.Vector3();
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,matrix);
  position.setFromMatrixPosition(matrix);
  assert.ok(Math.abs(position.x-b.x)<b.w+2);
 }
 const colors=new Set();
 for(let i=0;i<mesh.count;i++)colors.add(mesh.instanceColor.array.slice(i*3,i*3+3).join(','));
 assert.ok(colors.size>=2,'dust is materially differentiated');
 assert.ok(owners.slice(1).every(o=>o.damage===0));
});
test('simultaneous collapse stays within visual and physics caps; dust ages out and reset cancels pending emissions',()=>{
 const {city,owners,mesh}=make();
 for(const b of owners)city.forceDamage(b,1);
 assert.ok(city.stats().dustPendingEvents<=48);
 assert.ok(city.stats().dustDroppedEvents>0);
 let previous=0;
 for(let i=0;i<1800;i++){
  city.update(1/60);
  const s=city.stats();
  assert.ok(s.submittedDustInstances<=96&&s.activeFragments<=220&&s.dustPendingEvents<=48);
  assert.ok(s.dustEmitted-previous<=24);
  previous=s.dustEmitted;
 }
 assert.equal(mesh.count,0);
 assert.equal(city.stats().dustPendingEvents,0);
 assert.equal(city.stats().activeFragments,0);
 for(const b of owners)assert.ok(Math.abs(city.rubbleReport(b).residual)<1e-8);
 city.restore();
 assert.equal(city.stats().dustEmitted,0);
 city.forceDamage(owners[1],1);
 assert.ok(city.stats().dustPendingEvents>0);
 city.setParticlesEnabled(false);
 city.setParticlesEnabled(true);
 city.update(1/60);
 assert.equal(city.stats().dustEmitted,0);
 city.restore();
 assert.equal(mesh.count,0);
});
