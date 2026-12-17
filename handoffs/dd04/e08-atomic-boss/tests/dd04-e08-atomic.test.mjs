import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBossContactInbox} from '../src/simulation/dd04-contact-retry-reference.js';
const host=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
const start=host.indexOf('// DD04 atomic boss host');
const end=host.indexOf('\n}',host.indexOf('function dd04BossPump(){',start))+2;
assert.ok(start>=0&&end>start);
const insertion=host.slice(start,end);
function setup(cap=24,inboxLimit=128){
 const factory=(run)=>createBossContactInbox(run,{maxPending:inboxLimit});
 return new Function('createBossContactInbox','MAX_PLAYABLE_METEORS',`
 class V{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}set(x,y,z){Object.assign(this,{x,y,z});return this}clone(){return new V(this.x,this.y,this.z)}}
 const THREE={Vector3:V},moltenMaterial={},E08_FINALE_WAVE=17;
 let wave=17,tacticalTrialActive=false,freeFlightMode=false,active=true,paused=false,score=0,elapsed=0,seq=0,failAt=0,created=0;
 let bossDefeated=false,blockCharge=0,schoolShieldUntil=0,rapidFireUntil=0,megaFireBreathUntil=0,dragonVelX=15,dragonVelY=0,busterRamCollided=false;
 const sessionStats={intercepts:0,militaryInterceptions:0,militaryInterceptionsBySource:{tank:0,other:0}};
 const meteors=[],blasts=[],effects=[];
 const scene={children:[],add(o){if(o.parent)o.parent.remove(o);o.parent=this;this.children.push(o)},remove(o){const i=this.children.indexOf(o);if(i>=0)this.children.splice(i,1);o.parent=null}};
 const createPlayableRock=()=>{if(failAt&&++created===failAt)throw Error('factory failed');return {id:++seq,parent:null,position:new V(),scale:new V(1,1,1),userData:{sharedRockAsset:true}}};
 function dd04LegacyIdentity(m){if(!m.id)m.id='legacy-'+m.mesh.id;m.rootId??=m.id;return m}
 const flashAt=()=>{},cinematicFX={shock:()=>{}},emitMeteorShrapnel=()=>effects.push('shrapnel'),sound=()=>{},message=()=>{},updateHud=()=>{},updateBlockButton=()=>effects.push('bossReward'),updatePowerHud=()=>{};
 const groundFireball=()=>effects.push('ground'),damage=()=>effects.push('damage'),spendSchoolShield=()=>{effects.push('shield');return true};
 const registerIntercept=()=>{sessionStats.intercepts++;effects.push('intercept')},blast=()=>effects.push('blast'),hurtDragon=()=>effects.push('hurt'),flightBurst={brake:()=>effects.push('brake')};
 ${insertion}
 function rock(boss=true,hp=100,phase=0){const mesh=createPlayableRock();mesh.position.set(1,30,0);scene.add(mesh);
 const m={mesh,boss,hp,maxHp:100,fracturePhase:phase,size:boss?9:2,vel:new V(0,-20,0),target:new V(1,.7,0)};
 meteors.push(m);return m;}
 function remove(m){scene.remove(m.mesh);meteors.splice(meteors.indexOf(m),1)}
 return {rock,remove,meteors,scene,effects,sessionStats,submit:dd04BossSubmit,pump:dd04BossPump,pair:dd04QueueBossPair,reset:dd04BossReset,
 get score(){return score},get pending(){return dd04BossMeta.size},get overflow(){return dd04BossOverflow.length},get retirements(){return dd04BossRetirements},get run(){return dd04BossInbox.runId},
 pause:v=>paused=v,enable:v=>active=v,shield:v=>schoolShieldUntil=v,fail:n=>{failAt=n;created=0}};
 `)(factory,cap);
}
test('Wave 17 threshold cascade uses actual transaction with unique deterministic ancestry',()=>{
 const e=setup(),m=e.rock();assert.equal(e.submit(m,80,'player'),true);assert.equal(m.hp,100);e.pump();
 assert.equal(m.hp,20);assert.equal(m.fracturePhase,2);let kids=e.meteors.filter(x=>x.fragment);
 assert.equal(kids.length,5);assert.equal(new Set(kids.map(x=>x.id)).size,5);assert.ok(kids.every(x=>x.parentId===m.id&&x.rootId===m.id&&x.vel.y<=-12));
 assert.equal(e.score,0);assert.equal(e.pending,0);
});
test('capacity retains lethal player input and credits exactly once on retry',()=>{
 const e=setup(10),m=e.rock();while(e.meteors.length<10)e.rock(false);
 assert.equal(e.submit(m,100,'player',m.mesh.position,{reward:270}),true);e.pump();
 assert.equal(m.hp,100);assert.equal(e.pending,1);assert.equal(e.score,0);assert.deepEqual(e.effects,[]);
 for(let i=0;i<7;i++)e.remove(e.meteors.at(-1));e.pump();
 assert.ok(!e.meteors.includes(m));assert.equal(e.meteors.filter(x=>x.fragment).length,8);assert.equal(e.score,270);assert.equal(e.sessionStats.intercepts,1);
 e.pump();assert.equal(e.score,270);assert.equal(e.retirements.length,1);assert.equal(e.effects.filter(x=>x==='bossReward').length,1);
});
test('failed detached mesh admission rolls back all objects and retains original contact',()=>{
 const e=setup(),m=e.rock(),initial=e.scene.children.slice();e.submit(m,100,'military',m.mesh.position,{attacker:'tank'});e.fail(3);e.pump();
 assert.deepEqual(e.scene.children,initial);assert.deepEqual(e.meteors,[m]);assert.equal(m.hp,100);assert.equal(e.pending,1);assert.equal(e.sessionStats.militaryInterceptions,0);
 e.fail(0);e.pump();assert.equal(e.sessionStats.militaryInterceptions,1);assert.equal(e.sessionStats.militaryInterceptionsBySource.tank,1);assert.equal(e.score,0);
});
test('overflow retains detached source position and ordering after contact disappears',()=>{
 const e=setup(24,1),a=e.rock(),b=e.rock();e.submit(a,10,'player');const p=b.mesh.position.clone();e.submit(b,80,'military',p,{attacker:'tank'});p.x=99;b.mesh.position.x=200;
 assert.equal(e.overflow,1);e.pump();assert.equal(a.hp,90);assert.equal(b.hp,100);e.pump();assert.equal(b.hp,20);assert.equal(e.overflow,0);
 assert.ok(e.meteors.filter(m=>m.parentId===b.id).every(m=>Math.abs(m.mesh.position.x)<10));
});
test('pair accepted once while pending; no score for physical retirement',()=>{
 const e=setup(),a=e.rock(true,20,2),b=e.rock(false);assert.equal(e.pair(a,b,20),'queued');assert.equal(e.pair(b,a,20),'pending');e.pump();
 assert.equal(e.score,0);assert.equal(e.retirements.length,1);assert.equal(e.effects.filter(x=>x==='blast').length,1);
});
test('two simultaneous boss retirements pay each input but award finale powerups once',()=>{
 const e=setup(),a=e.rock(true,10,2),b=e.rock(true,10,2);e.submit(a,10,'player',a.mesh.position,{reward:270});e.submit(b,10,'purple');e.pump();
 assert.equal(e.score,620);assert.equal(e.sessionStats.intercepts,2);assert.equal(e.effects.filter(x=>x==='bossReward').length,1);
});
test('surface impact damage is deferred until admission and zero player credit',()=>{
 const e=setup(10),m=e.rock();while(e.meteors.length<10)e.rock(false);
 e.submit(m,100,'surface',{x:1,y:.7,z:0});e.pump();assert.equal(e.effects.length,0);for(let i=0;i<7;i++)e.remove(e.meteors.at(-1));e.pump();
 assert.equal(e.effects.filter(x=>x==='damage').length,1);assert.equal(e.score,0);assert.ok(e.meteors.filter(x=>x.fragment).every(x=>x.mesh.position.y>=.8));
});
test('school shield spent once only on committed surface contact',()=>{
 const e=setup(),m=e.rock(true,10,2);e.shield(10);e.submit(m,10,'surface',{x:0,y:8,z:0},{school:true,contactKind:'roof'});e.pump();e.pump();
 assert.equal(e.effects.filter(x=>x==='shield').length,1);assert.ok(!e.effects.includes('damage'));
});
test('pause and reset clear pending and overflow without credit',()=>{
 const e=setup(24,1),a=e.rock(),b=e.rock();e.submit(a,100,'player');e.submit(b,100,'purple');e.pause(true);e.pump();assert.equal(a.hp,100);assert.equal(e.pending,2);
 const run=e.run;e.reset();assert.notEqual(e.run,run);assert.equal(e.pending,0);assert.equal(e.overflow,0);assert.equal(e.score,0);
});
test('pending lethal damage suppresses additional effective hits and attribution',()=>{
 const e=setup(),a=e.rock();e.submit(a,100,'military',a.mesh.position,{attacker:'tank'});e.submit(a,100,'player');assert.equal(e.pending,1);e.pump();
 assert.equal(e.sessionStats.militaryInterceptions,1);assert.equal(e.score,0);
});
test('actual host call sites route finale boss pathways before legacy mutation',()=>{
 assert.match(host,/if\(dd04BossEnabled\(meteor\)\)return dd04BossSubmit/);
 assert.match(host,/if\(dd04BossEnabled\(m\)\)\{\s*const force=s.mega/);
 assert.match(host,/const disposition=dd04QueueBossPair/);
 assert.match(host,/dd04BossSubmit\(m,m.hp,'purple'\)/);
 assert.match(host,/dd04BossSubmit\(m,m.hp,'ram'/);
 assert.match(host,/dd04BossSubmit\(m,m.hp,'surface',sweepHit/);
 assert.match(host,/dd04BossSubmit\(m,m.hp,'surface',contact/);
 assert.match(host,/dd04BossSubmit\(m,force,b.meteorSource/);
 assert.match(host,/if\(!settling\)dd04BossPump\(\);\s*if\(!active\)return;\s*if\(!settling\)updateWaveProgress/);
});
