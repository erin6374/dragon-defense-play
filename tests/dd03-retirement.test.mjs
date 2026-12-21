import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createGunships} from '../src/simulation/gunships.js';
test('retirement releases private gunship resources once and keeps shared kit live',()=>{
 const scene=new THREE.Scene(),g=createGunships({scene,getWave:()=>16,dragon:new THREE.Group()});
 const collect=root=>{const out=new Set();root.traverse(o=>{if(o.isMesh){out.add(o.geometry);for(const m of [o.material].flat())out.add(m);}});return out};
 let total=0,disposed=0,duplicates=0,shared=0;
 for(let i=0;i<8;i++){
  const a=g.spawnGunship(),b=g.spawnGunship(),other=collect(b.root);
  for(const item of collect(a.root)){
   const borrowed=other.has(item);if(!borrowed)total++;
   let count=0;
   item.addEventListener('dispose',()=>{if(borrowed)shared++;else disposed++;if(count++)duplicates++;});
  }
  if(i%2)g.triggerEmergencyDescent(a,true);
  g.clear();g.clear();assert.equal(scene.children.length,0);
 }
 console.log({total,disposed,duplicates,shared});
 assert.ok(total>0);assert.equal(disposed,total);assert.equal(duplicates+shared,0);
});
