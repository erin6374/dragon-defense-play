export const DASH = Object.freeze({speed:52,duration:.28,recharge:2.4,recovery:.24});
export const GALE = Object.freeze({readyMs:700,duration:.85,settle:.28,recharge:4,range:43,guardianRange:52,enhancedRange:75});

export const GAS_WAKE = Object.freeze({minSpeed:10,maxHeight:9,cloudCount:24,recharge:2.5});

const FLIGHT_PROFILES={
  assisted:{cruise:30,accel:84,reverse:128,coast:1.65,sink:1.45,dive:32,climb:20.5,pullout:4.8},
  momentum:{cruise:34,accel:48,reverse:86,coast:.74,sink:2.35,dive:36,climb:19,pullout:3.5}
};
const GUARDIAN_ASSISTED={cruise:36,accel:124,reverse:190,coast:1.92,sink:1.2,dive:45,climb:24,pullout:7.6};
export const GUARDIAN_DIVE_LIMIT=66;
export const GUARDIAN_GLIDE_LIMIT=70;

// Presentation follows actual upward thrust demand, not merely a positive velocity.
export function climbStroke(rise,vy,climbTarget=24){
  const demand=Math.max(0,Math.min(1,rise));
  const effort=demand*(.65+.35*Math.max(0,Math.min(1,1-vy/climbTarget)));
  return {effort,frequency:7.5+effort*5,amplitude:.42+effort*.38};
}

function stepGuardianAssisted(vx,vy,energy,move,rise,boost,burst,height,dt,superSpeed=false){
  const m=GUARDIAN_ASSISTED, dive=rise<0, reverse=move*vx<0;
  // Low flight has less stopping room. High dives accelerate progressively;
  // the cap and aerodynamic drag prevent indefinite acceleration.
  const clearance=Math.max(0,height-4);
  const terminal=Math.min(GUARDIAN_DIVE_LIMIT,Math.sqrt(2*38*clearance));
  let y;
  if(dive){
    const fall=Math.max(0,-vy);
    const gravity=60+8*Math.min(1,clearance/100)+(boost?8:0);
    const drag=gravity*Math.pow(Math.min(1,fall/GUARDIAN_DIVE_LIMIT),2);
    y=Math.max(-terminal,vy-(gravity-drag)*dt);
  }else{
    const sink=height<18?m.sink*.45:m.sink;
    const target=rise>0?(boost?29:m.climb)+Math.min(12,energy*.28):-sink+Math.min(1,Math.abs(vx)/m.cruise)*1.35;
    const response=rise>0?9.2:vy<-5?m.pullout:2.5;
    y=vy+(target-vy)*(1-Math.exp(-dt*response));
  }
  // Charge the momentum reservoir only from actual downward displacement.
  // Reversing deliberately sheds the reservoir; climbing/drag dissipate it.
  const drop=dive?Math.min(clearance,Math.max(0,-(vy+y)*.5*dt)):0;
  const e=reverse?0:dive?Math.min(44,energy+drop*.68):Math.max(0,energy-dt*(rise>0?11:5));
  const bonus=Math.min(30,e*.72);
  const cruise=m.cruise+(dive?7:0)+bonus+(superSpeed?24:0);
  const speed=Math.min(GUARDIAN_GLIDE_LIMIT,burst?Math.max(DASH.speed,Math.abs(vx)):boost?Math.max(46,cruise+6):cruise);
  const heading=burst||move||(dive&&Math.abs(vx)>9?Math.sign(vx):0);
  const rate=burst?300:reverse?m.reverse:heading&&Math.abs(vx)>speed?13:m.accel;
  const nextX=heading?approach(vx,heading*speed,rate*dt):vx*Math.exp(-(e>4?m.coast*.16:m.coast)*dt);
  return {x:Math.max(-GUARDIAN_GLIDE_LIMIT,Math.min(GUARDIAN_GLIDE_LIMIT,Math.abs(nextX)<.06?0:nextX)),y,energy:e};
}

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

export function stepAirFlight(profile,vx,vy,energy,move,rise,boost,burst,height,dt,guardian=false,superSpeed=false){
  if(guardian&&profile==='assisted')return stepGuardianAssisted(vx,vy,energy,move,rise,boost,burst,height,dt,superSpeed);
  const model=FLIGHT_PROFILES[profile];
  if(!model){
    const vertical=stepVerticalFlight(vy,energy,rise,boost,height,dt);
    return {x:superSpeed&&move&&!burst?approach(vx,move*48,174*dt):stepLateralFlight(vx,move,boost,burst,height>280,dt),y:vertical.velocity,energy:vertical.energy};
  }
  const dive=rise<0;
  const braking=move*vx<0;
  const swoopBonus=guardian&&!braking&&energy>2?Math.min(26,energy*.78):0;
  const cruise=model.cruise+(superSpeed?24:0)+(dive?(guardian?11:7):0)+(move?swoopBonus:0);
  const speed=burst?DASH.speed:boost?Math.max(guardian?46:38,cruise+6):cruise;
  const rate=burst?300:braking?model.reverse:model.accel;
  // A dive converts forward motion into glide speed even after steering is released.
  const diveHeading=dive&&Math.abs(vx)>9?Math.sign(vx):0;
  const heading=burst||move||diveHeading;
  const glideRate=burst||move?rate:12;
  const coastRate=guardian&&rise>=0&&energy>4?model.coast*.32:model.coast;
  const nextX=heading?approach(vx,heading*speed,glideRate*dt):vx*Math.exp(-coastRate*dt);
  const x=Math.abs(nextX)<.06?0:nextX;
  const glide=Math.min(1,Math.abs(x)/model.cruise);
  const effectiveSink=height<18&&rise>=0?model.sink*.45:model.sink;
  const targetY=dive?-(model.dive+(boost?7:0)):rise>0?(boost?29:model.climb)+energy*.68:-effectiveSink+glide*(guardian?1.35:1.1);
  const response=dive?(guardian?6.5:5):rise>0?(guardian?7.8:7):vy<-5?model.pullout:2.5;
  const verticalResponse=1-Math.exp(-dt*response);
  const y=vy+(targetY-vy)*verticalResponse;
  const maxEnergy=guardian?34:24;
  const nextEnergy=dive?Math.min(maxEnergy,energy+dt*(guardian?18:14)):braking?0:Math.max(0,energy-dt*(rise>0?19:(guardian?5:7)));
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
