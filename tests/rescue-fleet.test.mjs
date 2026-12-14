import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../src/simulation/rescue-fleet.js',import.meta.url),'utf8');
const {rescueFleetPlan,sweptAircraftContact,aircraftImpact,createRescueFleet}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
let n=0;const check=(condition,msg)=>{assert.ok(condition,msg);n++};
for(const [wave,count,support] of [[3,1,0],[7,2,1],[9,3,1],[12,4,2],[13,6,3]]){
 for(const difficulty of ['easy','normal','hard']){
  const plan=rescueFleetPlan(wave,difficulty),evac=plan.filter(x=>x.role==='evacuation');
  check(evac.length===count,'required count');check(plan.length===count+support,'support count');
  check(new Set(evac.map(x=>x.landingX)).size===count,'distinct LZ');check(new Set(plan.map(x=>x.id)).size===plan.length,'unique IDs');
  check(evac.every((x,i)=>!i||x.delay>evac[i-1].delay),'staggered ingress');
  check(evac.every((x,i)=>!i||x.delay-evac[i-1].delay<30),'overlapping arrival windows');
  check(new Set(plan.map(x=>x.landingX)).size===plan.length,'support separate LZ');
 }
}
check(sweptAircraftContact([-20,0,0],[20,0,0],[0,0,0],[0,0,0],2)===.45,'swept contact');
check(sweptAircraftContact([-20,10,0],[20,10,0],[0,0,0],[0,0,0],2)===null,'near miss');
check(sweptAircraftContact([0,0,0],[0,0,0],[0,0,0],[0,0,0],2)===0,'overlap');
check(Math.abs(sweptAircraftContact([-20,0,0],[20,0,0],[4,0,0],[-4,0,0],2)-22/48)<1e-12,'relative moving contact');
const hit=(local,role='evacuation',size=2,damage=0)=>aircraftImpact({local,role,size,damage,meteorVelocity:[0,-38,0],aircraftVelocity:[7,3,0]});
for(const [p,role,mode] of [[[0,2,0],'evacuation','main-rotor'],[[-3,2,0],'evacuation','aft-rotor'],[[-3,2,0],'support','tail-rotor'],[[0,0,2],'support','asymmetric-bank'],[[0,0,0],'support','engine']])check(hit(p,role).mode===mode,mode);
check(hit([0,0,0],'support',8).mode==='structural','structural threshold');
check(hit([0,0,0],'support',2,.95).total>1,'cumulative damage');
check(hit([0,0,2]).bank===-hit([0,0,-2]).bank,'directional banking');
check(hit([0,0,0]).impulse[1]<0,'downward impulse');
const events=[],completions=[];
const fleet=createRescueFleet({plan:rescueFleetPlan(13),onEvent:e=>events.push(e),onComplete:e=>completions.push(e),makeActor:(spec,cb)=>{
 let age=0,active=true,departing=false,visible=true,finished=false;
 return {start(){},update(dt){age+=dt;if(age>=30&&!finished){finished=true;if(spec.role==='support'&&spec.index===2){active=false;visible=false;cb.crashed();}else if(spec.role==='evacuation'&&spec.index===4){active=false;visible=false;cb.crashed();}else{departing=true;active=false;cb.escaped();}}},observePlayerView(){if(departing&&age>=38){departing=false;visible=false;}},getStats(){return {active,departure:{active:departing,visible}}},reset(){active=false;departing=false;visible=false;}};
}});
fleet.start();for(let t=0;t<120;t++){fleet.update(1,t,[]);if(t===35)check(fleet.isActive(),'visible departure cannot end fleet');fleet.observePlayerView({});}
const s=fleet.snapshot();check(s.peak>=3,'simultaneous evacuation');check(s.departurePeak>0,'departure telemetry');check(s.escaped===5&&s.crashed===1,'genuine primary outcomes');check(s.supportEscaped===2&&s.supportCrashed===1,'separate optional outcomes');check(completions.length===1&&!fleet.isActive(),'exactly one completion');check(events.filter(e=>e.event==='ingress').length===9,'every aircraft ingress');fleet.reset();check(!fleet.snapshot().started,'reset');
const optional=createRescueFleet({plan:[{id:'e',role:'evacuation',delay:0},{id:'s',role:'support',delay:0}],makeActor:(spec,cb)=>{let active=true;return {start(){},update(){if(spec.role==='evacuation'&&active){active=false;cb.escaped()}},getStats(){return {active,departure:{active:false}}},observePlayerView(){},reset(){}}}});optional.start();optional.update(1,1,[]);check(!optional.isActive()&&optional.snapshot().aircraft[1].state==='live','optional aircraft not gating');
console.log(JSON.stringify({passed:n,failed:0,fixture:s,scope:'fleet scheduler, geometry and damage math; lifecycle contract fixture, no WebGL'},null,2));
