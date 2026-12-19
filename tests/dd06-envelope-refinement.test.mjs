import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {createRubbleRealism} from '../src/rendering/rubble-realism.js';

function make(id, x, archetype, size=12) {
 const owner={id,x,z:0,w:size,d:size,h:15,rubbleArchetype:archetype,streetFacingZ:1};
 owner.parts=Array.from({length:16},(_,i)=>{
  const px=x+(i%4-1.5)*size/4,pz=(Math.floor(i/4)-1.5)*size/4;
  return {building:owner,type:'slab',mat:'concrete',state:'settled',position:{x:px,y:0,z:pz},
    original:{position:{x:px,y:5,z:pz},size:{x:size/4,y:.48,z:size/4}}};
 });
 return owner;
}
const drain=r=>{for(let i=0;i<5000&&r.rebuildStats().pending;i++)r.update(1/60);
 assert.equal(r.rebuildStats().pending,0);};
function meshBulk(r,owner,lod=0){
 const mesh=r.root.getObjectByName('settled-rubble:'+owner.id).children[0].levels[lod].object;
 const {position:p,aggregate:a}=mesh.geometry.attributes;
 let v=0;
 for(let i=0;i<p.count;i+=3){
  if(a.getX(i)!==1)continue;
  const area=Math.abs((p.getX(i+1)-p.getX(i))*(p.getZ(i+2)-p.getZ(i))-
    (p.getZ(i+1)-p.getZ(i))*(p.getX(i+2)-p.getX(i)))*.5;
  v+=area*(p.getY(i)+p.getY(i+1)+p.getY(i+2)-3*.017)/3;
 }
 return v;
}
test('actual aggregate triangle envelope reconciles modeled displaced solid and packing across scales and repeated damage',()=>{
 const r=createRubbleRealism(THREE,new THREE.Scene());
 for(const [i,type] of ['rowhouse','masonry','timber','concrete','steel','institutional'].entries()){
  const b=make(type,i*100,type,9+i*6);r.register(b);
  let old=0;
  for(const parts of [b.parts.slice(0,3),b.parts.slice(3)]){
   for(const p of parts){assert.equal(r.deposit(p),true);assert.equal(r.deposit(p),false);}
   drain(r);
   const rep=r.report(b),env=rep.render.envelope,mesh=meshBulk(r,b);
   assert.ok(rep.settled>old);old=rep.settled;
   assert.ok(Math.abs(mesh-rep.apparentPileProxy)<Math.max(.00003,mesh*.00001),type+' actual triangles '+mesh+' target '+rep.apparentPileProxy);
   assert.ok(Math.abs(env.bedBulk-env.targetBulk)<1e-8);
   const far=meshBulk(r,b,1);
   assert.ok(Math.abs(far-rep.apparentPileProxy)<Math.max(.00003,far*.00001),type+' far mesh '+far+' target '+rep.apparentPileProxy);
   assert.ok(env.maxHeight>0&&Number.isFinite(env.maxHeight));
   assert.ok(rep.render.pieces.coarse<=90&&rep.render.pieces.intermediate<=210&&rep.render.pieces.fine<=680);
  }
 }
 r.reset();assert.equal(r.root.children.length,0);r.dispose();
});
test('simultaneous deposits retain all owners and drain cooperative builds without duplicate material',()=>{
 const r=createRubbleRealism(THREE,new THREE.Scene());
 const owners=Array.from({length:12},(_,i)=>make('owner-'+i,i*30,'concrete',14));
 for(const b of owners){r.register(b);for(const p of b.parts)r.deposit(p,true);}
 drain(r);assert.equal(r.root.children.length,12);
 for(const b of owners){const t=r.report(b);assert.equal(t.deposits,16);assert.ok(Math.abs(t.residual)<1e-8);assert.ok(t.render.farTriangles<t.render.triangles);}
 r.reset();assert.equal(r.root.children.length,0);r.dispose();
});
