export const PAVEMENT_HEIGHT = 1.35;
const STRIDE = 1.7;
const STANCE = .68;

export function stepGroundSpeed(velocity, steer, boost, dt) {
  const target = steer * (boost ? 17 : 13);
  const rate = !steer || velocity * steer < 0 ? 48 : 20;
  const delta = target - velocity;
  return velocity + Math.sign(delta) * Math.min(Math.abs(delta), rate * dt);
}

export function groundStep(phase, offset, moving, gait) {
  const cycle = (phase + offset) % 1;
  if (!moving) return {offset:0, lift:0, planted:true};
  if (cycle < STANCE) {
    return {offset:STRIDE * (STANCE / 2 - cycle), lift:0, planted:true};
  }
  const swing = (cycle - STANCE) / (1 - STANCE);
  const travel = swing * swing * (3 - 2 * swing);
  return {
    offset:STRIDE * STANCE * (travel - .5),
    lift:Math.sin(Math.PI * swing) * (.16 + gait * .24),
    planted:false
  };
}

export function advanceGroundPhase(phase, distance) {
  return (phase + Math.abs(distance) / STRIDE) % 1;
}
