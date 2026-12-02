import assert from 'node:assert/strict';
import {legacyMeteorBudget,legacyDamageTarget,legacyStructuralLimit} from '../src/simulation/legacy-building-damage.js';
for(const [s,b] of [[.8,0],[1.35,.1],[1.8,.25],[3,.5],[3.6,.5],[4.5,.5],[8,.5],[20,.5]])assert.equal(legacyMeteorBudget(s),b);
for(let count=1;count<=300;count++)for(let k=0;k<=100;k++){const d=k/100,cap=legacyStructuralLimit(count,d);assert.ok(cap<=Math.floor(count*d+1e-8));assert.ok(cap>=0&&cap<=count);}
assert.equal(legacyDamageTarget(.6,.1),.6);assert.equal(legacyDamageTarget(1,0,true),1);assert.equal(legacyDamageTarget(.95,1-1e-10),1);assert.equal(legacyDamageTarget(.2,NaN),.2);
console.log('Legacy damage native budgets, monotonic terminal and 30300 structural limits passed');
