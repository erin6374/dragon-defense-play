import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createMeteorContactTransactions} from './meteor-contact-transaction.js';
import {proposeColossusBreakup} from '../recovery/dd04_atomic_retry_handoff/src/simulation/meteor-finale-contracts.js';
const hostPath=process.env.DD04_HOST;
if(!hostPath)throw Error('Set DD04_HOST to the generated exact AG-relative game.js');
const {meteorSplitPlan,fireballMeteorDamage}=await import(pathToFileURL(resolve(hostPath,'../fireball-balance.js')));
const {encounterFragmentPlan}=await import(pathToFileURL(resolve(hostPath,'../meteor-encounters.js')));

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

const g=readFileSync(hostPath,'utf8');
const between=(a,b)=>{const i=g.indexOf(a),j=g.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,`host anchors ${a}`);return g.slice(i,j);};
const adapter=between('// Included inside game.js','function addBarrageRock(');
const lineage=between('let dd04LegacyRootSequence=0;','// Included inside game.js');
function host(limits={}){
 const scene=sceneFixture(),meteors=[],events=[];
 const env=new Function('createMeteorContactTransactions','proposeColossusBreakup','meteorSplitPlan','encounterFragmentPlan','scene','meteors','Vec','events',`
 const THREE={Vector3:Vec},MAX_PLAYABLE_METEORS=24,blasts=[],moltenMaterial={},active=true,paused=false,motionQA=false,benchmarkProjectileContacts=[];
 let elapsed=3,wave=15,score=0,bossDefeated=false,blockCharge=0,schoolShieldUntil=0,rapidFireUntil=0,megaFireBreathUntil=0,purpleRamUntil=0,dragonVelX=20,dragonVelY=0;
 const sessionStats={intercepts:0,militaryInterceptions:0,militaryInterceptionsBySource:{tank:0,other:0}},supportStats={interceptions:0};
 const createPlayableRock=()=>({position:new Vec(),scale:new Vec(1,1,1)});
 const emitMeteorShrapnel=()=>events.push('shrapnel'),sound=()=>{},updateHud=()=>{},updateBlockButton=()=>{},updatePowerHud=()=>{};
 const guardianAward=(...x)=>events.push(['guardian',...x]),damage=()=>events.push('world-damage'),groundFireball=()=>events.push('ground-fire');
 const registerIntercept=()=>sessionStats.intercepts++,blast=(...x)=>events.push(['blast',...x]),hurtDragon=()=>events.push('hurt-dragon'),flightBurst={brake:()=>{}};
 ${lineage}
 ${adapter}
 return {q:dd04Contacts,contact:dd04Contact,offer:dd04Offer,pending:dd04HasPending,reset:dd04ResetContacts,pump:dd04PumpContacts,pair:dd04PairEpisode,setTime:t=>elapsed=t,stats:sessionStats,score:()=>score};
 `)(options=>createMeteorContactTransactions({...options,...limits}),proposeColossusBreakup,meteorSplitPlan,encounterFragmentPlan,scene,meteors,Vec,events);
 return {...env,scene,meteors,events,make(o={}){const m={hp:4,size:4,vel:new Vec(0,-20,0),mesh:mesh(),...o};meteors.push(m);scene.add(m.mesh);return m;}};
}
test('actual host plans preserve numeric identity and guardian descendants',()=>{
 const h=host(),m=h.make({id:42,rootId:42,encounterStage:'parent',fragmentDepth:1});m.guardianRoot={id:'meteor:42',live:new Set([m]),failed:false};
 h.q.submit(h.contact(m,4,'projectile',{}, {player:true}));h.pump();
 assert.equal(h.meteors.length,2);assert.ok(h.meteors.every(c=>c.parentId===42&&c.rootId===42));
 assert.equal(m.guardianRoot.live.size,2);assert.equal(h.stats.intercepts,1);assert.equal(h.score(),250);
});
test('actual hard-bound carrier retains first pose, survives expiry and clears on retry',()=>{
 const h=host({maxPending:1,maxRetained:1}),a=h.make({hp:100}),b=h.make({hp:100}),carrier={life:0};
 h.q.submit(h.contact(a,1,'tank',{}));
 const c=h.contact(b,2,'projectile',carrier,{player:true});
 assert.equal(h.offer(c,carrier).status,'caller-retained');assert.equal(h.pending(b),true);
 b.mesh.position.y=1;
 assert.equal(h.offer({...c,position:{x:0,y:1,z:0}},carrier).status,'duplicate');
 assert.equal([...carrier.dd04Contacts.values()][0].position.y,40);
 h.pump();h.pump();assert.equal(b.hp,98);assert.equal(carrier.dd04Contacts.size,0);assert.equal(h.pending(b),false);
});
test('reset removes caller-retained contacts as well as the primary queue',()=>{
 const h=host({maxPending:1,maxRetained:1}),m=h.make({hp:100}),carrier={};
 h.q.submit(h.contact(m,1,'tank',{}));h.offer(h.contact(m,1,'projectile',{}, {player:true}),carrier);
 h.reset();assert.equal(h.q.size,0);assert.equal(carrier.dd04Contacts.size,0);assert.equal(h.pending(m),false);h.pump();assert.equal(m.hp,100);
});
test('new host contacts cannot overtake older caller-retained contacts on a parent',()=>{
 const h=host({maxPending:1,maxRetained:1}),m=h.make({hp:100}),oldCarrier={},newCarrier={};
 h.q.submit(h.contact(m,1,'tank',{}));
 h.offer(h.contact(m,2,'projectile',{}, {player:true}),oldCarrier);
 h.q.pump(); // Creates a slot before caller retry, as the real frame boundary can.
 assert.equal(h.offer(h.contact(m,3,'projectile',{}, {player:true}),newCarrier).status,'caller-retained');
 assert.equal(h.q.size,0);h.pump();assert.equal(m.hp,97);h.pump();assert.equal(m.hp,94);
});
test('actual pair episodes suppress persistent overlap and allow separated recontact',()=>{
 const h=host(),a=h.make(),b=h.make(),first=h.pair(a,b);
 h.setTime(3.1);assert.equal(h.pair(b,a),first);
 h.setTime(4);assert.notEqual(h.pair(a,b).id,first.id);
});
test('actual physical collision hunk queues both sides, preserves impulse and retry',()=>{
 const h=host(),m=h.make(),m2=h.make();m.mesh.position.x=1;m2.mesh.position.x=-1;
 const code=between('    dd04LegacyIdentity(m);dd04LegacyIdentity(m2);','  }\n }\n if(m.hp<=0)');
 new Function('m','m2','dd04LegacyIdentity','dd04PairEpisode','dd04Offer','dd04Contact','THREE',`
 const distSq=4,meteorColNormal=new THREE.Vector3(),meteorColRelVel=new THREE.Vector3(),sound=()=>{};${code}
 `)(m,m2,()=>{},h.pair,h.offer,h.contact,{Vector3:Vec});
 assert.equal(m.hp,4);assert.equal(m2.hp,4);assert.equal(h.q.size,1);
 h.pump();assert.equal(h.meteors.includes(m),false);assert.equal(h.meteors.includes(m2),false);assert.equal(h.stats.intercepts,0);
});
test('actual dragon host hunk queues terminal ram without premature reward',()=>{
 const h=host(),m=h.make({id:77});
 const code=between('   const purple=elapsed<purpleRamUntil,dragonSpeed=', ' if(elapsed<purpleRamUntil&&orbitalTheater');
 new Function('m','dd04Offer','dd04Contact',`
 const elapsed=1,purpleRamUntil=2,dragonVelX=0,dragonVelY=0,isBoosting=false,isDiving=false;
 for(let i=0;i<1;i++){if(true){${code}}
 `)(m,h.offer,h.contact);
 assert.equal(h.score(),0);h.pump();assert.equal(h.score(),350);assert.equal(h.stats.intercepts,1);
});
test('actual depth-zero encounter shard never grows another playable generation',()=>{
 const h=host(),m=h.make({id:42,encounterStage:'shard',fragmentDepth:0});
 h.q.submit(h.contact(m,4,'projectile',{}, {player:true}));h.pump();assert.equal(h.meteors.length,0);
});
test('indestructible host meteors retain their authoritative HP across non-ground contacts',()=>{
 const h=host(),m=h.make({indestructible:true});h.q.submit(h.contact(m,100,'physical',{}));h.pump();assert.equal(m.hp,4);assert.ok(h.meteors.includes(m));
});
test('actual shared military projectile callback forwards contract without duplicate terminal credit',()=>{
 const h=host();let received;const m=h.make({onContact:c=>{received=c;h.meteors.splice(h.meteors.indexOf(m),1);return true;}});
 const code=between('function handleMilitaryMeteorContact(','function registerIntercept(');
 const fn=new Function('meteors','dd04Offer','dd04Contact','sessionStats',code+';return handleMilitaryMeteorContact;')(h.meteors,h.offer,h.contact,h.stats);
 const input={projectile:{id:'rocket'},point:{x:1,y:2,z:3},velocity:{x:0,y:1,z:0},isRocket:true,source:'tank'};
 assert.equal(fn(m,input),true);assert.deepEqual(received,input);assert.equal(fn(m,input),false);assert.equal(h.stats.militaryInterceptions,1);
});
test('duplicate child scene object rejected even when IDs differ',()=>{
 const f=fixture(),shared=mesh();f.options.createChild=s=>({...s,mesh:shared});
 const q=createMeteorContactTransactions(f.options);q.submit(f.contact());assert.equal(q.pump().results[0].status,'scene-admission-failed');assert.equal(f.parent.hp,100);
});
test('stale half of a retained physical pair cannot drop the surviving side',()=>{
 const f=fixture(),other={...f.parent,id:8,mesh:mesh()};f.meteors.push(other);f.scene.add(other.mesh);
 const q=createMeteorContactTransactions(f.options);q.submit([f.contact('a',1),f.contact('b',1,other)]);
 f.meteors.splice(f.meteors.indexOf(other),1);f.scene.remove(other.mesh);
 q.pump();assert.equal(f.parent.hp,99);assert.equal(f.events.length,1);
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
 new Function('hitIndex','meteors','s','fireballMeteorDamage','dd04Offer','dd04Contact',code)(0,h.meteors,s,fireballMeteorDamage,h.offer,h.contact);
 assert.equal(s.life,0);assert.equal(m.hp,100);h.pump();assert.equal(h.meteors.length,8);assert.equal(h.stats.intercepts,1);
});
test('actual AoE host hunk retains blast identity and exact-once combo count',()=>{
 const h=host(),m=h.make(),b={playerFire:true,killCount:1};
 const code=between(' if(!m.hitBlasts)m.hitBlasts=new Set();if(m.hitBlasts.has(b))','\n }}\ndd04PumpContacts();');
 const run=new Function('m','b','dd04Offer','dd04Contact','fireballMeteorDamage',`const dist=0,reach=10,easyMode=()=>false,shockDamage=()=>5,wave=15;for(let i=0;i<1;i++){${code}}`);
 run(m,b,h.offer,h.contact,()=>4);run(m,b,h.offer,h.contact,()=>4);h.pump();assert.equal(b.killCount,2);assert.equal(h.stats.intercepts,1);
});
test('actual military host callback queues and never gives player credit',()=>{
 const h=host(),m=h.make();
 const code=between('function handleMilitaryMeteorContact(','function registerIntercept(');
 const fn=new Function('meteors','dd04Offer','dd04Contact','sessionStats',code+';return handleMilitaryMeteorContact;')(h.meteors,h.offer,h.contact,h.stats);
 const projectile={};assert.equal(fn(m,{projectile,source:'tank',isRocket:true}),true);assert.equal(m.hp,4);
 h.pump();assert.equal(m.hp,2);assert.equal(h.stats.intercepts,0);
});
test('actual final progression waits for pending contacts and preserves real airborne drain',()=>{
 const gate=between(' if(dd04Contacts.size||dd04DeferredInputs.size){between=0;return;}',' const isGuardian=');
 const fn=new Function('dd04Contacts',`let between=5;const dd04DeferredInputs=new Set(),tacticalTrialActive=false;${gate};return between;`);
 assert.equal(fn({size:1}),undefined);assert.equal(fn({size:0}),5);
 assert.ok(g.includes('if(meteors.some(m=>!m.grounded&&!m.isPowerup)){between=0;return;}'));
 assert.ok(!between('  m.fragmentAge+=dt;m.ttl-=dt;',' if(wave===E08_FINALE_WAVE&&orbitalTheater').includes('remove(meteors'));
});
test('actual W17 progression cannot win until queued, retained and airborne threats drain',()=>{
 const progress=between('function updateWaveProgress(', 'function newWave(');
 const e=new Function(`
 let active=true,paused=false,freeFlightMode=false,tacticalTrialActive=false,rallyLoop=false;
 const patrolCampaign=()=>false,chapterSettlement={active:false},trainingMissions={isActive:()=>false},patrolDefense={isDestroyed:false};
 const dd04Contacts={size:0},dd04DeferredInputs=new Set(),guardianActive=()=>false,isChapterEnd=()=>true,waveStats=[],E08_FINALE_WAVE=17,wave=17;
 let between=0,elapsed=0,satellitesCleared=false,schoolShieldUntil=0,invulnerable=0,wins=0;
 const meteors=[{grounded:false}],shots=[],dragon={position:{x:0,y:30,z:0}},orbitalTheater={allSatellitesDestroyed:()=>true,setBattery:()=>{}},finalSquadron={clear:()=>{}};
 const sound=()=>{},flashAt=()=>{},cinematicFX={shock:()=>{}},message=()=>{},winGame=()=>wins++;
 ${progress}
 return {tick:dt=>{elapsed+=dt;updateWaveProgress(dt);},meteors,queue:dd04Contacts,retained:dd04DeferredInputs,get wins(){return wins},get between(){return between}};
 `)();
 for(let i=0;i<600;i++)e.tick(1/60);assert.equal(e.wins,0);assert.equal(e.between,0);
 e.meteors[0].grounded=true;e.queue.size=1;for(let i=0;i<180;i++)e.tick(1/60);assert.equal(e.wins,0);
 e.queue.size=0;e.retained.add({});e.tick(5);assert.equal(e.wins,0);
 e.retained.clear();for(let i=0;i<132;i++)e.tick(1/60);assert.equal(e.wins,0);e.tick(1/60);assert.equal(e.wins,1);
});
test('actual grounded fragment TTL retires to slag once and never enters airborne contacts',()=>{
 const hunk=between('if(m.grounded){\n m.ttl-=dt;', '// Inter-meteor pairwise');
 let settled=0;const m={grounded:true,ttl:.01,mesh:{rotation:{y:0},material:{}}},meteors=[m];
 new Function('m','meteors','settleMeteorAsPermanentSlag',`const dt=.02,moltenMaterial={},mats={stone:{}};for(let i=0;i<1;i++){${hunk}}`)(m,meteors,()=>settled++);
 assert.equal(settled,1);assert.equal(meteors.length,0);
 const h=host(),grounded=h.make({grounded:true});assert.equal(h.q.submit(h.contact(grounded,4,'projectile',{})).status,'stale');
});
