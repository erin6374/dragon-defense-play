import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {E08_ENVIRONMENT,e08Environment,approachEnvironment} from '../src/simulation/e08-environment.js';
import {e08PhaseRules,E08_TOTAL_WAVES} from '../src/simulation/e08-campaign-schedule.js';
import {createWorldStorm} from '../src/rendering/world-storm.js';
import {requiredRescueGate} from '../src/simulation/e08-rescue-gate.js';
import {createRescueFleet,rescueFleetPlanE08} from '../src/simulation/rescue-fleet.js';

for(let w=1;w<=E08_TOTAL_WAVES;w++){
 test('Wave '+w+' environment and campaign profile',()=>{
  const p=e08Environment(w),rules=e08PhaseRules(w);
  assert.equal(p.wave,w);
  assert.ok(p.storm>0&&p.storm<=1);
  assert.ok(p.crowdSeed<=p.crowdCap);
  assert.ok(p.darkness>=0&&p.darkness<=1);
  if(w>1){assert.ok(p.phase>=e08Environment(w-1).phase);assert.ok(p.darkness>=e08Environment(w-1).darkness);}
  assert.equal(rules.requiredRescueCount,w>=9&&w<=12?w-8:0);
  assert.equal(rules.orbitalFinale,w===17);
 });
}
test('no wrap, intentional reduction in cloud cover during evacuation, climax at 17',()=>{
 assert.equal(E08_ENVIRONMENT.length,17);
 assert.ok(e08Environment(9).storm<e08Environment(8).storm);
 assert.ok(e08Environment(9).darkness>=e08Environment(8).darkness);
 assert.ok(e08Environment(17).darkness>e08Environment(16).darkness);
 assert.equal(e08Environment(-1).wave,1);assert.equal(e08Environment(99).wave,17);
 assert.equal(e08Environment(NaN).wave,1);
});
test('damping is subdivision independent, bounded and frozen at dt=0',()=>{
 const a=.3,b=.86;
 assert.equal(approachEnvironment(a,b,0),a);
 assert.ok(approachEnvironment(a,b,1)>a&&approachEnvironment(a,b,1)<b);
 let x=a;for(let i=0;i<60;i++)x=approachEnvironment(x,b,1/60);
 assert.ok(Math.abs(x-approachEnvironment(a,b,1))<1e-12);
});
const THREE={
 PlaneGeometry:class{rotateX(){}},
 Vector4:class{constructor(x,y,z,w){this.set(x,y,z,w)}set(x,y,z,w){Object.assign(this,{x,y,z,w});}},
 ShaderMaterial:class{constructor(o){Object.assign(this,o)}},
 Mesh:class{constructor(g,m){this.geometry=g;this.material=m;this.position={set(){}}}}
};
test('actual storm layer controller retains cloud wakes after W4, settles, resets, mobile caps',()=>{
 const clouds=[],storm=createWorldStorm(THREE,{add:m=>clouds.push(m)});
 storm.setIntensity(e08Environment(8).storm);storm.update(0,true,'desktop',.82,.86);
 assert.equal(storm.snapshot().intensity,.82);
 assert.ok(clouds.every(m=>m.visible&&m.material.uniforms.darkness.value===.86));
 storm.cross({x:0,y:350,z:0},{x:0,y:120,z:0},3);
 assert.equal(storm.snapshot().crossings,3);
 assert.ok(storm.update(1,true,'mobile',.35,.86)<.82);
 assert.equal(clouds.filter(m=>m.visible).length,2);
 assert.ok(storm.update(1,false,'mobile',1,.86)<.82);
 storm.reset();assert.equal(storm.snapshot().crossings,0);assert.equal(storm.snapshot().intensity,0);
 assert.ok(clouds.every(m=>!m.visible));assert.ok(storm.snapshot().layers.every(l=>!l.wakes));
 storm.setIntensity(.95);storm.update(0,true,'desktop',.95,.95);
 assert.ok(clouds.every(m=>m.visible));
});
function fleetHarness(wave,{crash=false,allCrash=false,blocked=false,supportCrash=false}={}){
 const done=[],events=[];
 const fleet=createRescueFleet({plan:rescueFleetPlanE08(wave),onComplete:r=>done.push(r),onEvent:e=>events.push(e),
  resolveSite:spec=>blocked&&spec.role==='evacuation'&&spec.index===0?null:spec,
  makeActor(spec,callbacks){
   let phase='queued',active=false,departure=false,age=0;
   return {start(){phase='ready';active=true;},releaseTakeoff(){phase='escort';departure=true;return true;},
    update(){if(phase!=='escort')return;if(!age++){if(((crash||allCrash)&&spec.role==='evacuation'&&(allCrash||spec.index===0))||(supportCrash&&spec.role==='support'))callbacks.crashed();else callbacks.escaped();}else{active=false;departure=false;phase='retired';}},
    getStats(){return {active,phase,departure:{active:departure},landingPoint:[spec.landingX,0,18]};},reset(){active=false;departure=false;phase='queued';}};
  }});
 fleet.start();return {fleet,done,events};
}
for(let w=9;w<=12;w++){
 test('Wave '+w+' only clears after '+(w-8)+' required transport retirements',()=>{
  const {fleet,done}=fleetHarness(w,{supportCrash:true});
  assert.equal(requiredRescueGate(w,fleet.requiredProgress()),'pending');
  for(let i=0;i<80;i++){fleet.update(1,i,[]);const p=fleet.requiredProgress();if(p.escaped===p.required&&!p.completed)assert.equal(requiredRescueGate(w,p),'pending');}
  assert.equal(done.length,1);assert.equal(done[0].escaped,w-8);
  assert.equal(requiredRescueGate(w,fleet.requiredProgress()),'complete');
  fleet.reset();assert.equal(requiredRescueGate(w,fleet.requiredProgress()),'pending');
 });
 test('Wave '+w+' clears a completed fleet with a crash',()=>{
  const {fleet,done}=fleetHarness(w,{crash:true});
  for(let i=0;i<80;i++)fleet.update(1,i,[]);
  assert.equal(done.length,1);assert.equal(done[0].crashed,1);
  assert.equal(requiredRescueGate(w,fleet.requiredProgress()),'complete');
 });
 test('Wave '+w+' clears a completed fleet with a diversion',()=>{
  const {fleet,done}=fleetHarness(w,{blocked:true});
  for(let i=0;i<80;i++)fleet.update(1,i,[]);
  assert.equal(done.length,1);assert.equal(done[0].aborted,1);
  assert.equal(requiredRescueGate(w,fleet.requiredProgress()),'complete');
 });
}
test('non-rescue waves and malformed fleet plans stay pending where applicable',()=>{
 for(let w=1;w<=17;w++)if(w<9||w>12)assert.equal(requiredRescueGate(w,null),'not-required');
 assert.equal(requiredRescueGate(12,null),'pending');
 assert.equal(requiredRescueGate(12,{required:3,escaped:3,retired:3,completed:true,started:true}),'pending');
});
test('host uses deterministic progression and rescue gate without bypass in normal campaign',()=>{
 const host=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
 assert.doesNotMatch(host,/DAY_PHASE_WAVES|stormEnabled&&active&&wave<=4/);
 assert.match(host,/requiredRescueGate\(wave,evacuationChapter\.requiredProgress\(\)\)/);
 assert.doesNotMatch(host,/gameOver\('evacuation'\)/);
 assert.match(host,/rescueRequired\?rescueGate!=='complete'/);
 assert.match(host,/worldStorm\.setIntensity\(campaignStormTarget\(\)\)/);
 assert.doesNotMatch(host,/purplePlasmaMaterial|\bfireStreamMaterial\b/);
});

test('all four lost transports conclude without blocking supports or campaign',()=>{
 const {fleet,done}=fleetHarness(12,{allCrash:true});
 for(let i=0;i<80;i++)fleet.update(1,i,[]);
 assert.deepEqual(done,[{escaped:0,crashed:4,aborted:0}]);
 assert.equal(requiredRescueGate(12,fleet.requiredProgress()),'complete');
 assert.ok(fleet.snapshot().aircraft.every(a=>a.state==='retired'));
});
test('support-only fleet launches and retires independently',()=>{
 const {fleet,done}=fleetHarness(15);
 for(let i=0;i<80;i++)fleet.update(1,i,[]);
 assert.equal(done.length,0);
 assert.equal(fleet.snapshot().supportEscaped,2);
 assert.equal(fleet.isActive(),false);
});
