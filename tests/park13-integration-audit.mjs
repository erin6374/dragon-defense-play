import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../vendor/three/build/three.module.js';
import {preparePark13Expansion,createPark13Expansion,clipContextRect,legacyStreetAxisMasks,contextIntersectsExpansion,park13DamageHeight,park13SurfaceY,park13GradeTriangles,PARK13_SURFACE_PROFILE,park13RoadMasks,park13ClipPedestrianTriangle,buildPark13RearCurbPositions,buildPark13PaverPixels,buildPark13PaverUVs,PARK13_PAVER_TILE_METERS} from '../src/rendering/park13-expansion.js';
import {viewerParcels,schoolGameEnvelope,VIEWER_TO_GAME_X,VIEWER_TO_GAME_Z} from '../src/simulation/viewer-parcels.js';
import {buildPark13Breach,createPark13BreachTracer} from '../src/rendering/park13-breach.js';
import {createPark13Fragments} from '../src/rendering/park13-fragments.js';
import {traceMeteorCollision} from '../src/simulation/meteor-collision.js';
import {createStructureImpactRouting} from '../src/simulation/structure-impact-routing.js';
import {intersectionArea,AREA_TOLERANCE} from '../broad-street/park13-integration/park13-polygon-overlap.mjs';
import {selectPark13NativeTargets} from '../qa/park13-native-targets.mjs';
import {renderPark13Record} from '../broad-street/park13-integration/park13-background.mjs';
const root=new URL('../broad-street/park13-integration/',import.meta.url);
const read=async name=>JSON.parse(await readFile(new URL(name,root),'utf8'));
const data=preparePark13Expansion(...await Promise.all(['park13-GIS-precise-20261127.json','park13-southern-20261127.json','park13-public-realm-20261127.json','park13-southern-realm-full-20261127.json','park13-diamond-seam-20261127.json','park13-campus-links-20261127.json'].map(read)));
const grid=JSON.parse(await readFile(new URL('../broad-street/mapped-data.json',import.meta.url),'utf8'));
const baseline=viewerParcels(grid.rows);
assert.equal(baseline.length,122);
const school=schoolGameEnvelope(grid.rows);
const schoolRing=[[[[school.minX,school.minZ],[school.maxX,school.minZ],[school.maxX,school.maxZ],[school.minX,school.maxZ],[school.minX,school.minZ]]]];
const expanded=data.records.map(r=>({...r,polys:r.polys.map(poly=>poly.map(ring=>ring.map(([x,z])=>[x+VIEWER_TO_GAME_X,z+VIEWER_TO_GAME_Z])))}));
let checks=0;
for(let i=0;i<expanded.length;i++){
 const a=expanded[i];for(const b of [...baseline,{id:'school',polys:schoolRing},...expanded.slice(0,i)]){
  const area=intersectionArea(a.polys,b.polys);checks++;assert.ok(area<=AREA_TOLERANCE,'Footprint conflict '+a.id+' vs '+b.id+': '+area);
 }
 for(const [x,z] of a.polys.flat(2))assert.ok(data.zones.some(b=>x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ),'Outside replacement coverage '+a.id);
}
// Check every imported road, sidewalk, joint, seam and pedestrian strip
// against the exact active game footprints, not only the Viewer records.
let surfaceChecks=0;const conflicts=[];
for(const {items} of data.surfaces)for(const item of items){
 const polys=item.polys.map(poly=>poly.map(ring=>ring.map(([x,z])=>[x+VIEWER_TO_GAME_X,z+VIEWER_TO_GAME_Z])));
 for(const b of [...baseline,{id:'school',polys:schoolRing},...expanded]){
  const area=intersectionArea(polys,b.polys);surfaceChecks++;
  if(area>AREA_TOLERANCE)conflicts.push({surface:item.id,building:b.id,area});
 }
}
console.log('PARK13_SURFACE_AUDIT '+JSON.stringify({surfaceChecks,conflicts}));
assert.equal(conflicts.length,0,'Imported pavement overlaps active building footprints');
// Paint is illustrative and may not change the pavement/parcel inventory.
// Two source road IDs repeat across manifests; compare matching polygons,
// not merely the first source with that ID.
// Five explicit rear transitions: source end edges are unchanged and
// terminal edges exactly match the legacy 14m road and adjoining walks.
assert.equal(data.rearTies.length,5);
assert.equal(data.surfaceZones.length,data.zones.length+5);
let maxRearOffset=0,rearTieArea=0;
for(const [i,tie] of data.rearTies.entries()){
 const [sx,sz]=tie.sourceCenter,[lx,lz]=tie.legacyCenter;
 assert.equal(sz-lz,12);assert.equal(tie.sourceWidth,7);assert.equal(tie.legacyWidth,14);
 maxRearOffset=Math.max(maxRearOffset,Math.abs(sx-lx));
 const ring=tie.road.polys[0][0];
 assert.deepEqual(ring.slice(0,2),tie.sourceEdge);
 assert.deepEqual(ring.slice(2,4),[[lx+7,lz],[lx-7,lz]]);
 assert.deepEqual(tie.left.polys[0][0].slice(2,4),[[lx-7.5,lz],[lx-8.9,lz]]);
 assert.deepEqual(tie.right.polys[0][0].slice(2,4),[[lx+8.9,lz],[lx+7.5,lz]]);
 const zone=data.surfaceZones[data.zones.length+i];
 for(const item of [tie.road,tie.left,tie.right]){
  rearTieArea+=intersectionArea(item.polys,item.polys);
  for(const [x,z] of item.polys.flat(2)){
   assert.ok(Math.abs(x-lx)<=9,'rear transition stays in legacy building clearance');
   assert.ok(x+VIEWER_TO_GAME_X>=zone.minX-1e-7&&x+VIEWER_TO_GAME_X<=zone.maxX+1e-7);
   assert.ok(z+VIEWER_TO_GAME_Z>=zone.minZ-1e-7&&z+VIEWER_TO_GAME_Z<=zone.maxZ+1e-7);
  }
 }
 const strip=clipContextRect(data.surfaceZones,lx+VIEWER_TO_GAME_X,lz+VIEWER_TO_GAME_Z-5,14,10);
 assert.ok(strip.some(p=>Math.abs(p.w-14)<1e-6&&Math.abs(p.d-10)<1e-6),'legacy road continues at end of taper');
}
assert.ok(maxRearOffset<.7);
console.log('PARK13_REAR_TIES '+JSON.stringify({ties:data.rearTies.length,maxRearOffset,rearTieArea,provisional:true}));
// The old N12th axis lies inside the surveyed replacement, but a 1.31 m
// edge survives ordinary polygon clipping. Remove it without deleting
// either end of the street or the crossing roads outside the mapped block.
const oldAxis=-176,axisCore=data.streetCoreZones,axisMasks=legacyStreetAxisMasks(axisCore,oldAxis);
assert.equal(axisMasks.length,3);
const oldAxisPieces=clipContextRect(data.surfaceZones,0,oldAxis,2600,8.5);
const newAxisPieces=clipContextRect([...data.surfaceZones,...axisMasks],0,oldAxis,2600,8.5);
const areaOf=pieces=>pieces.reduce((sum,p)=>sum+p.w*p.d,0);
assert.ok(areaOf(oldAxisPieces)-areaOf(newAxisPieces)>500);
assert.ok(newAxisPieces.some(p=>p.x<axisCore[0].minX)&&newAxisPieces.some(p=>p.x>axisCore[1].maxX));
for(const piece of newAxisPieces)for(const zone of axisCore)assert.ok(piece.x+piece.w/2<=zone.minX+1e-6||piece.x-piece.w/2>=zone.maxX-1e-6);
assert.deepEqual(legacyStreetAxisMasks(axisCore,-210),[]);
console.log('PARK13_LEGACY_AXIS '+JSON.stringify({axes:axisMasks.length,removedArea:areaOf(oldAxisPieces)-areaOf(newAxisPieces),preservesOutside:true}));
const marks=data.roadMarkings,roadItems=data.surfaces[1].items;
assert.equal(marks.length,224);assert.equal(new Set(marks.map(m=>m.id)).size,marks.length);
// Remove isolated clipping slivers but retain short pieces of longer dashes.
{
 const spans=marks.map(m=>{const [p,q,r,s]=m.polys[0][0];return {m,a:[(p[0]+s[0])/2,(p[1]+s[1])/2],b:[(q[0]+r[0])/2,(q[1]+r[1])/2],len:Math.hypot(q[0]-p[0],q[1]-p[1])};});
 const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 const short=spans.filter(s=>s.len<.75);
 assert.equal(short.length,20);
 for(const s of short)assert.ok(spans.some(t=>t!==s&&s.m.name===t.m.name&&Math.min(distance(s.a,t.b),distance(s.b,t.a))<=.12),'Preserve connected dash fragments only');
 for(const id of ['paint-18909-0-1-5--86','paint-19274-0-1-20--65','paint-19483-0-1-21--44'])assert.ok(!marks.some(m=>m.id===id),'Remove isolated clipping sliver '+id);
}
const junctions=roadItems.filter(j=>new Set(j.names??[]).size>1);
{
let paintChecks=0,paintArea=0,maxOutside=0,maxOverlap=0,maxJunction=0;
for(let i=0;i<marks.length;i++){
 const mark=marks[i],area=intersectionArea(mark.polys,mark.polys),parents=roadItems.filter(r=>r.id===mark.roadId&&r.name===mark.name);
 assert.ok(area>0&&parents.length>0);
 const outside=area-Math.max(...parents.map(r=>intersectionArea(mark.polys,r.polys)));
 maxOutside=Math.max(maxOutside,outside);paintArea+=area;paintChecks++;
 assert.ok(outside<=AREA_TOLERANCE,'Paint outside parent pavement '+mark.id);
 for(const q of marks.slice(0,i)){const v=intersectionArea(mark.polys,q.polys);maxOverlap=Math.max(maxOverlap,v);paintChecks++;assert.ok(v<=AREA_TOLERANCE,'Duplicate paint '+mark.id);}
 for(const j of junctions){const v=intersectionArea(mark.polys,j.polys);maxJunction=Math.max(maxJunction,v);paintChecks++;assert.ok(v<=AREA_TOLERANCE,'Paint in intersection '+mark.id);}
}
console.log('PARK13_PAINT_AUDIT '+JSON.stringify({marks:marks.length,paintChecks,paintArea,maxOutside,maxOverlap,maxJunction}));
}
// Keep the original horizontal area while splitting triangles at grade ties.
// Grade, curb and paint follow a shared continuous piecewise planar profile.
const p=PARK13_SURFACE_PROFILE,near=(a,b,epsilon=1e-9)=>Math.abs(a-b)<=epsilon;
assert.ok(near(park13SurfaceY('road',p.frontZ),.135-.34));
assert.ok(near(park13SurfaceY('walk',p.frontZ),.255-.34));
assert.ok(near(park13SurfaceY('road',p.rearZ),-.44+.12/2));
assert.ok(near(park13SurfaceY('walk',p.rearZ),-.31+.15/2));
const signedArea=t=>((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;
const ties=[p.rearZ,p.frontZ];
let gradeFixtures=0;
for(const triangle of [
 [[0,-210],[8,-90],[19,-150]],
 [[0,-200],[12,-116],[30,-90]],
 [[0,-220],[4,-201],[8,-210]],
 [[0,-130],[12,-130],[4,-150]],
 [[0,-201],[9,-116],[12,-201]],
 [[0,-30],[5,-25],[4,-60]]
]){
 const pieces=park13GradeTriangles(triangle),expected=signedArea(triangle);
 assert.ok(pieces.length>0&&near(pieces.reduce((sum,t)=>sum+signedArea(t),0),expected,1e-8));
 for(const t of pieces){
  assert.ok(signedArea(t)*expected>0,'grade split preserves winding');
  for(const z of ties)assert.ok(!t.some(v=>v[1]<z)||!t.some(v=>v[1]>z),'grade triangle spans a tie');
 }
 gradeFixtures++;
}
for(let z=-220;z<=0;z+=.5){
 const road=park13SurfaceY('road',z),walk=park13SurfaceY('walk',z);
 assert.ok(walk-road>=.12-1e-9&&walk-road<=.145+1e-9);
 assert.ok(road>-.53&&walk>-.53,'pavement clears both base terrain slabs');
 assert.ok(near(park13SurfaceY('paint',z)-road,.012));
 assert.ok(near(walk-park13SurfaceY('path',z),.005));
}
const layer=createPark13Expansion(T,data),s=layer.stats();
const realmMesh=layer.root.getObjectByName('Park13 provisional road widths');
assert.equal(realmMesh.children.length,4);
const curbPositions=buildPark13RearCurbPositions(data.rearTies);
assert.equal(curbPositions.length,270);
// Verify the actual path batch uses one deterministic mipmapped brick tile;
// every UV is world-aligned and the other surface materials are unchanged.
{
 const path=realmMesh.children[2],map=path.material.map,{size,data:pixels}=buildPark13PaverPixels();
 assert.equal(size,128);assert.equal(pixels.length,65536);assert.equal(PARK13_PAVER_TILE_METERS,.8);
 assert.equal(map.image.width,size);assert.equal(map.image.height,size);
 assert.deepEqual(map.image.data,pixels);
 assert.equal(map.colorSpace,T.SRGBColorSpace);assert.equal(map.wrapS,T.RepeatWrapping);assert.equal(map.wrapT,T.RepeatWrapping);
 assert.equal(map.generateMipmaps,true);assert.equal(map.minFilter,T.LinearMipmapLinearFilter);assert.equal(map.magFilter,T.LinearFilter);
 assert.equal(path.material.color.getHex(),0xffffff);
 let joints=0;for(let j=0;j<pixels.length;j+=4){assert.equal(pixels[j+3],255);if(pixels[j]===165&&pixels[j+1]===153&&pixels[j+2]===139)joints++;}
 assert.equal(joints,1504);
 const positions=path.geometry.attributes.position,uv=path.geometry.attributes.uv;
 assert.equal(uv.count,positions.count);assert.deepEqual(uv.array,buildPark13PaverUVs(positions.array));
 for(let j=0;j<uv.count;j++){assert.ok(near(uv.getX(j),positions.getX(j)/.8,1e-4));assert.ok(near(uv.getY(j),positions.getZ(j)/.8,1e-4));}
 for(const i of [0,1,3])assert.equal(realmMesh.children[i].material.map,null);
 console.log('PARK13_CAMPUS_PAVERS '+JSON.stringify({tile:size,bytes:pixels.length,joints,uvVertices:uv.count,draws:realmMesh.children.length,approximate:true}));
}
let gradeVertices=0;
for(const [i,kind] of ['walk','road','path','paint'].entries()){
 const position=realmMesh.children[i].geometry.attributes.position;
 assert.equal(position.count%3,0);
 const topCount=position.count-(kind==='walk'?curbPositions.length/3:0);
 if(kind==='walk'){
  for(let j=0;j<curbPositions.length;j++)assert.equal(position.array[topCount*3+j],Math.fround(curbPositions[j]),'Actual curb vertex matches exact source edge');
 }
 for(let j=0;j<topCount;j+=3){
  const zs=[0,1,2].map(k=>position.getZ(j+k));
  for(const z of ties)assert.ok(!zs.some(v=>v<z-1e-5)||!zs.some(v=>v>z+1e-5),'rendered pavement triangle spans a grade tie');
  for(let k=0;k<3;k++){
   assert.ok(near(position.getY(j+k),park13SurfaceY(kind,zs[k]),1e-6),'actual geometry follows grade '+kind);
   gradeVertices++;
  }
 }
}
console.log('PARK13_GRADE_AUDIT '+JSON.stringify({gradeFixtures,gradeVertices,frontRoad:park13SurfaceY('road',p.frontZ),rearRoad:park13SurfaceY('road',p.rearZ),surfaceDraws:realmMesh.children.length,provisional:true}));
// Road-priority rendering: subtract overlapping triangles, including
// reversed orientation and overlapping road masks. Verify the actual Float32
// road/walk/path buffers, not just the original manifest footprints.
{
 const polygon=t=>[[[...t,t[0]]]];
 const subject=[[0,0],[10,0],[0,10]],road=[[2,-2],[12,2],[2,12]],second=[[0,2],[6,2],[0,8]];
 const masks=park13RoadMasks([road,second]);
 for(const input of [subject,subject.slice().reverse()]){
  const clipped=park13ClipPedestrianTriangle(input,masks);
  assert.ok(clipped.length>0);
  const expected=Math.abs(signedArea(input))-intersectionArea(polygon(input),[...polygon(road),...polygon(second)]);
  assert.ok(near(clipped.reduce((sum,t)=>sum+Math.abs(signedArea(t)),0),expected,1e-8));
  for(const tri of clipped){
   assert.ok(signedArea(tri)*signedArea(input)>0);
   for(const cut of [road,second])assert.ok(intersectionArea(polygon(tri),polygon(cut))<=AREA_TOLERANCE);
  }
 }
 assert.deepEqual(park13ClipPedestrianTriangle(subject,park13RoadMasks([[[20,20],[30,20],[20,30]]])),[subject]);
 assert.deepEqual(park13ClipPedestrianTriangle(subject,park13RoadMasks([[[-1,-1],[20,-1],[-1,20]]])),[]);
 const triangles=mesh=>{
  const a=mesh.geometry.attributes.position,out=[];
  for(let i=0;i<a.count;i+=3){
   const t=[0,1,2].map(k=>[a.getX(i+k),a.getZ(i+k)]);
   if(Math.abs(signedArea(t))<=1e-10)continue;
   const x=t.map(v=>v[0]),z=t.map(v=>v[1]);
   out.push({poly:polygon(t),bounds:[Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)]});
  }
  return out;
 };
 const roads=triangles(realmMesh.children[1]),pedestrians=[...triangles(realmMesh.children[0]),...triangles(realmMesh.children[2])];
 let overlapChecks=0,maxRenderedOverlap=0;
 for(const a of pedestrians)for(const b of roads){
  const [x,z,X,Z]=a.bounds,[u,v,U,V]=b.bounds;
  if(x>=U||u>=X||z>=V||v>=Z)continue;
  const area=intersectionArea(a.poly,b.poly);overlapChecks++;maxRenderedOverlap=Math.max(maxRenderedOverlap,area);
  // Shared edges round independently to Float32 at large local coordinates.
  // Allow only sub-millimetre-edge numerical slivers, not visible road coverage.
  assert.ok(area<=.002,'Raised pedestrian mesh covers asphalt: '+area);
 }
 const priority=realmMesh.userData.roadPriority;
 assert.ok(priority.affected>0&&priority.removedArea>0,'Road overlap must actually be removed');
 console.log('PARK13_ROAD_PRIORITY_AUDIT '+JSON.stringify({...priority,overlapChecks,maxRenderedOverlap}));
}
const nativeTargets=selectPark13NativeTargets(data.records.slice(0,163),data.records.slice(163));
assert.equal(nativeTargets.length,12);assert.equal(new Set(nativeTargets.map(t=>t.id)).size,12);
assert.ok(nativeTargets.some(t=>t.id==='park13-1003184'));assert.ok(nativeTargets.some(t=>t.id==='park13-1007541'));
for(const target of nativeTargets)assert.equal(layer.targetAt(target.x,target.z)?.id,target.id,'Native schedule target ownership '+target.id);
console.log('PARK13_NATIVE_TARGETS '+JSON.stringify({targets:nativeTargets.length,southern:2,ownership:true,range:[nativeTargets[0].x,nativeTargets.at(-1).x]}));

// Source-backed Charles granite relief is attached to exact straight GIS
// edges. The material rhythm is illustrative; do not assume glazing on
// unverified sides or count the coarse ribs as measured individual stones.
{
 const record=data.records.find(r=>r.id==='park13-1007541'),h=record.height,ring=record.polys[0][0],ribs=[];
 renderPark13Record(record,{block(){},box(...a){if(a[6]===0x62666a&&Math.abs(a[1]-h*.445)<1e-8&&Math.abs(a[4]-h*.79)<1e-8)ribs.push(a);}});
 assert.equal(ribs.length,355);
 const winding=ring.slice(1).reduce((sum,p,i)=>sum+ring[i][0]*p[1]-p[0]*ring[i][1],0)>=0?1:-1;
 for(const [x,y,z,w,hh,d,c,angle] of ribs){
  assert.ok(y-hh/2>=0&&y+hh/2<=h);
  let attached=false;
  for(let i=1;i<ring.length;i++){
   const [a,b]=ring[i-1],[u,v]=ring[i],len=Math.hypot(u-a,v-b);
   if(len<4)continue;
   const tx=(u-a)/len,tz=(v-b)/len,nx=winding*tz,nz=-winding*tx;
   const t=(x-a)*tx+(z-b)*tz,offset=(x-a)*nx+(z-b)*nz;
   if(Math.abs(offset-.012)<1e-7&&Math.abs(Math.sin(angle)-nx)<1e-7&&Math.abs(Math.cos(angle)-nz)<1e-7&&t-w/2>=.39&&t+w/2<=len-.39&&d/2>offset){attached=true;break;}
  }
  assert.ok(attached,'Granite relief must overlap its own exact wall');
 }
 assert.equal(new Set(ribs.map(a=>a.map(v=>v.toFixed(7)).join(','))).size,ribs.length);
 console.log('PARK13_CHARLES_CLADDING '+JSON.stringify({ribs:ribs.length,attached:ribs.length,additionalTriangles:ribs.length*12}));
}
// Documented 2014 Annenberg news ticker: 40 ft x 2 ft, metric.
{
 const record=data.records.find(r=>r.id==='park13-1003184'),panels=[];
 renderPark13Record(record,{block(){},box(...a){if(a[6]===0x20262a)panels.push(a);}});
 assert.equal(panels.length,1,'One documented Annenberg news ticker');
 const [x,y,z,w,hh,d]=panels[0];
 assert.ok(Math.abs(w-12.192)<1e-9&&Math.abs(hh-.6096)<1e-9,'Documented ticker dimensions');
 assert.ok(y-hh/2>=0&&y+hh/2<=record.height&&d/2>.28,'Ticker envelope and wall overlap');
 console.log('PARK13_ANNENBERG_TICKER '+JSON.stringify({width:w,height:hh,depth:d}));
}
// Norris-facing Tomlinson treatment is attached to the three GIS walls.
{
 const record=data.records.find(r=>r.id==='park13-1003184'),h=record.height,ring=record.polys[0][0],panels=[];
 renderPark13Record(record,{block(){},box(...a){if(a[6]===0x895b48&&Math.sin(a[7])>.98&&Math.abs(a[4]-h*.70)<1e-8)panels.push(a);}});
 assert.equal(panels.length,3);
 const bounds=[[144.13718599654288,-163.01982968757784,144.12881123133096,-155.63461794360808],[145.25475706458334,-155.6334984436685,145.24377585859915,-146.01969761040402],[143.99330140348917,-146.02090499255888,143.98474002666939,-138.46288686901843]];
 const used=new Set();
 for(const [x,y,z,w,hh,d,c,a] of panels){
  assert.ok(y-hh/2>=0&&y+hh/2<=h&&d/2>.012);
  const i=bounds.findIndex(([x1,z1,x2,z2])=>{
   const len=Math.hypot(x2-x1,z2-z1),tx=(x2-x1)/len,tz=(z2-z1)/len,nx=tz,nz=-tx;
   return Math.abs(w-(len-.20))<1e-8&&Math.abs(x-(x1+x2)/2-nx*.012)<1e-8&&Math.abs(z-(z1+z2)/2-nz*.012)<1e-8&&Math.abs(Math.sin(a)-nx)<1e-8&&Math.abs(Math.cos(a)-nz)<1e-8;
  });
  assert.ok(i>=0&&!used.has(i),'One cladding panel per verified frontage span');used.add(i);
  const [x1,z1,x2,z2]=bounds[i],len=Math.hypot(x2-x1,z2-z1),tx=(x2-x1)/len,tz=(z2-z1)/len;
  const from=ring.findIndex(([px,pz])=>Math.hypot(px-x1,pz-z1)<1e-8),to=ring.findIndex(([px,pz])=>Math.hypot(px-x2,pz-z2)<1e-8);
  assert.ok(from>=0&&to>from,'Exact consecutive frontage endpoints');
  const points=ring.slice(from,to+1);
  assert.ok(points.every(([px,pz])=>Math.abs((px-x1)*tz-(pz-z1)*tx)<.001),'Merged wall chord matches contiguous source vertices');
 }
 console.log('PARK13_TOMLINSON_FRONTAGE '+JSON.stringify({panels:panels.length,additionalTriangles:panels.length*12}));
}
assert.equal(s.buildings,165);assert.equal(s.components,3251);assert.equal(s.triangles,48556);assert.equal(s.architectureDrawObjects,80);assert.equal(s.damageable,false);
const roofEvidence=layer.inventory.filter(r=>r.aerialRoofCaps);
assert.equal(roofEvidence.length,7);assert.equal(roofEvidence.reduce((n,r)=>n+r.aerialRoofCaps,0),7);
assert.ok(roofEvidence.every(r=>r.roofEvidence.includes('034639')));
console.log('PARK13_AERIAL_ROOF_TONES '+JSON.stringify({records:roofEvidence.map(r=>r.id),caps:7,architectureDrawObjects:s.architectureDrawObjects,triangles:s.triangles}));
assert.equal(s.surfaceDrawObjects,4);assert.equal(s.markingDrawObjects,1);assert.equal(s.roadMarkings,marks.length);assert.deepEqual(s.realmCounts,{roads:343,sidewalks:686,pedestrianPaths:51,campusSurfaces:78});assert.ok(!data.records.some(r=>r.bin==='1048635'));
const box=new T.Box3().setFromObject(layer.root);assert.ok([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));
// Exact geometry round trip and isolation: damage only the chosen parcel.
const meshes=layer.root.children[0].children;
const arrays=()=>meshes.map(m=>Array.from(m.isInstancedMesh?m.instanceMatrix.array:m.geometry.attributes.position.array));
const original=arrays(),id=data.records[0].id,other=data.records[1].id;
const normals=()=>meshes.filter(m=>!m.isInstancedMesh).map(m=>Array.from(m.geometry.attributes.normal.array));
const originalNormals=normals();
const site={x:0,y:12,z:0,radius:5,budget:.15};
assert.equal(park13DamageHeight(3,0,0,12,.15,[site]),3);
assert.ok(park13DamageHeight(12,0,0,12,.15,[site])<park13DamageHeight(12,8,0,12,.15,[site]));
assert.equal(park13DamageHeight(12,8,0,12,.15,[site]),12*(1-.75*.15));
assert.equal(park13DamageHeight(12,0,0,12,0,[site]),12);
assert.equal(layer.setDamage('unknown',.5),false);assert.equal(layer.setDamage(id,NaN),false);
assert.equal(layer.setDamage(id,.15),true);assert.equal(layer.damageOf(id),.15);assert.equal(layer.damageOf(other),0);
const partial=arrays();assert.ok(partial.some((a,i)=>a.some((v,j)=>v!==original[i][j])));
assert.equal(layer.setDamage(id,1),true);assert.equal(layer.stats().damaged,1);
const collapsed=arrays();assert.ok(collapsed.some((a,i)=>a.some((v,j)=>v!==partial[i][j])));
layer.restore();assert.equal(layer.stats().damaged,0);assert.deepEqual(arrays(),original);
assert.equal(layer.stats().architectureDrawObjects,80);
assert.equal(layer.targetAt(NaN,0),null);assert.equal(layer.targetAt(1e6,1e6),null);
let found=null;for(const r of expanded){const ring=r.polys[0][0];const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);for(let i=1;i<10&&!found;i++)for(let j=1;j<10&&!found;j++){const x=Math.min(...xs)+(Math.max(...xs)-Math.min(...xs))*i/10,z=Math.min(...zs)+(Math.max(...zs)-Math.min(...zs))*j/10;const hit=layer.targetAt(x,z);if(hit?.id===r.id)found=hit;}if(found)break;}
assert.ok(found);assert.equal(layer.strikeTarget(found.id,1,{x:found.x,y:found.y,z:found.z}),true);assert.equal(layer.stats().impactSites,1);assert.ok(normals().flat().every(Number.isFinite));assert.equal(layer.damageOf(found.id),.15);assert.equal(layer.targetAt(found.x,found.z).y,found.y);assert.ok(layer.collisionParcels.find(owner=>owner.id===found.id).traceBreach);assert.equal(layer.strikeTarget(found.id,-1),false);layer.restore();assert.deepEqual(arrays(),original);
// Exercise every imported parcel, not merely the first record. Interior samples
// must resolve to their own polygon and damage must leave every other owner intact.
let testedTargets=0;
const intake=createStructureImpactRouting({expansion:layer});
for(const r of expanded){
 let hit=null;
 for(const poly of r.polys){
  const ring=poly[0],xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
  for(let i=1;i<20&&!hit;i++)for(let j=1;j<20&&!hit;j++){
   const x=Math.min(...xs)+(Math.max(...xs)-Math.min(...xs))*i/20,z=Math.min(...zs)+(Math.max(...zs)-Math.min(...zs))*j/20;
   const candidate=layer.targetAt(x,z);if(candidate?.id===r.id)hit=candidate;
  }
  if(hit)break;
 }
 assert.ok(hit,'No interior target for '+r.id);
 const sweep=traceMeteorCollision({x:hit.x,y:hit.y+40,z:hit.z},{x:hit.x,y:0,z:hit.z},baseline,null,false,layer.collisionParcels);
 assert.equal(sweep.kind,'expansion');assert.equal(sweep.building.id,r.id);assert.ok(Math.abs(sweep.point.y-hit.y)<1e-6);
 assert.equal(layer.collisionOwner(r.id),sweep.building);
 assert.equal(intake.strike(sweep.building,sweep.point,{strength:1,budget:Infinity}),false);
 assert.ok(intake.strike(sweep.building,null,{strength:1,budget:.15}));assert.equal(layer.damageOf(r.id),.15);
 assert.equal(layer.stats().damaged,1);
 for(const other of expanded)if(other.id!==r.id)assert.equal(layer.damageOf(other.id),0);
 assert.ok(layer.targetAt(hit.x,hit.z).y<hit.y);
 const reduced=traceMeteorCollision({x:hit.x,y:hit.y+40,z:hit.z},{x:hit.x,y:0,z:hit.z},baseline,null,false,layer.collisionParcels);
 assert.equal(reduced.kind,'expansion');assert.equal(reduced.building.id,r.id);
 assert.ok(Math.abs(reduced.point.y-layer.targetAt(hit.x,hit.z).y)<1e-6);
 assert.equal(layer.setDamage(r.id,1),true);
 assert.equal(layer.targetAt(hit.x,hit.z),null);
 const collapsedHit=traceMeteorCollision({x:hit.x,y:hit.y+40,z:hit.z},{x:hit.x,y:0,z:hit.z},baseline,null,false,layer.collisionParcels);
 assert.equal(collapsedHit.kind,'ground','Collapsed parcel must no longer block a meteor: '+r.id);
 assert.equal(layer.strikeTarget(r.id,1),false);
 layer.restore();assert.equal(layer.damageOf(r.id),0);
 const repaired=traceMeteorCollision({x:hit.x,y:hit.y+40,z:hit.z},{x:hit.x,y:0,z:hit.z},baseline,null,false,layer.collisionParcels);
 assert.equal(repaired.building.id,r.id);assert.ok(Math.abs(repaired.point.y-hit.y)<1e-6);testedTargets++;
}
assert.equal(testedTargets,165);assert.deepEqual(arrays(),original);assert.deepEqual(normals(),originalNormals);assert.equal(layer.stats().impactSites,0);
console.log('PARK13_ALL_TARGETS '+JSON.stringify({testedTargets,restored:true}));
// Synthetic courtyard and adjacent parcel exercise horizontal edge entry,
// ordering independent of inventory order, and transparent footprint holes.
const ring=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1],[x0,z0]];
const courtyard={id:'courtyard',x:5,z:5,w:10,d:10,h:12,damage:0,polys:[[ring(0,0,10,10),ring(3,3,7,7)]]};
const adjacent={id:'adjacent',x:15,z:5,w:10,d:10,h:12,damage:0,polys:[[ring(10,0,20,10)]]};
const trace=(start,end,parcels=[adjacent,courtyard])=>traceMeteorCollision(start,end,[],null,false,parcels);
const side=trace({x:-5,y:10,z:5},{x:18,y:2,z:5});
assert.equal(side.kind,'expansion');assert.equal(side.building.id,'courtyard');assert.ok(Math.abs(side.point.x)<1e-4);
const throughHole=trace({x:5,y:25,z:5},{x:5,y:0,z:5});
assert.equal(throughHole.kind,'ground');
const innerWall=trace({x:5,y:10,z:5},{x:9,y:2,z:5});
assert.equal(innerWall.building.id,'courtyard');assert.ok(Math.abs(innerWall.point.x-7)<1e-4);
const reverse=trace({x:25,y:10,z:5},{x:-5,y:2,z:5},[courtyard,adjacent]);
assert.equal(reverse.building.id,'adjacent');assert.ok(Math.abs(reverse.point.x-20)<1e-4);
courtyard.damage=1;
const bypass=trace({x:-5,y:10,z:5},{x:18,y:2,z:5});
assert.equal(bypass.building.id,'adjacent');assert.ok(Math.abs(bypass.point.x-10)<1e-4);
console.log('PARK13_COLLISION_EDGE_CASES '+JSON.stringify({sideEntry:true,courtyardOpening:true,innerWall:true,nearestOwner:true,collapsedBypass:true,allParcelHeightRepair:testedTargets}));

