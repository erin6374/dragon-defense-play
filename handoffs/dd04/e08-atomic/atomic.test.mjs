import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createMeteorContactTransactions} from './meteor-contact-transaction.js';
import {proposeColossusBreakup} from '../recovery/dd04_atomic_retry_handoff/src/simulation/meteor-finale-contracts.js';
import {meteorSplitPlan,fireballMeteorDamage} from '../../../src/simulation/fireball-balance.js';
import {encounterFragmentPlan} from '../../../src/simulation/meteor-encounters.js';

class Vec {
 constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});}
 set(x,y,z){Object.assign(this,{x,y,z});return this;}
 clone(){return new Vec(this.x,this.y,this.z);}
 copy(p){return this.set(p.x,p.y,p.z);}
 multiplyScalar(n){this.x*=n;this.y*=n;this.z*=n;return this;}
 addScaledVector(p,n){this.x+=p.x*n;this.y+=p.y*n;this.z+=p.z*n;return this;}
 sub(p){return this.addScaledVector(p,-1);}
 dot(p){return this.x*p.x+this.y*p.y+this.z*p.z;}
 normalize(){return this.multiplyScalar(1/(Math.hypot(this.x,this.y,this.z)||1));}
}
function sceneFixture(){return {children:[],add(o){if(!this.children.includes(o))this.children.push(o);o.parent=this;},remove(o){this.children=this.children.filter(x=>x!==o);o.parent=null;}};}
const mesh=()=>({position:new Vec(0,40,0),scale:new Vec(1,1,1)});
function fixture({capacity=20,maxPending=128,maxRetained=512}={}){
 const scene=sceneFixture(),meteors=[],events=[];
 const parent={id:7,hp:100,maxHp:100,fracturePhase:0,boss:true,mesh:mesh()};meteors.push(parent);scene.add(parent.mesh);
 const make=s=>({...s,mesh:mesh()});
 const plan=(m,c,hp)=>{
  const p=proposeColossusBreakup({parent:{...m,id:String(m.id),runId:'run',wave:15,layer:'foreground',position:c.position,velocity:c.velocity},
   contact:{id:c.id,runId:'run',parentId:String(m.id),kind:'intercept',authoritative:true,position:c.position,hpAfter:hp},availableSlots:100});
  return {hp,phase:p.nextPhase,children:p.children.map(x=>({...x,parentId:m.id}))};
 };
 const options={runId:'run',capacity,maxPending,maxRetained,scene,meteors,plan,createChild:make,onCommit:e=>events.push(e)};
 return {scene,meteors,parent,events,options,contact:(id='a',damage=100,p=parent)=>({id,runId:'run',parent:p,damage,source:'projectile',position:{x:1,y:40,z:3},velocity:{x:0,y:-30,z:0}})};
}
test('one terminal hit admits every crossed threshold and exact ancestry once',()=>{
 const f=fixture(),q=createMeteorContactTransactions(f.options),c=f.contact();
 assert.equal(q.submit(c).status,'queued');assert.equal(q.pump().results[0].status,'committed');
 assert.equal(f.meteors.length,8);assert.ok(f.meteors.every(m=>m.parentId===7&&m.rootId==='7'));
 assert.equal(f.events.length,1);assert.equal(q.submit(c).status,'duplicate');q.pump();assert.equal(f.events.length,1);
});
test('capacity retains HP, thresholds and sampled pose until complete admission',()=>{
 const f=fixture({capacity:8});f.meteors.push({id:'other'});
 const q=createMeteorContactTransactions(f.options);q.submit(f.contact());
 assert.equal(q.pump().results[0].status,'capacity');assert.equal(f.parent.hp,100);assert.equal(f.parent.fracturePhase,0);
 f.parent.mesh.position.y=2;f.meteors.pop();q.pump();
 assert.equal(f.meteors.length,8);assert.ok(f.meteors.every(m=>m.position.y===39));
});
for(const failure of ['factory','attach','retire'])test(`${failure} failure rolls scene and state back, then retries`,()=>{
 const f=fixture(),before=f.scene.children.slice();let fail=true;
 if(failure==='factory')f.options.createChild=s=>{if(fail)throw Error('factory');return {...s,mesh:mesh()};};
 if(failure==='attach'){const add=f.scene.add;f.scene.add=function(o){add.call(this,o);if(fail)throw Error('attach');};}
 if(failure==='retire'){const remove=f.scene.remove;f.scene.remove=function(o){if(fail&&o===f.parent.mesh)return;remove.call(this,o);};}
 const q=createMeteorContactTransactions(f.options);q.submit(f.contact());
 assert.equal(q.pump().results[0].status,'scene-admission-failed');assert.equal(f.parent.hp,100);
 assert.deepEqual(f.meteors,[f.parent]);assert.deepEqual(f.scene.children,before);
 fail=false;assert.equal(q.pump().results[0].status,'committed');assert.equal(f.events.length,1);
});
test('two-boss pair admits both sides atomically and never half commits',()=>{
 const f=fixture({capacity:15}),other={...f.parent,id:8,mesh:mesh()};f.meteors.push(other);f.scene.add(other.mesh);
 const q=createMeteorContactTransactions(f.options);q.submit([f.contact('left'),f.contact('right',100,other)]);
 assert.equal(q.pump().results[0].status,'capacity');assert.equal(f.parent.hp,100);assert.equal(other.hp,100);
 assert.equal(f.events.length,0);
});
test('retained overflow survives separation and cannot be silently consumed at hard bound',()=>{
 const f=fixture({maxPending:1,maxRetained:2}),q=createMeteorContactTransactions(f.options);
 assert.equal(q.submit(f.contact('1',1)).status,'queued');assert.equal(q.submit(f.contact('2',1)).status,'retained-overflow');
 assert.equal(q.submit(f.contact('3',1)).accepted,false);q.pump();assert.equal(f.parent.hp,98);
 assert.equal(q.submit(f.contact('3',1)).accepted,true);q.pump();assert.equal(f.parent.hp,97);
});
test('FIFO recomputes HP; blocked parent does not block another parent',()=>{
 const f=fixture({capacity:2}),other={...f.parent,id:8,mesh:mesh()};f.meteors.push(other);f.scene.add(other.mesh);
 const q=createMeteorContactTransactions(f.options);q.submit(f.contact('a',80));q.submit(f.contact('b',1));q.submit(f.contact('c',1,other));
 const batch=q.pump();assert.deepEqual(batch.results.map(x=>x.status),['capacity','committed']);assert.equal(other.hp,99);assert.equal(f.parent.hp,100);
});
test('callback failure cannot replay committed damage; reset rejects old contacts',()=>{
 const f=fixture();let calls=0;f.options.onCommit=()=>{calls++;throw Error('visual');};
 const q=createMeteorContactTransactions(f.options),c=f.contact();q.submit(c);
 const r=q.pump().results[0];assert.equal(r.status,'committed');assert.equal(r.errors.length,1);
 q.submit(c);q.pump();assert.equal(calls,1);q.reset('new');assert.equal(q.submit(c).status,'invalid');
});

