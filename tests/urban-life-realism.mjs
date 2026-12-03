import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  buildRoadVehicle,
  buildHelicopter,
  buildPerson,
  animatePerson,
  setRoadVehicleNight,
  captureVehicleResources,
  releaseVehicleResources
} from '../src/rendering/realistic-vehicles.js';
import { createUrbanLifeRealism, getExtraParkedVehicleSpecs } from '../src/rendering/urban-life-realism-exp.js';

test('Civilian and Philadelphia emergency vehicles build distinct silhouettes and clean resources', () => {
  for (const cfg of [
    { style: 'sedan', length: 3.7, bodyHex: 0x5c6b78 },
    { style: 'crossover', length: 4.1, bodyHex: 0x2b3e4c },
    { bus: true, length: 8.0, bodyHex: 0x1a4574 },
    { truck: true, length: 6.5, bodyHex: 0x4b6a88 },
    { van: true, length: 4.9, bodyHex: 0xebeae4 },
    { police: true, emergency: true, length: 4.2, bodyHex: 0xf1f1e8 },
    { ambulance: true, emergency: true, length: 7.2, bodyHex: 0xf7f5ed },
    { fireTruck: true, ladder: true, emergency: true, length: 8.8, bodyHex: 0xc52c2b }
  ]) {
    const root = new THREE.Group();
    const built = buildRoadVehicle(THREE, root, cfg);
    captureVehicleResources(THREE, root);
    assert.ok(root.children.length > 0, `Expected meshes for ${JSON.stringify(cfg)}`);
    assert.ok(Array.isArray(built.brakes) && built.brakes.length === 2, 'Expected left/right brake lights');
    if (cfg.emergency) {
      assert.ok(built.beacons.length === 3, 'Expected 3-pod emergency lightbar');
    }
    setRoadVehicleNight(root, 0.9, true);
    assert.equal(root.userData.headlightBeam.visible, true);
    releaseVehicleResources(root);
  }
});

test('Helicopters include spinning motion-blur rotor disc and feathered searchlight shader', () => {
  for (const variant of [0, 1, 2]) {
    const root = new THREE.Group();
    const built = buildHelicopter(THREE, root, variant);
    assert.ok(built.rotor);
    assert.ok(root.userData.rotorBlurDisc, 'Expected rotorBlurDisc on helicopter');
    assert.ok(root.userData.searchlightCone.material.uniforms?.uOpacity, 'Expected custom feathered searchlight cone shader');
  }
});

test('Pedestrians exhibit height/clothing diversity and panic posture response', () => {
  const p1 = buildPerson(THREE, 0);
  const p2 = buildPerson(THREE, 4);
  assert.notEqual(p1.scale.y, p2.scale.y);
  animatePerson(p1, 1.2, true, true);
  assert.ok(p1.rotation.x > 0.1, 'Expected forward crouch pitch during panic sprint');
  animatePerson(p1, 1.2, true, false);
  assert.equal(p1.rotation.x, 0);
});

test('Urban life realism batches furniture, avoids crosswalks for parked cars, tracks LOD, and rolls back cleanly', () => {
  const crossXs = [-270, -102, 78, 256];
  for (const spec of getExtraParkedVehicleSpecs()) {
    for (const cx of crossXs) {
      assert.ok(Math.abs(spec.x - cx) >= 12, `Parked car at x=${spec.x} too close to crosswalk ${cx}`);
    }
    assert.ok(Math.abs(spec.x) >= 35, 'Keep Tech Freire front drop-off apron clear');
  }

  const scene = new THREE.Scene();
  const ul = createUrbanLifeRealism(scene, { enabled: true, quality: 'balanced' });
  const camera = new THREE.PerspectiveCamera(48, 16 / 9, 1, 1600);
  camera.position.set(0, 16, 40);

  const cruiser = new THREE.Group();
  cruiser.position.set(5, -0.36, 10.5);
  const built = buildRoadVehicle(THREE, cruiser, { length: 4.2, bodyHex: 0xf1f1e8, police: true, emergency: true });
  const mockCar = { root: cruiser, emergency: true, police: true, length: 4.2, braking: true, rootYaw: 0 };

  ul.update(0.05, {
    camera,
    darkness: 0.85,
    cars: [mockCar],
    helicopters: [],
    policeBlockades: [],
    blockadeVisible: false
  });
  const st = ul.stats();
  assert.equal(st.enabled, true);
  assert.equal(st.furnitureDrawCalls, 6);
  assert.equal(st.shelters, 4);
  assert.ok(st.activeHalos >= 2, 'Expected pooled light halos at night');
  assert.equal(st.lod0, 1);

  ul.setEnabled(false);
  assert.equal(ul.stats().furnitureDrawCalls, 0);
  ul.reset();
});