// Independent residential shell fixture: hit roof center and side wall,
// verify actual triangle removal and exposed floors, then exact restoration.
const fixtureRecord=(id,x)=>({id,replaceable:true,provisionalOnly:false,address:id,height:10,polys:[[ring(x,0,x+5,12)]]});
const fixture=createPark13Expansion(T,{records:[fixtureRecord('park13-fixture-a',0),fixtureRecord('park13-fixture-b',8)],surfaces:[],held:[],source:'fixture',realmCounts:{}});
const ax=VIEWER_TO_GAME_X+2.5,az=VIEWER_TO_GAME_Z+6;
const snapFixture=()=>fixture.root.children[0].children.map(m=>Array.from(m.isInstancedMesh?m.instanceMatrix.array:m.geometry.attributes.position.array));
const pristine=snapFixture(),initialDraws=fixture.stats().architectureDrawObjects;
assert.equal(fixture.stats().breachDrawObjects,0);
assert.ok(fixture.strikeTarget('park13-fixture-a',1,{x:ax,y:10,z:az}));
const breach=fixture.stats();
assert.ok(breach.fragments.active>0);assert.equal(breach.fragments.drawObjects,1);
assert.equal(breach.fragments.capacity,256);
assert.equal(breach.breached,1);assert.equal(breach.breachDrawObjects,1);
assert.ok(breach.removedTriangles>0);assert.ok(breach.interiorTriangles>0);assert.ok(breach.breachTriangles>0);
assert.equal(breach.architectureDrawObjects,initialDraws);assert.equal(fixture.damageOf('park13-fixture-b'),0);
const shell=fixture.root.children.find(m=>m.name==='Park13 exposed structure');
assert.ok(shell.visible);assert.ok(shell.geometry.attributes.position.array.every(Number.isFinite));
fixture.root.updateMatrixWorld(true);
const ray=new T.Raycaster(new T.Vector3(ax,20,az),new T.Vector3(0,-1,0));
const openHits=ray.intersectObject(shell,false);
assert.ok(openHits.length>0,'Expected interior floor under roof breach');
assert.ok(openHits[0].point.y<fixture.targetAt(ax,az).y-.4,'Roof opening should expose a lower deck');
const startOpen={x:ax,y:20,z:az},endOpen={x:ax,y:0,z:az};
const throughRoof=traceMeteorCollision(startOpen,endOpen,[],null,false,fixture.collisionParcels);
assert.equal(throughRoof.kind,'expansion');assert.equal(throughRoof.building.id,'park13-fixture-a');
assert.ok(Math.abs(throughRoof.point.y-openHits[0].point.y)<1e-4,'Collision must agree with rendered breach surface');
assert.ok(fixture.strikeTarget('park13-fixture-b',1,{x:VIEWER_TO_GAME_X+8,y:5,z:az}));
assert.equal(fixture.stats().breached,2);assert.equal(fixture.stats().breachDrawObjects,1);
const rebuildsBeforeRepair=fixture.stats().breachRebuilds;
fixture.restore();assert.equal(fixture.stats().breachRebuilds,rebuildsBeforeRepair+1);
assert.equal(fixture.stats().fragments.active,0);assert.equal(fixture.stats().fragments.drawObjects,0);
assert.equal(fixture.stats().breached,0);assert.equal(fixture.stats().breachDrawObjects,0);
assert.deepEqual(snapFixture(),pristine);
assert.ok(fixture.collisionParcels.every(b=>!b.traceBreach));
const repairedRoof=traceMeteorCollision(startOpen,endOpen,[],null,false,fixture.collisionParcels);
assert.equal(repairedRoof.building.id,'park13-fixture-a');assert.equal(repairedRoof.point.y,10);
// Same-frame impact publication: collision changes immediately, even
// before the shared render mesh is flushed at the outer transaction.
const beforeBatch=fixture.stats().breachRebuilds;
fixture.batchDamage(()=>{
 assert.ok(fixture.strikeTarget('park13-fixture-a',1,{x:ax,y:10,z:az}));
 assert.equal(fixture.stats().breachRebuilds,beforeBatch);
 assert.ok(fixture.collisionParcels[0].traceBreach);
 const next=traceMeteorCollision(startOpen,endOpen,[],null,false,fixture.collisionParcels);
 assert.ok(next.point.y<9);
 fixture.batchDamage(()=>{
  assert.ok(fixture.strikeTarget('park13-fixture-b',1,{x:VIEWER_TO_GAME_X+8,y:5,z:az}));
 });
 assert.equal(fixture.stats().breachRebuilds,beforeBatch);
});
assert.equal(fixture.stats().breachRebuilds,beforeBatch+1);
assert.equal(fixture.stats().breached,2);
fixture.restore();assert.deepEqual(snapFixture(),pristine);
const beforeError=fixture.stats().breachRebuilds;
let caught=false;
try{fixture.batchDamage(()=>{fixture.strikeTarget('park13-fixture-a',1,{x:ax,y:10,z:az});throw Error('fixture');});}catch(e){caught=e.message==='fixture';}
assert.ok(caught);assert.equal(fixture.stats().breachRebuilds,beforeError+1);
fixture.restore();assert.deepEqual(snapFixture(),pristine);
// Buffer capacity is retained after repair, and only a newly changed
// parcel contributes normal work. The active drawRange ignores stale data.
assert.equal(shell.geometry.drawRange.count,0);
const allocationStart=fixture.stats().breachAllocations;
const geometryStart=shell.geometry;
assert.ok(fixture.strikeTarget('park13-fixture-a',1,{x:ax,y:10,z:az}));
assert.equal(fixture.stats().breachAllocations,allocationStart);
assert.equal(shell.geometry,geometryStart);
const firstNormalTotal=fixture.stats().breachNormalTriangles;
const firstTriangleCount=fixture.stats().breachTriangles;
assert.ok(fixture.strikeTarget('park13-fixture-b',1,{x:VIEWER_TO_GAME_X+8,y:5,z:az}));
const two=fixture.stats();
assert.equal(two.breachNormalTriangles-firstNormalTotal,two.breachTriangles-firstTriangleCount);
assert.equal(shell.geometry.drawRange.count,two.breachTriangles*3);
assert.ok(two.breachCapacityVertices>=shell.geometry.drawRange.count);
const activeNormals=shell.geometry.attributes.normal.array.subarray(0,shell.geometry.drawRange.count*3);
assert.ok(activeNormals.every(Number.isFinite));
fixture.restore();
assert.equal(shell.geometry.drawRange.count,0);
assert.equal(fixture.stats().breachAllocations,allocationStart);
assert.deepEqual(snapFixture(),pristine);
console.log('PARK13_BREACH_BUFFER '+JSON.stringify({reused:true,activeDrawRange:true,localNormals:true,allocationStart}));
console.log('PARK13_DAMAGE_BATCH '+JSON.stringify({sameFrameRebuilds:1,nested:true,immediateCollision:true,exceptionFlush:true}));
// Two disjoint triangles form a roof with a gap; a lower deck catches
// the through-gap trajectory. Offset tests catch world/local confusion.
const triangle=(x,y,z)=>[x,y,z,x+2,y,z,x,y,z+2];
const tracer=createPark13BreachTracer([...triangle(0,8,0),...triangle(4,8,0),...triangle(2,3,0)],100,-50);
const segment=(x,z)=>[{x:x+100,y:10,z:z-50},{x:x+100,y:0,z:z-50}];
assert.ok(Math.abs(tracer(...segment(.5,.5))-.2)<1e-7);
assert.ok(Math.abs(tracer(...segment(2.5,.5))-.7)<1e-7);
assert.equal(tracer(...segment(3.9,1.9)),null);
assert.equal(tracer(...segment(2.5,.5),.5),null);
assert.equal(tracer(...segment(100,100)),null);
console.log('PARK13_BREACH_FIXTURE '+JSON.stringify({roofOpening:true,sideOpening:true,interiorDecks:true,sharedDamageDraw:true,restored:true}));

