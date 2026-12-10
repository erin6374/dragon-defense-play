import {createMeteorEncounter} from './meteor-encounters.js';
import {aimedLaunch} from './meteor-trajectory-v2.js';
// Diagnostic only: no scheduler, no assertion that telemetry clocks match.
export function waveTimingScenario({wave,difficulty,worldTop,target,observedSeconds}){
 const m=createMeteorEncounter(wave,difficulty);
 if(!m||!Number.isFinite(observedSeconds)||observedSeconds<0)throw new RangeError('invalid scenario');
 const entries=m.entries.map(e=>{const a=aimedLaunch({worldTop,target,speed:e.speed,stage:e.stage,easy:difficulty==='easy',offsetX:e.side*7,offsetZ:2});if(!a)throw new RangeError('unreachable entry');return {time:e.time,stage:e.stage,lane:e.lane,arrival:e.time+a.seconds};});
 const lastEntry=Math.max(...entries.map(e=>e.time)),lastPrimaryArrival=Math.max(...entries.map(e=>e.arrival));
 return {wave,difficulty,entries,lastEntry,lastPrimaryArrival,observedSeconds,unexplainedAfterPrimaryArrival:Math.max(0,observedSeconds-lastPrimaryArrival),limitations:['no child trajectories','no escort or recovery gates','no actual runtime clock parity']};
}
