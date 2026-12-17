// Tunable, non-punitive anti-stationary system for Evaluation08.
// Allows up to `graceSeconds` (default 4.5s) of hover/aim stability without penalty,
// then introduces gentle wing-fatigue hover drift & heightened enemy focus while
// rewarding mobile flight with faster Guardian charge & cooldown recovery.

export const ANTI_STATIONARY_DEFAULTS = Object.freeze({
  graceSeconds: 4.5,
  stationarySpeedThreshold: 2.6,
  displacementWindowRadius: 4.5,
  buildupRate: 0.28,
  decayRate: 1.45,
  maxStrain: 1.0,
  hoverDriftSpeed: 2.4,
  threatMultiplierMax: 1.55,
  mobileSpeedThreshold: 8.5,
  mobileChargeMultiplier: 1.35
});

export function createAntiStationaryTracker(overrides = {}) {
  const cfg = { ...ANTI_STATIONARY_DEFAULTS, ...overrides };
  let stationaryTimer = 0;
  let strain = 0;
  let anchorX = 0;
  let anchorY = 0;
  let anchored = false;
  let mobileActive = false;

  function reset(x = 0, y = 0) {
    stationaryTimer = 0;
    strain = 0;
    anchorX = x;
    anchorY = y;
    anchored = true;
    mobileActive = false;
  }

  function update(dt, { pos, speed = 0, airborne = true, combatActive = true, hasThreatPressure = true } = {}) {
    if (!combatActive || dt <= 0 || !pos) {
      mobileActive = false;
      return state();
    }
    if (!anchored) {
      anchorX = pos.x;
      anchorY = pos.y;
      anchored = true;
    }
    const disp = Math.hypot(pos.x - anchorX, pos.y - anchorY);
    const isMoving = !airborne || speed > cfg.stationarySpeedThreshold || disp > cfg.displacementWindowRadius;
    if (isMoving) {
      anchorX = pos.x;
      anchorY = pos.y;
      stationaryTimer = Math.max(0, stationaryTimer - dt * 3.0);
      strain = Math.max(0, strain - cfg.decayRate * dt);
    } else if (hasThreatPressure) {
      stationaryTimer += dt;
      if (stationaryTimer > cfg.graceSeconds) {
        strain = Math.min(cfg.maxStrain, strain + cfg.buildupRate * dt);
      }
    } else {
      stationaryTimer = Math.max(0, stationaryTimer - dt * 0.5);
      strain = Math.max(0, strain - cfg.decayRate * 0.5 * dt);
    }
    mobileActive = airborne && speed >= cfg.mobileSpeedThreshold;
    return state();
  }

  function state() {
    const excess = Math.max(0, stationaryTimer - cfg.graceSeconds);
    return {
      stationarySeconds: +stationaryTimer.toFixed(3),
      graceRemaining: +Math.max(0, cfg.graceSeconds - stationaryTimer).toFixed(3),
      strain: +strain.toFixed(3),
      hoverDriftVy: strain > 0.02 ? -(cfg.hoverDriftSpeed * strain) : 0,
      threatMultiplier: +(1 + (cfg.threatMultiplierMax - 1) * strain).toFixed(3),
      mobileBonusActive: mobileActive,
      guardianChargeMultiplier: mobileActive ? cfg.mobileChargeMultiplier : 1.0,
      campingWarning: excess > 0 && strain >= 0.35
    };
  }

  return { reset, update, state, config: cfg };
}