// Isolated pool test uses real Three.js matrices and a small capacity to
// force recycling. Validate visible motion, bounded memory and cleanup.
const pool=createPark13Fragments(T,32);
assert.equal(pool.spawn(NaN,4,0,.15),0);
assert.equal(pool.spawn(0,8,0,.15),17);
assert.equal(pool.stats().active,17);
const firstMatrix=new T.Matrix4();pool.mesh.getMatrixAt(0,firstMatrix);
pool.update(.05);
const movedMatrix=new T.Matrix4();pool.mesh.getMatrixAt(0,movedMatrix);
assert.notDeepEqual(movedMatrix.elements,firstMatrix.elements);
for(let i=0;i<20;i++)pool.spawn(i,12,0,.15);
assert.equal(pool.stats().active,32);assert.ok(pool.stats().evicted>0);
assert.equal(pool.mesh.count,32);assert.equal(pool.stats().drawObjects,1);
for(let i=0;i<120;i++)pool.update(.05);
assert.equal(pool.stats().active,0);assert.equal(pool.mesh.visible,false);
pool.spawn(0,2,0,.05);pool.clear();
assert.equal(pool.mesh.count,0);assert.equal(pool.mesh.visible,false);assert.equal(pool.stats().spawned,0);
console.log('PARK13_FRAGMENT_POOL '+JSON.stringify({bounded:32,motion:true,expired:true,repairCleared:true}));
const zone=[{minX:-10,maxX:10,minZ:-5,maxZ:5}],parts=clipContextRect(zone,0,0,100,20);
assert.equal(parts.reduce((sum,p)=>sum+p.w*p.d,0),1800);assert.ok(parts.every(p=>!contextIntersectsExpansion(zone,p.x,p.z,p.w,p.d)));
assert.equal(clipContextRect(zone,0,0,3,3).length,0);assert.equal(clipContextRect(zone,30,30,4,4).length,1);
// Real-zone legacy street seam audit. Independent sweep-line union area
// accounts for overlapping replacement rectangles without double counting.
const rect=p=>({minX:p.x-p.w/2,maxX:p.x+p.w/2,minZ:p.z-p.d/2,maxZ:p.z+p.d/2});
const overlapArea=(a,b)=>Math.max(0,Math.min(a.maxX,b.maxX)-Math.max(a.minX,b.minX))*Math.max(0,Math.min(a.maxZ,b.maxZ)-Math.max(a.minZ,b.minZ));
function removedArea(r,zones){
 const clipped=zones.map(q=>({minX:Math.max(q.minX,r.minX),maxX:Math.min(q.maxX,r.maxX),minZ:Math.max(q.minZ,r.minZ),maxZ:Math.min(q.maxZ,r.maxZ)})).filter(q=>q.minX<q.maxX&&q.minZ<q.maxZ);
 const edges=[...new Set(clipped.flatMap(q=>[q.minX,q.maxX]))].sort((a,b)=>a-b);let area=0;
 for(let i=1;i<edges.length;i++){
  const x=(edges[i-1]+edges[i])/2,intervals=clipped.filter(q=>q.minX<x&&x<q.maxX).map(q=>[q.minZ,q.maxZ]).sort((a,b)=>a[0]-b[0]);
  let width=0,lo=0,hi=0;
  if(intervals.length){[lo,hi]=intervals[0];for(const [a,b] of intervals.slice(1)){if(a>hi){width+=hi-lo;lo=a;hi=b;}else hi=Math.max(hi,b);}width+=hi-lo;}
  area+=(edges[i]-edges[i-1])*width;
 }
 return area;
}
const probes=[];
for(const q of data.zones){
 const x=(q.minX+q.maxX)/2,z=(q.minZ+q.maxZ)/2,w=q.maxX-q.minX,d=q.maxZ-q.minZ;
 probes.push({x,z,w:w+20,d:7},{x,z,w:7,d:d+20},{x:q.minX,z,w:12,d:12},{x:q.maxX,z,w:12,d:12});
}
const minX=Math.min(...data.zones.map(q=>q.minX)),maxX=Math.max(...data.zones.map(q=>q.maxX));
const minZ=Math.min(...data.zones.map(q=>q.minZ)),maxZ=Math.max(...data.zones.map(q=>q.maxZ));
for(let i=0;i<=20;i++){
 probes.push({x:(minX+maxX)/2,z:minZ+(maxZ-minZ)*i/20,w:maxX-minX+80,d:9});
 probes.push({x:minX+(maxX-minX)*i/20,z:(minZ+maxZ)/2,w:9,d:maxZ-minZ+80});
}
let seamPieces=0,maxAreaError=0,maxOverlap=0;
for(const p of probes){
 const original=rect(p),pieces=clipContextRect(data.zones,p.x,p.z,p.w,p.d);seamPieces+=pieces.length;
 const expected=p.w*p.d-removedArea(original,data.zones),actual=pieces.reduce((sum,q)=>sum+q.w*q.d,0),error=Math.abs(actual-expected);
 maxAreaError=Math.max(maxAreaError,error);assert.ok(error<1e-5,'Legacy strip area mismatch '+JSON.stringify(p));
 for(let i=0;i<pieces.length;i++){
  const r=rect(pieces[i]);assert.ok(Math.abs(overlapArea(r,original)-pieces[i].w*pieces[i].d)<1e-5);
  for(const q of data.zones){const a=overlapArea(r,q);maxOverlap=Math.max(maxOverlap,a);assert.ok(a<1e-5);}
  for(let j=0;j<i;j++)assert.ok(overlapArea(r,rect(pieces[j]))<1e-5,'Duplicate retained strip');
 }
}
console.log('PARK13_LEGACY_SEAMS '+JSON.stringify({probes:probes.length,pieces:seamPieces,maxAreaError,maxOverlap}));
console.log('PARK13_SOURCE_AUDIT '+JSON.stringify({checks,baseline:baseline.length,stats:s,bounds:{min:box.min.toArray(),max:box.max.toArray()}}));


