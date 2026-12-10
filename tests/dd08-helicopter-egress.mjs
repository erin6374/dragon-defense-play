import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {createHelicopterRescue} from '../src/simulation/helicopter-crash.js';

test('crew take a usable exit when the first doorway opens into a dead end', () => {
  const scene=new THREE.Scene();
  const wreck=new THREE.Group();
  wreck.position.y=1.4;
  const trap={x:0,z:2.1};
  const rescue=createHelicopterRescue({
    scene,
    roofAt:()=>0,
    groundBlocked:(x,z)=>{
      const distance=Math.hypot(x-trap.x,z-trap.z);
      return distance>0.02&&distance<0.34;
    },
    trafficBlocked:()=>false,
    particlesEnabled:()=>false,
  });
  rescue.land({id:1,role:'police',height:1.4,hasGroundExit:true},wreck,{
    exits:[
      {inside:[0,-.62,.6],outside:[0,-1.18,2.1]},
      {inside:[0,-.62,-.6],outside:[0,-1.18,-2.1]},
    ],
    people:2,
  });
  for(let i=0;i<230;i++) rescue.update(1/60);
  const survivors=rescue.stats().survivors;
  assert.equal(survivors.length,2);
  assert.ok(survivors.every(person=>person.visible&&person.distance>4),JSON.stringify(survivors));
  assert.ok(Math.hypot(survivors[0].position[0]-survivors[1].position[0],
    survivors[0].position[2]-survivors[1].position[2])>3);
});
