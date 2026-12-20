import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {createStructuralCity} from '../src/rendering/structural-city.js';
import {componentRubble,structuralTypology} from '../src/simulation/rubble-material-ledger.js';

const materials = () => {
 const material = color => new THREE.MeshStandardMaterial({color});
 return {getBuilding:(_,color)=>material(color),concrete:material(0x777777),roof:material(0x555555),blackMetal:material(0x303434)};
};
const owner=(id,x,archetype,w=15,d=16)=>({id,name:id,viewerParcel:true,rubbleArchetype:archetype,
 x,z:0,w,d,h:12,stories:4,polys:[[[[x-w/2,-d/2],[x+w/2,-d/2],[x+w/2,d/2],[x-w/2,d/2],[x-w/2,-d/2]]]]});
const make=()=>{const scene=new THREE.Scene();return {scene,city:createStructuralCity(THREE,scene,materials(),{componentRubble:true,sparsePresentationRestore:true})}};
const advance=(city,n)=>{for(let i=0;i<n;i++)city.update(1/60);};

test('architecture-specific fitted columns, deck materials, and facade glazing conserve proxy inventory',()=>{
 const {city}=make();
 const types=['rowhouse','masonry','timber','concrete','steel','institutional'];
 const owners=types.map((t,i)=>city.addBuilding(owner(t,i*40,t)));
 city.finalize();
 for(const b of owners){
  const t=structuralTypology(b);
  assert.ok(b.parts.filter(p=>p.type==='column').every(p=>p.mat===t.column));
  assert.ok(b.parts.filter(p=>p.type==='slab'&&p.floor>0).every(p=>p.mat===t.deck));
  const facade=b.parts.filter(p=>p.type==='facade');
  assert.ok(facade.every(p=>p.mat===t.wall&&p.glazingAreaRatio>0));
  for(const p of facade){
   const mix=componentRubble(p,t.archetype),size=p.original.size;
   assert.ok(mix.some(m=>m.material==='glass'&&m.volume>0));
   assert.ok(mix.reduce((s,m)=>s+m.volume,0)<size.x*size.y*size.z);
  }
  const before=city.rubbleReport(b);
  assert.ok(before.materials.glass.original>0);
  assert.ok(Math.abs(before.residual)<1e-9);
  city.impact(b,new THREE.Vector3(b.x,5,b.front-.05),4,1.4,{budget:.31});
  city.forceDamage(b,.8);assert.equal(b.damage,.8);
  city.forceDamage(b,.801);assert.equal(b.damage,1);
 }
 assert.equal(city.stats().activeFragments,220);
 advance(city,1800);
 assert.equal(city.stats().activeFragments,0);
 assert.equal(city.rubbleRebuildStats().pending,0);
 for(const b of owners){
  const r=city.rubbleReport(b);
  assert.ok(r.settled>0&&r.render.envelope.targetBulk>0);
  assert.ok(Math.abs(r.residual)<1e-8);
  assert.ok(Math.abs(r.cellSolid-r.settled)<1e-8);
  assert.equal(r.onDeck,0);
 }
 city.restore();
 assert.ok(owners.every(b=>city.rubbleReport(b).settled===0));
});

test('irregular footprint accounts for solid foundation only; steel columns stay within the parcel',()=>{
 const {city}=make();
 const b=owner('L-plot',0,'steel',14,14);
 // 14x14 bounding plan minus a 7x7 corner void.
 b.polys=[[[[-7,-7],[7,-7],[7,0],[0,0],[0,7],[-7,7],[-7,-7]]]];
 const a=city.addBuilding(b);city.finalize();
 const foundation=a.parts.find(p=>p.type==='foundation');
 assert.equal(foundation.solidAreaRatio,.75);
 assert.ok(Math.abs(componentRubble(foundation,'steel')[0].volume-147*.14)<1e-8);
 assert.ok(a.columns.length>0&&a.columns.every(p=>p.interiorFits));
 // The real dense batch uses an I-section rather than a plain box.
 const steelGeometry=a.columns[0].bucket.mesh.geometry;
 assert.ok(steelGeometry.attributes.position.count>36);
 assert.equal(a.columns[0].bucket.steel,true);
});

test('component settlement repeats across unrelated random streams and repair',()=>{
 const {city,scene}=make();
 const b=city.addBuilding(owner('repeat-owner',0,'masonry',8,10));
 city.finalize();
 const shape=()=>scene.getObjectByName('settled-rubble:'+b.id).children[0].levels[0].object.geometry.attributes.position.array.slice();
 const original=Math.random;
 try{
  let previous;
  for(const value of [.15,.82]){
   Math.random=()=>value;
   city.forceDamage(b,1);advance(city,1300);
   const actual={shape:shape(),report:city.rubbleReport(b)};
   if(previous)assert.deepEqual(actual,previous);
   previous=actual;
   city.restore();
  }
 }finally{Math.random=original;}
});

test('a real sleeping deck rider is reactivated on partial deck loss rather than left floating',()=>{
 const {city}=make();
 const b=city.addBuilding(owner('riders',0,'masonry',12,15));
 city.finalize();
 let rider;
 for(const p of b.parts.filter(p=>p.type==='furniture'&&p.floor>=1)){
  city.impact(b,p.position.clone(),.45,.8,{budget:.008});
  advance(city,600);
  if(p.onDeck){rider=p;break;}
 }
 assert.ok(rider,'fixture must produce a physical on-deck settle');
 const deck=rider.supportDeck;
 assert.ok(deck.riders.has(rider)&&deck.state==='attached');
 assert.ok(city.rubbleReport(b).onDeck>0);
 city.impact(b,deck.position.clone(),.25,4,{budget:.23});
 assert.ok(b.damage<.8&&deck.state==='falling');
 assert.equal(rider.onDeck,false);
 assert.equal(rider.supportDeck,null);
 assert.equal(rider.state,'falling');
 advance(city,1000);
 assert.ok(rider.state==='settled'||rider.state==='removed');
 assert.ok(Math.abs(city.rubbleReport(b).residual)<1e-8);
 city.restore();
 assert.ok(!deck.riders.size&&!rider.onDeck&&rider.state==='attached');
});
