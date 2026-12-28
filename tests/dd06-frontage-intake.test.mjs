import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { createOppositeFrontageDestruction, oppositeBroadStreetParcels } from '../src/rendering/opposite-frontage-destruction.js';
import { buildColoredExtrusion } from '../src/rendering/expanded-architecture-shell.js';
import { createStructuralCity } from '../src/rendering/structural-city.js';
import { createDestructibleSchool } from '../src/rendering/destructible-school.js';
import { createPark13Expansion } from '../src/rendering/park13-expansion.js';
import { EXPANDED_FOUNDATION, EXPANDED_OFFSET } from '../src/simulation/expanded-architecture-intake.js';
import { traceMeteorCollision } from '../src/simulation/meteor-collision.js';
import { containsParcel, viewerParcels } from '../src/simulation/viewer-parcels.js';
import { BROAD_EXTENTS } from '../broad-street/broad-street-grid-data.mjs';

const json = path => JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const dataset = json('broad-street/expanded-neighborhood-data.json');
const grid = json('broad-street/mapped-data.json');
const coverage = json('docs/preview13/dd06-e08-frontage-coverage.json');
const span = {minX:BROAD_EXTENTS[0]+EXPANDED_OFFSET[0],maxX:BROAD_EXTENTS[1]+EXPANDED_OFFSET[0]};

function makeOppositeCity(){
 const scene=new THREE.Scene(), bank={
  getBuilding: (kind,color)=>new THREE.MeshStandardMaterial({color}),
  concrete:new THREE.MeshStandardMaterial(),roof:new THREE.MeshStandardMaterial(),
  blackMetal:new THREE.MeshStandardMaterial()
 };
 const city=createStructuralCity(THREE,scene,bank,{sparsePresentationRestore:true});
 const legacy=viewerParcels(grid.rows);
 const authoredModels=new Map();
 const parcels=oppositeBroadStreetParcels(dataset.buildings,{...span,existingOwners:legacy});
 const owners=parcels.map(parcel=>{
  const b=parcel.geometrySource;
  const model=new THREE.Group();
  model.position.set(...EXPANDED_OFFSET);
  const shell=buildColoredExtrusion(THREE,b.p,b.h-EXPANDED_FOUNDATION,b.c,b.roofColor,EXPANDED_FOUNDATION,b.tc,b.seed);
  model.add(new THREE.Mesh(shell,new THREE.MeshLambertMaterial({vertexColors:true})));
  authoredModels.set(b.id,model);
  return city.addBuilding(parcel);
 });
 const mixedUse=city.addBuilding(legacy.find(owner=>owner.id==='1536713'));
 city.finalize();
 return {city,scene,owners,authoredModels,mixedUse};
}

test('frontage renderer preflights all authored models and starts from canonical damage', () => {
 const {city,scene,owners,authoredModels}=makeOppositeCity();
 const [first,second]=owners;
 const originalSceneChildren=[...scene.children];
 const invalid=new Map(authoredModels);
 invalid.set(second.id,new THREE.Group());
 assert.throws(()=>createOppositeFrontageDestruction(scene,city,owners,invalid),/Invalid authored frontage bounds/);
 invalid.set(second.id,authoredModels.get(first.id));
 assert.throws(()=>createOppositeFrontageDestruction(scene,city,owners,invalid),/Expected independent authored frontage/);
 const misplaced=authoredModels.get(second.id).clone();
 misplaced.position.add(new THREE.Vector3(...EXPANDED_OFFSET));
 invalid.set(second.id,misplaced);
 assert.throws(()=>createOppositeFrontageDestruction(scene,city,owners,invalid),/misses its collision parcel/);
 assert.throws(()=>createOppositeFrontageDestruction(scene,city,[first,first],authoredModels),/unique canonical frontage owner/);
 assert.deepEqual(scene.children,originalSceneChildren);
 assert.ok([...authoredModels.values()].every(model=>model.parent===null));

 city.forceDamage(first,1);
 const layer=createOppositeFrontageDestruction(scene,city,owners,authoredModels);
 assert.equal(layer.findEntry(first.id).model.visible,false);
 assert.equal(layer.findEntry(second.address).model,authoredModels.get(second.id));
 const camera=new THREE.PerspectiveCamera(40,1,.1,60);
 camera.position.set(second.x,10,second.front-25);
 camera.lookAt(second.x,5,second.z);
 layer.renderCuller.render(camera,()=>assert.equal(layer.findEntry(second.id).model.visible,true));
 assert.ok(layer.renderCuller.stats().culled>0);
 assert.equal(layer.findEntry(first.id).model.visible,false);
 assert.ok(owners.filter(owner=>owner!==first).every(owner=>layer.findEntry(owner.id).model.visible));
});

