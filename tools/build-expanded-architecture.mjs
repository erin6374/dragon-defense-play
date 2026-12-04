import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {registerHooks} from 'node:module';
import {loadPark13Expansion} from '../src/rendering/park13-expansion.js';
import {viewerParcels,schoolGameEnvelope} from '../src/simulation/viewer-parcels.js';
import {roads} from '../broad-street/district.js';
import {EXPANDED_SOURCE,EXPANDED_OFFSET,EXPANDED_GRADE,binAliases,closedRing,rectangle,
  toViewerFootprint,reconcileExpandedBuildings} from '../src/simulation/expanded-architecture-intake.js';

const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const sources={
  data:['broad-street/expanded-neighborhood-data.json','e86e1ce42f8744a7d3c4a92d5dc9c43ddfe930e2bc4f4c132d74c3009d6496c8'],
  placement:['broad-street/expanded-t044-manifest.json','2c04a7d56cfe8369f1ca89e4e33aa4e380f7e64a9ae4c5072b8e72a66c785c34'],
  portability:['broad-street/architecture-portability-manifest.json','5cfa35d9b999dd758b976c356fea63f0a2dffd4032627d1af813843694388d9d'],
};
const pinned=([path,hash])=>{
  const bytes=execFileSync('git',['show',EXPANDED_SOURCE+':'+path],{cwd:fileURLToPath(root),maxBuffer:25*1024*1024});
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,path);
  return JSON.parse(bytes);
};
const [dataset,placement,portability]=Object.values(sources).map(pinned);
const park13=await loadPark13Expansion(async url=>({ok:true,json:async()=>JSON.parse(await readFile(url))}));
const grid=await read('broad-street/mapped-data.json');
const t044=await read('assets/models/t044/placements.json');
const viewers=viewerParcels(grid.rows),mapped=viewers.filter(v=>!v.background);
const school=schoolGameEnvelope(grid.rows);
const rawSchool=grid.rows.find(r=>r.school);
assert.ok(rawSchool?.polys?.length);
assert.equal(dataset.buildings.length,8681);
assert.equal(placement.buildingsGameCoords.length,dataset.buildings.length);
assert.equal(portability.records.length,dataset.buildings.length);
assert.equal(placement.offsetApplied,true);
assert.deepEqual(placement.viewerToGameOffset,[EXPANDED_OFFSET[0],0,EXPANDED_OFFSET[2]]);
assert.deepEqual(portability.coordinateContract.gameSpace.translationFromViewer,EXPANDED_OFFSET);
assert.equal(portability.coordinateContract.gameSpace.baseTerrainY,EXPANDED_GRADE);
const byPlacement=new Map(placement.buildingsGameCoords.map(r=>[r.id,r]));
const byPortability=new Map(portability.records.map(r=>[r.id,r]));
const offsetMismatches=[];
for(const b of dataset.buildings){
  const p=byPlacement.get(b.id),m=byPortability.get(b.id);
  assert.ok(p&&m,'Missing source manifest row '+b.id);
  if(Math.abs(p.gameX-b.cx-EXPANDED_OFFSET[0])>.011||Math.abs(p.gameZ-b.cz-EXPANDED_OFFSET[2])>.011||
     Math.abs(m.gameTransform.x-p.gameX)>.011||Math.abs(m.gameTransform.z-p.gameZ)>.011||
     m.gameTransform.y!==EXPANDED_OFFSET[1])
    offsetMismatches.push({id:b.id,viewer:[b.cx,b.cz],manifestGame:[p.gameX,p.gameZ]});
}
const badCoordinates=new Set(offsetMismatches.map(r=>r.id));
const protection=viewers.map(v=>({id:v.id,kind:v.background?'district-owner':'mapped-owner',
  aliases:binAliases(v),polys:toViewerFootprint(v.polys)}));
protection.push({id:'school:'+school.sourceId,kind:'school',aliases:binAliases(rawSchool),
  polys:[...rawSchool.polys,...toViewerFootprint(rectangle(school.minX,school.minZ,school.maxX,school.maxZ))]});
for(const r of park13.records)protection.push({id:r.id,kind:'park13-owner',aliases:binAliases(r),polys:r.polys});
for(const s of park13.surfaces)for(const [i,r] of s.items.entries())
  protection.push({id:'park13-'+s.kind+':'+(r.id??i),kind:'protected-route',polys:r.polys});

