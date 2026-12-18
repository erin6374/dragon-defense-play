import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {createStructuralCity} from '../src/rendering/structural-city.js';
import {rectangle} from '../src/simulation/expanded-architecture-intake.js';
import {createStructureImpactRouting} from '../src/simulation/structure-impact-routing.js';

test('DD06 intake receives the stable city owner and its contact budget once',()=>{
 const material=new THREE.MeshStandardMaterial();
 const bank={getBuilding:()=>new THREE.MeshStandardMaterial(),concrete:material,roof:material,blackMetal:material};
 const city=createStructuralCity(THREE,new THREE.Scene(),bank);
 const owner=city.addBuilding({id:'frontage',x:0,z:0,w:6,d:6,h:8,viewerParcel:true,polys:rectangle(-3,-3,3,3)});
 const neighbor=city.addBuilding({id:'neighbor',x:8,z:0,w:6,d:6,h:8,viewerParcel:true,polys:rectangle(5,-3,11,3)});
 city.finalize();
 let calls=0;
 const viewer={impactBuilding:()=>false};
 const intake=createStructureImpactRouting({city,viewer});
 intake.register(owner,({owner:target,budget,swept})=>{
  calls++;
  assert.equal(target,owner);
  assert.equal(swept,true);
  return city.commitViewerDamage(target,target.damage+budget);
 });
 assert.throws(()=>intake.register({...owner},()=>true),/registered city owner/);
 assert.throws(()=>intake.register(owner,()=>true),/registered city owner/);
 const point=new THREE.Vector3(0,8,0),hit={budget:.22,radius:3,strength:1,swept:true,allowCityFallback:true};
 assert.equal(intake.strike(owner,point,{...hit,budget:NaN}),false);
 assert.equal(intake.strike(owner,point,hit),true);
 assert.equal(calls,1);
 assert.equal(owner.damage,.22);
 assert.equal(neighbor.damage,0);
 city.restore();
 assert.equal(city.buildings[0],owner);
 assert.equal(owner.damage,0);
 assert.equal(intake.strike(owner,point,hit),true);
 assert.equal(calls,2);
});
