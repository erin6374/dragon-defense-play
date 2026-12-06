import assert from 'node:assert/strict';
import {CAR,makeCar,stepCar,carBlocked} from './driving.mjs';
import {VEHICLES,stadium,validateTrack,agent,updateAgent,makeContest,startContest,cancelContest,advanceContest,raceRank,validateEvents,makePlayback,playbackStep,hazardBlocked,SYNTHETIC,MAP_ID} from './street-simulation.mjs';
const track=stadium(),start=track.at(0),end=track.at(track.length),clear=()=>false;
let a=agent('a',track,0,8);
for(let i=0;i<300;i++)a=updateAgent(a,track,1/30,clear);
let stopped=agent('s',track,0,8);
for(let i=0;i<300;i++)stopped=updateAgent(stopped,track,1/30,q=>q.x>12);
let r=startContest(makeContest(track.gates,2),0),runner=agent('r',track,-9,9.3);
r.previous={x:runner.x,z:runner.z};
for(let i=1;i<=6000&&!r.finished;i++){runner=updateAgent(runner,track,1/30,clear);r=advanceContest(r,runner,i*1000/30);}
let first=track.gates[0],wrong=startContest(makeContest(track.gates),0);
wrong.previous={x:first.x+1,z:first.z};
wrong=advanceContest(wrong,{x:first.x-1,z:first.z},100);
let stationary=startContest(makeContest(track.gates),0);stationary.previous={x:first.x,z:first.z};stationary=advanceContest(stationary,first,100);
let teleport=startContest(makeContest(track.gates),0);teleport.previous={x:0,z:11.5};teleport=advanceContest(teleport,first,100);
let playback=makePlayback(SYNTHETIC);
for(let i=0;i<50;i++)playback=playbackStep(playback,.1,()=>true);
const active=playback.hazards.length===1&&hazardBlocked({x:42,z:11.5,yaw:0},playback.hazards);
for(let i=0;i<400;i++)playback=playbackStep(playback,.1,()=>true);
let skipped=makePlayback(SYNTHETIC);for(let i=0;i<50;i++)skipped=playbackStep(skipped,.1,()=>false);
const rejects=doc=>{try{validateEvents(doc);return false;}catch{return true;}};
const world={floor:()=>0,surface:()=>'road',blocked:()=>false};
function run(s,input,n,w=world){for(let i=0;i<n;i++)s=stepCar(s,input,1/120,w);return s;}
const base=makeCar(0,0),half=run(base,{throttle:.5},240),full=run(base,{throttle:1},240),wagon=run(base,{throttle:1},2400,{...world,profile:VEHICLES.wagon}),damaged=run(base,{throttle:1},720,{...world,blocked:q=>q.x>5});
const checks=[
 ['three vehicle profiles',Object.keys(VEHICLES).length===3],['track closure',Math.hypot(start.x-end.x,start.z-end.z)<1e-8],['rounded length',Math.abs(track.length-432.9867)<.001],['track sample count',validateTrack(track,clear,()=> 'road').samples===866],['reject obstructed course',!validateTrack(track,q=>q.x>99,()=> 'road').ok],['agent moves',a.distance>60],['agent yields without penetrating',stopped.x<=12&&stopped.speed===0],['two laps finish',r.finished&&r.lapTimes.length===2],['lap time sum',Math.abs(r.lapTimes.reduce((a,b)=>a+b,0)-r.elapsed)<1e-7],['wrong way rejected',wrong.index===0],['stationary gate rejected',stationary.index===0],['teleport rejected',teleport.index===0],['race cancellation',!cancelContest(startContest(r,0)).active],['finish ranking',raceRank({...r,elapsed:100},[{...r,elapsed:90}])===2],['synthetic schema valid',validateEvents(SYNTHETIC).length===3],['wrong map rejected',rejects({...SYNTHETIC,map:'bad'})],['duplicate event rejected',rejects({...SYNTHETIC,events:[SYNTHETIC.events[0],SYNTHETIC.events[0]]})],['invalid radius rejected',rejects({...SYNTHETIC,events:[{...SYNTHETIC.events[0],radius:99}]})],['hazard activates and blocks',active],['hazards expire',playback.hazards.length===0&&playback.next===3],['occupied event skipped',skipped.skipped===1&&skipped.hazards.length===0],['analog throttle',half.speed>0&&half.speed<full.speed],['wagon speed profile',wagon.speed===28],['impact damage and latch',damaged.damage>0&&damaged.hits===1],['recovery clears damage',makeCar(0,0).damage===0]
];
for(const [name,pass] of checks){assert(pass,name);console.log('PASS '+name);}console.log(checks.length+'/'+checks.length+' passed');
