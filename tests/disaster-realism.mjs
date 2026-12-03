import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createDisasterRealism } from '../src/rendering/disaster-realism-exp.js';

test('Disaster realism supports mobile, balanced, and cinematic quality scaling plus instant disabled rollback', () => {
  const scene = new THREE.Scene();
  const dr = createDisasterRealism(scene, { enabled: true, quality: 'cinematic' });
  assert.equal(dr.stats().enabled, true);
  assert.equal(dr.stats().quality, 'cinematic');
  assert.equal(dr.stats().detail, 2);

  dr.setQuality('balanced');
  assert.equal(dr.stats().quality, 'balanced');
  assert.equal(dr.stats().detail, 1);

  dr.setQuality('mobile');
  assert.equal(dr.stats().quality, 'mobile');
  assert.equal(dr.stats().detail, 0);

  dr.setEnabled(false);
  assert.equal(dr.stats().enabled, false);
  assert.equal(dr.stats().drawBatches, 0);
  const atmoDisabled = dr.getAtmosphereAdjustment();
  assert.equal(atmoDisabled.fogMultiplier, 1.0);
  assert.equal(atmoDisabled.exposureOffset, 0.0);
});

test('Disaster realism bounds pools, updates meteor wakes, impact shockwaves, plumes, and resets cleanly', () => {
  const scene = new THREE.Scene();
  const dr = createDisasterRealism(scene, { enabled: true, quality: 'balanced' });
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 1, 1600);
  camera.position.set(0, 26, 114);

  const mockMeteor = {
    mesh: new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial()),
    vel: new THREE.Vector3(2, -28, 0),
    size: 4.0,
    kind: 'molten',
    burning: true,
    grounded: false,
    crunched: false
  };
  mockMeteor.mesh.position.set(10, 42, 12);

  dr.onImpact(6, 0.5, 17, 1.4, 'molten');
  dr.onBlast(6, 0.5, 17, 8, false);
  dr.update(0.1, {
    camera,
    darkness: 0.75,
    meteors: [mockMeteor],
    fires: [{ root: { position: new THREE.Vector3(-4, 6, 0.5) }, size: 1.5, suppression: 0 }],
    craters: [{ x: 6, z: 17, radius: 5.0, life: 15, waterOnly: false }],
    buildings: [{ damage: 0.5, x: 20, h: 14, w: 12, d: 12, z: -4 }],
    schoolDamage: 0.45,
    wave: 6
  });

  const s = dr.stats();
  assert.equal(s.wakes, 1);
  assert.ok(s.ringsAndCraterHalos >= 2, 'Expected active shockwave ring + crater thermal rim halo');
  assert.ok(s.streaks >= 1, 'Expected active ballistic ejecta/spark streaks');
  assert.ok(s.plumes >= 1, 'Expected rising disaster smoke plumes');
  assert.ok(s.disasterLevel > 0, 'Expected disaster severity escalation');

  const atmo = dr.getAtmosphereAdjustment();
  assert.ok(atmo.fogMultiplier > 1.0 && atmo.fogMultiplier < 1.5);

  dr.reset();
  const afterReset = dr.stats();
  assert.equal(afterReset.wakes, 0);
  assert.equal(afterReset.ringsAndCraterHalos, 0);
  assert.equal(afterReset.streaks, 0);
  assert.equal(afterReset.plumes, 0);
  assert.equal(afterReset.ash, 0);
});
