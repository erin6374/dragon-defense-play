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
import { viewerParcels } from '../src/simulation/viewer-parcels.js';
import { BROAD_EXTENTS } from '../broad-street/broad-street-grid-data.mjs';

const json = path => JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const dataset = json('broad-street/expanded-neighborhood-data.json');
const grid = json('broad-street/mapped-data.json');
const span = {minX:BROAD_EXTENTS[0]+EXPANDED_OFFSET[0],maxX:BROAD_EXTENTS[1]+EXPANDED_OFFSET[0]};

test('opposite frontage uses original expanded IDs, positions and canonical collision owners', () => {
 const legacy=viewerParcels(grid.rows);
 const scene=new THREE.Scene(), bank={
  getBuilding: (kind,color)=>new THREE.MeshStandardMaterial({color}),
  concrete:new THREE.MeshStandardMaterial(),roof:new THREE.MeshStandardMaterial(),
  blackMetal:new THREE.MeshStandardMaterial()
 };
 const city=createStructuralCity(THREE,scene,bank,{sparsePresentationRestore:true});
 const parcels=oppositeBroadStreetParcels(dataset.buildings,{...span,existingOwners:legacy});
 assert.equal(parcels.length,46);
 assert.equal(parcels.length,new Set(parcels.map(p=>p.id)).size);
 const [first,second]=['li-1050692','li-1052295'].map(id=>parcels.find(p=>p.id===id));
 assert.ok(first&&second);
 assert.equal(oppositeBroadStreetParcels([first.geometrySource],{...span,existingOwners:[{id:'1050692'}]}).length,0);
 const authoredModels=new Map();
 const owners=[first,second].map(parcel=>{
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
 assert.equal(mixedUse.interiorProfile.kind,'mixed-use');
 const frontage=mixedUse.sourceRow.front+22.06;
 const nearStreet=mixedUse.slabs.filter(part=>part.position.z>frontage-9&&part.interiorFits);
 assert.ok(nearStreet.some(part=>part.floor>1));
 const layer=createOppositeFrontageDestruction(scene,city,owners,authoredModels);
 assert.equal(layer.findEntry(first.id).model,authoredModels.get(first.id));
 const [a,b]=owners;
 const from=new THREE.Vector3(a.x,a.h+9,a.z),to=new THREE.Vector3(a.x,0,a.z);
 const hit=traceMeteorCollision(from,to,owners,null,false);
 assert.equal(hit?.building,a);
 assert.equal(hit.surface,'roof');
 const point=new THREE.Vector3(hit.point.x,hit.point.y,hit.point.z);
 assert.equal(layer.impactBuilding(a.id,point,4,1.2,true,.31),1);
 assert.equal(a.damage,.31);
 assert.equal(b.damage,0);
 assert.equal(layer.findEntry(b.id).impactMask,undefined);
 const aModel=layer.findEntry(a.id).model;
 assert.equal(aModel.visible,true);
 layer.impactBuilding(a.id,point,4,1.2,true,.50);
 assert.equal(a.damage,1);
 assert.equal(aModel.visible,false);
 city.restore();
 layer.restore();
 assert.equal(a.damage,0);
 assert.equal(aModel.visible,true);
 assert.equal(traceMeteorCollision(from,to,owners,null,false)?.building,a);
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
