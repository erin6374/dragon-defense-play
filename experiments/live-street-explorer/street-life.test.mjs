import assert from 'node:assert/strict';
import {CAR,carBlocked,stepCar,makeCar} from './driving.mjs';
import {stadium,agent} from './street-simulation.mjs';
import {EXTENDED_DEMO,validateShared,sampleShared} from './shared-events.mjs';
import {PASS_OFFSET,lanePose,straightAhead,stepRacer,makePedRoutes,makePed,stepPed,smoothControl,cameraClip,retryDelay,observerEstimate} from './street-life.mjs';
const t=stadium(),road=()=> 'road',solid=()=>false,bounds=[-200,200,-100,100];
let slower=agent('slower',t,15,4),faster=agent('faster',t,0,10),maxLane=0,collisions=0;
for(let i=0;i<1200&&faster.s<slower.s+5;i++){slower={...slower,...t.at(slower.s+4/30),s:slower.s+4/30};faster=stepRacer(faster,t,1/30,q=>carBlocked(q,solid,bounds,[slower]),road);maxLane=Math.max(maxLane,faster.lane);collisions+=Number(carBlocked(faster,solid,bounds,[slower]));}
let wall=agent('wall',t,0,10);
for(let i=0;i<300;i++)wall=stepRacer(wall,t,1/30,q=>q.x>12,road);
const routes=makePedRoutes([{kind:'sidewalk-west',x0:0,x1:30,z0:0,z1:2},{kind:'asphalt',x0:0,x1:50,z0:3,z1:6}],0,0,(x,z)=>x>10&&x<14);
let p=makePed(routes[0],0),walk=stepPed(p,.1,()=>false),stop=stepPed(p,.1,()=>true),flee=stepPed(p,.1,()=>false,[{x:p.x-2,z:p.z,radius:1}]);
const c={...makeCar(0,.99,-.2),speed:12},world={surface:road,floor:()=>0,blocked:q=>q.z>1};
const scrape=stepCar(c,{},1/30,world),head=stepCar({...makeCar(.99,0),speed:12},{},1/30,{...world,blocked:q=>q.x>1});
const q=cameraClip({x:0,z:0},{x:8,z:0},(x,z)=>x>3);
const check=[
 ['lane offset',Math.abs(lanePose(t,0,PASS_OFFSET).z-14.15)<1e-8],['straight and curve identified',straightAhead(t,0)&&!straightAhead(t,99)],['overtake completed',faster.s>slower.s+5&&maxLane>2.5],['overtake collision free',collisions===0],['blocked lane stops safely',wall.x<=12&&wall.speed===0],
 ['only sidewalks admitted',routes.length===2&&routes.every(r=>r.z===1)],['routes split at blocked footprint',routes[0].x1<=10&&routes[1].x0>=14],['pedestrian moves',walk.x>p.x&&walk.moving],['pedestrian yields',stop.x===p.x&&!stop.moving],['pedestrian flees nearby hazard',flee.panicked&&flee.x>p.x&&flee.x-p.x>walk.x-p.x],['gentle steering slower',smoothControl(0,1,.1,4)<smoothControl(0,1,.1,14)],['camera stops before obstacle',q.x<3&&q.x>1],['camera unobstructed',cameraClip({x:0,z:0},{x:8,z:0},()=>false).x===8],['retry backoff bounded',retryDelay(0)===1000&&retryDelay(3)===8000&&retryDelay(20)===8000],['RTT midpoint bounded',observerEstimate({elapsed:5},1000,1400).elapsed===5.2&&observerEstimate({elapsed:5},1000,5000).elapsed===5.5],
 ['extended timeline valid',validateShared(EXTENDED_DEMO).period===72&&EXTENDED_DEMO.events.length===13],['extended late hazard',sampleShared(EXTENDED_DEMO,55).hazards.length===2],['extended restarts',sampleShared(EXTENDED_DEMO,73).cycle===1],['glancing scrape retains safe motion',scrape.scrapes===1&&scrape.x>0&&scrape.z<=1&&scrape.speed>0],['head on stops',head.speed===0&&head.x<=1],['bounded sideslip',Math.abs(scrape.slip)<=1.6]
];
for(const [name,pass] of check){assert(pass,name);console.log('PASS '+name);}console.log(check.length+'/'+check.length+' passed');
