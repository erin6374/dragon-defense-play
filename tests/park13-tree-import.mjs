import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {calibratePark13TreeProjection,reviewPark13TreeInventory} from '../broad-street/park13-integration/park13-tree-import.mjs';
const manifest=JSON.parse(await readFile(new URL('../broad-street/park13-integration/park13-southern-20261127.json',import.meta.url),'utf8'));
const projection=calibratePark13TreeProjection(manifest);
assert.equal(projection.controlPoints,176);assert.ok(projection.maxResidual<.01);
const square=(x,z)=>[[[[x,z],[x+2,z],[x+2,z+2],[x,z+2],[x,z]]]];
const feature=(id,x,z)=>({type:'Feature',id,geometry:{type:'Point',coordinates:[x,z]},properties:{}});
// Synthetic local geometry only: no real tree placement or inventory claim.
const options={projection:{project:(x,z)=>[x,z]},bounds:{minX:0,maxX:20,minZ:0,maxZ:20},buildings:[{id:'b',polys:square(2,2)}],roads:[{id:'r',polys:square(8,8)}],existingTrees:[{id:'e',x:14,z:14}],source:'synthetic test fixture',sourceDate:'2025-01-01'};
const input={type:'FeatureCollection',features:[feature('valid',6,6),feature('near-valid',6.1,6),feature('inside',3,3),feature('near-road',7.8,9),feature('duplicate-existing',14,14),feature('outside',30,30)]};
const out=reviewPark13TreeInventory(input,options);
assert.equal(out.candidates.length,1);assert.equal(out.held.length,4);assert.equal(out.outside.length,1);assert.equal(out.renderApproved,false);
assert.deepEqual(out.held.map(r=>r.reasons[0]),['near-source-tree:valid','building:b','road:r','existing-tree:e']);
assert.throws(()=>reviewPark13TreeInventory({...input,features:[input.features[0],input.features[0]]},options),/duplicate/);
assert.throws(()=>reviewPark13TreeInventory({...input,crs:{}},options),/WGS84/);
assert.throws(()=>reviewPark13TreeInventory(input,{...options,sourceDate:''}),/provenance/);
console.log('PARK13_TREE_IMPORT '+JSON.stringify({controls:projection.controlPoints,residual:projection.maxResidual,candidates:1,held:4,outside:1,synthetic:true,renderApproved:false}));
