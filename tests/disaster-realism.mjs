import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createDisasterRealism, fireEmissionPower } from '../src/rendering/disaster-realism-exp.js';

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
  assert.equal(afterReset.spawnCounts.fire, 0);
  assert.equal(afterReset.spawnCounts.crater, 0);
  assert.equal(afterReset.spawnCounts.impact, 0);
  assert.equal(afterReset.spawnCounts.damageDust, 0);
  assert.equal(afterReset.spawnCounts.heatedDamage, 0);
});

test('DD-06: Suppressed fires emit zero heated smoke, duplicate damage owners dedup, active fire & cool decay preserved', () => {
  assert.equal(fireEmissionPower(1), 0);
  assert.equal(fireEmissionPower(0.9), 0);
  assert.equal(fireEmissionPower(0.85), 0);
  assert.equal(fireEmissionPower(0.5), 0.5);
  assert.equal(fireEmissionPower(0), 1);
  assert.equal(fireEmissionPower(NaN), 1);

  const scene = new THREE.Scene();
  const dr = createDisasterRealism(scene, { enabled: true, quality: 'balanced' });
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 1, 1600);
  camera.position.set(0, 26, 114);

  const suppressedFire = {
    root: { position: new THREE.Vector3(-4, 6, 0.5) },
    size: 1.5,
    suppression: 1.0
  };
  const ownerA = { id: 'owner-100', damage: 0.6, x: 20, z: -4, w: 12, d: 12, h: 14 };
  const duplicateOwnerA = { id: 'owner-100', damage: 0.6, x: 20, z: -4, w: 12, d: 12, h: 14 };
  const viewerMirrorA = {
    def: { id: 'owner-100', x: 20, z: -4 },
    targetBuilding: ownerA,
    damage: 0.6,
    anchor: new THREE.Vector3(20, 0, -4),
    worldBounds: { minX: 14, maxX: 26, minY: 0, maxY: 14, minZ: -10, maxZ: 2 }
  };

  // 120 x 0.1s with fully suppressed fire and duplicate damaged owner records, no craters/meteors
  for (let i = 0; i < 120; i++) {
    dr.update(0.1, {
      camera,
      darkness: 0.5,
      fires: [suppressedFire],
      buildings: [ownerA, duplicateOwnerA],
      northBroadEntries: [viewerMirrorA],
      craters: [],
      meteors: [],
      schoolDamage: 0,
      wave: 4
    });
  }

  const afterSuppressed = dr.stats();
  assert.equal(afterSuppressed.damagedBuildingsTracked, 1, 'Duplicate target/viewer records must dedup to 1 canonical owner');
  assert.equal(afterSuppressed.spawnCounts.fire, 0, 'Fully suppressed fire must emit 0 fire plumes');
  assert.equal(afterSuppressed.spawnCounts.heatedDamage, 0, 'Damage-only records must emit 0 heated plumes');
  assert.equal(afterSuppressed.spawnCounts.damageDust, 0, 'Static damaged records must not emit recurring dust');

  // Active fire positive control
  const activeFire = {
    root: { position: new THREE.Vector3(4, 6, 0.5) },
    size: 1.6,
    suppression: 0
  };
  for (let i = 0; i < 20; i++) {
    dr.update(0.1, {
      camera,
      darkness: 0.5,
      fires: [activeFire],
      buildings: [ownerA],
      northBroadEntries: [viewerMirrorA],
      craters: [],
      meteors: [],
      schoolDamage: 0,
      wave: 4
    });
  }
  const afterActive = dr.stats();
  assert.ok(afterActive.spawnCounts.fire > 0, 'Active fire positive control must emit fire plumes');
  assert.ok(afterActive.plumes > 0, 'Active fire must populate visible plume instances');

  // Suppress fire WITHOUT reset -> counter stops increasing while residual smoke decays naturally
  const fireSpawnsAtSuppress = afterActive.spawnCounts.fire;
  activeFire.suppression = 1.0;
  dr.update(0.1, {
    camera,
    darkness: 0.5,
    fires: [activeFire],
    buildings: [ownerA],
    northBroadEntries: [viewerMirrorA],
    craters: [],
    meteors: [],
    schoolDamage: 0,
    wave: 4
  });
  const immediatePostSuppress = dr.stats();
  assert.equal(immediatePostSuppress.spawnCounts.fire, fireSpawnsAtSuppress, 'Suppressed fire counter must stop immediately');
  assert.ok(immediatePostSuppress.plumes > 0, 'Existing residual smoke must be preserved to decay naturally');

  for (let i = 0; i < 200; i++) {
    dr.update(0.06, {
      camera,
      darkness: 0.5,
      fires: [activeFire],
      buildings: [ownerA],
      northBroadEntries: [viewerMirrorA],
      craters: [],
      meteors: [],
      schoolDamage: 0,
      wave: 4
    });
  }
  const afterDecay = dr.stats();
  assert.equal(afterDecay.spawnCounts.fire, fireSpawnsAtSuppress, 'Fire spawn count must not increase while suppressed');
  assert.equal(afterDecay.plumes, 0, 'Residual smoke must decay cleanly to 0 after plume lifetime');

  // Live damage increase emits finite cool dust (underGlow=0), never heated & never recurring
  ownerA.damage = 0.85;
  for (let i = 0; i < 20; i++) {
    dr.update(0.1, {
      camera,
      darkness: 0.5,
      fires: [activeFire],
      buildings: [ownerA, duplicateOwnerA],
      northBroadEntries: [viewerMirrorA],
      craters: [],
      meteors: [],
      schoolDamage: 0,
      wave: 4
    });
  }
  const afterDamageStep = dr.stats();
  assert.equal(afterDamageStep.spawnCounts.damageDust, 1, 'Live damage delta emits 1 deduplicated cool dust puff');
  assert.equal(afterDamageStep.spawnCounts.heatedDamage, 0, 'Damage dust must have zero underGlow (never heated)');

  // Reset clears all counters & tracked owners
  dr.reset();
  const afterFinalReset = dr.stats();
  assert.equal(afterFinalReset.spawnCounts.fire, 0);
  assert.equal(afterFinalReset.spawnCounts.damageDust, 0);
  assert.equal(afterFinalReset.spawnCounts.heatedDamage, 0);
  assert.equal(afterFinalReset.damagedBuildingsTracked, 0);
  dr.dispose();
});
