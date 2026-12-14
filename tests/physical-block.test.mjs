import assert from 'node:assert/strict';
import test from 'node:test';
import {foregroundOwners,remainingBlock,createPhysicalBlock,foregroundImpactBudget} from '../src/simulation/physical-block.js';
import {createMirroredNeighborhood} from '../src/rendering/mirrored-neighborhood.js';
import * as THREE from 'three';

test('The gauge counts unique foreground owners and stays positive while any structure remains',()=>{
 const wall={id:'a',damage:0},parcel={id:'b',damage:0,expansion:true,z:-60};
 const owners=foregroundOwners([wall,{id:'school',school:true,damage:1},{id:'sky',background:true,damage:1}],
  [{...wall,expansion:true,z:0,damage:1},parcel,{id:'rear',expansion:true,z:-96,damage:1}],-86,46);
 assert.equal(owners.size,2);
 assert.equal(owners.get('a'),wall);
 assert.equal(remainingBlock(owners).health,100);
 wall.damage=1;parcel.damage=.9999;
 assert.equal(remainingBlock(owners).health,1);
 assert.equal(remainingBlock(owners).destroyed,1);
 parcel.damage=1;
 assert.equal(remainingBlock(owners).health,0);
});

test('The wave ledger follows actual structural mutations and carries damage across waves',()=>{
 const wall={id:'school-neighbor',damage:0};
 const block=createPhysicalBlock(()=>new Map([[wall.id,wall]]));
 block.beginWave(1,'normal',1,[0,0]);
 block.record(wall,0,'Broad',{id:11});
 assert.equal(block.snapshot().health,100);
 wall.damage=.18;
 block.record(wall,0,'Broad',{id:11});
 block.beginWave(2,'normal',2,[0,0]);
 wall.damage=.26;
 block.record(wall,.18,'Broad',{id:12});
 const [first,second]=block.report();
 assert.equal(first.end,second.start);
 assert.equal(first.impacts.length,1);
 assert.equal(second.impacts.length,1);
 assert.equal(second.changedOwners[0].id,wall.id);
 assert.ok(Math.abs(second.end-74)<1e-8);
 assert.equal(block.snapshot().destroyed,0);
 assert.equal(block.isDestroyed(),false);
 const history=block.saveHistory();
 block.reset();wall.damage=.18;
 block.restoreHistory(history);block.beginWave(2,'normal',2,[0,0]);
 const [restoredFirst,retriedSecond]=block.report();
 assert.deepEqual(restoredFirst,first);
 assert.equal(retriedSecond.start,first.end);
 assert.deepEqual(retriedSecond.impacts,[]);
});

test('Damage grows with meteor size, campaign progression and difficulty',()=>{
 assert.equal(foregroundImpactBudget(.9,1,'normal'),0);
 assert.ok(foregroundImpactBudget(5,3,'normal')>foregroundImpactBudget(3,3,'normal'));
 assert.ok(foregroundImpactBudget(9,11,'normal')>foregroundImpactBudget(9,1,'normal'));
 assert.ok(foregroundImpactBudget(9,11,'hard')>foregroundImpactBudget(9,11,'easy'));
});

test('Mirrored district damage commits on landing and follows weighted severity',()=>{
 const mirror=createMirroredNeighborhood(THREE);
 for(const x of [0,12,96,140,180])mirror.register(x,-150,9);
 mirror.register(0,-50,8);
 assert.equal(mirror.snapshot().owners,5);
 const landing=mirror.reserve(.4,0);
 assert.equal(mirror.snapshot().damagedShare,0);
 assert.equal(mirror.snapshot().reservedShare,.4);
 assert.equal(mirror.reserve(.4,0),null);
 assert.equal(mirror.land(landing),true);
 assert.equal(mirror.land(landing),false);
 assert.equal(mirror.snapshot().damagedShare,.4);
 while(mirror.snapshot().damagedShare<1)mirror.land(mirror.reserve(1,0));
 mirror.step(2);
 assert.ok(mirror.snapshot().collapsedCells>1);
 mirror.reset();
 assert.equal(mirror.snapshot().damagedShare,0);
 assert.equal(mirror.snapshot().collapsedCells,0);
 mirror.dispose();
});
