// Preview 12 A04: standard Park facade callback regression, not mesh/runtime QA.
import assert from 'node:assert/strict';
import {buildings} from '../broad-street/district.js';
import {assessments} from '../broad-street/assessment.js';
import {parkFacadePlan,renderParkFrontage,PARK_REVIEW_ADDRESSES} from '../broad-street/park-facades-20.mjs';
import {intersectionArea} from '../broad-street/park13-integration/park13-polygon-overlap.mjs';
const eps=1e-5;
const excluded=/^(2236|2238|2250|2252|2316|2318|2328|2330|2332|2336|2338|2350|2352|2356|2428|2430|2432) /;
const all=buildings.flatMap(([ps,h,name])=>ps.map(p=>({p,h,name})));
const rect=([x,y,z,w,h,d])=>[[[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2],[x-w/2,z-d/2]]]];
let addresses=0,parts=0,checks=0;
for(const name of PARK_REVIEW_ADDRESSES.filter(n=>!excluded.test(n))){
 const rec=buildings.find(([ps,h,n])=>n===name&&h>=4.5);if(!rec)continue;
 const plan=parkFacadePlan(rec[0],rec[1],name,assessments[name]?.number_stories);if(!plan)continue;
 const boxes=[];renderParkFrontage(plan,{box(...q){boxes.push(q)}});
 addresses++;parts+=boxes.length;
 const rs=boxes.map(rect);
 const attached=boxes.map((q,i)=>q[1]+q[4]/2>eps&&q[1]-q[4]/2<plan.height&&intersectionArea(rs[i],plan.polys)>eps);
 let changed=true;while(changed){changed=false;for(let i=0;i<boxes.length;i++)if(!attached[i])for(let j=0;j<boxes.length;j++)if(attached[j]&&Math.min(boxes[i][1]+boxes[i][4]/2,boxes[j][1]+boxes[j][4]/2)-Math.max(boxes[i][1]-boxes[i][4]/2,boxes[j][1]-boxes[j][4]/2)>eps&&intersectionArea(rs[i],rs[j])>eps){attached[i]=true;changed=true;break;}}
 for(let i=0;i<boxes.length;i++){
  const q=boxes[i],[x,y,z,w,h,d]=q;
  assert.ok(q.length===7&&q.every(Number.isFinite)&&Math.min(w,h,d)>0,name+' invalid');
  assert.ok(attached[i],name+' unattached '+i);
  assert.ok(y-h/2>=-eps,name+' below grade '+i);
  for(const peer of all){if(peer.name===name||peer.h+.13<=y-h/2||y+h/2<=0)continue;checks++;assert.ok(intersectionArea(rs[i],[peer.p])<=eps,name+' intersects '+peer.name+' '+i);}
 }
 if(name==='2324 N PARK AVE'){const [x,y,z,w,h,d]=boxes[0];assert.ok(Math.abs(w-.71424)<eps);assert.ok(Math.abs(x+w/2-(-430.62636))<eps);}
}
assert.equal(addresses,30);assert.equal(parts,886);assert.equal(checks,58380);
console.log(JSON.stringify({addresses,parts,checks,conflicts:0,unattached:0,belowGrade:0}));