test('all 46 admitted opposite frontage shells complete collision, collapse and repair', () => {
 const {city,scene,owners,authoredModels,mixedUse}=makeOppositeCity();
 assert.equal(owners.length,46);
 assert.deepEqual(owners.map(owner=>owner.id).sort(),coverage.owners.filter(owner=>owner.side==='opposite').map(owner=>owner.id).sort());
 const first=owners.find(owner=>owner.id==='li-1050692');
 assert.ok(first);
 assert.equal(oppositeBroadStreetParcels([first.geometrySource],{...span,existingOwners:[{id:'1050692'}]}).length,0);
 assert.equal(mixedUse.interiorProfile.kind,'mixed-use');
 const frontage=mixedUse.sourceRow.front+22.06;
 const nearStreet=mixedUse.slabs.filter(part=>part.position.z>frontage-9&&part.interiorFits);
 assert.ok(nearStreet.some(part=>part.floor>1));
 const layer=createOppositeFrontageDestruction(scene,city,owners,authoredModels);
 assert.equal(layer.findEntry(first.id).model,authoredModels.get(first.id));
 // Test the unchanged swept facade contract with the same canonical
 // owners that are admitted to the renderer.
 for(const owner of [first,owners.find(candidate=>candidate.id==='li-1052295')]){
  const ring=owner.polys[0][0];
  const frontEdge=ring.slice(1).map(([x,z],i)=>{
   const [oldX,oldZ]=ring[i];
   return {x:(x+oldX)/2,z:(z+oldZ)/2};
  }).filter(({x,z})=>containsParcel(owner,x,z+.5)).sort((a,b)=>a.z-b.z)[0];
  assert.ok(frontEdge,owner.id);
  const {x,z}=frontEdge,y=owner.h*.52;
  const contact=traceMeteorCollision({x,z:z-.5,y:y+.1},{x,z:z+.5,y:y-.1},owners,null,false);
  assert.equal(contact?.building,owner,owner.id);
  assert.equal(contact.surface,'facade',owner.id);
 }
 const routes=owners.map(owner=>{
  const rings=owner.polys[0].map(ring=>ring.map(([x,z])=>new THREE.Vector2(x,z)));
  const triangles=THREE.ShapeUtils.triangulateShape(rings[0],rings.slice(1));
  const vertices=rings.flat();
  for(const face of triangles){
   const points=face.map(i=>vertices[i]);
   const x=(points[0].x+points[1].x+points[2].x)/3;
   const z=(points[0].y+points[1].y+points[2].y)/3;
   const from=new THREE.Vector3(x,100,z),to=new THREE.Vector3(x,0,z);
   const hit=traceMeteorCollision(from,to,owners,null,false);
   if(hit?.building===owner)return {owner,from,to,point:new THREE.Vector3(hit.point.x,hit.point.y,hit.point.z)};
  }
  assert.fail('Expected canonical roof contact for '+owner.id);
 });
 for(const [i,{owner,point,from,to}] of routes.entries()){
  const entry=layer.findEntry(owner.id);
  const band=routes[(i+1)%routes.length].owner;
  const before=band.damage;
  assert.equal(layer.impactBuilding(owner.id,point,4,1.2,true,.31),1,owner.id);
  assert.equal(layer.impactBuilding(owner.id,point,4,1.2,true,.49),1,owner.id);
  assert.ok(Math.abs(owner.damage-.8)<1e-8,owner.id);
  assert.equal(entry.model.visible,true,owner.id);
  assert.ok(entry.impactMask?.strikes()>0,owner.id);
  assert.equal(layer.impactBuilding(owner.id,point,4,1.2,true,.02),1,owner.id);
  assert.equal(owner.damage,1,owner.id);
  assert.equal(entry.model.visible,false,owner.id);
  assert.equal(entry.impactMask,null,owner.id);
  assert.notEqual(traceMeteorCollision(from,to,owners,null,false)?.building,owner);
  assert.equal(band.damage,before,band.id);
 }
 assert.ok(city.stats().activeFragments<=220);
 city.restore();
 layer.restore();
 assert.equal(city.stats().activeFragments,0);
 for(const {owner,from,to} of routes){
  const entry=layer.findEntry(owner.id);
  assert.equal(owner.damage,0,owner.id);
  assert.equal(entry.model.visible,true,owner.id);
  assert.equal(entry.pendingImpactMask,null,owner.id);
  assert.equal(traceMeteorCollision(from,to,owners,null,false)?.building,owner);
 }
});

