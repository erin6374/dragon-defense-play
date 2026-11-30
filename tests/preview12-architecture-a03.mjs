// Preview 12 A03: exact district source callback audit, not runtime physics.
import assert from 'node:assert/strict';
import {buildings} from '../broad-street/district.js';
import {assessments} from '../broad-street/assessment.js';
import {renderWattsTarget,WATTS_TARGET_ADDRESSES} from '../broad-street/watts-antigravity.mjs';
import {intersectionArea} from '../broad-street/park13-integration/park13-polygon-overlap.mjs';
function audit(buildings,assessments,renderWattsTarget,addresses,area){
const eps=1e-5;
const rect=q=>{const [x,y,z,w,h,d,c,t=0]=q,C=Math.cos(t),S=Math.sin(t);return [[[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2],[-w/2,-d/2]].map(([u,v])=>[x+C*u+S*v,z-S*u+C*v])]]};
const vertical=(a,b)=>Math.min(a[1]+a[4]/2,b[1]+b[4]/2)-Math.max(a[1]-a[4]/2,b[1]-b[4]/2)>eps;
const volumes=buildings.flatMap(([polys,height,name],record)=>polys.map((poly,part)=>({poly,height,name,record,part})));
const result={records:[],boxes:0,below:[],conflicts:[],unattached:[],checks:0};
for(const v of volumes){
 if(!addresses.includes(v.name))continue;
 const {poly,height:h,name,record,part}=v,boxes=[];
 if(!renderWattsTarget(poly,h,name,{box(...q){boxes.push(q)},assessments}))throw Error('Missing Watts callback '+name);
 if(boxes.some(q=>q.length<7||q.length>8||!q.every(Number.isFinite)||Math.min(q[3],q[4],q[5])<=0))throw Error('Invalid Watts detail '+name);
 result.records.push({record,part,name,boxes});result.boxes+=boxes.length;
 const ps=boxes.map(rect);
 // The actual district shell starts at y=0; its roof cap reaches h+.13.
 // A visual attachment is not a load-bearing structural relationship.
 const attached=boxes.map((q,i)=>q[1]+q[4]/2>0&&q[1]-q[4]/2<h+.13&&area(ps[i],[poly])>eps);
 let changed=true;while(changed){changed=false;for(let i=0;i<boxes.length;i++)if(!attached[i])for(let j=0;j<boxes.length;j++)if(attached[j]&&vertical(boxes[i],boxes[j])&&area(ps[i],ps[j])>eps){attached[i]=true;changed=true;break;}}
 for(let i=0;i<boxes.length;i++){
  const q=boxes[i],bottom=q[1]-q[4]/2,top=q[1]+q[4]/2;
  if(bottom< -eps)result.below.push({record,part,name,i,bottom});
  if(!attached[i])result.unattached.push({record,part,name,i});
  for(const other of volumes)if(other!==v&&bottom<other.height+.13&&top>0){
   result.checks++;const overlap=area(ps[i],[other.poly]);
   if(overlap>eps)result.conflicts.push({record,part,name,i,other:other.record,otherPart:other.part,overlap});
  }
 }
}
return result;
}
const r=audit(buildings,assessments,renderWattsTarget,WATTS_TARGET_ADDRESSES,intersectionArea);
assert.equal(new Set(r.records.map(v=>v.name)).size,19);
assert.equal(r.records.length,21);assert.equal(r.boxes,1576);
assert.deepEqual(r.below,[]);assert.deepEqual(r.conflicts,[]);assert.deepEqual(r.unattached,[]);
console.log(JSON.stringify({addresses:19,volumes:r.records.length,details:r.boxes,neighborChecks:r.checks,belowGrade:r.below.length,neighborConflicts:r.conflicts.length,unattached:r.unattached.length},null,2));
