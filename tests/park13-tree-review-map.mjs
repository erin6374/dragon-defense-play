import assert from 'node:assert/strict';
import {makePark13TreeReviewMap} from '../tools/park13-tree-review-map.mjs';
const bounds={minX:0,maxX:10,minZ:0,maxZ:10},square=(x,z)=>[[[[x,z],[x+2,z],[x+2,z+2],[x,z+2],[x,z]]]];
const buildings=[{id:'<fixture>',polys:square(1,1)},{id:'outside-fixture',polys:square(100,100)}],roads=[{id:'road',polys:square(6,6)}];
const result={renderApproved:false,candidates:[{id:'good',x:5,z:5}],held:[{id:'bad',x:2,z:2,reasons:['building:<fixture>']}],outside:[]},summary={renderApproved:false,inventoryYear:2025,sourceHash:'synthetic',limitations:['No rendering approval.']};
const html=makePark13TreeReviewMap({bounds,buildings,roads,existingTrees:[],result,summary});
assert.ok(html.startsWith('<!doctype html>'));assert.ok(html.includes('viewBox="0.000 0.000 10.000 10.000"'));assert.ok(html.includes('1 candidates · 1 held'));assert.ok(html.includes('building:&lt;fixture&gt;'));assert.ok(!html.includes('outside-fixture'));assert.ok(!html.includes('<fixture>'));assert.ok(html.includes('data-layer="held"'));assert.throws(()=>makePark13TreeReviewMap({bounds,buildings,roads,existingTrees:[],result:{...result,renderApproved:true},summary}),/review-only/);
console.log('PARK13_TREE_REVIEW_MAP synthetic fixture passed');
