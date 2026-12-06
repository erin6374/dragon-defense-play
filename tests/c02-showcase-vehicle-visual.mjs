import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildRoadVehicle,buildPerson,animatePerson,captureVehicleResources,releaseVehicleResources,setRoadVehicleNight} from '../src/rendering/realistic-vehicles.js';
test('showcase vehicle trim retains steering and borrowed geometry',()=>{
 const baseline=new T.Group(),next=new T.Group(),opts={length:3.9,bodyHex:0x385470,style:'sedan'};
 buildRoadVehicle(T,baseline,opts);buildRoadVehicle(T,next,{...opts,showcaseVisual:{metalness:.42,roughness:.30}});
 assert.equal(next.userData.frontSteer.length,baseline.userData.frontSteer.length);
 assert.equal(next.userData.brakes.length,baseline.userData.brakes.length);
 const count=o=>{let n=0;o.traverse(x=>{if(x.isMesh)n++});return n;};
 assert.equal(count(next)-count(baseline),5);
 setRoadVehicleNight(next,.85);assert.equal(next.userData.headlightBeam.visible,true);
 const borrowed=new T.BoxGeometry(),mesh=new T.Mesh(borrowed,new T.MeshStandardMaterial());next.add(mesh);let disposed=false;borrowed.addEventListener('dispose',()=>disposed=true);
 captureVehicleResources(T,next,x=>x===borrowed);releaseVehicleResources(next);assert.equal(disposed,false);borrowed.dispose();
});
test('civilian palette and backpack preserve existing pose hierarchy and root transform',()=>{
 const a=buildPerson(T,0),b=buildPerson(T,0,true);
 assert.equal(a.userData.limbs.length,b.userData.limbs.length);
 animatePerson(a,1,true,true);animatePerson(b,1,true,true);
 assert.deepEqual(a.userData.limbs.map(x=>x.rotation.toArray()),b.userData.limbs.map(x=>x.rotation.toArray()));
 assert.deepEqual(a.scale.toArray(),b.scale.toArray());
 assert.equal(b.children.length,a.children.length+1);
});
