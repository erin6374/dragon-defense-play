// A06: check split porch canopy and gable mesh vertices against their shared model seam.
import assert from 'node:assert/strict';
import * as T from '../broad-street/vendor/three.module.js';
import {buildings} from '../broad-street/district.js';
import {assessments} from '../broad-street/assessment.js';
import {parkFacadePlan,renderParkFrontage} from '../broad-street/park-facades-20.mjs';
import {PARK_2336_38_PORCH} from '../broad-street/park-2336-38-frontages.mjs';
const rows=[];
for(const name of ['2336 N PARK AVE','2338 N PARK AVE']){
 const rec=buildings.filter(b=>b[2]===name).sort((a,b)=>b[1]-a[1])[0];
 const plan=parkFacadePlan(rec[0],rec[1],name,assessments[name]?.number_stories);
 const meshRows=[],boxRows=[],joint=PARK_2336_38_PORCH.joint;
 renderParkFrontage(plan,{T,box(x,y,z,w,h,d,c){boxRows.push({x,y,z,w,h,d,c,min:x-w/2,max:x+w/2})},mesh(g,c,x,y,z){
  const a=g.getAttribute('position');let min=Infinity,max=-Infinity;
  for(let i=0;i<a.count;i++){min=Math.min(min,x+a.getX(i));max=Math.max(max,x+a.getX(i))}
  meshRows.push({c,x,y,z,min,max,verts:a.count});g.dispose();
 }});
 const side=name.startsWith('2336')?1:-1;
 const canopy=boxRows.filter(q=>q.c===0xd9d1bd&&q.h===.24&&q.y===PARK_2336_38_PORCH.roofHeight);
 const gables=meshRows.filter(q=>q.x===joint&&Math.abs(q.y-(PARK_2336_38_PORCH.roofHeight+.08))<1e-8);
 const eps=1e-6,atJoint=q=>side===1?Math.abs(q.min-joint)<eps:Math.abs(q.max-joint)<eps;
 const noCross=q=>side===1?q.min>=joint-eps:q.max<=joint+eps;
 assert.equal(canopy.length,1,name+' canopy');
 assert.equal(gables.length,2,name+' gable parts');
 assert.ok([...canopy,...gables].every(q=>atJoint(q)&&noCross(q)),name+' seam');
 rows.push({name,joint,canopy:canopy.map(q=>({min:q.min,max:q.max})),gables});
}
console.log(JSON.stringify({scope:'model seam vertex bounds; not cadastral intersection or runtime collision',rows},null,2));
