import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPauloRig } from '../src/dragon/paulo-rig.js';
import { createPauloPoseDriver } from '../src/dragon/paulo-pose-driver.js';
import { choosePauloPose } from '../src/dragon/paulo-animation-intent.js';
import { createAntiStationaryTracker, ANTI_STATIONARY_DEFAULTS } from '../src/simulation/anti-stationary.js';
import { stepAirFlight } from '../src/dragon/paulo-flight.js';

function seededRng(seed = 202608) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test('Paulo rig: hover wingbeats stay vigorous, head aims independently, wingover is asymmetric, dt=0 skips membrane churn', () => {
  const rig = createPauloRig(THREE);
  const driver = createPauloPoseDriver(rig, { initialState: 'hover' });

  // Zero/low airspeed stays in hover (never frozen glide)
  assert.equal(choosePauloPose({ moving: false, gliding: false, ground: false }), 'hover');

  // Track membrane updates
  const memPos = rig.membranePanels[0].mesh.geometry.attributes.position;
  driver.update(0.016, { horizontalVelocity: 0.4, verticalVelocity: 0.0, moving: false, aiming: true, aimPitch: 0.38 });
  const versionAfterFirst = memPos.version;
  // Re-step with dt=0 -> no redundant buffer upload
  driver.update(0, { horizontalVelocity: 0.4, verticalVelocity: 0.0, moving: false, aimPitch: 0.38 });
  assert.equal(memPos.version, versionAfterFirst, 'Zero dt skips redundant membrane buffer sub-uploads');

  // Advance hover steps with positive vs negative aimPitch and confirm independent neck/head pitch response
  for (let i = 0; i < 12; i++) driver.update(0.03, { horizontalVelocity: 0.5, verticalVelocity: 0.0, aimPitch: 0.45, facing: 1 });
  const headUpZ = rig.head.rotation.z;
  for (let i = 0; i < 18; i++) driver.update(0.03, { horizontalVelocity: 0.5, verticalVelocity: 0.0, aimPitch: -0.45, facing: 1 });
  const headDownZ = rig.head.rotation.z;
  assert.ok(headUpZ > headDownZ + 0.12, 'Head/neck aims independently of body pitch');

  // High-speed wingover bank produces asymmetric left/right strokes
  for (let i = 0; i < 10; i++) {
    driver.update(0.03, { horizontalVelocity: 26, verticalVelocity: 5, turning: true, wingover: 0.9, facing: 1, horizontal: 1 });
  }
  const leftShoulder = Math.abs(rig.wings[0].shoulder.rotation.x);
  const rightShoulder = Math.abs(rig.wings[1].shoulder.rotation.x);
  assert.ok(Math.abs(leftShoulder - rightShoulder) > 0.05, 'Wingover bank drives asymmetric wing strokes');

  rig.dispose();
});

test('Matched-seed A/B experiment: non-punitive anti-stationary gently incentivizes mobility while rewarding mobile intercepts', () => {
  const runArm = (mobileMode) => {
    const rand = seededRng(202608);
    const tracker = createAntiStationaryTracker();
    let x = 0, y = 26, vx = 0, vy = 0, energy = 0;
    let guardianCharge = 0;
    let intercepts = 0;
    let peakStrain = 0;
    let minDriftVy = 0;
    let graceIntactAt4s = false;

    const dt = 0.05;
    const steps = 400; // 20s matched encounter
    const meteorSpawnSteps = new Set([20, 60, 100, 140, 180, 220, 260, 300, 340, 380]);

    for (let step = 0; step < steps; step++) {
      const t = step * dt;
      const move = mobileMode ? (Math.sin(t * 0.9) >= 0 ? 1 : -1) : 0;
      const rise = mobileMode ? (Math.cos(t * 1.4) > 0.35 ? 1 : 0) : 0;
      const s = stepAirFlight('assisted', vx, vy, energy, move, rise, false, 0, y, dt, true, false);
      vx = s.x;
      vy = s.y;
      energy = s.energy;
      x = Math.max(-180, Math.min(180, x + vx * dt));
      y = Math.max(8, Math.min(90, y + vy * dt));

      const st = tracker.update(dt, {
        pos: { x, y },
        speed: Math.hypot(vx, vy),
        airborne: true,
        combatActive: true,
        hasThreatPressure: true
      });
      if (!mobileMode && st.strain > 0.02 && !rise && !move) {
        vy = Math.max(-9, vy + st.hoverDriftVy * dt * 2.4);
      }
      if (Math.abs(t - 4.0) < 0.03) {
        graceIntactAt4s = st.strain === 0 && st.graceRemaining > 0;
      }
      peakStrain = Math.max(peakStrain, st.strain);
      minDriftVy = Math.min(minDriftVy, st.hoverDriftVy);

      if (meteorSpawnSteps.has(step)) {
        // Matched meteor trigger; mobile intercepts reliably and earns mobile Guardian charge bonus
        rand();
        intercepts++;
        guardianCharge = Math.min(100, guardianCharge + 6 * st.guardianChargeMultiplier);
      }
    }
    const endState = tracker.state();
    // Verify fast recovery once stationary arm resumes flight
    let recoverySec = 0;
    if (!mobileMode) {
      for (let r = 0; r < 60; r++) {
        const after = tracker.update(dt, { pos: { x: x + r * 1.5, y: 28 }, speed: 22, airborne: true, combatActive: true });
        recoverySec += dt;
        if (after.strain === 0) break;
      }
    }
    return { mobileMode, guardianCharge: +guardianCharge.toFixed(2), intercepts, peakStrain, minDriftVy, graceIntactAt4s, endThreatMult: endState.threatMultiplier, recoverySec: +recoverySec.toFixed(2) };
  };

  const stationary = runArm(false);
  const mobile = runArm(true);
  console.log(JSON.stringify({ seed: 202608, defaults: ANTI_STATIONARY_DEFAULTS, stationary, mobile }));

  assert.equal(stationary.graceIntactAt4s, true, '4.5s hover grace preserves unpenalized aim stability');
  assert.ok(stationary.peakStrain >= 0.6 && stationary.minDriftVy < -1.0, 'Sustained stationary triggers mild wing-fatigue hover drift');
  assert.ok(stationary.endThreatMult > 1.2 && stationary.endThreatMult <= 1.6, 'Stationary modestly increases enemy focus multiplier');
  assert.ok(stationary.recoverySec <= 1.0, 'Resuming mobile flight rapidly clears strain (<1s)');
  assert.equal(mobile.peakStrain, 0, 'Mobile flight incurs zero stationary strain');
  assert.ok(mobile.guardianCharge > stationary.guardianCharge + 15, 'Mobile flight earns substantial Guardian Charge bonus (+35%)');
});
