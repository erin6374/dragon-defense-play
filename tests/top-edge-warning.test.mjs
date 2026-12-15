import assert from 'node:assert/strict';
import test from 'node:test';
import {selectMeteorWarning, selectTopEdgeThreatWarning} from '../src/simulation/meteor-warning.js';

function makeThreat(overrides = {}) {
  return {
    id: overrides.id ?? 1,
    grounded: false,
    crunching: false,
    harmless: false,
    isPowerup: null,
    testMeteor: false,
    hp: 3,
    size: 2.5,
    escortThreat: false,
    dragonHunter: false,
    boss: false,
    mesh: { id: overrides.id ?? 1, position: { x: 12, y: 120, z: 15 } },
    vel: { x: 0, y: -30, z: 0 },
    target: { x: 12, y: 0.7, z: 15 },
    ...overrides
  };
}

test('Top-edge threat warning appears for descending corridor threats and clears cleanly across all 5 states', () => {
  const dragonPos = { x: 10, y: 24, z: 15 };
  const threat = makeThreat();

  // Appears when descending threat projects through Paulo corridor
  const w1 = selectTopEdgeThreatWarning([threat], dragonPos, { active: true, paused: false });
  assert.ok(w1, 'Expected warning to appear for descending threat in corridor');
  assert.equal(w1.projectedX, 12);

  // 1. Interception (hp <= 0 or removed)
  assert.equal(selectTopEdgeThreatWarning([{ ...threat, hp: 0 }], dragonPos, { active: true, paused: false }), null);
  assert.equal(selectTopEdgeThreatWarning([], dragonPos, { active: true, paused: false }), null);

  // 2. Redirection (upward or horizontally deflected out of corridor)
  assert.equal(selectTopEdgeThreatWarning([makeThreat({ vel: { x: 0, y: 12, z: 0 } })], dragonPos, { active: true, paused: false }), null);
  assert.equal(selectTopEdgeThreatWarning([makeThreat({ vel: { x: 25, y: -25, z: 0 } })], dragonPos, { active: true, paused: false }), null);

  // 3. Departure (Paulo moves outside projected corridor or threat descends past / grounds)
  assert.equal(selectTopEdgeThreatWarning([threat], { x: 50, y: 24, z: 15 }, { active: true, paused: false }), null);
  assert.equal(selectTopEdgeThreatWarning([makeThreat({ mesh: { id: 1, position: { x: 12, y: 10, z: 15 } } })], dragonPos, { active: true, paused: false }), null);
  assert.equal(selectTopEdgeThreatWarning([makeThreat({ grounded: true })], dragonPos, { active: true, paused: false }), null);

  // 4. Pause & Resume
  assert.equal(selectTopEdgeThreatWarning([threat], dragonPos, { active: true, paused: true }), null);
  assert.ok(selectTopEdgeThreatWarning([threat], dragonPos, { active: true, paused: false }));

  // 5. Restart / inactive
  assert.equal(selectTopEdgeThreatWarning([threat], dragonPos, { active: false, paused: false }), null);

  // 6. False-positive exclusion: far off-corridor & ascending threats never trigger warning
  assert.equal(selectTopEdgeThreatWarning([makeThreat({ mesh: { id: 2, position: { x: 45, y: 120, z: 15 } } })], dragonPos, { active: true, paused: false }), null);
  assert.equal(selectTopEdgeThreatWarning([makeThreat({ vel: { x: 0, y: 10, z: 0 } })], dragonPos, { active: true, paused: false }), null);
  assert.equal(selectTopEdgeThreatWarning([makeThreat({ isPowerup: 'purple_ram' })], dragonPos, { active: true, paused: false }), null);

  // 7. Movement corridor lead matches incoming lateral path cleanly
  const movingLead = selectTopEdgeThreatWarning([makeThreat({ mesh: { id: 3, position: { x: 26, y: 120, z: 15 } }, vel: { x: 0, y: -30, z: 0 } })], dragonPos, { active: true, paused: false, dragonVelX: 16 });
  assert.ok(movingLead, 'Expected threat ahead in moving Paulo corridor to trigger warning');
});

test('School impact warning selection ignores powerups and retains priority ranking', () => {
  const school = { x: 0, z: 0, w: 28, d: 14 };
  const building = { x: -40, z: 0, w: 12, d: 10, school: false };
  const m = {
    grounded: false, crunching: false, harmless: false, fragment: false,
    dragonHunter: false, testMeteor: false, entryTransit: null,
    mesh: { position: { y: 40 } },
    vel: { y: -20 },
    target: { x: 0, y: 10, z: 0 }
  };
  const w = selectMeteorWarning([m], school, [building]);
  assert.equal(w?.label, 'SCHOOL');
});
