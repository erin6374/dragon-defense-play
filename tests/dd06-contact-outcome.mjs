import test from 'node:test';
import assert from 'node:assert/strict';
import {contactOutcome} from '../src/simulation/contact-outcome.js';
const point={x:1,y:10,z:2};
test('roof and facade pieces start at contact, fall, retain parent and never charge damage',()=>{
 for(const surface of ['roof','facade','breach']){
 const x=contactOutcome({kind:'building',surface,building:{id:'a'},point},{size:5,id:'m',velocity:{y:-12}},'c');
 assert.equal(x.owner,'building:a');assert.equal(x.pieces.length,5);
 for(const p of x.pieces){assert.deepEqual(p.position,point);assert.ok(p.velocity.y<0);assert.equal(p.damageAuthority,false);assert.equal(p.parentId,'m');}
 assert.equal(new Set(x.pieces.map(p=>p.id)).size,5);assert.equal(x.groundCrater,false);
 }
});
test('ground and background are distinct',()=>{
 const c={kind:'ground',surface:'ground',point};
 assert.equal(contactOutcome(c,{size:5},'g').groundCrater,true);
 assert.equal(contactOutcome(c,{size:5,background:true},'b').groundCrater,false);
});
test('school owner and recursive fragment guard',()=>{
 const c={kind:'school',surface:'roof',point};
 assert.equal(contactOutcome(c,{size:5},'s').owner,'school');
 assert.equal(contactOutcome(c,{size:5,secondary:true},'s').pieces.length,0);
});
