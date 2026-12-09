import test from 'node:test';
import assert from 'node:assert/strict';
import {rubbleRecord,rubbleEviction} from '../src/simulation/owner-rubble.js';
test('owner/contact/piece provenance and deterministic variation',()=>{
 const a=rubbleRecord('building:A','contact:1',0,1);
 assert.deepEqual(a,rubbleRecord('building:A','contact:1',0,1));
 assert.notEqual(a.rotation,rubbleRecord('building:A','contact:1',1,1).rotation);
 assert.equal(a.ownerKey,'building:A');assert.equal(a.contactId,'contact:1');
});
test('bounded retention favors owners with fewer pieces',()=>{
 const rows=[{ownerKey:'a'},{ownerKey:'b'},{ownerKey:'b'}];
 assert.equal(rubbleEviction(rows,'c',4),-1);
 assert.equal(rubbleEviction(rows,'c',3),1);
});
