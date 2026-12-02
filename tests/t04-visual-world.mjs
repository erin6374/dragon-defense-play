import assert from 'node:assert/strict';
import {visualWorldProfile,fogFraction} from '../src/rendering/visual-world.js';
let checks=0;const ck=ok=>{assert.ok(ok);checks++};
for(const d of [0,.5,.88,1])for(const a of [0,.1,.25,.8,1]){const old=visualWorldProfile(d,a,false,true),on=visualWorldProfile(d,a,true,true);ck(old.fogDensity===(.00105+d*.00020)*(1+Math.pow(a,1.2)*1.4));ck(on.fogDensity>=old.fogDensity);ck(fogFraction(on.fogDensity,125)<.15);ck(a<.25||JSON.stringify(on)===JSON.stringify(old));ck(JSON.stringify(visualWorldProfile(d,a,true,false))===JSON.stringify(old));}
console.log('T04 profile '+checks+'/'+checks);
