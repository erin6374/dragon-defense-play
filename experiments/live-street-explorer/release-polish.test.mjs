import assert from 'node:assert/strict';
import {makeCar,stepCar} from './driving.mjs';
import {stepPed,smoothControl,throttleControl,cameraClip,exitHeading,contactFeedback,agentVisual,observerRetryDue} from './street-life.mjs';
const road={surface:()=> 'road',floor:()=>0,blocked:()=>false};
let released=throttleControl(1,0,1/120),car={...makeCar(0,0),speed:12};
for(let i=0;i<120;i++)car=stepCar(car,{throttle:released},1/120,road);
let steer=1;for(let i=0;i<120;i++)steer=smoothControl(steer,0,1/120);
const p={id:'p',route:{x0:0,x1:20,z:0},x:8,z:0,dir:1,phase:0,moving:false};let walker=p;
for(let i=0;i<20;i++)walker=stepPed(walker,.1,(x,z)=>x>8.01);
const near=stepPed(p,.1,()=>false,[{x:16,z:0,radius:1},{x:7,z:0,radius:1}]);
const q=cameraClip({x:0,z:0},{x:2.12,z:0},x=>x>2.10);
const exit=exitHeading({x:0,z:0},{x:0,z:3});
const contacts={hits:1,scrapes:1,impact:8},v=agentVisual({yaw:Math.PI-.02,speed:8},{yaw:-Math.PI+.02,speed:7},.1);
const checks=[
 ['throttle releases to exact zero',released===0],['coasting slows car',car.speed<12&&car.speed>0],['brake cancels throttle',throttleControl(1,1,.1,true)===0],['reverse does not inherit positive throttle',throttleControl(1,-1,.1)<0],['steering reaches zero',steer===0],['pedestrian reverses after wait',walker.x<8&&walker.dir===-1],['nearest hazard chosen',near.x>p.x&&near.panicked],['camera endpoint checked',q.x<2.1],['exit faces away',Math.abs(Math.abs(exit)-Math.PI)<1e-8],['scrape feedback',contactFeedback(contacts,{hits:0,scrapes:0}).kind==='Scrape'],['held contact no duplicate',contactFeedback(contacts,contacts)===null],['head-on feedback',contactFeedback({hits:1,scrapes:0,impact:100},{hits:0,scrapes:0}).strength===1],['agent braking and wrapped steer',v.braking&&Math.abs(v.steer)<.55],['observer in flight blocked',!observerRetryDue(10000,0,0,true)],['observer backoff',!observerRetryDue(3000,0,2,false)&&observerRetryDue(4000,0,2,false)],['immediate reconnect after wake',observerRetryDue(100,-Infinity,0,false)]
];
for(const [name,pass] of checks){assert(pass,name);console.log('PASS '+name);}console.log(checks.length+'/'+checks.length+' passed');
