export const DASH = Object.freeze({speed:52,duration:.28,recharge:2.4,recovery:.24});
export const GALE = Object.freeze({readyMs:700,duration:.85,settle:.28,recharge:4});

export const GAS_WAKE = Object.freeze({minSpeed:10,maxHeight:9,cloudCount:24,recharge:2.5});

export function canLayGasWake(velocity, height, training) {
  return !training && height <= GAS_WAKE.maxHeight && Math.abs(velocity) >= GAS_WAKE.minSpeed;
}

export function stepLateralFlight(velocity, direction, gasBoost, dashDirection, highAltitude, dt) {
  if (!direction && !dashDirection) {
    const speed = velocity * Math.exp(-(highAltitude ? 2.6 : 5.8) * dt);
    return Math.abs(speed) < .06 ? 0 : speed;
  }
  const target = dashDirection ? dashDirection * DASH.speed : direction * (gasBoost ? 38 : 22);
  const rate = dashDirection ? 300 : velocity * direction < 0 ? 240 : gasBoost ? 186 : 174;
  const difference = target - velocity;
  return velocity + Math.sign(difference) * Math.min(Math.abs(difference), rate * dt);
}

export function createFlightBurst() {
  let direction = 0, remaining = 0, cooldown = 0, recovery = 0, recoveryReason = '';
  function brake(reason = 'coast') {
    if (remaining) {
      recovery = DASH.recovery;
      recoveryReason = reason;
    }
    remaining = 0;
  }
  return {
    launch(heading) {
      if (cooldown > 0) return false;
      direction = heading < 0 ? -1 : 1;
      remaining = DASH.duration;
      cooldown = DASH.recharge;
      return true;
    },
    tick(dt, steer) {
      cooldown = Math.max(0, cooldown - dt);
      recovery = Math.max(0, recovery - dt);
      if (remaining && steer === -direction) brake('reverse');
      else if (remaining && remaining <= dt + 1e-9) brake();
      else if (remaining) remaining -= dt;
      return remaining ? direction : 0;
    },
    brake,
    reset() { direction = remaining = cooldown = recovery = 0; recoveryReason = ''; },
    get direction() { return remaining ? direction : 0; },
    get cooldown() { return cooldown; },
    get recovering() { return recovery > 0; },
    get recoveryReason() { return recovery > 0 ? recoveryReason : ''; }
  };
}
