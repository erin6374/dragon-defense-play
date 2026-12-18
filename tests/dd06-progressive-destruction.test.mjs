import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import { createParcelDamageMask, PARCEL_GLAZING_OPEN, PARCEL_MASONRY_OPEN } from '../src/rendering/parcel-damage-mask.js';
import { createStructuralCity } from '../src/rendering/structural-city.js';
import { collapseAtIntegrity } from '../src/simulation/legacy-building-damage.js';

const bounds = {minX: 0, maxX: 8, minY: 0, maxY: 12, minZ: 0, maxZ: 8};
const hit = new THREE.Vector3(4, 7, .1);
const shell = new THREE.MeshLambertMaterial();
const glass = new THREE.MeshPhysicalMaterial({transmission: .7});

test('glazing threshold precedes masonry and repeated hits open only the struck bay', () => {
 const model = new THREE.Group(), neighbor = new THREE.Group();
 const wall = new THREE.Mesh(new THREE.BoxGeometry(), shell);
 const pane = new THREE.Mesh(wall.geometry, glass);
 model.add(wall, pane);
 const unrelated = new THREE.Mesh(wall.geometry, shell);
 neighbor.add(unrelated);
 const a = createParcelDamageMask(THREE, model, bounds, {progressive: true});
 const b = createParcelDamageMask(THREE, neighbor, bounds, {progressive: true});
 const shaders = [wall, pane].map(mesh => {
  const shader = {uniforms: {}, vertexShader: '#include <worldpos_vertex>',
   fragmentShader: '#include <clipping_planes_fragment>\n#include <color_fragment>'};
  mesh.material.onBeforeCompile(shader);
  return shader.fragmentShader;
 });
 assert.match(shaders[0], /parcelDamage>0\.48/);
 assert.match(shaders[1], /parcelDamage>0\.24/);
 assert.notEqual(wall.material.customProgramCacheKey(), pane.material.customProgramCacheKey());
 const strike = () => a.stamp(hit, 4, .45);
 assert.equal(strike(), true);
 assert.ok(a.sample(hit) > PARCEL_GLAZING_OPEN);
 assert.ok(a.sample(hit) < PARCEL_MASONRY_OPEN);
 assert.equal(a.openedMasonry(), false);
 assert.equal(strike(), true);
 assert.ok(a.sample(hit) > PARCEL_MASONRY_OPEN);
 assert.equal(a.openedMasonry(), true);
 assert.equal(a.sample(new THREE.Vector3(7.5, 3, .1)), 0);
 assert.equal(b.sample(hit), 0);
 a.dispose();
 assert.equal(wall.material, shell);
 assert.equal(pane.material, glass);
 assert.equal(b.sample(hit), 0);
 b.dispose();
});

function makeCity(){
 const scene = new THREE.Scene();
 const city = createStructuralCity(THREE, scene, {
  getBuilding: (kind, color) => new THREE.MeshStandardMaterial({color}),
  concrete: new THREE.MeshStandardMaterial(),
  roof: new THREE.MeshStandardMaterial(),
  blackMetal: new THREE.MeshStandardMaterial()
 }, {sparsePresentationRestore: true});
 const building = (id, x) => ({
  id, name: id, viewerParcel: true, x, z: 0, w: 8, d: 14, h: 9,
  polys: [[[[x-4,-7],[x+4,-7],[x+4,7],[x-4,7],[x-4,-7]]]]
 });
 const a = city.addBuilding(building('west-rowhouse', 0));
 const b = city.addBuilding(building('east-rowhouse', 22));
 city.finalize();
 return {city, a, b, scene};
}

test('real structural batches reveal only nearby fitted parts and repair restores them', () => {
 const {city, a, b} = makeCity();
 const point = new THREE.Vector3(0, 4, 6.9);
 assert.ok(city.exposeInterior(a, point, 3) > 0);
 assert.equal(b.exposedInteriorParts.size, 0);
 assert.ok([...a.exposedInteriorParts].every(part => part.interiorFits && part.position.z > 0));
 assert.equal(city.exposeInterior(a, point, 3), 0);
 city.restore();
 assert.equal(a.exposedInteriorParts.size, 0);
 assert.equal(city.stats().activeFragments, 0);
 assert.ok(city.exposeInterior(a, point, 3) > 0);
});

