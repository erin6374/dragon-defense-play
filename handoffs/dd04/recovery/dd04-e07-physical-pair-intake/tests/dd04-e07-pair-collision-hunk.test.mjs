import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Test the patched physical contact block itself (not a reimplementation).
const game=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
const key='const pairDisposition=dd04QueueBossPair(m,m2,colDmg);';
const pos=game.indexOf(key);assert.ok(pos>=0,'apply source patch first');
const start=game.lastIndexOf('if(distSq<minDist*minDist){',pos);
const finish='if(!dd04IsPairBoss(m2))m2.hp-=colDmg;';
const end=game.indexOf(finish,pos)+finish.length;assert.ok(start>=0&&end>pos);
const block=game.slice(start,end)+'\n}';
const run=new Function('disposition','firstBoss','secondBoss',`
class V{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}set(x,y,z){Object.assign(this,{x,y,z});return this}copy(v){return this.set(v.x,v.y,v.z)}sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this}normalize(){const k=Math.hypot(this.x,this.y,this.z)||1;this.x/=k;this.y/=k;this.z/=k;return this}dot(v){return this.x*v.x+this.y*v.y+this.z*v.z}addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this}}
const m={hp:100,size:4,boss:firstBoss,mesh:{position:new V(1,0,0)},vel:new V(2,0,0)},m2={hp:100,size:4,boss:secondBoss,mesh:{position:new V()},vel:new V(-2,0,0)};
const meteorColNormal=new V(),meteorColRelVel=new V(),distSq=1,minDist=6.8;
let requestedDamage=0,after=false;
const dd04QueueBossPair=(a,b,d)=>{requestedDamage=d;return disposition},dd04IsPairBoss=m=>m.boss;
for(let j=0;j<1;j++){${block};after=true;}
return {hp:[m.hp,m2.hp],vx:[m.vel.x,m2.vel.x],requestedDamage,after};`);
test('ordinary collision retains old impulse and bilateral damage',()=>{const r=run('legacy',false,false);assert.deepEqual(r.hp,[95,95]);assert.deepEqual(r.vx,[3.92,-3.92]);assert.equal(r.requestedDamage,5);assert.equal(r.after,true);});
test('boss collision preserves impulse but defers boss HP until inbox commit',()=>{const r=run('queued',true,false);assert.deepEqual(r.hp,[100,95]);assert.deepEqual(r.vx,[3.92,-3.92]);assert.equal(r.after,true);});
test('unresolved pair gets no repeated damage or collision presentation',()=>{const r=run('pending',true,false);assert.deepEqual(r.hp,[100,100]);assert.deepEqual(r.vx,[3.92,-3.92]);assert.equal(r.after,false);});
test('inbox backpressure exits before impulse or HP mutation',()=>{const r=run('backpressure',true,true);assert.deepEqual(r.hp,[100,100]);assert.deepEqual(r.vx,[2,-2]);assert.equal(r.after,false);});
