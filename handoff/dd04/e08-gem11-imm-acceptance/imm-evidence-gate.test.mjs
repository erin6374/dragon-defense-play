import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluate} from './imm-evidence-gate.mjs';
test('refuses absent coverage and unqualified source-only report',()=>{
 const r=evaluate({rendererClass:'software',scenarios:{}});assert.equal(r.pass,false);assert.ok(r.failures.some(x=>x.includes('17 waves')));assert.ok(r.failures.some(x=>x.includes('software')));
});
test('software renderer cannot be passed off with three nominal card tier labels',()=>{
 const r=evaluate({sourceCommit:'a'.repeat(40),rendererClass:'native',scenarios:{'IMM-06':{tiers:['GTX 1060','GTX 1070','RTX 3060'].map(tier=>({tier,renderer:'SwiftShader '+tier,nativeGpuVerified:true,windowSeconds:30,repairCycles:5,maxFocusedStallMs:30,netBuffers:0,resetLeakedBuffers:0,tierBudgetPass:true,artifacts:['dummy']}))}}});
 assert.equal(r.pass,false);for(const tier of ['GTX 1060','GTX 1070','RTX 3060'])assert.ok(r.failures.includes('IMM-06 native renderer missing for '+tier));
});
test('partial campaign and false light/audio pass rejected',()=>{
 const r=evaluate({sourceCommit:'a'.repeat(40),rendererClass:'software',scenarios:{'IMM-01':{waves:[1,4,5,8,9,12,13,16,17],daylightJumps:0,activeWorldStormWaves:17},'IMM-04':{peakActiveRescues:4,peakVisibleWashPools:3,departures:4,peakDbfs:-Infinity,audioStopsOnPauseReset:true}}});
 assert.ok(r.failures.includes('IMM-01 requires ordered all 17 waves'));assert.ok(r.failures.includes('IMM-04 simultaneous convoy or audio failed'));
});
