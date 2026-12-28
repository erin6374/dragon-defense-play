// Park-to-13th integration pilot: pinned Viewer geometry, independent of damageable parcels.
import {createPark13Fragments} from './park13-fragments.js';
import {createPark13Rubble} from './park13-rubble.js';
import {createT01Rubble,T01_BAYS,isT01Art,t01RuinProfile,t01RuinHeight,t01RuinCeiling} from './t01-destruction-kit.js';
import {buildPark13Breach,createPark13BreachTracer} from './park13-breach.js';
import {renderPark13Record} from '../../broad-street/park13-integration/park13-background.mjs';
import {touchesParcel,VIEWER_TO_GAME_X,VIEWER_TO_GAME_Z} from '../simulation/viewer-parcels.js';
import {roads as districtRoads} from '../../broad-street/district.js';
import {collapseAtIntegrity} from '../simulation/legacy-building-damage.js';
export const SOURCE_COMMIT='8c101b70d6771ac50a0a9f7dc70af6696ff94f9e';
const FILES=['park13-GIS-precise-20261127.json','park13-southern-20261127.json','park13-public-realm-20261127.json','park13-southern-realm-full-20261127.json','park13-diamond-seam-20261127.json','park13-campus-links-20261127.json'];
export async function loadPark13Expansion(fetcher=fetch){
 const data=await Promise.all(FILES.map(async name=>{
  const r=await fetcher(new URL('../../broad-street/park13-integration/'+name,import.meta.url));
  if(!r.ok)throw Error('Park13 '+name+' HTTP '+r.status);return r.json();
 }));
 return preparePark13Expansion(...data);
}
// Illustrative paint only: use the pinned GIS centerlines and actual road
// polygons. Lane direction/marking surveys are unavailable. Keep narrow
// residential/service lanes and intersections unmarked.
export function buildPark13RoadMarkings(roads,joints){
 const eligible=new Set(['N 13TH ST','W CUMBERLAND ST','W YORK ST','W DAUPHIN ST','W SUSQUEHANNA AVE','DIAMOND ST','W NORRIS ST']);
 const junctions=joints.filter(j=>new Set(j.names??[]).size>1).map(j=>{
  const p=j.polys[0][0].slice(0,-1);
  return {x:p.reduce((s,v)=>s+v[0],0)/p.length,z:p.reduce((s,v)=>s+v[1],0)/p.length};
 });
 const inside=(r,x,z)=>{let yes=false;for(let i=0,j=r.length-1;i<r.length;j=i++){
  const [a,b]=r[i],[c,d]=r[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)yes=!yes;
 }return yes;};
 const markings=[],seen=new Set(),period=8,dash=3,halfWidth=.065;
 for(const road of roads){
  if(!eligible.has(road.name)||road.width<6.5||road.centerline?.length!==2)continue;
  let [a,b]=road.centerline;const axis=Math.abs(b[0]-a[0])>=Math.abs(b[1]-a[1])?0:1;
  if(a[axis]>b[axis])[a,b]=[b,a];
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),span=b[axis]-a[axis];
  if(length<.2||span<.1)continue;
  const ux=dx/length,uz=dz/length,point=t=>[a[0]+dx*t,a[1]+dz*t];
  // Global coordinate phase aligns pieces of a straight road across GIS
  // segment boundaries; do not reset dash spacing at every segment.
  for(let k=Math.floor(a[axis]/period);k<=Math.floor(b[axis]/period);k++){
   const lo=Math.max(a[axis]+.025*span/length,k*period),hi=Math.min(b[axis]-.025*span/length,k*period+dash);
   if(hi-lo<.18*span/length)continue;
   const p=point((lo-a[axis])/span),q=point((hi-a[axis])/span);
   if(junctions.some(j=>{const t=Math.max(0,Math.min(1,((j.x-p[0])*(q[0]-p[0])+(j.z-p[1])*(q[1]-p[1]))/((q[0]-p[0])**2+(q[1]-p[1])**2)));return Math.hypot(j.x-p[0]-t*(q[0]-p[0]),j.z-p[1]-t*(q[1]-p[1]))<5.5;}))continue;
   const ring=[[p[0]-uz*halfWidth,p[1]+ux*halfWidth],[q[0]-uz*halfWidth,q[1]+ux*halfWidth],[q[0]+uz*halfWidth,q[1]-ux*halfWidth],[p[0]+uz*halfWidth,p[1]-ux*halfWidth]];
   if(!road.polys.some(poly=>ring.every(([x,z])=>inside(poly[0],x,z)&&!poly.slice(1).some(h=>inside(h,x,z)))))continue;
   const key=ring.map(v=>v.map(x=>x.toFixed(4)).join(',')).join(';');if(seen.has(key))continue;seen.add(key);
   markings.push({id:'paint-'+road.id+'-'+k,roadId:road.id,name:road.name,polys:[[[...ring,ring[0]]]]});
  }
 }
 // Suppress tiny isolated slivers created by clipping at GIS segment ends.
 // Preserve short pieces that continue the same painted dash across a seam.
 // The thresholds are visual LOD policy, not measured road markings.
 const spans=markings.map(m=>{
  const [p,q,r,s]=m.polys[0][0];
  return {mark:m,a:[(p[0]+s[0])/2,(p[1]+s[1])/2],b:[(q[0]+r[0])/2,(q[1]+r[1])/2],len:Math.hypot(q[0]-p[0],q[1]-p[1])};
 });
 const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 return spans.filter(s=>s.len>=.75||spans.some(t=>t!==s&&s.mark.name===t.mark.name&&Math.min(distance(s.a,t.b),distance(s.b,t.a))<=.12)).map(s=>s.mark);
}
// Provisional vertical transition, not surveyed terrain. The front tie is
// the mapped Review37 road (.135 minus .34) and walk (.255 minus .34).
// The rear tie matches the retained procedural road/walk top elevations.
// Keep original GIS X/Z polygons and a shared piecewise planar grade so
// paint cannot float off or sink into the road when a triangle spans a tie.
export const PARK13_SURFACE_PROFILE=Object.freeze({frontZ:-116,rearZ:-201,frontRoad:-.205,rearRoad:-.38,frontWalk:-.085,rearWalk:-.235,paintLift:.012,pathInset:.005});
export function park13SurfaceY(kind,z){
 const p=PARK13_SURFACE_PROFILE,t=Math.max(0,Math.min(1,(z-p.rearZ)/(p.frontZ-p.rearZ)));
 const road=p.rearRoad+(p.frontRoad-p.rearRoad)*t,walk=p.rearWalk+(p.frontWalk-p.rearWalk)*t;
 if(kind==='road')return road;
 if(kind==='walk')return walk;
 if(kind==='path')return walk-p.pathInset;
 if(kind==='paint')return road+p.paintLift;
 throw Error('Unknown Park13 pavement kind '+kind);
}
export function park13GradeTriangles(triangle){
 let pieces=[triangle];
 for(const z of [PARK13_SURFACE_PROFILE.rearZ,PARK13_SURFACE_PROFILE.frontZ]){
  pieces=pieces.flatMap(poly=>{
   if(!poly.some(p=>p[1]<z)||!poly.some(p=>p[1]>z))return [poly];
   const clip=side=>{
    const out=[];
    for(let i=0;i<poly.length;i++){
     const a=poly[i],b=poly[(i+1)%poly.length],ai=side*(a[1]-z)>=0,bi=side*(b[1]-z)>=0;
     if(ai)out.push(a);
     if(ai!==bi){const t=(z-a[1])/(b[1]-a[1]);out.push([a[0]+t*(b[0]-a[0]),z]);}
    }
    return out;
   };
   return [clip(-1),clip(1)].filter(p=>p.length>=3);
  });
 }
 const triangles=[];
 for(const p of pieces)for(let i=1;i+1<p.length;i++){
  const [a,b,c]=[p[0],p[i],p[i+1]];
  if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>1e-12)triangles.push([a,b,c]);
 }
 return triangles;
}
// Raised sidewalks must not blanket road junctions. Subtract the union
// of already triangulated road polygons from rendered pedestrian surfaces.
// Keep the pinned GIS manifests unchanged; this is render-only road priority.
const pavementCross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const pavementArea=p=>p.slice(1,-1).reduce((sum,b,i)=>sum+pavementCross(p[0],b,p[i+2])/2,0);
const pavementBounds=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];
const pavementOverlap=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
export function park13RoadMasks(triangles){
 return triangles.filter(t=>Math.abs(pavementArea(t))>1e-10).map(t=>({t,bounds:pavementBounds(t),sign:Math.sign(pavementArea(t))}));
}
function subtractPavementTriangle(poly,mask){
 let inside=poly,outside=[];
 for(let i=0;i<3&&inside.length>=3;i++){
  const a=mask.t[i],b=mask.t[(i+1)%3],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const distance=p=>{const d=mask.sign*pavementCross(a,b,p)/length;return Math.abs(d)<1e-10?0:d;};
  const keep=[],reject=[];
  for(let j=0;j<inside.length;j++){
   const p=inside[j],q=inside[(j+1)%inside.length],dp=distance(p),dq=distance(q);
   if(dp>=0)keep.push(p);
   if(dp<=0)reject.push(p);
   if(dp*dq<0){const t=dp/(dp-dq),v=[p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])];keep.push(v);reject.push(v);}
  }
  if(reject.length>=3&&Math.abs(pavementArea(reject))>1e-10)outside.push(reject);
  inside=keep;
 }
 // No positive-area intersection: retain the original polygon, avoiding
 // fragmentation from extensions of mask edges.
 if(inside.length<3||Math.abs(pavementArea(inside))<=1e-10)return [poly];
 return outside;
}
export function park13ClipPedestrianTriangle(triangle,masks){
 const bounds=pavementBounds(triangle);let pieces=[triangle];
 for(const mask of masks){
  if(!pavementOverlap(bounds,mask.bounds))continue;
  pieces=pieces.flatMap(p=>pavementOverlap(pavementBounds(p),mask.bounds)?subtractPavementTriangle(p,mask):[p]);
  if(!pieces.length)break;
 }
 const output=[];
 for(const poly of pieces)for(let i=1;i+1<poly.length;i++){
  const tri=[poly[0],poly[i],poly[i+1]];
  if(Math.abs(pavementArea(tri))>1e-10)output.push(tri);
 }
 return output;
}
// Five source-backed rear ties. Connect the exact skewed source end edges
// to the legacy cross-street section over 12 m of procedural context.
// Generated geometry is explicitly provisional, not new surveyed GIS data.
export function buildPark13RearTies(realm,districtRoads){
 const rearZ=realm.bounds.minZ,endZ=rearZ-12;
 const legacy=new Map(districtRoads.flatMap(([name,points])=>points.filter(([,z])=>z+VIEWER_TO_GAME_Z<=-90).map(([x])=>[name,x])));
 const names={'W CUMBERLAND ST':'CUMBERLAND','W YORK ST':'YORK','W DAUPHIN ST':'DAUPHIN','W SUSQUEHANNA AVE':'SUSQUEHANNA','DIAMOND ST':'DIAMOND'};
 const ties=[],roads=[],walks=[],surfaceZones=[];
 const terminal=(item,center)=>{
  const ring=item.polys[0][0].slice(0,-1);
  if(ring.length!==4)throw Error('Unexpected rear tie polygon '+item.id);
  const ds=p=>(p[0]-center[0])**2+(p[1]-center[1])**2;
  return ring.slice().sort((a,b)=>ds(a)-ds(b)).slice(0,2).sort((a,b)=>a[0]-b[0]);
 };
 const join=(id,name,edge,left,right)=>({id,name,provisional:true,polys:[[[edge[0],edge[1],[right,endZ],[left,endZ],edge[0]]]]});
 for(const [name,key] of Object.entries(names)){
  const source=realm.roads.find(r=>r.name===name&&r.centerline?.some(p=>Math.abs(p[1]-rearZ)<1e-7));
  const x=legacy.get(key),center=source?.centerline.find(p=>Math.abs(p[1]-rearZ)<1e-7);
  if(!center||!Number.isFinite(x)||source.width!==7)throw Error('Missing rear street tie '+name);
  const edge=terminal(source,center);
  const road=join('park13-rear-tie-'+key,name,edge,x-7,x+7);
  roads.push(road);
  const sides=realm.sidewalks.filter(w=>w.roadId===source.id).map(w=>terminal(w,center)).sort((a,b)=>a[0][0]-b[0][0]);
  if(sides.length!==2)throw Error('Missing rear sidewalk tie '+name);
  const left=join(road.id+'-left',name,sides[0],x-8.9,x-7.5);
  const right=join(road.id+'-right',name,sides[1],x+7.5,x+8.9);
  walks.push(left,right);
  // The existing procedural building clearance is 9 m either side of the
  // legacy cross-street center. Only pavement is clipped in this corridor.
  surfaceZones.push({minX:x-8.9+VIEWER_TO_GAME_X,maxX:x+8.9+VIEWER_TO_GAME_X,
   minZ:endZ+VIEWER_TO_GAME_Z,maxZ:rearZ+.10+VIEWER_TO_GAME_Z});
  ties.push({name,sourceId:source.id,sourceCenter:center,legacyCenter:[x,endZ],sourceEdge:edge,
   sourceWidth:source.width,legacyWidth:14,road,left,right});
 }
 return {ties,roads,walks,surfaceZones};
}
// Close only the ten inner sidewalk edges at the five rear transitions.
// Preserve the intentional legacy 0.5 m road-to-walk shoulder and all
// plan footprints. Match existing walk top and road grade, split at ties.
export function buildPark13RearCurbPositions(ties){
 const out=[];
 for(const tie of ties){
  const l=tie.left.polys[0][0],r=tie.right.polys[0][0];
  for(const [a,b] of [[l[1],l[2]],[r[0],r[3]]]){
   const ts=[0,1];
   for(const z of [PARK13_SURFACE_PROFILE.rearZ,PARK13_SURFACE_PROFILE.frontZ]){
    if((a[1]-z)*(b[1]-z)<0)ts.push((z-a[1])/(b[1]-a[1]));
   }
   ts.sort((u,v)=>u-v);
   const at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
   const vertex=([x,z],kind)=>[x,park13SurfaceY(kind,z),z];
   for(let i=1;i<ts.length;i++){
    const p=at(ts[i-1]),q=at(ts[i]),p0=vertex(p,'road'),p1=vertex(p,'walk'),q0=vertex(q,'road'),q1=vertex(q,'walk');
    out.push(...p0,...q0,...p1,...p1,...q0,...q1);
   }
  }
 }
 return out;
}
// Campus pavers: source-supported red/clay brick, approximate running bond
// and dimensions. A single repeatable texture, no per-brick geometry.
// https://www.sikora-wa.com/tu-garden
// https://now.temple.edu/news/2019-05-06/10-construction-projects-happening-temple-summer
export const PARK13_PAVER_TILE_METERS=.8;
export function buildPark13PaverPixels(){
 const size=128,data=new Uint8Array(size*size*4),palette=[[150,94,77],[157,101,82],[143,88,73],[152,97,83]],joint=[165,153,139];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const row=y>>4,shifted=(x+(row%2)*16)%size,col=shifted>>5;
  const rgb=y%16===0||shifted%32===0?joint:palette[(row*7+col*3+(row>>1))%palette.length];
  const i=(y*size+x)*4;data.set(rgb,i);data[i+3]=255;
 }
 return {size,data};
}
export function buildPark13PaverUVs(positions){
 const uv=new Float32Array(positions.length/3*2);
 for(let j=0,k=0;j<positions.length;j+=3,k+=2){
  uv[k]=positions[j]/PARK13_PAVER_TILE_METERS;
  uv[k+1]=positions[j+2]/PARK13_PAVER_TILE_METERS;
 }
 return uv;
}
function createPark13PaverMaterial(T){
 const {size,data}=buildPark13PaverPixels(),map=new T.DataTexture(data,size,size,T.RGBAFormat);
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
 map.name='Park13 approximate campus brick pavers';
 return new T.MeshStandardMaterial({color:0xffffff,map,roughness:1,side:T.DoubleSide});
}
// The original procedural horizontal axis must disappear across the entire
// mapped block when its CENTER lies inside the primary replacement area.
// Clipping only its polygon at the rear boundary leaves a narrow false road.
// Do not extend the building exclusion or clip the crossing street axes.
export function legacyStreetAxisMasks(coreZones,axisZ,halfWidth=6){
 return (coreZones??[]).filter(r=>axisZ>=r.minZ&&axisZ<=r.maxZ).map(r=>({
  minX:r.minX,maxX:r.maxX,minZ:Math.min(r.minZ,axisZ-halfWidth),maxZ:Math.max(r.maxZ,axisZ+halfWidth)
 }));
}
export function preparePark13Expansion(pilot,south,realm,southRealm,seam,campus){
 if(pilot.records.length!==163||south.records.length!==2||pilot.held.length!==1||
 pilot.held[0].bin!=='1048635'||realm.roads.length!==274||southRealm.roads.length!==58||
 realm.sidewalks.length!==548||southRealm.sidewalks.length!==116||seam.roadSeams.length!==2||campus.roads.length!==11||campus.sidewalks.length!==22||campus.roadJoints.length!==1||campus.sidewalkJoints.length!==2||campus.pedestrianPaths.length!==42||campus.held.length||campus.heldJoints.length||campus.pedestrianHeld.length)throw Error('Unexpected Park13 source inventory');
 const records=[...pilot.records,...south.records];
 if(new Set(records.map(r=>r.id)).size!==165||records.some(r=>!r.replaceable||r.provisionalOnly||!Number.isFinite(r.height)||r.height<=0||!r.polys.length))throw Error('Invalid expansion records');
 const shift=r=>({minX:r.minX+VIEWER_TO_GAME_X,maxX:r.maxX+VIEWER_TO_GAME_X,minZ:r.minZ+VIEWER_TO_GAME_Z,maxZ:r.maxZ+VIEWER_TO_GAME_Z});
 // Preserve the main replacement areas. For campus links, suppress only
 // procedural context intersecting individual pavement envelopes rather than
 // clearing an entire bounding rectangle across the campus.
 const zones=[shift(realm.bounds),shift(southRealm.bounds),shift({minX:realm.bounds.maxX,maxX:southRealm.bounds.minX,minZ:southRealm.bounds.minZ,maxZ:southRealm.bounds.maxZ})];
 const streetCoreZones=zones.slice();
 const campusItems=[...campus.roads,...campus.sidewalks,...campus.roadJoints,...campus.sidewalkJoints,...campus.pedestrianPaths];
 for(const item of campusItems){const p=item.polys.flat(2);zones.push(shift({minX:Math.min(...p.map(v=>v[0])),maxX:Math.max(...p.map(v=>v[0])),minZ:Math.min(...p.map(v=>v[1])),maxZ:Math.max(...p.map(v=>v[1]))}));}
 const rearTies=buildPark13RearTies(realm,districtRoads);
 const surfaces=[
 {items:[...rearTies.walks,...realm.sidewalks,...realm.sidewalkJoints,...southRealm.sidewalks,...southRealm.sidewalkJoints,...seam.sidewalkSeams,...campus.sidewalks,...campus.sidewalkJoints],color:0xadaaa0,kind:'walk',y:-.215},
 {items:[...rearTies.roads,...realm.roads,...realm.roadJoints,...southRealm.roads,...southRealm.roadJoints,...seam.roadSeams,...campus.roads,...campus.roadJoints],color:0x454a4c,kind:'road',y:-.195},
 {items:[...southRealm.pedestrianPaths,...campus.pedestrianPaths],color:0xb3a69a,kind:'path',y:-.21}
 ];
 const markingRoads=[...realm.roads,...southRealm.roads,...campus.roads];
 const roadMarkings=buildPark13RoadMarkings(markingRoads,[...realm.roadJoints,...southRealm.roadJoints,...campus.roadJoints]);
 return {records,zones,streetCoreZones,surfaceZones:[...zones,...rearTies.surfaceZones],rearTies:rearTies.ties,surfaces,roadMarkings,held:pilot.held,source:SOURCE_COMMIT,realmCounts:{roads:343,sidewalks:686,pedestrianPaths:51,campusSurfaces:campusItems.length}};
}
const overlaps=(a,b)=>a.minX<b.maxX&&a.maxX>b.minX&&a.minZ<b.maxZ&&a.maxZ>b.minZ;
export function contextIntersectsExpansion(zones,x,z,w,d){
 const r={minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2};
 return zones?.some(b=>overlaps(r,b))??false;
}
// Axis-aligned procedural road and walk strips are cut, not merely hidden
// at their centers. Preserve both outside sides of a long crossing strip.
export function clipContextRect(zones,x,z,w,d){
 let pieces=[{minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2}];
 for(const zone of zones??[]){
  pieces=pieces.flatMap(r=>{
   if(!overlaps(r,zone))return [r];
   const a=Math.max(r.minX,zone.minX),b=Math.min(r.maxX,zone.maxX),c=Math.max(r.minZ,zone.minZ),e=Math.min(r.maxZ,zone.maxZ);
   return [{...r,maxX:a},{...r,minX:b},{minX:a,maxX:b,minZ:r.minZ,maxZ:c},{minX:a,maxX:b,minZ:e,maxZ:r.maxZ}].filter(p=>p.maxX-p.minX>1e-6&&p.maxZ-p.minZ>1e-6);
  });
 }
 return pieces.map(p=>({x:(p.minX+p.maxX)/2,z:(p.minZ+p.maxZ)/2,w:p.maxX-p.minX,d:p.maxZ-p.minZ}));
}
// Preserve intact lower storeys and concentrate deformation at the upper
// structure. Collision retains the conservative, flat effective roof cap.
export function park13DamageHeight(y,x,z,height,damage,impacts=[]){
 if(damage===0)return y;
 if(damage>=1)return y*.025;
 const cap=height*(1-.75*damage),hinge=Math.max(0,cap-height*.28);
 const upper=Math.max(0,Math.min(1,(y-hinge)/Math.max(.001,height-hinge)));
 const base=y<=hinge?y:hinge+(y-hinge)*(cap-hinge)/Math.max(.001,height-hinge);
 let dent=0;
 for(const p of impacts){
  const horizontal=Math.hypot(x-p.x,z-p.z)/p.radius;
  if(horizontal>=1)continue;
  const proximity=(1-horizontal)**2;
  const vertical=Math.max(0,1-Math.abs(y-p.y)/Math.max(2.5,height*.55));
  dent+=height*.24*p.budget*proximity*vertical*upper;
 }
 return Math.max(0,base-Math.min(dent,Math.max(0,base-hinge)*.8));
}
// User-supplied oblique Google Earth screenshot 034639, 2026-11-29.
// Approximate light/dark roof tones only, not measured or sampled texture.
// Reuse existing mass palette (Annenberg/Charles body colors) to avoid
// new material batches; preserve the pinned source and collision envelope.
const AERIAL_ROOF_TONES=Object.freeze({
 'park13-1000690':{address:'2219 N PARK AVE',color:0x45484a},
 'park13-1000729':{address:'2223 N PARK AVE',color:0x96958e},
 'park13-1525358':{address:'2255 N PARK AVE',color:0x96958e},
 'park13-1519833':{address:'2261 N PARK AVE',color:0x96958e},
 'park13-1059005':{address:'2303 N PARK AVE',color:0x96958e},
 'park13-1058432':{address:'2333 N PARK AVE',color:0x96958e},
 'park13-1058435':{address:'2341 N PARK AVE',color:0x96958e}
});
export function park13AerialRoofTone(record,h,color,base){
 const ref=AERIAL_ROOF_TONES[record.id];
 return !record.provisionalOnly&&ref?.address===record.address&&color===0x737471&&Math.abs(h-.15)<1e-8&&Math.abs(base-(record.height-.06))<1e-8?ref.color:color;
}
export function createPark13Expansion(T,data,{onOwnerCommitted=null,t01DestructionPreview=false}={}){
 const root=new T.Group();root.name='Park-to-13th GIS expansion candidate';root.position.set(VIEWER_TO_GAME_X,0,VIEWER_TO_GAME_Z);
 const architecture=new T.Group();architecture.name='Pinned source architecture';root.add(architecture);
 const material=new Map(),volumes=new Map(),details=new Map(),dummy=new T.Object3D(),cube=new T.BoxGeometry(1,1,1);
 const mat=c=>{if(!material.has(c))material.set(c,new T.MeshStandardMaterial({color:c,roughness:.95}));return material.get(c);};
 const shapePath=(r,C)=>{const p=new C();r.forEach(([x,z],i)=>i?p.lineTo(x,-z):p.moveTo(x,-z));p.closePath();return p;};
 let volumeCount=0,detailCount=0,triangles=0;
 const inventory=[],owners=new Map(),collisionParcels=[];
 for(const record of data.records){
  const polys=record.polys.map(poly=>poly.map(ring=>ring.map(([x,z])=>[x+VIEWER_TO_GAME_X,z+VIEWER_TO_GAME_Z])));
  const p=polys.flat(2),xs=p.map(v=>v[0]),zs=p.map(v=>v[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
  const collision={id:record.id,name:record.address,polys,x:(minX+maxX)/2,z:(minZ+maxZ)/2,w:maxX-minX,d:maxZ-minZ,h:record.height,damage:0,expansion:true};
  collisionParcels.push(collision);
  const owner={id:record.id,record,collision,damage:0,volumes:[],details:[],impacts:[],t01:!!(t01DestructionPreview&&T01_BAYS[record.id]),ruinProfile:t01DestructionPreview&&isT01Art(record.id)?t01RuinProfile(record):null};owners.set(record.id,owner);
  let aerialRoofCaps=0;
  const stats=renderPark13Record(record,{
   block(poly,h,c,base=0){
    const tone=park13AerialRoofTone(record,h,c,base);if(tone!==c)aerialRoofCaps++;c=tone;
    const shape=shapePath(poly[0],T.Shape);shape.holes=poly.slice(1).map(r=>shapePath(r,T.Path));
    const geo=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});geo.rotateX(-Math.PI/2);geo.translate(0,base,0);
    const pos=geo.attributes.position.array,normal=geo.attributes.normal.array;
    if(!pos.length||!pos.every(Number.isFinite)||!normal.every(Number.isFinite))throw Error('Invalid volume '+record.id);
    if(!volumes.has(c))volumes.set(c,[]);volumes.get(c).push({pos,normal,owner,color:c});volumeCount++;triangles+=pos.length/9;geo.dispose();
   },
   box(x,y,z,w,h,d,c,angle=0){
    if(![x,y,z,w,h,d,angle].every(Number.isFinite)||Math.min(w,h,d)<=0)throw Error('Invalid detail '+record.id);
    dummy.position.set(x,y,z);dummy.rotation.set(0,angle,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
    if(!details.has(c))details.set(c,[]);details.get(c).push({matrix:dummy.matrix.clone(),owner});detailCount++;triangles+=12;
   }
  });inventory.push(aerialRoofCaps?{...stats,aerialRoofCaps,roofEvidence:'User aerial 034639; approximate tone, not surveyed'}:stats);
 }
 for(const [c,items] of volumes){
  const n=items.reduce((s,i)=>s+i.pos.length,0),pos=new Float32Array(n),normal=new Float32Array(n);let at=0;
  for(const item of items){pos.set(item.pos,at);normal.set(item.normal,at);item.offset=at;at+=item.pos.length;}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(normal,3));geo.computeBoundingSphere();geo.attributes.position.setUsage(T.DynamicDrawUsage);geo.attributes.normal.setUsage(T.DynamicDrawUsage);for(const item of items)item.owner.volumes.push({attribute:geo.attributes.position,normal:geo.attributes.normal,offset:item.offset,original:item.pos,originalNormal:item.normal,color:item.color});
  const mesh=new T.Mesh(geo,mat(c));mesh.name='Park13 mass '+c;architecture.add(mesh);
 }
 for(const [c,items] of details){
  const mesh=new T.InstancedMesh(cube,mat(c),items.length);items.forEach((item,i)=>{mesh.setMatrixAt(i,item.matrix);item.owner.details.push({mesh,index:i,original:item.matrix,color:c});});mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.name='Park13 details '+c;architecture.add(mesh);
 }
 const publicRealm=new T.Group();publicRealm.name='Park13 provisional road widths';root.add(publicRealm);
 const surfaceTriangles=data.surfaces.map(({items})=>{
  const triangles=[];
  for(const item of items)for(const poly of item.polys){
   const rings=poly.map(r=>{const points=r.map(([x,z])=>new T.Vector2(x,z));if(points[0].equals(points.at(-1)))points.pop();return points;});
   const [outer,...holes]=rings,faces=T.ShapeUtils.triangulateShape(outer,holes),vertices=rings.flat();
   if(!faces.length)throw Error('Empty pavement triangulation '+item.id);
   for(const face of faces)triangles.push(face.map(i=>[vertices[i].x,vertices[i].y]));
  }
  return triangles;
 });
 const roadMasks=park13RoadMasks(data.surfaces.flatMap((surface,i)=>surface.kind==='road'?surfaceTriangles[i]:[]));
 const roadPriority={affected:0,removedArea:0};
 for(const [i,{color,y,kind}] of data.surfaces.entries()){
  const pos=[];
  for(const triangle of surfaceTriangles[i]){
   const pedestrian=kind==='walk'||kind==='path';
   const visible=pedestrian?park13ClipPedestrianTriangle(triangle,roadMasks):[triangle];
   if(pedestrian){
    const removed=Math.abs(pavementArea(triangle))-visible.reduce((sum,t)=>sum+Math.abs(pavementArea(t)),0);
    if(removed>1e-8){roadPriority.affected++;roadPriority.removedArea+=removed;}
   }
   for(const tri of visible)for(const piece of kind?park13GradeTriangles(tri):[tri])for(const [x,z] of piece)pos.push(x,kind?park13SurfaceY(kind,z):y,z);
  }
  if(kind==='walk')pos.push(...buildPark13RearCurbPositions(data.rearTies));
  if(!pos.length)continue;
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals();geo.computeBoundingSphere();
  if(kind==='path')geo.setAttribute('uv',new T.BufferAttribute(buildPark13PaverUVs(geo.attributes.position.array),2));
  publicRealm.add(new T.Mesh(geo,kind==='path'?createPark13PaverMaterial(T):new T.MeshStandardMaterial({color,roughness:1,side:T.DoubleSide})));
 }
 publicRealm.userData.roadPriority=roadPriority;
 // One static paint batch; no new road footprint or collision surface.
 const paintPositions=[];
 for(const item of data.roadMarkings??[])for(const poly of item.polys){
  const ring=poly[0];for(const ids of [[0,2,1],[0,3,2]])for(const piece of park13GradeTriangles(ids.map(i=>ring[i])))
   for(const [x,z] of piece)paintPositions.push(x,park13SurfaceY('paint',z),z);
 }
 if(paintPositions.length){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(paintPositions,3));g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:0xb4a06a,roughness:1,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  mesh.name='Park13 illustrative centerline paint';publicRealm.add(mesh);
 }
 // Parcel-local upper-storey failure and impact dents; update only the
 // owned vertex/instance ranges. No new draw objects or per-frame rebuild.
 const changed=new Set(),matrix=new T.Matrix4(),breaches=new Map();
 // A single additional draw only while damaged shells exist. The shared mesh
 // is rebuilt on impact/repair, never on the animation tick.
 const breachMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.95,side:T.DoubleSide});
 const breachMesh=new T.Mesh(new T.BufferGeometry(),breachMaterial);breachMesh.name='Park13 exposed structure';breachMesh.visible=false;root.add(breachMesh);
 const fragments=createPark13Fragments(T);root.add(fragments.mesh);
 const rubble=t01DestructionPreview?createT01Rubble(T):createPark13Rubble(T);root.add(rubble.root);
 let breachBatchDepth=0,breachDirty=false,breachRebuilds=0,breachCapacity=0,breachAllocations=0,breachNormalTriangles=0;
 const pendingPresentation=new Set();
 // Bound decorative boxes below the worst-case roof: same cap/hinge and maximum
 // possible dent from the authoritative deformation, without inventing supports.
 function publishPresentation(){
  if(!onOwnerCommitted||breachBatchDepth)return;
  for(const id of pendingPresentation){
   const o=owners.get(id),h=o.record.height,d=o.damage;
   const ceiling=d===1?0:o.ruinProfile?t01RuinCeiling(h,d):o.collision.h;
   onOwnerCommitted(ownerState(id),ceiling);
  }
  pendingPresentation.clear();
 }
 // Cache flat normals from the exact float32 positions used for collision
 // and rendering. Unchanged parcels never recompute their normals.
 function prepareBreach(b){
  b.positions=Float32Array.from(b.positions);b.colors=Float32Array.from(b.colors);
  const p=b.positions,n=new Float32Array(p.length);
  for(let i=0;i<p.length;i+=9){
   const ux=p[i+3]-p[i],uy=p[i+4]-p[i+1],uz=p[i+5]-p[i+2],vx=p[i+6]-p[i],vy=p[i+7]-p[i+1],vz=p[i+8]-p[i+2];
   const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,len=Math.hypot(x,y,z)||1;
   for(let j=0;j<9;j+=3){n[i+j]=x/len;n[i+j+1]=y/len;n[i+j+2]=z/len;}
  }
  b.normals=n;b.bounds=new T.Box3();const point=new T.Vector3();
  for(let i=0;i<p.length;i+=3)b.bounds.expandByPoint(point.fromArray(p,i));
  breachNormalTriangles+=p.length/9;
 }
 function syncBreaches(){
  if(breachBatchDepth){breachDirty=true;return;}
  breachDirty=false;breachRebuilds++;
  const size=[...breaches.values()].reduce((sum,b)=>sum+b.positions.length,0);
  // Grow geometrically; reuse GPU buffers until a high-water mark is
  // exceeded. drawRange excludes unused capacity, including after repair.
  if(size>breachCapacity){
   let capacity=Math.max(9216,breachCapacity);
   while(capacity<size)capacity*=2;
   const old=breachMesh.geometry,g=new T.BufferGeometry();
   for(const name of ['position','normal','color'])g.setAttribute(name,new T.BufferAttribute(new Float32Array(capacity),3).setUsage(T.DynamicDrawUsage));
   breachMesh.geometry=g;breachCapacity=capacity;breachAllocations++;old.dispose();
  }
  const g=breachMesh.geometry;g.setDrawRange(0,size/3);breachMesh.visible=size>0;
  if(!size)return;
  const p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color;
  let offset=0;const bounds=new T.Box3();
  for(const b of breaches.values()){
   p.array.set(b.positions,offset);n.array.set(b.normals,offset);c.array.set(b.colors,offset);offset+=b.positions.length;
   bounds.union(b.bounds);
  }
  for(const attribute of [p,n,c]){attribute.clearUpdateRanges();attribute.addUpdateRange(0,size);attribute.needsUpdate=true;}
  // BufferGeometry.computeBoundingSphere would include unused capacity.
  // Explicit active bounds keep raycasting and frustum culling correct.
  g.boundingBox=bounds;g.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
 }
 function setDamage(id,value){const o=owners.get(id);if(!o||!Number.isFinite(value))return false;const d=collapseAtIntegrity(value);if(d===o.damage)return true;
  if(d===0){o.impacts.length=0;fragments.clearOwner(id);}
  rubble.set(o.record,d===1,d);
  const height=o.record.height;
  const localized=d>0&&d<1&&!o.ruinProfile&&o.impacts.length>0;
  const h=d===1?.025:localized?1:o.ruinProfile?1-.12*d:1-.75*d;
  o.damage=d;o.collision.damage=d;o.collision.h=height*h;
  const deform=localized?y=>y:(y,x,z)=>o.ruinProfile?t01RuinHeight(y,x,z,height,d,o.ruinProfile,o.impacts[0]):park13DamageHeight(y,x,z,height,d,o.impacts);
  const breach=buildPark13Breach(T,o,deform),hadBreach=breaches.has(id);
  if(breach){
   prepareBreach(breach);breaches.set(id,breach);
   if(o.ruinProfile){let top=0;for(let i=1;i<breach.positions.length;i+=3)top=Math.max(top,breach.positions[i]);o.collision.h=top;}
   // Keep collision admission on the rendered shell and decks. Schematic
   // interior partitions are visual and do not add hit owners.
   o.collision.traceBreach=createPark13BreachTracer(breach.positions.subarray(0,breach.collisionEnd),VIEWER_TO_GAME_X,VIEWER_TO_GAME_Z);
  }else{
   breaches.delete(id);delete o.collision.traceBreach;
  }
  for(const v of o.volumes){
   const a=v.attribute.array,n=v.normal.array,off=v.offset;
   if(d===0){a.set(v.original,off);n.set(v.originalNormal,off);}
   else if(breach){
    // Degenerate original faces at a vertex belonging to this parcel.
    // Do not move hidden geometry into a neighbor or enlarge batch bounds.
    for(let i=0;i<v.original.length;i+=3){a[off+i]=v.original[0];a[off+i+1]=0;a[off+i+2]=v.original[2];}
    n.set(v.originalNormal,off);
   }
   else{
    for(let i=0;i<v.original.length;i+=3){
     const x=v.original[i],z=v.original[i+2];a[off+i]=x;a[off+i+1]=deform(v.original[i+1],x,z);a[off+i+2]=z;
    }
    // ExtrudeGeometry is non-indexed; recalculate only affected face normals.
    for(let i=off;i<off+v.original.length;i+=9){
     const ux=a[i+3]-a[i],uy=a[i+4]-a[i+1],uz=a[i+5]-a[i+2],vx=a[i+6]-a[i],vy=a[i+7]-a[i+1],vz=a[i+8]-a[i+2];
     const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=Math.hypot(nx,ny,nz);
     if(len<1e-9){n.set(v.originalNormal.subarray(i-off,i-off+9),i);continue;}
     for(let j=0;j<9;j+=3){n[i+j]=nx/len;n[i+j+1]=ny/len;n[i+j+2]=nz/len;}
    }
   }
   v.attribute.addUpdateRange(off,v.original.length);v.attribute.needsUpdate=true;v.normal.addUpdateRange(off,v.original.length);v.normal.needsUpdate=true;
  }
  for(const v of o.details){
   matrix.copy(v.original);
   if(d!==0){
    const e=matrix.elements,x=e[12],y=e[13],z=e[14],half=Math.abs(e[5])/2;
    const low=deform(y-half,x,z),high=deform(y+half,x,z);
    const factor=Math.max(.001,(high-low)/Math.max(.001,2*half));e[5]*=factor;e[13]=(low+high)/2;
    // When a breach exists, its replacement mesh contains the clipped
    // portions of intersecting facade boxes. Only hide those originals.
    // Otherwise retain the small-detail damage fallback.
    const span=Math.max(Math.hypot(e[0],e[2]),Math.hypot(e[8],e[10]),half*2);
    let local=0;
    for(const p of o.impacts){
     if(span>p.radius*1.5)continue;
     const dist=Math.hypot(x-p.x,(y-p.y)*.85,z-p.z)/p.radius;
     local+=p.budget*Math.max(0,1-dist);
    }
    // Use a near-zero, non-singular matrix; Three.js instance normals divide by squared axis scale.
    if(d>=1||(breach?breach.clippedDetails.has(v):local>=.045)){for(const i of [0,1,2,4,5,6,8,9,10])e[i]*=.0001;}
   }
   v.mesh.setMatrixAt(v.index,matrix);v.mesh.instanceMatrix.addUpdateRange(v.index*16,16);v.mesh.instanceMatrix.needsUpdate=true;
  }
  if(breach||hadBreach)syncBreaches();
  if(d)changed.add(id);else changed.delete(id);if(onOwnerCommitted){pendingPresentation.add(id);publishPresentation();}return true;
 }
 // Synchronous transaction: parcel collision/damage state is updated at each
 // strike, but visual batch publication occurs once at the outer boundary.
 function batchDamage(fn){
  breachBatchDepth++;
  try{return fn();}
  finally{breachBatchDepth--;if(!breachBatchDepth&&breachDirty)syncBreaches();publishPresentation();}
 }
 function restore(){batchDamage(()=>{for(const id of [...changed])setDamage(id,0);fragments.clear();rubble.clear();});}
 function ownerState(id){const o=owners.get(id);if(!o)return null;const breach=breaches.get(id);return {id:o.id,collisionId:o.collision.id,ownerStable:collisionParcels.includes(o.collision),damage:o.damage,collisionDamage:o.collision.damage,height:o.collision.h,proxy:o.damage>=1?'terminal-disabled':o.collision.traceBreach?'breach-triangles':'intact-prism',impacts:o.impacts.length,fragments:fragments.countOwner(id),interiorProfile:breach?.profile??null,interiorTriangles:breach?.interiorTriangles??0,missingDeckTriangles:breach?.missingDeckTriangles??0,rubble:rubble.describe(id)};}
 function repairOwner(id){return setDamage(id,0);}
 function inside(r,x,z){let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[c,e]=r[j];if((b>z)!==(e>z)&&x<(c-a)*(z-b)/(e-b)+a)hit=!hit;}return hit;}
 function targetAt(x,z){if(!Number.isFinite(x)||!Number.isFinite(z))return null;const lx=x-VIEWER_TO_GAME_X,lz=z-VIEWER_TO_GAME_Z;for(const o of owners.values()){if(o.damage>=1)continue;const r=o.record;if(r.polys.some(p=>inside(p[0],lx,lz)&&!p.slice(1).some(h=>inside(h,lx,lz))))return {id:o.id,x,z,y:o.collision.h,damage:o.damage};}return null;}
 function strikeTarget(id,strength,point=null,physicalBudget=null){const o=owners.get(id);if(!o||!Number.isFinite(strength)||strength<=0||o.damage>=1)return false;
  // Swept triangle contacts may land on authored relief beyond the GIS
  // edge. Allow that tolerance without redirecting to another owner.
  if(point&&(![point.x,point.y,point.z].every(Number.isFinite)||!touchesParcel(o.collision,point.x,point.z,.35)))return false;
  const budget=Math.min(1-o.damage,physicalBudget??Math.min(.15,strength*.15));
  if(!Number.isFinite(budget)||budget<=0)return false;
  if(point){
   const site={x:point.x-VIEWER_TO_GAME_X,y:Math.max(0,Math.min(o.record.height,point.y)),z:point.z-VIEWER_TO_GAME_Z,radius:Math.max(2.5,Math.min(9,Math.max(o.collision.w,o.collision.d)*.32)),budget};
   const prior=!o.t01&&o.impacts.find(p=>Math.hypot(p.x-site.x,p.y-site.y,p.z-site.z)<=.65);
   if(prior)prior.budget=Math.min(.8,prior.budget+budget);
   else o.impacts.push(site);
   if(o.impacts.length>32)o.impacts.shift();
  }
  const applied=setDamage(id,o.damage+budget);
  if(applied&&point)fragments.spawn(point.x-VIEWER_TO_GAME_X,Math.max(.3,Math.min(o.record.height,point.y)),point.z-VIEWER_TO_GAME_Z,budget,o.volumes[0]?.color??0x95745c,id);
  return applied;
 }
 root.updateMatrixWorld(true);
 return {root,inventory,collisionParcels,setDamage,restore,ownerState,repairOwner,targetAt,strikeTarget,batchDamage,update:fragments.update,damageOf:id=>owners.get(id)?.damage??null,stats:()=>({source:data.source,buildings:inventory.length,volumes:volumeCount,details:detailCount,components:volumeCount+detailCount,triangles,architectureDrawObjects:architecture.children.length,surfaceDrawObjects:publicRealm.children.length,roadMarkings:data.roadMarkings?.length??0,markingDrawObjects:paintPositions.length?1:0,realmCounts:data.realmCounts,held:data.held.length,damageable:false,parcelDamagePrototype:true,localizedDamage:true,fragments:fragments.stats(),rubble:rubble.stats(),breached:breaches.size,breachDrawObjects:breachMesh.visible?1:0,breachRebuilds,breachAllocations,breachCapacityVertices:breachCapacity/3,breachNormalTriangles,breachTriangles:[...breaches.values()].reduce((sum,b)=>sum+b.positions.length/9,0),removedTriangles:[...breaches.values()].reduce((sum,b)=>sum+b.removed,0),interiorTriangles:[...breaches.values()].reduce((sum,b)=>sum+b.interiorTriangles,0),clippedDetails:[...breaches.values()].reduce((sum,b)=>sum+b.clippedDetails.size,0),reliefRemovedTriangles:[...breaches.values()].reduce((sum,b)=>sum+b.reliefRemoved,0),impactSites:[...changed].reduce((sum,id)=>sum+owners.get(id).impacts.length,0),damaged:changed.size,visible:root.visible})};
}