// Broad roof cladding that spans an impact must be cut, not merely moved
// or left covering an opening. Preserve the unaffected end and distant box.
const reliefBox=(x,y,z,w,h,d)=>({original:{elements:[w,0,0,0,0,h,0,0,0,0,d,0,x,y,z,1]},color:0x999999});
const spanning=reliefBox(5,10.1,5,8,.2,3),distant=reliefBox(10,10.1,10,1,.2,1);
const reliefOwner={record:{height:10},collision:{w:12,d:12},damage:.15,impacts:[{x:5,y:10,z:5,radius:4,budget:.15}],
 volumes:[{color:0x996633,original:new Float32Array([0,10,0,12,10,0,12,10,12,0,10,0,12,10,12,0,10,12])}],details:[spanning,distant]};
const relief=buildPark13Breach(T,reliefOwner,y=>y);
assert.ok(relief.removed>0&&relief.reliefRemoved>0);
assert.ok(relief.clippedDetails.has(spanning));assert.ok(!relief.clippedDetails.has(distant));
const reliefTrace=createPark13BreachTracer(relief.positions);
const reliefRay=(x,z)=>reliefTrace({x,y:20,z},{x,y:0,z});
assert.equal(reliefRay(5,5),null);assert.ok(Math.abs(reliefRay(1,1)-.5)<1e-7);
assert.ok(reliefRay(8.5,5)<.5);
assert.ok(relief.positions.every(Number.isFinite));assert.equal(relief.positions.length,relief.colors.length);
console.log('PARK13_RELIEF_BREACH '+JSON.stringify({openingClear:true,unaffectedPanelPreserved:true,removed:relief.removed,reliefRemoved:relief.reliefRemoved}));
