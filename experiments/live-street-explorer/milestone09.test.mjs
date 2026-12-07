import assert from 'node:assert/strict';
import {setPointerKey,heldKeys,inputAxes,legProgress,competitiveRank,nearbyHazard,observerFreshness,vehicleClearance,pedestrianVehicleBlocked} from './street-life.mjs';
const pointers=new Map(),keys=new Set();
setPointerKey(pointers,1,'KeyW');setPointerKey(pointers,2,'KeyW');setPointerKey(pointers,3,'KeyD');setPointerKey(pointers,1,null);
const multi=inputAxes(keys,pointers),still=heldKeys(pointers).has('KeyW');setPointerKey(pointers,2,null);
const released=inputAxes(keys,pointers);setPointerKey(pointers,4,'Space');keys.add('ArrowLeft');
const mixed=inputAxes(keys,pointers);
const gates=[{x:10,z:0},{x:10,z:10},{x:0,z:0}],race={gates,index:0,lap:1,finished:false};
const lead={...race},higher={...race,index:1},finished={...race,finished:true,elapsed:20};
const car={x:0,z:0,yaw:0},turned={x:0,z:0,yaw:Math.PI/2};
const checks=[
 ['two fingers same button retain throttle',multi.throttle===1&&still],['gas and steer simultaneous',multi.steer===1],['release last gas stops throttle',released.throttle===0&&released.steer===1],['mixed input cancels opposed steering',mixed.steer===0&&mixed.brake],
 ['within gate progress',legProgress(race,{x:5,z:0})===.5],['progress never grants unearned gate',legProgress(race,{x:50,z:0})<1],['rank resolves same-gate tie',competitiveRank(race,{x:3,z:0},[lead],[{x:7,z:0}])===2],['gate precedence',competitiveRank(higher,{x:10,z:0},[race],[{x:50,z:0}])===1],['finished opponent leads',competitiveRank(race,{x:5,z:0},[finished],[{}])===2],
 ['nearest hazard selected',nearbyHazard({x:0,z:0},[{x:10,z:0,radius:2}],[{x:5,z:0}]).label==='Emergency vehicle nearby'],['distant hazard ignored',nearbyHazard({x:0,z:0},[{x:99,z:0,radius:1}],[])===null],['observer waiting',observerFreshness(null,100)==='connecting'],['observer fresh',observerFreshness({received:1000},2000)==='connected'],['observer stale',observerFreshness({received:1000},4000)==='stale'],
 ['oriented nose clearance',vehicleClearance({x:2.5,z:0},car)<.3],['rotated envelope',vehicleClearance({x:0,z:2.5},turned)<.3],['pedestrian cannot enter envelope',pedestrianVehicleBlocked({x:4,z:0},{x:2.5,z:0},[car])],['pedestrian can escape occupied envelope',!pedestrianVehicleBlocked({x:1.8,z:0},{x:2.2,z:0},[car])],['pedestrian cannot deepen penetration',pedestrianVehicleBlocked({x:2.2,z:0},{x:1.8,z:0},[car])]
];
for(const [name,pass] of checks){assert(pass,name);console.log('PASS '+name);}console.log(checks.length+'/'+checks.length+' passed');
