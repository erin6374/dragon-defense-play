import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {createStructuralCity} from '../src/rendering/structural-city.js';
import {createRubbleRealism} from '../src/rendering/rubble-realism.js';
import {createRubbleLedger, componentRubble, pileVolumes} from '../src/simulation/rubble-material-ledger.js';

const archetypes = ['rowhouse','masonry','timber','concrete','steel','institutional'];
const building = (id, x, rubbleArchetype, w=10, d=16, h=9, stories=3) => ({
 id, name:id, viewerParcel:true, x, z:0, w, d, h, stories, rubbleArchetype,
 polys:[[[[x-w/2,-d/2],[x+w/2,-d/2],[x+w/2,d/2],[x-w/2,d/2],[x-w/2,-d/2]]]],
});
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-7, `${a} ≠ ${b}`);
const check = r => {
 close(r.residual,0);
 close(r.original,r.attached+r.remnant+r.moving+r.onDeck+r.settled);
 close(r.settled,r.coarse+r.intermediate+r.fine);
 close(r.settled,r.cellSolid);
 for(const m of Object.values(r.materials))
  close(m.original,m.attached+m.remnant+m.moving+m.onDeck+m.coarse+m.intermediate+m.fine);
};
function world() {
 const scene = new THREE.Scene();
 const mat = color => new THREE.MeshStandardMaterial({color});
 const city = createStructuralCity(THREE,scene,{
  getBuilding:(_,color)=>mat(color),concrete:mat(0x777777),roof:mat(0x555555),blackMetal:mat(0x222222)
 },{componentRubble:true,sparsePresentationRestore:true});
 return {scene,city};
}
const advance = (city,n) => {for(let i=0;i<n;i++)city.update(1/60);};
const seeded = seed => () => ((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

test('component inventory uses panel fill, partitions and material profiles; a deposit is exact-once',()=>{
 const part = {type:'facade',state:'attached',position:{x:0,y:4,z:0},
  original:{size:{x:4,y:3,z:.24},position:{x:0,y:4,z:0}}};
 for(const type of archetypes){
  const b = {...building('owner',0,type),parts:[part]};
  const ledger = createRubbleLedger(b);
  const initial = ledger.report();
  assert.ok(initial.original<4*3*.24);
  assert.equal(initial.archetype,type);
  assert.equal(ledger.deposit(part),true);
  assert.equal(ledger.deposit(part),false);
  check(ledger.report());
  close([...ledger.cells.values()].reduce((n,c)=>n+c.volume,0),initial.original);
  assert.equal(ledger.report().deposits,1);
  ledger.reset();
  assert.deepEqual(ledger.report(),initial);
 }
 assert.ok(componentRubble(part,'rowhouse').some(p=>p.material==='brick'));
 assert.ok(componentRubble(part,'timber').some(p=>p.material==='wood'));
 assert.ok(componentRubble(part,'steel').some(p=>p.material==='steel'));
});

test('localized damage accumulates settled solids, preserves neighbors, and transfers overflow without double counting',()=>{
 const {city,scene} = world();
 const a = city.addBuilding(building('rowhouse',0,'rowhouse'));
 const b = city.addBuilding(building('steel',35,'steel',25,25,21,6));
 const c = city.addBuilding(building('quiet',70,'timber'));
 city.finalize();
 const before = city.rubbleReport(a);
 const untouched = city.rubbleReport(c);
 const p = new THREE.Vector3(-2,4,a.front-.4);
 city.impact(a,p,4,2,{budget:.25});
 let last = city.rubbleReport(a);
 check(last);
 assert.ok(last.moving>0 && last.attached>0);
 for(const budget of [0,.25,.25,.05]){
  if(budget)city.impact(a,p,4,2,{budget});
  advance(city,360);
  const current=city.rubbleReport(a);
  check(current);
  assert.ok(current.settled>=last.settled && current.attached>0);
  last=current;
 }
 assert.ok(last.settled>0);
 city.forceDamage(a,.8);
 assert.equal(a.fullCollapseReconciled,undefined);
 city.impact(a,p,3,1,{budget:.001});
 city.forceDamage(b,1);
 assert.equal(city.stats().activeFragments,220);
 assert.ok(city.rubbleReport(b).bypassed>0);
 for(const owner of [a,b,c]) check(city.rubbleReport(owner));
 advance(city,660);
 assert.equal(city.stats().activeFragments,0);
 assert.deepEqual(city.rubbleReport(c),untouched);
 for(const owner of [a,b]){
  const r=city.rubbleReport(owner);
  check(r);
  assert.ok(r.settled>0&&r.attached>0&&r.moving===0&&r.onDeck===0);
  assert.ok(r.remnant>0);
  assert.equal(r.render.meshes,3);
  assert.ok(r.render.pieces.coarse<=90&&r.render.pieces.intermediate<=210&&r.render.pieces.fine<=680);
  assert.ok(r.render.bedTriangles>0&&r.render.triangles>r.render.bedTriangles);
  assert.ok(r.render.farTriangles<r.render.triangles);
 }
 close(city.rubbleReport(a).attached,a.w*a.d*.14);
 const root=scene.getObjectByName('DD06 settled component rubble');
 assert.equal(root.children.length,2);
 assert.equal(city.rubbleRebuildStats().pending,0);
 city.setRubbleVisible(false);
 assert.equal(root.visible,false);
 city.setRubbleVisible(true);
 assert.equal(root.visible,true);
 city.restore();
 assert.equal(root.children.length,0);
 assert.deepEqual(city.rubbleReport(a),before);
 assert.deepEqual(city.rubbleReport(c),untouched);
});

test('repeat collapse is deterministic at fixed inputs and reset frees the current meshes',()=>{
 const {city,scene}=world();
 const a=city.addBuilding(building('repeat',0,'masonry',7,10,7,2));
 city.finalize();
 const originalRandom=Math.random;
 const root=scene.getObjectByName('DD06 settled component rubble');
 try{
  let previous;
  for(let cycle=0;cycle<3;cycle++){
   Math.random=seeded(381);
   city.forceDamage(a,1);
   advance(city,550);
   const group=root.children[0];
   const geometry=group.children[0].levels[0].object.geometry;
   const snapshot={report:city.rubbleReport(a),positions:geometry.attributes.position.array.slice()};
   if(previous)assert.deepEqual(snapshot,previous);
   previous=snapshot;
   let disposed=0;
   geometry.addEventListener('dispose',()=>disposed++);
   group.children[0].levels[1].object.geometry.addEventListener('dispose',()=>disposed++);
   group.children[1].levels[0].object.geometry.addEventListener('dispose',()=>disposed++);
   city.restore();
   assert.equal(disposed,3);
   assert.equal(root.children.length,0);
  }
 }finally{Math.random=originalRandom;}
});

test('settled renderer computes real culling bounds and switches off fine debris with distance',()=>{
 const scene=new THREE.Scene(),rubble=createRubbleRealism(THREE,scene);
 const owner=building('bounds',80,'concrete');
 const p={type:'slab',mat:'concrete',building:owner,state:'settled',position:{x:80,y:0,z:0},
  original:{size:{x:6,y:.24,z:5},position:{x:80,y:5,z:0}}};
 owner.parts=[p];
 rubble.register(owner);
 rubble.deposit(p);
 for(let i=0;i<120&&rubble.rebuildStats().pending;i++)rubble.update(1/60);
 scene.updateMatrixWorld(true);
 const camera=new THREE.PerspectiveCamera(40,1,.1,240);
 const group=rubble.root.children[0], [hull,lod]=group.children;
 const mesh=hull.levels[0].object;
 camera.position.set(80,4,15);camera.lookAt(80,0,0);camera.updateMatrixWorld(true);lod.update(camera);
 assert.equal(lod.levels[0].object.visible,true);
 camera.position.set(0,4,60);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);lod.update(camera);
 hull.update(camera);
 assert.equal(lod.levels[0].object.visible,false);
 assert.equal(hull.levels[1].object.visible,true);
 const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 assert.equal(frustum.intersectsObject(mesh),false);
 let disposed=0;
 mesh.geometry.addEventListener('dispose',()=>disposed++);
 rubble.dispose();
 assert.equal(disposed,1);
 assert.equal(scene.getObjectByName(rubble.root.name),undefined);
});

test('bulk, air and retained fragments reconcile on independent bases',()=>{
 const solid=18625*.85, packing=1/1.38;
 const {apparentPileProxy,voidProxy,voidFraction}=pileVolumes(solid,packing);
 close(solid,15831.25);
 close(apparentPileProxy,21847.125);
 close(voidProxy,6015.875);
 close(voidFraction,voidProxy/apparentPileProxy);
 assert.ok(apparentPileProxy/(45*35)>10);
 const part={type:'facade',state:'attached',position:{x:0,y:4,z:0},
  original:{size:{x:4,y:3,z:.24},position:{x:0,y:4,z:0}}};
 const ledger=createRubbleLedger({...building('reserved',0,'rowhouse'),parts:[part]});
 assert.equal(ledger.retain(part,.25),true);
 assert.equal(ledger.retain(part,.25),false);
 part.state='falling';
 close(ledger.report().moving,ledger.report().original*.75);
 assert.equal(ledger.deposit(part),true);
 const report=ledger.report();
 close(report.remnant,report.original*.25);
 close(report.apparentPileProxy,report.settled+report.voidProxy);
 check(report);
});

test('settled parts retain presentation until their captured deposits commit; reset cancels unfinished work',()=>{
 const changed=[];
 const scene=new THREE.Scene(),rubble=createRubbleRealism(THREE,scene,p=>changed.push(p));
 const owner=building('handover',0,'masonry');
 const make=x=>({type:'slab',building:owner,state:'falling',position:{x,y:0,z:0},
   original:{size:{x:6,y:.24,z:5},position:{x,y:6,z:0}}});
 const a=make(-1),b=make(1);
 owner.parts=[a,b];rubble.register(owner);
 rubble.deposit(a);
 rubble.update(1/60);
 assert.equal(rubble.presented(a),false);
 rubble.deposit(b);
 for(let i=0;i<180&&rubble.rebuildStats().pending;i++)rubble.update(1/60);
 assert.deepEqual(changed,[a,b]);
 assert.ok(rubble.presented(a)&&rubble.presented(b));
 rubble.reset();
 rubble.deposit(a);
 rubble.update(1/60);
 rubble.reset();
 rubble.update(2);
 assert.equal(rubble.root.children.length,0);
 assert.equal(rubble.presented(a),false);
 assert.deepEqual(changed,[a,b]);
 rubble.dispose();
});
