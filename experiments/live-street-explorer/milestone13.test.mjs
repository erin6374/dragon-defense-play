import assert from 'node:assert/strict';
import {CIRCUITS,agent,updateAgent,makeContest,startContest,advanceContest,cancelContest} from './street-simulation.mjs';
const gate={x:0,z:0,yaw:0,radius:3};
const trial=(from,to)=>advanceContest({...startContest(makeContest([gate],1),0),previous:from},to,100);
const checks=[
['approach alone does not earn gate',!trial({x:-3,z:0},{x:-1,z:0}).finished],
['forward plane crossing earns gate',trial({x:-1,z:0},{x:1,z:0}).finished],
['reverse rejected',!trial({x:1,z:0},{x:-1,z:0}).finished],
['side crossing outside width rejected',!trial({x:-1,z:4},{x:1,z:4}).finished],
['lateral movement on plane rejected',!trial({x:0,z:-1},{x:0,z:1}).finished],
['teleport rejected',!trial({x:-5,z:0},{x:5,z:0}).finished],
['boundary crossing accepted',trial({x:-1,z:3},{x:1,z:3}).finished],
['cancel finished race returns free state',!cancelContest(trial({x:-1,z:0},{x:1,z:0})).finished]
];
for(const {name,track} of CIRCUITS){let a=agent('runner',track,-9,9.3),race={...startContest(makeContest(track.gates,2),0),previous:{x:a.x,z:a.z}};for(let i=1;i<=18000&&!race.finished;i++){a=updateAgent(a,track,1/30,()=>false);race=advanceContest(race,a,i*1000/30);}checks.push([name+' full two-lap simulation',race.finished&&race.lapTimes.length===2]);}
for(const [name,pass] of checks){assert(pass,name);console.log('PASS '+name);}console.log(checks.length+'/'+checks.length+' passed');
