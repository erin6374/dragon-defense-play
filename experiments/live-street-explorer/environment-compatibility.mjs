// Explorer-local compatibility adapter. Consumes canonical metadata, never
// copies building geometry or changes the authoritative game interface.
export const RESTORATION_PIN=Object.freeze({commit:'b697ef7ee81d7e5300121fb9e69e0cc3b1ee22a4',crosswalkBlob:'0b4f73f05baf56eb161dc2cf1e9b53875c8683ea',datasetBlob:'44485d26bc7510e0f26075312eee837de328aaab',datasetSha256:'a99d404fb21085a5ca3ec7e52c3d96e2eacdbced3c02c5742b86f0f010d54a48',offset:Object.freeze([255.88,-.34,22.06]),datum:-.58});
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const unique=a=>new Set(a).size===a.length;
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);
export function coordinatePoint(p,frame,offset=RESTORATION_PIN.offset){
 if(!finite(p))throw Error('invalid position');
 if(frame==='game-metres')return {...p};
 if(frame==='viewer-ground-metres')return {...p,x:p.x+offset[0],z:p.z+offset[2]};
 if(frame==='expanded-local-metres')return {...p,x:p.x+offset[0],y:p.y+offset[1],z:p.z+offset[2]};
 throw Error('unknown coordinate frame');
}
export function auditEnvironment(crosswalk,pack){
 if(crosswalk?.datasetSha256!==RESTORATION_PIN.datasetSha256||!same(crosswalk.coordinateOffset,RESTORATION_PIN.offset)||crosswalk.terrainDatum!==RESTORATION_PIN.datum||!same(pack?.offset,RESTORATION_PIN.offset))throw Error('canonical source / coordinate mismatch');
 const admitted=crosswalk.admittedIds,excluded=crosswalk.excluded,reconciled=crosswalk.reconciledRoutes,counts=crosswalk.counts;
 if(!Array.isArray(admitted)||!Array.isArray(excluded)||!Array.isArray(reconciled)||!counts||!Array.isArray(pack.buildings))throw Error('incomplete crosswalk');
 if(!admitted.every(x=>typeof x==='string'&&x.length)||!unique(admitted)||!unique(excluded.map(x=>x.id))||!unique(reconciled.map(x=>x.id))||!unique(pack.buildings.map(x=>x.id)))throw Error('invalid or duplicate owner');
 const A=new Set(admitted),aliases=new Map(excluded.map(x=>[x.id,x.matchedOwners])),C=new Map(reconciled.map(x=>[x.id,x]));
 if(excluded.some(x=>A.has(x.id)||x.primaryReason!=='protected-owner-alias'||!Array.isArray(x.matchedOwners)||!x.matchedOwners.length||!unique(x.matchedOwners)||!x.matchedOwners.every(y=>typeof y==='string'&&y.length)))throw Error('owner conflict');
 if(reconciled.some(x=>!A.has(x.id)||!(x.originalArea>0)||!(x.reconciledArea>=.8*x.originalArea&&x.reconciledArea<=x.originalArea)))throw Error('invalid route reconciliation');
 if(A.size!==counts.admittedBuildings||aliases.size!==counts.excludedBuildings||C.size!==counts.reconciledRouteBuildings||A.size+aliases.size!==counts.sourceBuildings)throw Error('inconsistent inventory');
 const loaded=new Set(pack.buildings.map(x=>x.id));const overlap=[...loaded].filter(id=>A.has(id)),clipped=overlap.filter(id=>C.has(id)),held=[...loaded].filter(id=>!A.has(id));
 function resolve(id,localOwners=new Set()){
  if(typeof id!=='string'||!id)return {state:'unknown',owner:null};
  if(aliases.has(id)){const owners=aliases.get(id);return owners.length===1&&localOwners.has(owners[0])?{state:'alias-loaded',owner:owners[0]}:{state:'alias-held',owner:null,candidates:[...owners]};}
  if(C.has(id))return {state:'route-reconciled-held',owner:null};
  if(localOwners.has(id))return {state:'loaded',owner:id};
  if(loaded.has(id)&&A.has(id)&&!C.has(id))return {state:'shell-id-compatible',owner:id};
  if(A.has(id))return {state:C.has(id)?'route-reconciled-held':'not-loaded',owner:null};
  return {state:'unknown',owner:null};
 }
 return {summary:{admitted:A.size,aliases:aliases.size,reconciled:C.size,existing:loaded.size,existingAdmitted:overlap.length,existingClipped:clipped,existingHeld:held,geometryVerified:false,authoritativeHost:false},resolve};
}
// Local presentation admission: canonical owner must actually be loaded.
// This is not a network schema, protocol, damage owner transfer or collision change.
export function admitOwnerOverlay(event,registry,localOwners){
 if(!event||!Number.isFinite(event.severity)||event.severity<0||event.severity>1)return null;
 const r=registry.resolve(event.buildingId,localOwners);
 if(!['loaded','alias-loaded'].includes(r.state))return null;
 return {...event,buildingId:r.owner,sourceBuildingId:event.buildingId,visualOnly:true};
}

// Exact source record comparison; no new geographic dataset is produced.
export function compareCanonicalShells(dataset,pack,registry){
 if(!Array.isArray(dataset?.buildings))throw Error('missing canonical records');
 const source=new Map(dataset.buildings.map(x=>[x.id,x]));
 if(source.size!==dataset.buildings.length)throw Error('duplicate canonical ID');
 const differences=[],matched=[];
 for(const b of pack.buildings){const c=source.get(b.id),r=registry.resolve(b.id);
  if(!c||r.state!=='shell-id-compatible'||JSON.stringify(b.p)!==JSON.stringify(c.p)||b.h!==c.h||b.cx!==c.cx||b.cz!==c.cz)differences.push(b.id);else matched.push(b.id);
 }
 return {source:source.size,compared:pack.buildings.length,matched:matched.length,differences,exactSourceParity:differences.length===0,geometryVerified:false};
}
export function shellPlacement(b,offset=RESTORATION_PIN.offset){
 if(!b||typeof b.id!=='string'||!b.id||!Number.isFinite(b.h)||b.h<=0||!Number.isFinite(b.cx)||!Number.isFinite(b.cz)||!Array.isArray(b.p)||b.p.length<3||b.p.some(v=>!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite))||!same(offset,RESTORATION_PIN.offset))throw Error('invalid shell placement');
 const area=b.p.reduce((a,[x,z],i)=>{const [nx,nz]=b.p[(i+1)%b.p.length];return a+x*nz-nx*z;},0)/2;
 if(Math.abs(area)<.01)throw Error('degenerate shell footprint');
 const ring=b.p.map(([x,z])=>[x+offset[0],z+offset[2]]);
 return {id:b.id,localRing:b.p,collisionPolygon:[ring],foundation:-.26,extrusionHeight:b.h+.26,roofY:offset[1]+b.h,groundY:offset[1]-.26,anchor:{x:b.cx+offset[0],y:offset[1]+b.h+.06,z:b.cz+offset[2]}};
}
export function environmentReady({base,park,shell,school,polygons}){
 return base===122&&park===165&&shell===139&&school===true&&polygons===429;
}
