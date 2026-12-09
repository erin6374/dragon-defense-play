import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as T from 'three';
import { buildHelicopter, buildRoadVehicle, setRoadVehicleNight, createRoadHeadlightBeam, captureVehicleResources, releaseVehicleResources } from '../src/rendering/realistic-vehicles.js';
import { createSoundEngine } from '../src/audio/sound-engine.js';

test('helicopter rotorBlurDisc and volumetric searchlight shader allocate shared geometry and release shader materials once', () => {
  for (const variant of [0, 1, 2]) {
    const root = new T.Group();
    const res = buildHelicopter(T, root, variant);
    assert.ok(res.rotorBlurDisc, `rotorBlurDisc present for variant ${variant}`);
    assert.equal(root.userData.rotorBlurDisc, res.rotorBlurDisc);
    assert.ok(res.rotorBlurDisc.material.uniforms?.uOpacity, 'rotorBlurDisc has uOpacity uniform');
    assert.equal(res.rotorBlurDisc.material.uniforms.uOpacity.value, 0.72);
    assert.ok(res.searchlightCone.material.uniforms?.uOpacity, 'searchlightCone has volumetric Fresnel shader uOpacity');
    assert.equal(res.searchlightCone.material.uniforms.uOpacity.value, 0.28);

    const ownedCount = captureVehicleResources(T, root);
    assert.ok(ownedCount >= 2, 'owned shader materials captured without freeing shared kit geometries');
    let discDisposed = false;
    let coneGeoDisposed = false;
    res.rotorBlurDisc.geometry.addEventListener('dispose', () => { discDisposed = true; });
    res.searchlightCone.geometry.addEventListener('dispose', () => { coneGeoDisposed = true; });
    let matDisposed = 0;
    res.rotorBlurDisc.material.addEventListener('dispose', () => { matDisposed++; });
    res.searchlightCone.material.addEventListener('dispose', () => { matDisposed++; });

    releaseVehicleResources(root);
    assert.equal(discDisposed, false, 'shared rotorBlurDisc geometry retained');
    assert.equal(coneGeoDisposed, false, 'shared searchlightCone geometry retained');
    assert.equal(matDisposed, 2, 'per-instance shader materials disposed cleanly');
    assert.equal(releaseVehicleResources(root), 0, 'double release is a no-op');
  }
});

test('night headlight beam strength reaches calibrated 0.32 showcase level', () => {
  const root = new T.Group();
  buildRoadVehicle(T, root, { length: 4.1, bodyHex: 0x385470, style: 'sedan', showcaseVisual: { metalness: 0.42, roughness: 0.30 } });
  const beam = createRoadHeadlightBeam(T, 4.1);
  root.add(beam);
  root.userData.headlightBeam = beam;
  setRoadVehicleNight(root, 1.0, true);
  assert.equal(beam.visible, true);
  assert.ok(Math.abs(beam.material.uniforms.strength.value - 0.32) < 1e-6, `expected 0.32 strength, got ${beam.material.uniforms.strength.value}`);
  captureVehicleResources(T, root);
  releaseVehicleResources(root);
});

test('all 8 AUD-02 sound literals dispatch without hitting default rock_fracture_0 fallback and babyCry remains silent', () => {
  const seSrc = fs.readFileSync(path.resolve('src/audio/sound-engine.js'), 'utf8');
  const expectedAliases = ['collapse', 'car', 'electricSpark', 'spark', 'skid', 'thud', 'water', 'whoosh_launch'];
  for (const name of expectedAliases) {
    assert.ok(seSrc.includes(`case '${name}':`), `missing switch case for ${name}`);
  }
  const babyBlock = seSrc.slice(seSrc.indexOf("case 'babyCry':"), seSrc.indexOf('default:'));
  assert.equal(babyBlock.includes('playSample('), false, 'babyCry must remain disabled');
  const gameSrc = fs.readFileSync(path.resolve('src/game.js'), 'utf8');
  const called = [...new Set([...gameSrc.matchAll(/\bsound\(\s*['"]([A-Za-z0-9_]+)['"]/g)].map(m => m[1]))];
  const defined = new Set([...seSrc.matchAll(/case\s*'([^']+)'\s*:/g)].map(m => m[1]));
  const unmapped = called.filter(c => !defined.has(c));
  assert.deepEqual(unmapped, [], `unmapped game.js sound literals: ${unmapped.join(', ')}`);
  const audioFiles = new Set(fs.readdirSync(path.resolve('assets/audio')).map(f => f.replace(/\.(ogg|wav)$/i, '')));
  for (const key of ['building_crush_0', 'building_crush_1', 'glass_shatter_0', 'glass_shatter_1', 'impact_sub_deep_2', 'explosion_crunch_1', 'car_crunch_0', 'car_crunch_1', 'car_crunch_2', 'impact_sub_deep', 'warfork_electro_shock', 'whoosh_launch', 'rock_fracture_0']) {
    assert.ok(audioFiles.has(key), `missing audio sample asset for key ${key}`);
  }
  const prevWindow = globalThis.window;
  globalThis.window = prevWindow || { addEventListener() {}, removeEventListener() {} };
  try {
    const engine = createSoundEngine();
    assert.ok(typeof engine.sound === 'function');
    for (const name of [...expectedAliases, 'babyCry']) {
      assert.doesNotThrow(() => engine.sound(name, { x: 0, volume: 0.4, pitch: 1.1 }));
    }
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
  }
});
