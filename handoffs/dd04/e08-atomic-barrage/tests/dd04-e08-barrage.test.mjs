import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {admitBarrageReplacement} from '../src/simulation/dd04-barrage-admission.js';
import {encounterFragmentPlan} from '../src/simulation/meteor-encounters.js';
const host=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
const a=host.indexOf('// DD04: terminal barrage contact inbox.'),b=host.indexOf('// DD04 atomic boss host',a);
assert.ok(a>=0&&b>a);
const code=host.slice(a,b);
function setup(capacity=24){
 return new Function('admitBarrageReplacement','encounterFragmentPlan','MAX_PLAYABLE_METEORS',`
 class V{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}clone(){return new V(this.x,this.y,this.z)}addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this}}
 const THREE={Vector3:V};
 let active=true,paused=false,freeFlightMode=false,tacticalTrialActive=false,score=0,nextBarrageRockId=0,failAt=0,created=0,dragonVelX=15,dragonVelY=0,busterRamCollided=false;
 const meteors=[],effects=[],sessionStats={start:1,intercepts:0,militaryInterceptions:0,militaryInterceptionsBySource:{tank:0,other:0}};
 const scene={children:[],failRemove:null,add(o){if(o.parent)o.parent.remove(o);o.parent=this;this.children.push(o)},remove(o){if(o===this.failRemove){this.failRemove=null;throw Error('remove fail')}const i=this.children.indexOf(o);if(i>=0)this.children.splice(i,1);o.parent=null}};
 function addBarrageRock(spec,p,vel,target,parentId,rootId){
  if(failAt&&++created===failAt)throw Error('factory fail');
  const mesh={position:p.clone(),parent:null},plume={parent:null};scene.add(mesh);scene.add(plume);
  const m={...spec,id:++nextBarrageRockId,parentId,rootId:rootId??nextBarrageRockId,encounterStage:spec.stage,mesh,plume,vel,target};meteors.push(m);return m;
 }
 const showcaseDisaster=true,performanceLab={isEnabled:()=>true},barrageBreakupPresenter={present:e=>effects.push(e)};
 const cinematicFX={shock:()=>{}},flashAt=()=>{},message=()=>{},emitMeteorShrapnel=()=>effects.push('shrapnel'),updateHud=()=>{},sound=()=>{},hurtDragon=()=>effects.push('hurt'),flightBurst={brake:()=>{}};
 const registerIntercept=m=>{sessionStats.intercepts++;if(m.guardianRoot)m.guardianOutcome='intercept'},guardianAward=()=>effects.push('guardian');
 ${code}
 function rock(stage='parent',depth=1,hp=2.5){const m=addBarrageRock({stage,fragmentDepth:depth,hp,size:stage==='parent'?13:4.2,barrage:1},new V(0,200,0),new V(0,-12,0),new V());return m;}
 function remove(m){scene.remove(m.mesh);scene.remove(m.plume);meteors.splice(meteors.indexOf(m),1)}
 return {rock,remove,meteors,scene,effects,sessionStats,hit:dd04BarrageHit,pump:dd04BarragePump,reset:dd04BarrageReset,fail:n=>{created=0;failAt=n},pause:v=>paused=v,
 get score(){return score},get pending(){return dd04BarragePending.size},get counter(){return nextBarrageRockId}};
 `)(admitBarrageReplacement,encounterFragmentPlan,capacity)
}
test('W1 parent replacement admits two physical shards, then scores once',()=>{
 const e=setup(),m=e.rock();e.hit(m,2.5,'player',{reward:500});assert.equal(e.score,0);assert.equal(m.hp,2.5);e.pump();
 assert.equal(e.meteors.length,2);assert.ok(e.meteors.every(c=>c.parentId===m.id&&c.rootId===m.id&&c.vel.y<0&&c.fragmentDepth===0));assert.equal(e.score,500);assert.equal(e.sessionStats.intercepts,1);
 assert.equal(e.effects.filter(x=>x?.type==='meteor.breakup.admitted').length,1);e.pump();assert.equal(e.score,500);
});
test('capacity retains terminal source and point instead of dropping one shard',()=>{
 const e=setup(3),m=e.rock();e.rock();e.rock();e.hit(m,3,'military',{attacker:'tank'});e.pump();
 assert.equal(e.meteors.length,3);assert.equal(e.pending,1);assert.equal(e.sessionStats.militaryInterceptions,0);
 m.mesh.position.x=100;e.remove(e.meteors.at(-1));e.pump();let kids=e.meteors.filter(x=>x.parentId===m.id);
 assert.equal(kids.length,2);assert.ok(kids.every(x=>Math.abs(x.mesh.position.x)<10));assert.equal(e.sessionStats.militaryInterceptionsBySource.tank,1);assert.equal(e.score,0);
});
test('second-child construction failure restores scene, parent, IDs and guardian root',()=>{
 const e=setup(),m=e.rock();m.guardianRoot={id:'g',live:new Set([m]),failed:false,kind:null};let objects=e.scene.children.slice();
 e.hit(m,3,'player',{reward:500});e.fail(2);e.pump();assert.deepEqual(e.scene.children,objects);assert.deepEqual(e.meteors,[m]);assert.deepEqual([...m.guardianRoot.live],[m]);assert.equal(e.counter,1);assert.equal(e.score,0);
 e.fail(0);e.pump();assert.equal(e.counter,3);assert.equal(e.score,500);assert.deepEqual([...m.guardianRoot.live],e.meteors);assert.ok(e.meteors.every(x=>x.guardianRoot===m.guardianRoot));
});
test('parent retirement failure restores children, count and source',()=>{
 const e=setup(),m=e.rock();e.hit(m,3,'player',{reward:500});e.scene.failRemove=m.mesh;const before=e.scene.children.slice();e.pump();
 assert.deepEqual(e.scene.children,before);assert.deepEqual(e.meteors,[m]);assert.equal(e.counter,1);assert.equal(e.pending,1);assert.equal(e.score,0);e.pump();assert.equal(e.score,500);
});
test('depth-limited terminal shard retires without new children; no phantom guardian credit before admission',()=>{
 const e=setup(),m=e.rock('shard',0,1);m.guardianRoot={id:'g',live:new Set([m]),failed:false,kind:null};
 e.hit(m,1,'player',{reward:120});assert.equal(e.effects.length,0);e.pump();assert.equal(e.meteors.length,0);assert.equal(e.score,120);assert.equal(e.effects.filter(x=>x==='guardian').length,1);
});
test('nonterminal HP is immediate, pending lethal attribution cannot be overwritten',()=>{
 const e=setup(),m=e.rock();e.hit(m,1,'military',{attacker:'tank'});assert.equal(m.hp,1.5);assert.equal(e.pending,0);
 e.hit(m,2,'military',{attacker:'tank'});e.hit(m,9,'player',{reward:500});e.pump();
 assert.equal(e.sessionStats.militaryInterceptions,1);assert.equal(e.score,0);
});
test('pause/reset preserves then clears pending without rewards',()=>{
 const e=setup(),m=e.rock();e.hit(m,3,'player',{reward:500});e.pause(true);e.pump();assert.equal(e.pending,1);e.reset();e.pause(false);e.pump();assert.equal(e.score,0);assert.equal(e.pending,0);
});
test('actual patched host wires barrage projectile, AoE, military, pair and ram before legacy terminal',()=>{
 assert.match(host,/if\(dd04BarrageEnabled\(meteor\)\)return dd04BarrageHit/);
 assert.match(host,/else if\(dd04BarrageEnabled\(m\)\)\{\s*const force=\(s.mega/);
 assert.match(host,/dd04BarrageHit\(m,colDmg,'pair'\)/);
 assert.match(host,/dd04BarrageHit\(m,m.hp,'purple'\)/);assert.match(host,/dd04BarrageHit\(m,m.hp,'ram'/);
 assert.match(host,/dd04BarrageHit\(m,force,b.meteorSource/);
 assert.match(host,/dd04BarragePending.has\(m\)\)\{m.dd04BarrageSurfacePending=true/);
 assert.match(host,/dd04BarragePump\(\);\s*if\(!settling\)dd04BossPump\(\)/);
});
