import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three/build/three.module.js';
import {intersectionArea} from '../broad-street/park13-integration/park13-polygon-overlap.mjs';
import {T01_BAYS,T01_IDS,T01_RUBBLE_CAP,T01_INTERIOR_CAP,T01_ORIGINAL_IDS,T01_ADDITIONAL_IDS,T01_ART_IDS,isT01Art,t01RuinProfile,t01RuinHeight,t01RuinCeiling,t01RubbleBays,rectangle,buildT01Layout,t01VisibleParts,makeT01Rubble,createT01Rubble,createT01InteriorAdapter} from '../src/rendering/t01-destruction-kit.js';
const read=n=>JSON.parse(readFileSync(new URL('../broad-street/park13-integration/'+n,import.meta.url),'utf8'));
const rows=['park13-GIS-precise-20261127.json','park13-southern-20261127.json'].flatMap(n=>read(n).records);
const roads=['park13-public-realm-20261127.json','park13-southern-realm-full-20261127.json','park13-diamond-seam-20261127.json','park13-campus-links-20261127.json'].flatMap(n=>{const j=read(n);return [...(j.roads??[]),...(j.roadJoints??[]),...(j.roadSeams??[])];});
let checks=0;const check=(p,m)=>{assert.ok(p,m);checks++};
const report=[];const original=JSON.stringify(rows),rubble=createT01Rubble(T),interior=createT01InteriorAdapter(T,rows);
check(T01_IDS.length===24&&T01_ORIGINAL_IDS.length===12&&T01_ADDITIONAL_IDS.length===12,'24 owners including original 12');check(new Set(T01_IDS.map(id=>T01_BAYS[id].type)).size===3,'three geometric classes');
for(const id of T01_IDS){const r=rows.find(x=>x.id===id),l=buildT01Layout(r),[a,b,c,d]=l.bay,bay=rectangle(a,b,c,d);
 check(Math.abs(intersectionArea(bay,r.polys)-(b-a)*(d-c))<1e-5,id+' owner-contained bay');
 check(rows.every(o=>o.id===id||intersectionArea(bay,o.polys)<1e-5),id+' no other owner overlap');
 check(roads.every(o=>intersectionArea(bay,o.polys)<1e-5),id+' no source road overlap');
 check(l.components.every(p=>p.physicsMapping===null&&p.collisionProxyId===null&&!p.supportComponentIds.length&&!p.attachmentComponentIds.length),id+' no supports/collision');
 check(new Set(l.components.map(p=>p.componentId)).size===l.components.length,id+' stable IDs');
 const partial=t01VisibleParts(l,.05,r.height*.9),severe=t01VisibleParts(l,.95,r.height*.2);
 check(partial.length>severe.length&&severe.length>0&&t01VisibleParts(l,1,0).length===0,id+' staged floors');
 check(severe.every(p=>p.centerM[1]+p.sizeM[1]/2<=r.height*.2+1e-8),id+' ceiling');
 const zones=t01RubbleBays(id);
 for(const [index,zone] of zones.entries()){const [x0,x1,z0,z1]=zone,poly=rectangle(...zone);check(Math.abs(intersectionArea(poly,r.polys)-(x1-x0)*(z1-z0))<1e-5,id+' zone owner');check(rows.every(o=>o.id===id||intersectionArea(poly,o.polys)<1e-5),id+' zone neighbor');check(roads.every(o=>intersectionArea(poly,o.polys)<1e-5),id+' zone roads');check(zones.slice(0,index).every(z=>intersectionArea(poly,rectangle(...z))<1e-5),id+' zone separation');}
 check(l.components.filter(p=>p.componentId.startsWith('t01:deck-edge-')).length===l.levels*2,id+' contacting deck edges');
 const p=makeT01Rubble(r);check(p.length>=24*zones.length&&p.length<=112*zones.length,id+' piece budget');
 check(JSON.stringify(p)===JSON.stringify(makeT01Rubble(r)),id+' deterministic');
 check(p.every(v=>{const rad=isT01Art(id)?Math.hypot(v.w,v.h,v.d)/2:Math.hypot(v.w,v.d)/2;return zones.some(([a,b,c,d])=>v.x-rad>=a-1e-6&&v.x+rad<=b+1e-6&&v.z-rad>=c-1e-6&&v.z+rad<=d+1e-6);}),id+' rubble containment');
 check(zones.every(([a,b,c,d])=>p.some(v=>v.x>a&&v.x<b&&v.z>c&&v.z<d)),id+' each rubble zone populated');
 check(new Set(p.map(v=>v.kind)).size>=2,id+' varied rubble');
 check(interior.setCeiling(id,r.height*.9)&&interior.applyOwnerSnapshot({id,damage:.05,proxy:'breach-triangles'})&&interior.describe(id).visible,id+' exposure');
 if(isT01Art(id)){
  const profile=t01RuinProfile(r),first={x:profile.minX,z:profile.minZ};
  for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
   const x=profile.minX+(profile.maxX-profile.minX)*i/8,z=profile.minZ+(profile.maxZ-profile.minZ)*j/8;
   let last=r.height;for(const d of [0,.05,.20,.50,.80,.95,1]){const y=t01RuinHeight(r.height,x,z,r.height,d,profile,first);check(y<=last+1e-8&&y>=0,id+' monotonic silhouette');last=y;}
  }
  let prev=[];for(const d of [.05,.2,.5,.8,.95,1]){rubble.set(r,d===1,d);const current=JSON.parse(rubble.describe(id).signature);check(current.length>=prev.length&&JSON.stringify(current.slice(0,prev.length))===JSON.stringify(prev),id+' persistent debris prefix');prev=current;}
  check(t01RuinCeiling(r.height,.95)>0,id+' retained lower room');
 }
 rubble.set(r,true);report.push({id,type:l.type,levels:l.levels,parts:l.components.length,rubble:p.length,zones:zones.length,maxY:rubble.describe(id).maxY});
}
check(rubble.stats().owners===24&&rubble.stats().pieces<=T01_RUBBLE_CAP&&rubble.stats().drawObjects<=3,'all owner rubble cap');
check(interior.stats().eligible===24&&interior.stats().active<=T01_INTERIOR_CAP&&interior.stats().drawObjects===1,'shared interior cap');
const before=rubble.describe(T01_IDS[1]),first=rows.find(r=>r.id===T01_IDS[0]);rubble.set(first,false);check(rubble.describe(first.id).count===0&&JSON.stringify(before)===JSON.stringify(rubble.describe(T01_IDS[1])),'isolated repair');
interior.setCeiling(first.id,first.height);interior.applyOwnerSnapshot({id:first.id,damage:0,proxy:'intact-prism'});check(!interior.describe(first.id).visible&&interior.describe(T01_IDS[1]).visible,'room repair isolated');
rubble.clear();check(rubble.stats().pieces===0,'reset');
check(JSON.stringify(rows)===original,'source immutable');
console.log('T01_NATIVE '+JSON.stringify({checks,report,roads:roads.length,rubbleCap:T01_RUBBLE_CAP,interiorCap:T01_INTERIOR_CAP}));
