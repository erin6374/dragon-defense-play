// A05: focused specialist entry landing regression; callback geometry, not runtime.
import assert from 'node:assert/strict';
import {buildings} from '../broad-street/district.js';
import {assessments} from '../broad-street/assessment.js';
import {parkFacadePlan,parkWallZ} from '../broad-street/park-facades-20.mjs';
import {render2316ParkFrontage} from '../broad-street/park-2316-frontage.mjs';
const name='2316 N PARK AVE';
const rec=buildings.find(([ps,h,n])=>n===name&&h>=4.5);
const plan=parkFacadePlan(rec[0],rec[1],name,assessments[name]?.number_stories);
const T={BoxGeometry:class{constructor(...args){this.args=args;this.groups=Array.from({length:6},()=>({start:0,count:1,materialIndex:5}));this.index={array:[0]};}getAttribute(){return {setXY(){},getX(){return 0},getY(){return 0}}}}};
for(const meshMode of [false,true]){
 const boxes=[],meshes=[];
 render2316ParkFrontage(plan,{box(...q){boxes.push(q)},wallAt:x=>parkWallZ(plan.polys,x),...(meshMode?{T,mesh(...q){meshes.push(q[0].args)}}:{})});
 assert.equal(boxes.length,meshMode?40:41);assert.equal(meshes.length,meshMode?1:0);
 assert.ok(boxes.every(q=>q.every(Number.isFinite)&&Math.min(...q.slice(3,6))>0&&q[1]-q[4]/2>=-1e-5));
 const q=boxes[meshMode?30:31];
 assert.ok(Math.abs(q[0]-(-405.7284))<1e-5);
 assert.ok(Math.abs(q[1]-q[4]/2)<1e-9);
 assert.ok(Math.abs(q[1]+q[4]/2-.695)<1e-9);
 assert.equal(q[3],1.28);assert.equal(q[4],.695);
}
console.log('A05 entry landing callback checks passed (including mock mesh dispatch).');
