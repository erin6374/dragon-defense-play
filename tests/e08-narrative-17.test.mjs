import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

import {
  E08_TOTAL_WAVES,
  E08_FINALE_WAVE,
  E08_CHAPTERS,
  e08ChapterForWave,
  e08ChapterIndex,
  e08IsChapterEnd,
  e08PhaseRules,
  migrateCampaignStartWave
} from '../src/simulation/e08-campaign-schedule.js';
import { createGuardianCampaign, guardianMission } from '../src/simulation/guardian-campaign.js';
import { createMeteorEncounter, encounterFragmentPlan } from '../src/simulation/meteor-encounters.js';
import { createFleetEvacuationChapter } from '../src/simulation/rescue-fleet-adapter.js';
import { createPoliceDrones } from '../src/simulation/police-drones.js';
import { createMilitaryOccupation } from '../src/simulation/military-occupation.js';
import { createBackgroundBattle } from '../src/rendering/background-battle.js';
import { createOrbitalTheater } from '../src/rendering/orbital-theater.js';
import { objectiveProjection } from '../src/simulation/c02-objective-projection.js';
import { progressionGate } from '../src/simulation/meteor-progression-diagnostic.js';

const root = new URL('../', import.meta.url);
const readSrc = p => readFileSync(new URL(p, root), 'utf8');

test('E08 17-wave 5-chapter schedule and phase rules match authoritative specification', () => {
  assert.equal(E08_TOTAL_WAVES, 17);
  assert.equal(E08_FINALE_WAVE, 17);
  assert.deepEqual(E08_CHAPTERS.map(c => c.start), [1, 5, 9, 13, 17]);

  const ends = Array.from({ length: 17 }, (_, i) => i + 1).filter(e08IsChapterEnd);
  assert.deepEqual(ends, [4, 8, 12, 16]);

  for (let w = 1; w <= 4; w++) {
    const r = e08PhaseRules(w);
    assert.equal(r.chapter, 1);
    assert.equal(r.policeHelicopters, false);
    assert.equal(r.policeDrones, false);
    assert.equal(r.icePursuit, false);
    assert.equal(r.requiredRescueCount, 0);
    assert.equal(r.militaryGround, false);
    assert.equal(r.gunships, false);
    assert.equal(r.orbitalFinale, false);
  }

  assert.equal(e08PhaseRules(5).policeHelicopters, true);
  assert.equal(e08PhaseRules(5).policeDrones, false);
  assert.equal(e08PhaseRules(5).icePursuit, false);
  for (let w = 6; w <= 8; w++) {
    const r = e08PhaseRules(w);
    assert.equal(r.chapter, 2);
    assert.equal(r.policeHelicopters, true);
    assert.equal(r.policeDrones, true);
    assert.equal(r.icePursuit, true);
    assert.equal(r.requiredRescueCount, 0);
  }

  assert.deepEqual([9, 10, 11, 12].map(w => e08PhaseRules(w).requiredRescueCount), [1, 2, 3, 4]);
  for (let w = 9; w <= 12; w++) {
    const r = e08PhaseRules(w);
    assert.equal(r.chapter, 3);
    assert.equal(r.policeDrones, true);
    assert.equal(r.militaryDrones, false);
    assert.equal(r.militaryGround, false);
  }

  for (let w = 13; w <= 16; w++) {
    const r = e08PhaseRules(w);
    assert.equal(r.chapter, 4);
    assert.equal(r.militaryDrones, true);
    assert.equal(r.militaryGround, true);
    assert.equal(r.gunships, w >= 15);
    assert.equal(r.requiredRescueCount, 0);
    assert.ok(r.optionalRescueCount >= 1 && r.optionalRescueCount <= 2);
  }

  const f = e08PhaseRules(17);
  assert.equal(f.chapter, 5);
  assert.equal(f.orbitalFinale, true);
  assert.equal(f.militaryDrones, true);
  assert.equal(f.militaryGround, true);
  assert.equal(f.gunships, true);
  assert.equal(e08ChapterForWave(17).chapter, 5);
  assert.equal(e08ChapterIndex(17), 5);
  assert.equal(migrateCampaignStartWave(15, { legacySave: true }), 17);
  assert.equal(migrateCampaignStartWave(11), 11);
});