test('Park13 staged roof breach keeps remote roof height and drops the struck deck', () => {
 const ring=(x,z,w,d)=>[[[x,z],[x+w,z],[x+w,z+d],[x,z+d],[x,z]]];
 const records=[
  {id:'park13-fixture-shop',address:'Corner shops',height:10.5,replaceable:true,polys:[ring(0,0,10,12)]},
  {id:'park13-fixture-adjacent',address:'Neighbor',height:10.5,replaceable:true,polys:[ring(11,0,8,12)]}
 ];
 const layer=createPark13Expansion(THREE,{records,surfaces:[],held:[]});
 const [a,b]=layer.collisionParcels;
 const point={x:a.x,z:a.z,y:8.8};
 assert.equal(layer.strikeTarget(a.id,1,{...point,x:b.x,z:b.z},.22),false);
 assert.equal(layer.strikeTarget(a.id,1,point,NaN),false);
 assert.equal(a.damage,0);
 const traceAt=(x,z)=>traceMeteorCollision({x,z,y:30},{x,z,y:0},[],null,false,layer.collisionParcels);
 const sideX=a.x-4.5,sideZ=a.z-5.5;
 const before=traceAt(sideX,sideZ);
 assert.equal(before?.building,a);
 assert.ok(layer.strikeTarget(a.id,1,point,.16));
 assert.equal(layer.ownerState(a.id).missingDeckTriangles,0);
 assert.ok(layer.strikeTarget(a.id,1,point,.19));
 const staged=layer.ownerState(a.id);
 assert.equal(staged.impacts,1);
 assert.ok(staged.interiorTriangles>0);
 assert.ok(staged.missingDeckTriangles>0);
 assert.equal(staged.height,10.5);
 // Once breached, the authored roof lip participates in the triangle
 // trace. It can sit slightly above the former nominal height.
 assert.ok(Math.abs(traceAt(sideX,sideZ)?.point.y-before.point.y)<.12);
 assert.equal(b.damage,0);
 layer.setDamage(a.id,.8);
 assert.equal(a.damage,.8);
 assert.ok(layer.strikeTarget(a.id,1,point,.02));
 assert.equal(a.damage,1);
 assert.equal(traceAt(a.x,a.z).kind,'ground');
 assert.equal(b.damage,0);
 assert.ok(layer.repairOwner(a.id));
 assert.equal(layer.ownerState(a.id).fragments,0);
 assert.equal(traceAt(a.x,a.z)?.building,a);
});

test('one large direct school contact keeps the separate pre-collapse state', () => {
 const school=createDestructibleSchool(THREE,new THREE.Scene(),new THREE.Box3(
  new THREE.Vector3(-12,0,-16),new THREE.Vector3(12,25,5)
 ));
 const before=school.stats();
 school.impact({x:0,y:23,z:1,strength:3,radius:6,type:'stone',speed:24});
 const after=school.stats();
 assert.ok(after.damaged>0);
 assert.ok(after.attached>before.parts*.65);
 assert.equal(after.collapsing,false);
 school.restore();
 assert.equal(school.stats().detached,0);
});