for(const r of t044.records){
  const {min,max}=t044.models[r.asset][0].sourceBounds;
  const angle=r.yawDegrees*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),[x,,z]=r.position;
  const coords=[[min[0],min[2]],[max[0],min[2]],[max[0],max[2]],[min[0],max[2]]]
    .map(([a,b])=>[x+a*c+b*s,z-a*s+b*c]);
  protection.push({id:r.id,kind:'t044-prop',polys:[[closedRing(coords)]]});
}
protection.push({id:t044.pavement.id,kind:'t044-apron',polys:[[closedRing(t044.pavement.ring)]]});
for(const [i,[name,[[x,z],[X,Z]]]] of roads.entries()){
  const dx=X-x,dz=Z-z,d=Math.hypot(dx,dz);
  if(!d)continue;
  const width=name==='WATTS'?3:4.5,a=-dz/d*width,b=dx/d*width;
  protection.push({id:'district-road:'+i,kind:'protected-route',
    polys:[[closedRing([[x+a,z+b],[X+a,Z+b],[X-a,Z-b],[x-a,z-b]])]]});
}
registerHooks({resolve(specifier,context,next){
  return next(specifier==='three'?new URL('vendor/three/build/three.module.js',root).href:specifier,context);
}});
const {streetPlan}=await import('../broad-street/broad-street-surface-review35.mjs');
const {GROUND_ZONES}=await import('../broad-street/block-ground-review37.mjs');
const mainStreetKinds=new Set(['asphalt','sidewalk-west','sidewalk-east','corner-ramp',
  'driveway-apron','driveway-crossing','driveway-ramp','junction-approach']);
for(const [i,s] of streetPlan().entries())if(mainStreetKinds.has(s.kind))
  protection.push({id:'review35:'+i,kind:'protected-route',polys:rectangle(s.x0,s.z0,s.x1,s.z1)});
for(const [id,,x,z,X,Z] of GROUND_ZONES)
  protection.push({id:'review37:'+id,kind:'protected-lot-or-route',polys:rectangle(x,z,X,Z)});

// Reproduce the prior PoC's ID-only count before applying the stricter policy.
const legacyAliases=new Set([...mapped.map(v=>v.id),...park13.records.map(v=>v.id.replace(/^park13-/,'').replace(/^li-/,''))]);
const {legacy,excluded,accepted}=reconcileExpandedBuildings(dataset.buildings,protection,legacyAliases);
const surfaceTest=b=>b.p.every(([x,z])=>{
  const X=x+EXPANDED_OFFSET[0],Z=z+EXPANDED_OFFSET[2];
  return Z<=-158?Math.abs(X)<=1400:Math.abs(X)<=1200&&Z>=-136.5&&Z<=98.5;
});
const deferred=[],buildings=[];
for(const b of accepted){
  const reason=badCoordinates.has(b.id)?'source-manifest-center-mismatch':
    !surfaceTest(b)?'outside-confirmed-baseline-terrains':null;
  if(reason){deferred.push({id:b.id,reason});continue;}
  buildings.push(b);
}
const counts={rawMappedRows:grid.rows.length,mappedForeground:mapped.length,districtBackground:viewers.length-mapped.length,
  viewerParcelDefinitions:viewers.length,separateSchoolEnvelope:1,park13Owners:park13.records.length,
  source:dataset.buildings.length,legacyMatch:legacy.length,excluded:excluded.length,deferred:deferred.length,eligible:buildings.length};
assert.equal(counts.viewerParcelDefinitions,122);
assert.equal(counts.legacyMatch,164);
assert.equal(counts.source,counts.excluded+counts.deferred+counts.eligible);
assert.ok(excluded.some(r=>r.id==='li-1002344'&&r.matchedOwners.includes('park13-1002344')));
assert.equal(school.sourceId,'1003073');
assert.ok(buildings.every(r=>!binAliases(r).includes(school.sourceId)));
const audit={source:EXPANDED_SOURCE,sources,counts,visualOffset:EXPANDED_OFFSET,terrainDatum:EXPANDED_GRADE,
  protectedSchool:school.sourceId,legacyMatches:legacy,exclusions:excluded,unresolvedCoordinateDifferences:offsetMismatches,
  deferred};
// Keep evidence and the complete catalog at the pinned source. The browser
// derivative carries only the fields read by the static shell renderer.
const renderBuildings=buildings.map(({id,cx,cz,h,p,c,roofColor,tc,seed,zone,kind,stories,sash})=>
  ({id,cx,cz,h,p,c,roofColor,tc,seed,zone,kind,stories,sash}));
const runtime={schema:1,source:EXPANDED_SOURCE,coordinateSpace:'viewer',offset:EXPANDED_OFFSET,
  grade:EXPANDED_GRADE,counts,buildings:renderBuildings};
const jobs=[['assets/models/expanded-architecture/buildings.json',runtime,true],
  ['handoff/expanded-architecture-exclusions.json',audit,false]];
for(const [path,value,compact] of jobs){
  const url=new URL(path,root),output=JSON.stringify(value,null,compact?0:2)+'\n';
  if(process.argv.includes('--verify')){
    assert.equal((await readFile(url,'utf8')).replace(/\r\n/g,'\n'),output,path);
  }else{
    await mkdir(new URL('.',url),{recursive:true});
    await writeFile(url,output);
  }
}
console.log(JSON.stringify(counts));