test('E08 Guardian missions and Meteor encounters cover W1 split, W9-12 evacuation reduction, and W17', () => {
  const m1 = guardianMission(1, { campaign: 'e08' });
  const m9 = guardianMission(9, { campaign: 'e08' });
  const m13 = guardianMission(13, { campaign: 'e08' });
  const m17 = guardianMission(17, { campaign: 'e08' });
  assert.equal(m1.chapter, 1);
  assert.equal(m9.chapter, 3);
  assert.equal(m13.chapter, 4);
  assert.equal(m17.chapter, 5);

  const g = createGuardianCampaign(42);
  assert.equal(g.finish(4, 30, { school: 95, block: 90 }, { campaign: 'e08' }).chapter, 1);

  const w1 = createMeteorEncounter(1, 'normal', { campaign: 'e08', opening: true });
  assert.ok(w1 && w1.entries.length > 0);
  assert.equal(w1.entries[0].fragmentDepth, 1, 'W1 first meteor splits on initial hit');
  const splitPlan = encounterFragmentPlan({ encounterStage: 'parent', fragmentDepth: w1.entries[0].fragmentDepth, vel: { y: -11 }, size: 12 });
  assert.ok(splitPlan && splitPlan.spread.length === 2);

  const w8 = createMeteorEncounter(8, 'normal', { campaign: 'e08' });
  const w9 = createMeteorEncounter(9, 'normal', { campaign: 'e08' });
  const w12 = createMeteorEncounter(12, 'normal', { campaign: 'e08' });
  assert.ok(w9.entries.length < w8.entries.length, 'W9 evacuation reduces meteor volume');
  assert.ok(w12.entries.length <= 16);
  assert.equal(createMeteorEncounter(17, 'normal', { campaign: 'e08' }), null);
});

test('E08 rescue fleet gates W9-12 (1/2/3/4 required) and treats W13-16 as non-gating optional support', () => {
  let wave = 1;
  const scene = new THREE.Scene();
  const adapter = createFleetEvacuationChapter({
    campaign: () => 'e08',
    fleetWave: () => wave,
    difficulty: () => 'normal',
    darkness: () => 0.2,
    supportStats: () => ({ assists: 0, interceptions: 0, firesSuppressed: 0 }),
    scene,
    landingClear: () => true,
    resolveSite: spec => ({ ...spec, landingX: spec.landingX, landingZ: 16 }),
    message: () => {},
    sound: () => {},
    emitImpact: () => {},
    flashAt: () => {},
    blast: () => {},
    spawnEscortThreat: () => {},
    onComplete: () => {},
    onChopperEscaped: () => {},
    onChopperCrashed: () => {}
  });

  // W1..8: no evacuation starts
  for (wave = 1; wave <= 8; wave++) {
    assert.equal(adapter.start(), false);
    assert.equal(adapter.isActive(), false);
    adapter.reset();
  }

  // W9..12: required counts 1, 2, 3, 4
  for (const [w, expectedReq] of [[9, 1], [10, 2], [11, 3], [12, 4]]) {
    wave = w;
    assert.equal(adapter.start(), true);
    assert.equal(adapter.isActive(), true);
    assert.equal(adapter.getStats().TOTAL_RUNS, expectedReq);
    adapter.reset();
  }

  // W13..16: optional support only, NEVER gates completion
  for (wave = 13; wave <= 16; wave++) {
    assert.equal(adapter.start(), false);
    assert.equal(adapter.startSecondaryEscort(1), true);
    assert.equal(adapter.isActive(), false, `W${wave} optional support must not gate wave progress`);
    assert.equal(adapter.getStats().TOTAL_RUNS, 0);
    assert.equal(adapter.getStats().optionalSupportActive, true);
    adapter.reset();
  }
});

