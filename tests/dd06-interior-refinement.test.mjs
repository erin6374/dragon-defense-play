import test from 'node:test';
import assert from 'node:assert/strict';
import {interiorFurnishings} from '../src/simulation/interior-profiles.js';
test('generic rooms retain offset partitions and bounded height',()=>{
 const b={x:0,z:0,w:8,d:10,h:9,streetFacingZ:1};
 const p=interiorFurnishings(b,{kind:'generic',stories:3});
 const walls=p.filter(x=>x.type==='partition');
 assert.equal(walls.length,6);
 for(const x of walls){assert.ok(Math.abs(x.x)+x.w/2<=b.w/2);assert.ok(Math.abs(x.z)+x.d/2<=b.d/2);assert.ok(x.y+x.h/2<=b.h);assert.ok(Math.abs(x.x)>x.w/2);}
 assert.deepEqual(interiorFurnishings(b,{kind:'school-source',stories:3}),[]);
});
