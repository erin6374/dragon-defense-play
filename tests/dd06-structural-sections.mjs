import test from 'node:test';
import assert from 'node:assert/strict';
import {structuralSections} from '../src/simulation/structural-sections.js';
const owner={id:'A',h:12,w:5,d:9},point={x:1,y:8,z:2};
test('stage transitions emit once and preserve owner',()=>{
 const a=structuralSections(owner,0,.65,point),b=structuralSections(owner,.65,1,point);
 assert.equal(a.length,5);assert.equal(b.length,4);
 assert.equal(new Set([...a,...b].map(x=>x.id)).size,9);
 assert.ok([...a,...b].every(x=>x.ownerKey==='building:A'&&!x.damageAuthority&&x.velocity.y<0));
 assert.equal(structuralSections(owner,.65,.65,point).length,0);
});
test('school excluded; repaired owner can emit again',()=>{
 assert.equal(structuralSections({...owner,school:true},0,1,point).length,0);
 assert.deepEqual(structuralSections(owner,0,.3,point),structuralSections(owner,0,.3,point));
});