test('E08 drones (W6-12 police, W13-17 military), military (W13-17 + breath/gas incapacitation), bg battle, orbital finale, and objective projection', () => {
  const scene = new THREE.Scene();
  let wave = 5;
  const dragon = { position: new THREE.Vector3(0, 14, 15) };

  const drones = createPoliceDrones({ scene, dragon, getWave: () => wave, minWave: 6, maxWave: 17 });
  drones.update(0.1, 1.0, [], [], false);
  assert.equal(drones.stats().active, 0, 'W5 police heli only, no drones yet');
  wave = 6;
  const d6 = drones.spawnDrone(6, 12);
  assert.equal(drones.stats().active, 1, 'W6 activates police drones');
  assert.equal(d6.variant, 'police');
  wave = 13;
  for (let i = 0; i < 15; i++) drones.update(0.1, 2 + i * 0.1, [], [], false);
  const d13 = drones.spawnDrone(13, 52);
  assert.equal(d13.variant, 'military', 'W13+ deploys stealth military drones');
  drones.reset();

  wave = 12;
  const mil = createMilitaryOccupation({
    scene, dragon, getWave: () => wave, minWave: 13, enableFinaleWaves: true,
    onDragonHit: () => {}, onMeteorHit: () => {}, onBlast: () => {}, onMessage: () => {}
  });
  mil.update(0.1, [], []);
  assert.equal(mil.counts().batteries, 0, 'W12 evacuation has no military vehicles');
  wave = 13;
  mil.update(0.1, [], []);
  assert.ok(mil.counts().batteries >= 2, 'W13 deploys tanks and SAMs');
  const pos = mil.firstVehicle().position.clone();
  assert.ok(mil.applyBreath(pos, 5, false, false) >= 1, 'Paulo breath incapacitates military vehicles');
  mil.reset();
  mil.update(0.1, [], []);
  const pos2 = mil.firstVehicle().position.clone();
  assert.ok(mil.applyGas(pos2, 6, 7) >= 1, 'Paulo gas incapacitates military vehicles');

  const bg = createBackgroundBattle(scene, { getWave: () => wave, minWave: 13 });
  wave = 12;
  bg.update(0.5, 1.0);
  assert.equal(bg.stats().fighters, 0, 'W12 has zero military background battles');
  wave = 13;
  bg.update(0.5, 2.0);
  assert.ok(bg.stats().tanks > 0, 'W13 activates background military battle');

  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: () => ({
      width: 128,
      height: 128,
      getContext: () => ({
        createRadialGradient: () => ({ addColorStop: () => {} }),
        createLinearGradient: () => ({ addColorStop: () => {} }),
        fillRect: () => {},
        clearRect: () => {},
        beginPath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        closePath: () => {},
        arc: () => {},
        ellipse: () => {},
        fill: () => {},
        stroke: () => {},
        fillStyle: '#000',
        strokeStyle: '#000',
        lineWidth: 1,
        strokeRect: () => {}
      })
    })
  };
  try {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    const orbital = createOrbitalTheater(scene, new THREE.PerspectiveCamera(), { images: { flame: tex, dust: tex } },
      () => {}, () => {}, () => {}, () => {}, null, () => {}, () => {}, { finaleWave: 17 });
    orbital.update(0.2, 1.0, 15, dragon.position, false, () => false, () => {}, () => {});
    assert.ok(orbital.getBattery() < 1.0, 'Wave 15 drains orbital battery rather than arming finale under E08 finaleWave=17');
    assert.equal(orbital.orbitalCraft.every(c => !c.root.visible), true);
    orbital.update(0.2, 2.0, 17, new THREE.Vector3(0, 320, 15), false, () => false, () => {}, () => {});
    assert.ok(orbital.getBattery() > 0 && orbital.orbitalCraft.some(c => c.root.visible));
  } finally {
    globalThis.document = prevDoc;
  }

    const w13Proj = objectiveProjection({ wave: 13, finaleWave: 17, pendingEntries: [], liveMeteors: [{}], escortPending: false, escort: { active: false, optionalSupportActive: true, TOTAL_RUNS: 0 }, recovery: false, settlement: false, satellites: [] });
    assert.equal(w13Proj.phase, 'DEFEND');
    assert.match(w13Proj.detail, /Optional rescue support active/);
    const w9Proj = objectiveProjection({ wave: 9, finaleWave: 17, pendingEntries: [], liveMeteors: [{}], escortPending: false, escort: { active: true, TOTAL_RUNS: 1, currentRun: 1, totalEscaped: 0, totalCrashed: 0 }, recovery: false, settlement: false, satellites: [] });
    assert.equal(w9Proj.phase, 'ESCORT');
    const w17Proj = objectiveProjection({ wave: 17, finaleWave: 17, satellites: [{ destroyed: false }], satellitesCleared: false });
    assert.equal(w17Proj.phase, 'FINALE');

  assert.equal(progressionGate({ wave: 15, finaleWave: 17, remaining: 1, active: true, paused: false, meteors: [] }).gate, 'entries');
  assert.equal(progressionGate({ wave: 17, finaleWave: 17, remaining: 0, active: true, paused: false, allSatellitesDestroyed: false, meteors: [] }).gate, 'satellites');
});

test('src/game.js wires E08 17-wave schedule, DD04 admission, non-interrupting intro, and removes real-person text', () => {
  const game = readSrc('src/game.js');
  assert.match(game, /E08_FINALE_WAVE/);
  assert.match(game, /admitMeteorBatch\(/);
  assert.match(game, /classifyWaveGates\(/);
  assert.match(game, /militaryOccupation\.applyBreath\(/);
  assert.ok(!/\belon\b/i.test(game), 'No real-person targeting copy remains in src/game.js');
  assert.ok(!/safelyStart\(\)\{[^}]*startFrontLoadedTutorial\(\)/.test(game), 'safelyStart does not auto-launch tutorial interruptions');
  assert.match(game, /const CAMPAIGN_CHAPTERS=\[\s*\{start:1,title:'FIRST CONTACT'/);
  assert.ok(game.includes("{start:17,title:'FINALE'"));
  assert.ok(!/\bpurplePlasmaMaterial\b/.test(game), 'No undefined purplePlasmaMaterial reference remains in src/game.js');
  assert.ok(!/\bfireStreamMaterial\b/.test(game), 'No undefined fireStreamMaterial reference remains in src/game.js');
  assert.match(game, /spawnFinalePowerup[\s\S]*?purpleCrystalMaterial[\s\S]*?fizzingFireMaterial/);
});