const hostPath=process.env.DD04_HOST;
if(!hostPath)throw Error('Set DD04_HOST to the generated exact AG-relative game.js');
const g=readFileSync(hostPath,'utf8');
const between=(a,b)=>{const i=g.indexOf(a),j=g.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,`host anchors ${a}`);return g.slice(i,j);};
const adapter=between('// Included inside game.js','function addBarrageRock(');
const lineage=between('let dd04LegacyRootSequence=0;','// Included inside game.js');
function host(){
 const scene=sceneFixture(),meteors=[],events=[];
 const env=new Function('createMeteorContactTransactions','proposeColossusBreakup','meteorSplitPlan','encounterFragmentPlan','scene','meteors','Vec','events',`
 const THREE={Vector3:Vec},MAX_PLAYABLE_METEORS=24,blasts=[],moltenMaterial={},active=true,paused=false;
 let elapsed=3,wave=15,score=0,bossDefeated=false,blockCharge=0,schoolShieldUntil=0,rapidFireUntil=0,megaFireBreathUntil=0,purpleRamUntil=0,dragonVelX=20,dragonVelY=0;
 const sessionStats={intercepts:0,militaryInterceptions:0,militaryInterceptionsBySource:{tank:0,other:0}};
 const createPlayableRock=()=>({position:new Vec(),scale:new Vec(1,1,1)});
 const emitMeteorShrapnel=()=>events.push('shrapnel'),sound=()=>{},updateHud=()=>{},updateBlockButton=()=>{},updatePowerHud=()=>{};
 const guardianAward=(...x)=>events.push(['guardian',...x]),damage=()=>events.push('world-damage'),groundFireball=()=>events.push('ground-fire');
 const registerIntercept=()=>sessionStats.intercepts++,blast=(...x)=>events.push(['blast',...x]),hurtDragon=()=>events.push('hurt-dragon'),flightBurst={brake:()=>{}};
 ${lineage}
 ${adapter}
 return {q:dd04Contacts,contact:dd04Contact,reset:dd04ResetContacts,pump:dd04PumpContacts,pair:dd04PairEpisode,stats:sessionStats,score:()=>score};
 `)(createMeteorContactTransactions,proposeColossusBreakup,meteorSplitPlan,encounterFragmentPlan,scene,meteors,Vec,events);
 return {...env,scene,meteors,events,make(o={}){const m={hp:4,size:4,vel:new Vec(0,-20,0),mesh:mesh(),...o};meteors.push(m);scene.add(m.mesh);return m;}};
}
test('actual host plans preserve numeric identity and guardian descendants',()=>{
 const h=host(),m=h.make({id:42,rootId:42,encounterStage:'parent',fragmentDepth:1});m.guardianRoot={id:'meteor:42',live:new Set([m]),failed:false};
 h.q.submit(h.contact(m,4,'projectile',{}, {player:true}));h.pump();
 assert.equal(h.meteors.length,2);assert.ok(h.meteors.every(c=>c.parentId===42&&c.rootId===42));
 assert.equal(m.guardianRoot.live.size,2);assert.equal(h.stats.intercepts,1);assert.equal(h.score(),250);
});
test('actual host ordinary full split refuses truncation under capacity',()=>{
 const h=host(),m=h.make();for(let i=1;i<24;i++)h.make({id:`other-${i}`,size:1});
 h.q.submit(h.contact(m,4,'projectile',{}, {player:true}));h.pump();assert.equal(m.hp,4);assert.equal(h.score(),0);
 h.meteors.pop();h.pump();assert.equal(h.stats.intercepts,1);assert.equal(h.meteors.length,24);
});
for(const source of ['projectile','aoe','dragon','physical','tank','ground'])test(`actual host ${source} terminal attribution and retry`,()=>{
 const h=host(),m=h.make({boss:true,maxHp:100,hp:100,fracturePhase:0,id:7});
 const c=h.contact(m,100,source,{}, {player:['projectile','aoe','dragon'].includes(source),ram:source==='dragon'});
 h.q.submit(c);h.pump();h.q.submit(c);h.pump();
 assert.equal(h.meteors.includes(m),false);assert.equal(h.stats.intercepts,c.player?1:0);
 assert.equal(h.stats.militaryInterceptions,source==='tank'?1:0);
 assert.equal(h.score(),c.player?250:0);assert.equal(h.events.filter(x=>x==='world-damage').length,source==='ground'?1:0);
 assert.equal(h.events.filter(x=>x==='hurt-dragon').length,source==='dragon'?1:0);
 assert.equal(h.meteors.length,source==='ground'?0:8);
});
test('actual projectile host hunk queues mega multi-threshold admission',()=>{
 const h=host(),m=h.make({boss:true,hp:100,maxHp:100,fracturePhase:0}),s={mega:true,life:1};
 const code=between('   if(hitIndex>=0){',' }if(s.mesh.position.distanceTo(s.target)');
 new Function('hitIndex','meteors','s','fireballMeteorDamage','dd04Contacts','dd04Contact',code)(0,h.meteors,s,fireballMeteorDamage,h.q,h.contact);
 assert.equal(s.life,0);assert.equal(m.hp,100);h.pump();assert.equal(h.meteors.length,8);assert.equal(h.stats.intercepts,1);
});
test('actual AoE host hunk retains blast identity and exact-once combo count',()=>{
 const h=host(),m=h.make(),b={playerFire:true,killCount:1};
 const code=between(' if(!m.hitBlasts)m.hitBlasts=new Set();if(m.hitBlasts.has(b))','\n }}\ndd04PumpContacts();');
 const run=new Function('m','b','dd04Contacts','dd04Contact','fireballMeteorDamage',`const dist=0,reach=10,easyMode=()=>false,shockDamage=()=>5,wave=15;for(let i=0;i<1;i++){${code}}`);
 run(m,b,h.q,h.contact,()=>4);run(m,b,h.q,h.contact,()=>4);h.pump();assert.equal(b.killCount,2);assert.equal(h.stats.intercepts,1);
});
test('actual military host callback queues and never gives player credit',()=>{
 const h=host(),m=h.make();
 const code=between('function handleMilitaryMeteorContact(','function registerIntercept(');
 const fn=new Function('meteors','dd04Contacts','dd04Contact','sessionStats',code+';return handleMilitaryMeteorContact;')(h.meteors,h.q,h.contact,h.stats);
 const projectile={};assert.equal(fn(m,{projectile,source:'tank',isRocket:true}),true);assert.equal(m.hp,4);
 h.pump();assert.equal(m.hp,2);assert.equal(h.stats.intercepts,0);
});
test('actual final progression waits for pending contacts and preserves real airborne drain',()=>{
 const gate=between(' if(dd04Contacts.size){between=0;return;}',' const isGuardian=');
 const fn=new Function('dd04Contacts',`let between=5;const tacticalTrialActive=false;${gate};return between;`);
 assert.equal(fn({size:1}),undefined);assert.equal(fn({size:0}),5);
 assert.ok(g.includes('if(meteors.some(m=>!m.grounded&&!m.isPowerup)){between=0;return;}'));
 assert.ok(!between('  m.fragmentAge+=dt;m.ttl-=dt;',' if(wave===E08_FINALE_WAVE&&orbitalTheater').includes('remove(meteors'));
});
