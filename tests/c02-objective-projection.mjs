import test from 'node:test';
import assert from 'node:assert/strict';
import {objectiveProjection as project} from '../src/simulation/c02-objective-projection.js';
test('G07 reads M01 parents separately from supply and live fragment tails',()=>{
 const state={wave:3,pendingEntries:[{stage:'parent'},{stage:'supply'}],liveMeteors:[{fragment:true},{grounded:true},{isPowerup:true}]};
 const before=JSON.stringify(state),p=project(state);assert.equal(p.pendingParents,1);assert.equal(p.pendingSupplies,1);assert.equal(p.threats,1);assert.equal(p.fragments,1);assert.equal(p.phase,'DEFEND');assert.equal(JSON.stringify(state),before);
});
test('H01 scheduled or active escort wins over recovery; actual outcomes shown',()=>{
 assert.equal(project({wave:7,escortPending:true,recovery:true}).phase,'ESCORT');
 const p=project({wave:3,escort:{active:true,currentRun:3,TOTAL_RUNS:6,totalEscaped:1,totalCrashed:1}});
 assert.equal(p.phase,'ESCORT');assert.equal(p.escaped,1);assert.equal(p.crashed,1);assert.match(p.detail,/Escaped: 1/);
 assert.equal(project({wave:3,recovery:true}).phase,'WAVE CLEAR');assert.equal(project({wave:5,settlement:true}).phase,'RECOVERY');
});
test('W15 follows satellite completion, not a replacement objective',()=>{
 const satellites=Array.from({length:12},(_,i)=>({destroyed:i<10}));
 assert.match(project({wave:15,satellites}).detail,/10\/12/);assert.equal(project({wave:15,satellitesCleared:true}).phase,'VICTORY');
});
