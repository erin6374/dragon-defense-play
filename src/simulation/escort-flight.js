// Pure world-space flight adapter; existing evacuation chapter owns lifecycle.
export function stepEscortFlight(position, direction, gust, dt) {
  if (!Number.isFinite(dt) || dt < 0) throw new RangeError('invalid dt');
  const dir = direction < 0 ? -1 : 1;
  const decay = Math.exp(-dt * 1.4);
  const integral = -Math.expm1(-dt * 1.4) / 1.4;
  const base = {x:dir*7.2,y:3.2,z:0};
  const next = {}, velocity = {}, remaining = {};
  for (const axis of ['x','y','z']) {
    const g = Math.max(-8,Math.min(8,Number.isFinite(gust?.[axis])?gust[axis]:0));
    next[axis] = position[axis]+base[axis]*dt+g*integral;
    remaining[axis]=g*decay;
    velocity[axis]=base[axis]+remaining[axis];
  }
  next.y=Math.max(1,next.y);
  return {position:next,velocity,gust:remaining};
}
export function reachedSafeSky(p, direction, zone) {
  return p.y >= zone.altitude || (p.y >= 20 && (direction < 0 ? p.x <= zone.minX : p.x >= zone.maxX));
}
