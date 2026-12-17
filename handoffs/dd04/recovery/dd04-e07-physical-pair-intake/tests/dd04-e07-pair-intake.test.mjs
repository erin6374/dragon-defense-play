import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBossContactInbox} from '../src/simulation/dd04-contact-retry-reference.js';
// Execute the actual insertion supplied for game.js. On an integrated checkout,
// extract it directly from the real game host instead of the detached file.
let source;
try {const game=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
 const a=game.indexOf('// DD04: existing atomic transaction/inbox'),b=game.indexOf('const debrisRenderBatch=',a);
 if(a<0||b<0)throw Error('patched game.js missing the pair insertion');source=game.slice(a,b);
} catch(e){if(e.code!=='ENOENT')throw e;source=readFileSync(new URL('../host-pair-insertion.js',import.meta.url),'utf8');}
const setup=new Function('createBossContactInbox',`
class V { constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});} set(x,y,z){Object.assign(this,{x,y,z});return this;} clone(){return new V(this.x,this.y,this.z);} }
const THREE={Vector3:V},moltenMaterial={},MAX_PLAYABLE_METEORS=24;
let wave=15,tacticalTrialActive=false,freeFlightMode=false,active=true,paused=false,score=900,failAt=0,created=0,meshSeq=0;
const meteors=[],blasts=[],effects=[];
const scene={children:[],add(o){if(o.parent)o.parent.remove(o);o.parent=this;this.children.push(o);},remove(o){const i=this.children.indexOf(o);if(i>=0)this.children.splice(i,1);o.parent=null;}};
const createPlayableRock=()=>{if(failAt&&++created===failAt)throw Error('injected factory failure');return {id:++meshSeq,parent:null,position:new V(1,30,0),scale:new V(1,1,1),userData:{sharedRockAsset:true}};};
const blast=(...args)=>effects.push(['blast',...args]),emitMeteorShrapnel=(...args)=>effects.push(['shrapnel',...args]);
${source}
function rock({boss=false,hp=100,phase=0}={}){const mesh=createPlayableRock();scene.add(mesh);const m={mesh,vel:new V(0,-22,0),size:boss?9:2,hp,maxHp:100,fracturePhase:phase,boss};if(boss)dd04PreparePairBoss(m);meteors.push(m);return m;}
function remove(m){scene.remove(m.mesh);meteors.splice(meteors.indexOf(m),1);}
return {rock,remove,meteors,scene,effects,queue:dd04QueueBossPair,pump:dd04PumpBossPairs,reset:dd04ResetBossPairs,
 get pending(){return dd04PairInbox.size},get score(){return score},get runId(){return dd04PairInbox.runId},get retirements(){return dd04PairRetirements},get admitted(){return dd04PairAdmitted},
 setPaused(v){paused=v},setActive(v){active=v},setWave(v){wave=v},fail(v){failAt=v;created=0;}};
`);
const env=()=>setup(createBossContactInbox);
test('ordinary pair damage uses actual inbox, no score mutation',()=>{const e=env(),m=e.rock({boss:true}),n=e.rock();assert.equal(e.queue(m,n,10),'queued');assert.equal(m.hp,100);e.pump();assert.equal(m.hp,90);assert.equal(e.pending,0);assert.equal(e.score,900);});
test('single hit crosses two thresholds, deterministic child ancestry',()=>{const e=env(),m=e.rock({boss:true}),n=e.rock();e.queue(m,n,80);e.pump();assert.equal(m.hp,20);assert.equal(m.fracturePhase,2);const kids=e.meteors.filter(x=>x.parentId===m.id);assert.equal(kids.length,5);assert.equal(new Set(kids.map(x=>x.id)).size,5);assert.ok(kids.every(x=>x.rootId===m.id&&x.runId===m.runId&&x.mesh.parent===e.scene&&x.vel.y<0));});
test('capacity holds original parent and repeated pair does not duplicate contact',()=>{const e=env(),m=e.rock({boss:true}),n=e.rock();while(e.meteors.length<24)e.rock();const prior=e.scene.children.slice();assert.equal(e.queue(m,n,80),'queued');e.pump();assert.equal(m.hp,100);assert.equal(m.fracturePhase,0);assert.equal(e.pending,1);assert.deepEqual(e.scene.children,prior);assert.equal(e.queue(n,m,80),'pending');assert.equal(e.pending,1);while(e.meteors.length>19)e.remove(e.meteors.at(-1));e.pump();assert.equal(m.hp,20);assert.equal(m.fracturePhase,2);assert.equal(e.meteors.length,24);assert.equal(e.pending,0);});
test('terminal parent retirement credit: three children, exactly one zero-point retirement',()=>{const e=env(),m=e.rock({boss:true,hp:20,phase:2}),n=e.rock();while(e.meteors.length<22)e.rock();e.queue(m,n,20);e.pump();assert.equal(e.meteors.length,24);assert.ok(!e.meteors.includes(m));assert.equal(m.mesh.parent,null);assert.equal(e.retirements.length,1);assert.equal(e.effects.length,2);assert.equal(e.score,900);e.pump();assert.equal(e.retirements.length,1);assert.equal(e.effects.length,2);});
test('terminal admission failure preserves parent, score, records and scene; retry succeeds',()=>{const e=env(),m=e.rock({boss:true,hp:20,phase:2}),n=e.rock();e.queue(m,n,20);const before=e.meteors.slice(),scene=e.scene.children.slice();e.fail(2);e.pump();assert.deepEqual(e.meteors,before);assert.deepEqual(e.scene.children,scene);assert.equal(m.hp,20);assert.equal(e.pending,1);assert.equal(e.score,900);assert.equal(e.effects.length,0);e.fail(0);e.pump();assert.ok(!e.meteors.includes(m));assert.equal(e.retirements.length,1);assert.equal(e.effects.length,2);});
test('two-boss pair retains both contacts and does not double submit in reverse',()=>{const e=env(),a=e.rock({boss:true}),b=e.rock({boss:true});assert.equal(e.queue(a,b,5),'queued');assert.equal(e.queue(b,a,5),'pending');assert.equal(e.pending,2);e.pump();assert.equal(a.hp,95);assert.equal(b.hp,95);assert.equal(e.pending,0);});
test('pause/defeat freeze pending; reset clears queue and assigns new run',()=>{const e=env(),m=e.rock({boss:true}),n=e.rock(),old=e.runId;e.queue(m,n,35);e.setPaused(true);e.pump();assert.equal(m.hp,100);e.setPaused(false);e.setActive(false);e.pump();assert.equal(m.hp,100);e.reset();assert.notEqual(e.runId,old);assert.equal(e.pending,0);assert.equal(e.admitted.length,0);assert.equal(e.retirements.length,0);});
test('natural retirement cancels old pending contact without a second retirement',()=>{const e=env(),m=e.rock({boss:true}),n=e.rock();e.queue(m,n,100);e.remove(m);e.pump();assert.equal(e.pending,0);assert.equal(e.effects.length,0);assert.equal(e.retirements.length,0);assert.equal(e.score,900);});
test('nonboss and nonfinale collision stay on legacy path',()=>{const e=env(),m=e.rock(),n=e.rock();assert.equal(e.queue(m,n,10),'legacy');const boss=e.rock({boss:true});e.setWave(14);assert.equal(e.queue(boss,n,10),'legacy');assert.equal(e.pending,0);});
