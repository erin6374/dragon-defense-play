import assert from 'node:assert/strict';
import {shotProfile,shotLifetime} from './paulo-fire.mjs';
import * as old from './original.mjs';
for(const v of [-50,0,20,100,NaN,Infinity]){const p=shotProfile({forwardSpeed:v});assert.equal(p.speed,128+(Number.isFinite(v)?Math.min(16,Math.max(0,v)*.35):0));assert.ok(Math.abs(p.speed*shotLifetime(p)-243.2)<1e-9);}
for(const k of ['wet','mega','stream','blue'])assert.deepEqual(shotProfile({[k]:true,forwardSpeed:100}),old.shotProfile({[k]:true}));console.log('10 cases passed: carry/range (6), special profiles (4)');
// Copy pre-patch module as original.mjs and post-patch module as paulo-fire.mjs beside this test before running node test-fire.mjs.
