import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {createRubbleRealism} from '../src/rendering/rubble-realism.js';

function fixture(id='parcel-a'){
 const owner={id,x:0,z:0,w:20,d:24,h:12,rubbleArchetype:'rowhouse',parts:[]};
 for(let i=0;i<150;i++){
  const pos=new THREE.Vector3((i%15-7)*1.2,1+Math.floor(i/15),((i*7)%17-8)*1.2);
  owner.parts.push({id:i,building:owner,type:i%4?'facade':'slab',state:'falling',position:pos.clone(),original:{position:pos,size:new THREE.Vector3(1.5,2.6,.45)}});
 }
 return owner;
}
function drain(r,max=1000){let n=0;while(r.rebuildStats().pending&&n++<max)r.update(1/60);assert.equal(r.rebuildStats().pending,0);return n;}
test('large owner settles deterministically, no duplicate deposits or premature presentation',()=>{
 const scene=new THREE.Scene(),owner=fixture(),presented=new Set();
 const r=createRubbleRealism(THREE,scene,p=>{assert.ok(!presented.has(p));presented.add(p);});
 r.register(owner);
 for(const p of owner.parts){assert.equal(r.deposit(p,false),true);assert.equal(r.deposit(p,false),false);}
 r.update(1/60);assert.equal(presented.size,0);
 const n=drain(r);
 assert.ok(n>1);assert.equal(presented.size,owner.parts.length);
 const report=r.report(owner);
 assert.ok(Math.abs(report.residual)<1e-7);assert.equal(report.render.meshes,3);
 assert.equal(r.rebuildStats().completed,1);
 let disposals=0;r.root.traverse(m=>{if(m.isMesh)m.geometry.addEventListener('dispose',()=>disposals++);});
 r.reset();assert.equal(disposals,3);assert.equal(r.root.children.length,0);assert.equal(r.rebuildStats().pending,0);
 r.dispose();
});
test('reset cancels a partially built owner, then clean retry installs only new geometry',()=>{
 const scene=new THREE.Scene(),owner=fixture(),presented=[];
 const r=createRubbleRealism(THREE,scene,p=>presented.push(p));
 r.register(owner);for(const p of owner.parts)r.deposit(p,false);
 for(let i=0;i<4;i++)r.update(1/60);
 assert.ok(r.rebuildStats().pending);r.reset();assert.equal(r.root.children.length,0);assert.equal(presented.length,0);
 for(const p of owner.parts)r.deposit(p,false);
 drain(r);assert.equal(presented.length,owner.parts.length);
 r.dispose();
});
