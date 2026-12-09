import test from 'node:test';
import assert from 'node:assert/strict';
import {bowlVertex,craterProfile,isDesignatedTrainReveal} from '../src/simulation/crater-profile.js';
test('irregular bowl preserves elliptical aperture and recessed bottom',()=>{
 for(const radius of [1,3,8,20])for(const aspect of [.68,.98]){
 const p={aspect,depth:7,phase:1.3,drift:.07};
 for(let i=0;i<48;i++){const a=i*Math.PI/24;const o=bowlVertex(radius,p,0,a),b=bowlVertex(radius,p,1,a);
 assert.ok(Math.abs(Math.hypot(o[0],o[2]/aspect)-radius*.98)<1e-8);assert.equal(b[1],-7);assert.ok(b.every(Number.isFinite));}
 }
});
test('deterministic deeper profile and single fictional slot',()=>{
 const p=craterProfile(3,4,8);assert.deepEqual(p,craterProfile(3,4,8));assert.ok(p.depth>=5.97&&p.depth<=8.5);assert.equal(p.maskRadius,8*.92);
 assert.equal(isDesignatedTrainReveal(0,18,true),true);assert.equal(isDesignatedTrainReveal(1,18,true),false);
});
