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
 const marks=a.stats().textureUpdates;
 a.unbind();
 assert.equal(wall.material,shell);
 a.bind(model);
 assert.notEqual(wall.material,shell);
 assert.ok(a.sample(hit)>PARCEL_MASONRY_OPEN);
 assert.equal(a.stats().textureUpdates,marks);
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
