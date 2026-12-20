import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const src=fs.readFileSync(path.join(root,'src/game.js'),'utf8');
const load=p=>import(pathToFileURL(path.join(root,'src',p)));
const {createMeteorContactTransactions}=await load('simulation/dd04/meteor-contact-transaction.js');
const {encounterFragmentPlan}=await load('simulation/meteor-encounters.js');
const {meteorSplitPlan}=await load('simulation/fireball-balance.js');
const {proposeColossusBreakup}=await load('simulation/dd04/recovered/meteor-finale-contracts.js');
const grab=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i,'missing host block '+a);return src.slice(i,j)};
const plan=new Function('encounterFragmentPlan','meteorSplitPlan','proposeColossusBreakup',grab('function dd04PlanContact(', 'function dd04CreateChild(')+';return dd04PlanContact')(encounterFragmentPlan,meteorSplitPlan,proposeColossusBreakup);
class V{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){Object.assign(this,{x,y,z});return this}clone(){return new V(this.x,this.y,this.z)}add(v){return this.set(this.x+v.x,this.y+v.y,this.z+v.z)}}
function setup(opts={}){
 // Test the actual host functions, using a minimal scene and spies for the
 // already-owned renderer, world damage and HUD services.
 const scene={children:[],fail:!!opts.fail,add(o){this.children.push(o);o.parent=this},remove(o){if(this.fail)return;this.children.splice(this.children.indexOf(o),1);o.parent=null}};
 const m={size:opts.size??1,hp:2,kind:opts.kind??'iron',mesh:{position:new V(9,opts.y??.7,17)},vel:new V(0,-12,0),target:new V(999,1,999),impactOwner:{kind:opts.school?'school':'ground'},...opts.parent};
 scene.add(m.mesh);const meteors=[m],events=[];
 const identity=grab('let dd04LegacyRootSequence=0;','// Included inside game.js');
 const contacts=grab('function dd04InputId(', 'function dd04PlanContact(');
 const callback=grab('function dd04OfferGround(', 'const dd04Contacts=');
 const build=new Function('meteors','events','V','options',`
 let score=0,shake=0,schoolDamage=0,schoolShieldUntil=options.school?20:0,blockCharge=0,rapidFireUntil=0,megaFireBreathUntil=0;
 const elapsed=3,wave=2,active=true,motionQA=false,sessionStats={intercepts:0,militaryInterceptions:0},schoolFire=[],cars=[],craters=[],meteorEncounterImpacts=[],neighborhood={targetBuildings:[]},schoolBounds={};
 const note=(k)=>(...a)=>events.push({k,a});
 const THREE={Vector3:V},sound=note('sound'),message=note('message'),updateHud=()=>{},flashAt=note('flash'),
 cinematicFX={shock:note('shock'),burst:note('burst'),demolitionDustWave:note('dust'),dustBurst:note('dust')};
 const guardianAward=note('award'),emitContactCrumble=note('crumble'),groundFireball=note('fireball'),damage=note('damage'),
 emitMeteorShrapnel=note('shrapnel'),blast=note('blast'),strikeParkedCars=note('cars'),debrisPiece=()=>{},
 ignite=note('ignite'),addCrater=note('crater'),settleMeteorAsPermanentSlag=note('slag'),hurtDragon=note('hurt'),registerIntercept=note('intercept'),
 impactProfile=()=>({penetrates:false}),openingMoltenHeat=()=>1,ownsSchoolFootprint=()=>false,performanceLab={isEnabled:()=>false},trainingMissions=null,
 spendSchoolShield=size=>{events.push({k:'shield',a:[size]});return true;},finaleObjectives={retire:note('retire')};
 const dd04InputIds=new WeakMap();let dd04ContactSequence=0,dd04Contacts;
 const dragonLeavingRoof=true,paved=false,dragonStun=0,dragonVelX=28,dragonVelY=0,diveEnergy=0;
 const dd04Offer=c=>dd04Contacts.submit(c);
 ${identity}${contacts}${callback}
 return {bind:tx=>dd04Contacts=tx,ground:dd04OfferGround,commit:dd04CommittedContact,contact:dd04Contact,stats:()=>({score,...sessionStats})};`);
 const host=build(meteors,events,V,opts);
 const tx=createMeteorContactTransactions({runId:'r',capacity:24,meteors,scene,plan,createChild:()=>{throw Error('unexpected aerial child')},onCommit:host.commit});
 host.bind(tx);
 return {host,tx,scene,meteors,m,events};
}
test('ordinary impact retains sampled physical point; failed retirement rolls back without damage or effects; commit exactly once',()=>{
 const f=setup({fail:true});
 assert.equal(f.host.ground(f.m,new V(9,.7,17)).accepted,true);
 assert.equal(f.tx.pump().results[0].status,'scene-admission-failed');
 assert.equal(f.m.hp,2);assert.equal(f.meteors.length,1);assert.equal(f.events.length,0);
 f.scene.fail=false;
 assert.equal(f.host.ground(f.m,new V(99,.7,99)).status,'duplicate');
 const r=f.tx.pump();assert.equal(r.results[0].status,'committed');assert.deepEqual(r.results[0].errors,[]);
 assert.equal(f.meteors.length,0);
 assert.deepEqual(f.events.filter(e=>e.k==='damage').map(e=>e.a.slice(0,3)),[[9,17,.7]]);
 f.tx.pump();assert.equal(f.events.filter(e=>e.k==='damage').length,1);
});
test('shielded terminal school impact spends shield exactly once after scene commitment',()=>{
 const f=setup({school:true,fail:true});
 f.host.ground(f.m,new V(3,12,0));f.tx.pump();assert.equal(f.events.length,0);
 f.scene.fail=false;const r=f.tx.pump();assert.deepEqual(r.results[0].errors,[]);
 assert.equal(f.events.filter(e=>e.k==='shield').length,1);
 assert.equal(f.events.filter(e=>e.k==='damage').length,0);
 assert.equal(f.events.filter(e=>e.k==='fireball').length,1);
});
test('heavy basement penetration settles to persistent slag, not below-street grounded active meteor; no duplicate structural damage',()=>{
 const f=setup({size:4,y:-.8,kind:'iron',parent:{crunched:true}});
 f.host.ground(f.m,f.m.mesh.position,{settled:true});
 const r=f.tx.pump();assert.deepEqual(r.results[0].errors,[]);
 assert.equal(f.meteors.length,0);assert.notEqual(f.m.grounded,true);
 assert.equal(f.events.filter(e=>e.k==='slag').length,1);assert.equal(f.events.filter(e=>e.k==='crater').length,1);
 assert.equal(f.events.filter(e=>e.k==='damage').length,0);
 assert.ok(!grab('   // Check if meteor reached its crunch stopping depth','  // The same continuous collision').includes('m.grounded=true'));
});
test('hunter contact retires once without military/player credit, and no airborne TTL cull',()=>{
 const f=setup({parent:{dragonHunter:true}});
 const c=f.host.contact(f.m,2,'hunter-contact',null,{id:'hunter-contact:m'});
 f.tx.submit(c);f.tx.submit(c);const r=f.tx.pump();assert.deepEqual(r.results[0].errors,[]);
 assert.equal(f.meteors.length,0);assert.equal(f.events.filter(e=>e.k==='hurt').length,1);assert.equal(f.host.stats().intercepts,0);assert.equal(f.host.stats().militaryInterceptions,0);
 assert.ok(!src.includes('if(m.dragonHunter){m.ttl-=dt'));
});
test('genuine sampled ground height, not proximity to an approximate target, controls fallback impact',()=>{
 const expr=grab('  const targetReached=','   if(dd04HasPending(m))continue;');
 const fn=new Function('m','directImpact',expr+';return targetReached');
 const m={size:4,mesh:{position:{x:0,y:2,z:0,distanceTo:()=>1}},target:{x:0,y:.7,z:0}};
 assert.equal(fn(m,false),false);m.mesh.position.y=.7;assert.equal(fn(m,false),true);
});
test('ordinary orbital and escort creation paths eagerly tag ancestry, diagnostic parentless root is not a fragment',()=>{
 assert.match(src,/meteors\.push\(dd04LegacyIdentity\(\{kind,mesh,bornAt:elapsed,origin:'orbital bombardment'/);
 assert.match(src,/meteors\.push\(dd04LegacyIdentity\(\{kind:'molten',isPowerup:null,opening:false,burning:true,mesh/);
 const frag=grab('function spawnFragmentMeteor(', 'function checkBossFracture(');
 assert.match(frag,/fragment:!!parent/);assert.match(frag,/Math\.min\(vy,-6\)/);
 const id=new Function(grab('let dd04LegacyRootSequence=0;','// Included inside game.js')+';return dd04LegacyIdentity')();
 const a=id({}),b=id({},a),c=id({},b);
 assert.equal(b.parentId,a.id);assert.equal(c.parentId,b.id);assert.equal(c.rootId,a.id);assert.notEqual(a.id,b.id);
});
