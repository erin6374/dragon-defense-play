import assert from 'node:assert/strict';
import {farStructureSmokeProfile,structureSmokeCount} from '../src/rendering/cinematic-effects.js';
import {visualWorldProfile,fogFraction} from '../src/rendering/visual-world.js';
let count=0;const ck=x=>{assert.ok(x);count++};
for(const d of [0,.5,.88,1])for(const n of [0,32,69,70,100,130,180,260,1000]){const off=farStructureSmokeProfile(n,d,false),on=farStructureSmokeProfile(n,d,true);for(const ok of [off.weight===0&&off.scale===1&&off.alpha===1&&off.nightTint===0,on.weight>=0&&on.weight<=1,on.scale>=1&&on.scale<=1.22,on.alpha>=1&&on.alpha<=1.55,on.nightTint>=0&&on.nightTint<=.5,n>70||JSON.stringify(off)===JSON.stringify(on),[4,6,10].includes(structureSmokeCount(n))])ck(ok);}
for(const d of [0,.88]){const off=visualWorldProfile(d,0,false,true),on=visualWorldProfile(d,0,true,true);ck(on.fogDensity>off.fogDensity);ck(on.fogDensity<.00105+d*.00020+.00097-d*.00062);ck(on.skylineOpacity<.14+.13-d*.07);ck(fogFraction(on.fogDensity,125)<.06);}
console.log('T04.2 '+count+'/'+count+' pure profile checks');
