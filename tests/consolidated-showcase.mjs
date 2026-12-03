import { registerHooks } from 'node:module';
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('three/addons/')) {
      return { url: new URL('../vendor/three/examples/jsm/' + specifier.slice('three/addons/'.length), import.meta.url).href, shortCircuit: true };
    }
    return next(specifier, context);
  }
});
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildRoadVehicle, buildHelicopter, setRoadVehicleNight, captureVehicleResources, releaseVehicleResources } from '../src/rendering/realistic-vehicles.js';
const { batchStaticParkedCar } = await import('../src/rendering/vehicle-batch.js');
import { createUrbanLifeRealism, getExtraParkedVehicleSpecs } from '../src/rendering/urban-life-realism-exp.js';

test('Consolidated vehicle optimization shares beam program cache and bakes static parked cars cleanly', () => {
  const active = new THREE.Group();
  buildRoadVehicle(THREE, active, { style: 'sedan', length: 3.9, bodyHex: 0x3b4e63 });
  assert.ok(active.userData.headlightBeam, 'Moving vehicles retain headlight beam mesh');
  assert.equal(active.userData.headlightBeam.material.customProgramCacheKey(), 'dd-vehicle-headlight-beam-v1');
  assert.ok(active.userData.frontSteer.length === 2, 'Moving vehicles retain front steering pivots');
  setRoadVehicleNight(active, 0.9, true);
  assert.equal(active.userData.headlightBeam.visible, true);

  const parked = new THREE.Group();
  buildRoadVehicle(THREE, parked, { style: 'sedan', length: 3.9, bodyHex: 0x3b4e63, staticParked: true });
  assert.equal(parked.userData.headlightBeam, null, 'Static parked cars skip unused night beam shader');
  assert.equal(parked.userData.frontSteer.length, 0, 'Static parked cars bake wheels onto root for fewer draw calls');
  setRoadVehicleNight(parked, 0.9, true);
  const bakedCount = batchStaticParkedCar(THREE, parked);
  assert.equal(bakedCount, 2, 'Static parked car compresses to 1 opaque vertex-colored body mesh + 1 glass batch');

  const heli = new THREE.Group();
  buildHelicopter(THREE, heli, 1);
  assert.equal(heli.userData.rotorBlurDisc.material.customProgramCacheKey(), 'dd-heli-rotor-disc-v1');
  assert.equal(heli.userData.searchlightCone.material.customProgramCacheKey(), 'dd-heli-searchlight-v1');
});

test('Consolidated urban life furniture and parked vehicles clear Tech Freire, crosswalks, and utility poles', () => {
  const crossXs = [-270, -102, 78, 256];
  const powerPoles = [-210, -165, -120, -75, -30, 25, 75, 120, 165, 210];
  for (const spec of getExtraParkedVehicleSpecs()) {
    for (const cx of crossXs) assert.ok(Math.abs(spec.x - cx) >= 12);
    for (const px of powerPoles) assert.ok(Math.abs(spec.x - px) >= 3.5, `Parked car x=${spec.x} too close to pole ${px}`);
    assert.ok(Math.abs(spec.x) >= 35);
  }

  const scene = new THREE.Scene();
  const ul = createUrbanLifeRealism(scene, { enabled: true, quality: 'balanced' });
  const camera = new THREE.PerspectiveCamera(48, 16 / 9, 1, 1600);
  camera.position.set(0, 16, 40);

  const nearParked = { root: new THREE.Group(), destroyed: false };
  nearParked.root.position.set(29, -0.35, 7.3);
  const farParked = { root: new THREE.Group(), destroyed: false };
  farParked.root.position.set(-214, -0.35, 25.8);

  ul.update(0.05, { camera, darkness: 0.85, cars: [], parkedCars: [nearParked, farParked], helicopters: [], policeBlockades: [], blockadeVisible: false });
  assert.equal(nearParked.root.visible, true);
  assert.equal(farParked.root.visible, false, 'Distant parked car beyond balanced cull radius is hidden');

  ul.setEnabled(false);
  ul.update(0.05, { camera, darkness: 0.85, cars: [], parkedCars: [nearParked, farParked], helicopters: [], policeBlockades: [], blockadeVisible: false });
  assert.equal(farParked.root.visible, true, 'Disabling urban life realism restores parked car baseline visibility');
});

test('Consolidated showcase launcher files and cross-system compatibility docs exist', () => {
  for (const rel of [
    'showcase/LAUNCH-SHOWCASE.bat',
    'showcase/launch-showcase.ps1',
    'showcase/showcase-server.mjs',
    'showcase/SHOWCASE-README.md',
    'docs/preview13/CROSS-SYSTEM-COMPATIBILITY.md'
  ]) {
    assert.ok(existsSync(rel), `Missing deliverable ${rel}`);
  }
  const pg = readFileSync('src/rendering/power-grid.js', 'utf8');
  assert.ok(pg.includes("{ z: 6.1, name: 'east' }"), 'Power grid north curb poles aligned to sidewalk edge');
});
