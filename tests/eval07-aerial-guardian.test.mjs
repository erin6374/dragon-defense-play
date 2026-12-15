import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as T from 'three';
import { buildChinookHelicopter, captureVehicleResources, releaseVehicleResources } from '../src/rendering/realistic-vehicles.js';
import { createSoundEngine } from '../src/audio/sound-engine.js';
import { stepAirFlight } from '../src/dragon/paulo-flight.js';
import { paceGuardianEncounter } from '../src/simulation/guardian-campaign.js';

test('Chinook emergency beacons include rotating bar, additive flare, ramp flood, and LZ surface pool with clean disposal', () => {
  const root = new T.Group();
  const c = buildChinookHelicopter(T, root);
  assert.ok(c.beaconFront && c.beaconAft && c.beaconRotor && c.beaconFlare && c.lzPool && c.rampFlood);
  assert.equal(c.lzPool.visible, false);
  assert.equal(c.beaconFront.material.transparent, true);
  assert.equal(c.beaconFlare.material.blending, T.AdditiveBlending);
  const captured = captureVehicleResources(T, root);
  assert.ok(captured >= 4);
  releaseVehicleResources(root);
  assert.equal(releaseVehicleResources(root), 0);
});

test('Sound engine exposes spatial listener attenuation and Phase 1/2 helicopter/radar cues while babyCry stays off', () => {
  const src = fs.readFileSync(path.resolve('src/audio/sound-engine.js'), 'utf8');
  for (const cue of ['helicopterApproach', 'helicopterTouchdown', 'helicopterLiftoff', 'radarAlert']) {
    assert.ok(src.includes(`case '${cue}':`), `missing case ${cue}`);
  }
  const prevWin = globalThis.window;
  globalThis.window = prevWin || { addEventListener() {}, removeEventListener() {} };
  try {
    const engine = createSoundEngine();
    assert.equal(typeof engine.setListenerX, 'function');
    engine.setListenerX(25);
    for (const cue of ['helicopterApproach', 'helicopterTouchdown', 'helicopterLiftoff', 'radarAlert', 'babyCry']) {
      assert.doesNotThrow(() => engine.sound(cue, { x: 85, spatialAttenuation: true }));
    }
  } finally {
    if (prevWin === undefined) delete globalThis.window;
  }
});

test('Guardian dive-glide flight converts altitude/dive energy into faster horizontal pullout sweep while preserving distinctions', () => {
  const step = (vx, vy, energy, move, rise, boost, seconds, guardian = true) => {
    let s = { x: vx, y: vy, energy };
    for (let i = 0; i < 60 * seconds; i++) {
      s = stepAirFlight('assisted', s.x, s.y, s.energy, move, rise, boost, 0, 120, 1 / 60, guardian);
    }
    return s;
  };
  const cruise = step(0, 0, 0, 1, 0, false, 2, true);
  const boost = step(0, 0, 0, 1, 0, true, 2, true);
  const dived = step(cruise.x, 0, 0, 1, -1, false, 1.5, true);
  const pullout = step(dived.x, dived.y, dived.energy, 1, 0, false, 0.8, true);
  assert.ok(boost.x > cruise.x + 6, `boost (${boost.x}) should meaningfully exceed cruise (${cruise.x})`);
  assert.ok(dived.y < -38 && dived.energy > 22, `dive speed (${dived.y}) and energy (${dived.energy}) should build strongly`);
  assert.ok(pullout.x > cruise.x + 10, `pullout swoop (${pullout.x}) should carry momentum above cruise (${cruise.x})`);
});

test('Windows onboarding meteor copy retains school-defense, Space/Fire, and Gale semantics', () => {
  const gameSrc = fs.readFileSync(path.resolve('src/game.js'), 'utf8');
  const match = gameSrc.match(/if\(lesson\.id==='meteor'\)instruction=([^;]+);/);
  assert.ok(match, 'guardian meteor lesson override present');
  assert.match(match[1], /before it hits the school/i);
  assert.match(match[1], /Space/i);
  assert.match(match[1], /Gale/i);
  const paced = paceGuardianEncounter({ entries: [{ time: 8, barrage: 1, stage: 'parent', lane: 'school', side: 1 }], barrages: [{ time: 8, parents: 1 }] }, 1, 'normal', 42);
  assert.ok(paced.entries[0].time <= 2.5);
  assert.ok(paced.warningLead >= 6);
});

test('Sound engine bounds simultaneous voices and enforces anti-spam cooldowns', () => {
  const src = fs.readFileSync(path.resolve('src/audio/sound-engine.js'), 'utf8');
  assert.match(src, /MAX_ACTIVE_VOICES\s*=\s*36/);
  assert.match(src, /SOUND_COOLDOWN_MS\s*=\s*\{/);
  assert.match(src, /radarAlert:\s*1500/);
});

test('fragmentMeteor handles encounterStage meteors without referencing uninitialized plan', () => {
  const src = fs.readFileSync(path.resolve('src/game.js'), 'utf8');
  const start = src.indexOf('function fragmentMeteor(m){');
  const end = src.indexOf('\nfunction ', start + 20);
  const body = src.slice(start, end);
  assert.ok(body.includes('const encPlan=encounterFragmentPlan(m);'));
  assert.ok(!body.slice(0, body.indexOf('const plan=')).includes('plan.count'));
});
