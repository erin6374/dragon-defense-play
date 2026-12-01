import {readFileSync} from 'node:fs';
import {intersectionArea} from '../broad-street/park13-integration/park13-polygon-overlap.mjs';
import * as build from '../src/rendering/exposed-interior-modules.js';
const rows=["broad-street/park13-integration/park13-GIS-precise-20261127.json","broad-street/park13-integration/park13-southern-20261127.json"].flatMap(p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8')).records);
function testData(rows,build,area){
 let checks=0;const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
 const rect=(c,dx,dz)=>{const [x,y,z]=c.centerM,[w,h,d]=c.sizeM;return [[[[x-dx-w/2,z-dz-d/2],[x-dx+w/2,z-dz-d/2],[x-dx+w/2,z-dz+d/2],[x-dx-w/2,z-dz+d/2],[x-dx-w/2,z-dz-d/2]]]]};
 const results=[];
 for(const id of build.A09_PILOT_IDS){
  const r=rows.find(r=>r.id===id),before=JSON.stringify(r),near=build.buildExposedInterior(r),far=build.buildExposedInterior(r,{lod:'far'}),parts=near.components,[dx,,dz]=near.sourceToGame;
  check(near.buildingId===id&&near.units==='m'&&near.frame==='game','owner/frame');
  check(new Set(parts.map(c=>c.componentId)).size===parts.length&&parts.length<=12,'unique/bounded parts');
  check(JSON.stringify(near)===JSON.stringify(build.buildExposedInterior(r)),'deterministic');
  check(JSON.stringify(r)===before,'source unchanged');
  check(far.components.length===near.levels&&far.components.every(c=>c.role==='slab'&&JSON.stringify(c)===JSON.stringify(parts.find(p=>p.componentId===c.componentId))),'far LOD stable IDs');
  check(parts.every(c=>c.buildingId===id&&c.parentComponentId===null&&c.collisionProxyId===null&&c.destructionGroupId===null&&c.physicsMapping===null&&!c.supportComponentIds.length&&!c.attachmentComponentIds.length),'no invented support/collision');
  for(const c of parts){
   const [x,y,z]=c.centerM,[w,h,d]=c.sizeM;
   check([...c.centerM,...c.sizeM].every(Number.isFinite)&&Math.min(w,h,d)>0&&y-h/2>=-1e-7&&y+h/2<=r.height+1e-7,'finite bounds');
   check(Math.abs(area(rect(c,dx,dz),r.polys)-w*d)<1e-5,'polygon containment');
   if(c.role==='partition'){
    const level=c.componentId.split(':')[2],slab=parts.find(p=>p.componentId==='a09:slab:'+level),sy=slab.centerM[1],sh=slab.sizeM[1];
    check(Math.min(y+h/2,sy+sh/2)-Math.max(y-h/2,sy-sh/2)>.009&&area(rect(c,dx,dz),rect(slab,dx,dz))>1e-5,'partition contact');
   }
  }
  let failed=false;try{build.buildExposedInterior({...r,polys:[[[[0,0],[1,0],[1,1],[0,1],[0,0]]]]})}catch{failed=true}check(failed,'reject unrelated polygon');
  results.push({id,near:parts.length,far:far.components.length,nearTriangles:parts.length*12,farTriangles:far.components.length*12});
 }
 for(const r of [{id:'1003073',school:true},{id:'1005656'},{id:'district-1',name:'auditorium'},rows.find(r=>!build.A09_PILOT_IDS.includes(r.id))])check(build.buildExposedInterior(r)===null,'excluded nonpilot/special');
 return {checks,results};
}
console.log(JSON.stringify(testData(rows,build,intersectionArea),null,2));
