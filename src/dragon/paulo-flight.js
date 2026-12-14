export const DASH = Object.freeze({speed:52,duration:.28,recharge:2.4,recovery:.24});
export const GALE = Object.freeze({readyMs:700,duration:.85,settle:.28,recharge:4,range:43,guardianRange:52,enhancedRange:75});

export const GAS_WAKE = Object.freeze({minSpeed:10,maxHeight:9,cloudCount:24,recharge:2.5});

const FLIGHT_PROFILES={
  assisted:{cruise:30,accel:84,reverse:128,coast:1.65,sink:1.45,dive:32,climb:20.5,pullout:4.8},
  momentum:{cruise:34,accel:48,reverse:86,coast:.74,sink:2.35,dive:36,climb:19,pullout:3.5}
};
const GUARDIAN_ASSISTED={cruise:34,accel:94,reverse:142,coast:1.55,sink:1.3,dive:36,climb:22,pullout:5.4};

export function resolveFlightProfile(value){
  return Object.hasOwn(FLIGHT_PROFILES,value)?value:'classic';
}

const approach=(from,target,amount)=>from+Math.sign(target-from)*Math.min(Math.abs(target-from),amount);

export function stepVerticalFlight(velocity,energy,rise,gasBoost,height,dt){
  if(rise<0)return {velocity:approach(velocity,gasBoost?-36:-28,95*dt),energy:Math.min(24,energy+dt*15)};
  if(rise>0){
    const speed=gasBoost?28:height>60?17.5:19.5;
    return {velocity:approach(velocity,speed+energy*.85,110*dt),energy:Math.max(0,energy-dt*20)};
  }
  const next=velocity*Math.exp(-(height>280?1.6:4.6)*dt);
  return {velocity:Math.abs(next)<.06?0:next,energy:Math.max(0,energy-dt*8)};
}

export function stepAirFlight(profile,vx,vy,energy,move,rise,boost,burst,height,dt,guardian=false){
  const model=guardian&&profile==='assisted'?GUARDIAN_ASSISTED:FLIGHT_PROFILES[profile];
  if(!model){
    const vertical=stepVerticalFlight(vy,energy,rise,boost,height,dt);
    return {x:stepLateralFlight(vx,move,boost,burst,height>280,dt),y:vertical.velocity,energy:vertical.energy};
  }
  const dive=rise<0;
  const braking=move*vx<0;
  const cruise=model.cruise+(dive?7:0);
  const speed=burst?DASH.speed:boost?Math.max(38,cruise):cruise;
  const rate=burst?300:braking?model.reverse:model.accel;
  // A dive converts forward motion into glide speed even after steering is released.
  const diveHeading=dive&&Math.abs(vx)>9?Math.sign(vx):0;
  const heading=burst||move||diveHeading;
  const glideRate=burst||move?rate:12;
  const nextX=heading?approach(vx,heading*speed,glideRate*dt):vx*Math.exp(-model.coast*dt);
  const x=Math.abs(nextX)<.06?0:nextX;
  const glide=Math.min(1,Math.abs(x)/model.cruise);
  const targetY=dive?-(model.dive+(boost?5:0)):rise>0?(boost?28:model.climb)+energy*.62:-model.sink+glide*1.1;
  const response=dive?5:rise>0?7:vy< -5?model.pullout:2.3;
  const verticalResponse=1-Math.exp(-dt*response);
  const y=vy+(targetY-vy)*verticalResponse;
  const nextEnergy=dive?Math.min(24,energy+dt*14):Math.max(0,energy-dt*(rise>0?19:7));
  return {x,y,energy:nextEnergy};
}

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
    launch(heading, durationScale=1) {
      if (cooldown > 0) return false;
      direction = heading < 0 ? -1 : 1;
      remaining = DASH.duration * durationScale;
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
