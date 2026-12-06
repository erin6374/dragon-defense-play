import assert from 'node:assert/strict';
import {CAR,makeCar,stepCar} from './driving.mjs';
import {MAP_ID} from './street-simulation.mjs';
import {SHARED_DEMO,validateShared,sampleShared,sharedHazardBlocked,sharedEmergencyBlocked,acceptSession,observerClock,SESSION_SCHEMA} from './shared-events.mjs';
const demo=validateShared(SHARED_DEMO),at=t=>sampleShared(demo,t),reject=fn=>{try{fn();return false;}catch{return true;}};
const s3=at(3),s6=at(6),s18=at(18),s34=at(34),s49=at(49);
const payload={schema:SESSION_SCHEMA,map:MAP_ID,generation:'gen1',elapsed:4,document:demo};
const a=acceptSession(null,payload,1000),b=acceptSession(a,{...payload,elapsed:5},2000),old=acceptSession(b,payload,3000),restart=acceptSession(b,{...payload,generation:'gen2',elapsed:.2},4000);
const hazard={x:42,z:11.5,radius:1.8},inside={x:42,z:11.5,yaw:0},out={x:42,z:17,yaw:0},near={x:42,z:12.5,yaw:0},away={x:42,z:12.7,yaw:0},toward={x:42,z:12.3,yaw:0};
const responders=[{x:0,z:0,yaw:0}],vehicle={x:0,z:1,yaw:0};
const world={floor:()=>0,surface:()=>'road',blocked:()=>false};
let fast={...makeCar(0,0),speed:25,steer:.5},turned=stepCar(fast,{throttle:1,turn:1},1/120,world);
const checks=[
 ['schema validates',demo.events.length===8],['bad map rejected',reject(()=>validateShared({...demo,map:'wrong'}))],['invalid event rejected',reject(()=>validateShared({...demo,events:[{...demo.events[0],duration:1000}]}))],['duplicate ID rejected',reject(()=>validateShared({...demo,events:[demo.events[0],demo.events[0]]}))],
 ['meteor preview',s3.meteors.length===1&&s3.meteors[0].remaining===1],['impact becomes hazard',s6.hazards.length===1&&s6.hazards[0].id==='impact-a'],['first impact expires',!s18.hazards.some(h=>h.id==='impact-a')],['dragon interpolates',s6.dragons[0].x>-150&&s6.dragons[0].x<170],['dragon return direction',s34.dragons[0].yaw===Math.PI||Math.abs(s34.dragons[0].yaw+Math.PI)<1e-8],
 ['building damage anchored',s6.damage[0].buildingId==='1007134'],['damage presentation expires',s34.damage.length===0],['two responders active',s18.emergency.length===2],['separate response lanes',Math.abs(s18.emergency[0].z-s18.emergency[1].z)>2*CAR.radius],['cycle repeats',s49.cycle===1&&s49.clock===1&&s49.dragons[0].x===at(1).dragons[0].x],['same clock same state',JSON.stringify(at(18.25))===JSON.stringify(sampleShared(JSON.parse(JSON.stringify(demo)),18.25))],
 ['new hazard blocks entry',sharedHazardBlocked(inside,out,[hazard])],['occupied hazard permits outward escape',!sharedHazardBlocked(away,near,[hazard])],['occupied hazard blocks deeper entry',sharedHazardBlocked(toward,near,[hazard])],['clear hazard pose',!sharedHazardBlocked(out,inside,[hazard])],['emergency envelope blocks entry',sharedEmergencyBlocked(vehicle,{x:0,z:5,yaw:0},responders)],['emergency envelope permits escape',!sharedEmergencyBlocked({x:0,z:1.2,yaw:0},vehicle,responders)],
 ['session validated',a.generation==='gen1'&&a.elapsed===4],['clock extrapolates',observerClock(a,1500)===4.5],['clock caps stale extrapolation',observerClock(a,10000)===6.5],['old snapshot ignored',old===b],['restart accepted',restart.generation==='gen2'&&restart.elapsed===.2],['bad session rejected',reject(()=>acceptSession(null,{...payload,schema:'wrong'},0))],['speed steering lateral cap',Math.abs(turned.yaw)*turned.speed*120<=8.5+1e-8]
];
for(const [name,pass] of checks){assert(pass,name);console.log('PASS '+name);}console.log(checks.length+'/'+checks.length+' passed');
