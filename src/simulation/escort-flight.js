// Pure world-space flight adapter; existing evacuation chapter owns lifecycle.
export function stepEscortFlight(position, direction, gust, dt, laneZ=null) {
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
 if(Number.isFinite(laneZ)){
  const lateralRate=.24;
  const laneError=position.z-laneZ;
  const laneDecay=Math.exp(-lateralRate*dt);
  const initialGust=Math.max(-8,Math.min(8,Number.isFinite(gust?.z)?gust.z:0));
  next.z=laneZ+laneError*laneDecay+initialGust*(laneDecay-decay)/(1.4-lateralRate);
  velocity.z=-lateralRate*(next.z-laneZ)+remaining.z;
 }
  next.y=Math.max(1,next.y);
  return {position:next,velocity,gust:remaining};
}
export function reachedSafeSky(p, direction, zone) {
  return p.y >= zone.altitude || (p.y >= 20 && (direction < 0 ? p.x <= zone.minX : p.x >= zone.maxX));
}

export function planEscortMeteor(position, direction, gust, origin, speed, laneZ=null) {
  let first = 0;
  let last = 30;
  const predict = seconds => stepEscortFlight(position, direction, gust, seconds,laneZ).position;
  const distance = target => Math.hypot(target.x-origin.x, target.y-origin.y, target.z-origin.z);
  if (distance(predict(last)) > speed * last) throw new RangeError('escort intercept exceeds forecast horizon');
  for (let i = 0; i < 30; i++) {
    const middle = (first + last) / 2;
    if (distance(predict(middle)) > speed * middle) first = middle;
    else last = middle;
  }
  const target = predict(last);
  return {target, seconds:last, velocity:{x:(target.x-origin.x)/last, y:(target.y-origin.y)/last, z:(target.z-origin.z)/last}};
}