test('authoritative partial loss leaves sound structure; collapse requires below 20% integrity', () => {
 const {city, a, b} = makeCity();
 const point = new THREE.Vector3(0, 3.2, 5.9);
 city.impact(a, point, 4, 1.4, {budget: .35});
 assert.equal(a.damage, .35);
 assert.ok(a.slabs.some(part => part.state !== 'attached'));
 assert.ok(a.slabs.some(part => part.state === 'attached'));
 assert.equal(b.damage, 0);
 assert.ok(city.stats().activeFragments > 0);
 city.commitViewerDamage(a, .8);
 assert.equal(a.damage, .8);
 assert.equal(a.fullCollapseReconciled, undefined);
 city.commitViewerDamage(a, .801);
 assert.equal(a.damage, 1);
 assert.equal(a.fullCollapseReconciled, true);
 assert.equal(collapseAtIntegrity(.85, .10), .85);
 assert.equal(b.damage, 0);
 city.restore();
 assert.ok(a.parts.every(part => part.state === 'attached'));
 assert.equal(a.damage, 0);
 assert.equal(a.fullCollapseReconciled, false);
});

import {fitFrontageRubble} from '../src/simulation/frontage-rubble.js';
import {interiorProfile,interiorFurnishings} from '../src/simulation/interior-profiles.js';

test('terminal rubble stays bounded through ten collapse and restart cycles',()=>{
 const {city,a,b}=makeCity();
 const start=city.stats();
 for(let cycle=0;cycle<10;cycle++){
  const hit=new THREE.Vector3(a.x,4,6.9);
  city.impact(a,hit,4,2,{budget:0});
  assert.equal(city.stats().activeFragments,0);
  for(const budget of [.1,.2,.2,.3])city.impact(a,hit,4,1,{budget});
  assert.ok(Math.abs(a.damage-.8)<1e-8);
  city.impact(a,hit,4,1,{budget:.001});
  assert.equal(a.damage,1);
  assert.ok(city.stats().activeFragments<=220);
  for(let i=0;i<600;i++)city.update(1/60);
  assert.equal(city.stats().activeFragments,0);
  assert.ok(a.parts.some(p=>p.state==='settled'));
  assert.ok(b.parts.every(p=>p.state==='attached'));
  city.restore();
  const end=city.stats();
  for(const key of ['attached','components','activeFragments','structuralInstancesSubmitted','activeSmallDebris','pendingSupportBuildings'])
   assert.equal(end[key],start[key],key);
 }
});

test('AG projection keeps piece count and owner bounds without editing input',()=>{
 const {a}=makeCity();
 const raw=[{x:99,z:100,w:1,h:.4,d:1,kind:'slab'}];
 const fitted=fitFrontageRubble(a,raw,100);
 assert.equal(fitted.length,1);
 assert.equal(raw[0].x,99);
 assert.ok(Math.abs(fitted[0].x)<4&&Math.abs(fitted[0].z)<7);
 assert.ok(fitted[0].w<=1.8&&fitted[0].volume>.4);
 assert.deepEqual(fitted,fitFrontageRubble(a,raw,100));
});

test('three-storey cafe retains occupied upper levels and faces the opposite curb',()=>{
 const b={id:'li-1050692',name:'Tribe Cafe',geometrySource:{},x:0,z:0,w:10,d:25,h:10.47,stories:3,streetFacingZ:-1};
 const profile=interiorProfile(b),parts=interiorFurnishings(b,profile);
 assert.equal(profile.stories,3);
 assert.ok(parts.some(p=>p.floor===2&&p.type==='partition'));
 assert.ok(parts.some(p=>p.floor===0&&p.z<0));
});

test('the surveyed pump canopy never generates occupied floors, enclosing walls or furnishings',()=>{
 const city=createStructuralCity(THREE,new THREE.Scene(),{
  getBuilding:(_,color)=>new THREE.MeshStandardMaterial({color}),
  concrete:shell,roof:shell,blackMetal:shell
 });
 const b=city.addBuilding({id:'1009021',viewerParcel:true,x:0,z:0,w:21,d:6.4,h:6.1,
  polys:[[[[-10.5,-3.2],[10.5,-3.2],[10.5,3.2],[-10.5,3.2],[-10.5,-3.2]]]]});
 city.finalize();
 assert.equal(b.interiorProfile.kind,'open-canopy');
 assert.equal(b.parts.filter(p=>p.type==='column').length,3);
 assert.ok(b.parts.every(p=>['foundation','roof','column'].includes(p.type)));
 const contact=new THREE.Vector3(0,5.45,2.8);
 city.impact(b,contact,4,1,{budget:.4});
 assert.ok(b.parts.some(p=>p.type==='roof'&&p.state==='falling'));
 assert.ok(b.parts.some(p=>p.type==='roof'&&p.state==='attached'));
 city.restore();
 assert.ok(b.parts.every(p=>p.state==='attached'));
});
