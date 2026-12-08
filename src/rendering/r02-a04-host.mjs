// R02: opt-in pre-merge host intake; no second renderer or damage owner.
// Candidate geometry is prepared off-scene. Existing part remains untouched on any rejection.
import {boxMesh} from './authored-corridor-geometry.mjs';
import {A04} from './authored-corridor-a04.mjs';
import {getA04B,compileBatches} from './authored-corridor-a04b.mjs';
import {getA04C,mapActiveParts,hostMeshDescriptor} from './authored-corridor-a04c.mjs';
import {verifyAdmission} from './authored-corridor-r01-intake.mjs';

export function createR02Host({T,records=[...A04.replacements,...getA04B().groups,...getA04C().groups],compile=compileBatches,allocate}={}){
 const catalog=new Map(),seen=new Set(),pending=new Set();
 const stats={enabled:true,available:records.length,interiorHeld:A04.additions.length,activePrior:0,replaced:0,parts:0,triangles:0,held:[],accepted:[],verifiedPriorSpans:0,geometryAllocated:0,geometryReleased:0,geometryMerged:0,priorDisposed:0,materialRoles:{}};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(const g of records){
   const key=g.priorPhase+':'+g.sourceId+':'+g.priorPartIndex;
   if(!g.priorPart||catalog.has(key))throw Error('invalid replacement catalog '+key);
   catalog.set(key,g);
 }
 function geometry(d){
   if(allocate)return allocate(d);
   const g=new T.BufferGeometry();
   try {
     g.setAttribute('position',new T.BufferAttribute(d.position,3));
     g.setAttribute('normal',new T.BufferAttribute(d.normal,3));
     g.setAttribute('color',new T.BufferAttribute(d.color,3));
     g.computeBoundingSphere();
     g.userData.r02PartRanges=d.visualGroupRanges;
     return g;
   }catch(e){g.dispose();throw e;}
 }
 const releaseGeo=g=>{g.dispose();stats.geometryReleased++;};
 function prepare({phase,frame,part,priorGeo,nearWest,clear,realmAdmitted=false,terrainTopWorld=null,protectedOwner=false}){
   const index=frame.parts.indexOf(part);
   const key=phase+':'+frame.id+':'+index,g=catalog.get(key);
   if(!g)return null;
   stats.activePrior++;
   const made=[];
   try{
     if(seen.has(key)||protectedOwner||index<0||!same(g.priorPart,part)||!same(g.sourceRing,frame.sourceRing))throw Error('prior identity');
     const count=priorGeo?.attributes?.position?.count;
     if(count!==36||typeof nearWest!=='boolean')throw Error('actual prior mesh unavailable');
     if(g.sourceGround&&(!realmAdmitted||!same(g.sourceGround,frame.ground)))throw Error('realm admission');
     if(!g.sourceGround&&(frame.sourceHeight!==g.sourceHeight||frame.edgeIndex!==g.edgeIndex))throw Error('frame identity');
     if(typeof clear!=='function'||!clear(part)||!g.parts.every(clear))throw Error('live clearance');
     const capture={activeParts:[{key,sourceId:frame.id,phase,partIndex:index,nativePartId:part.id||key,part,sourceRing:frame.sourceRing,sourceHeight:frame.sourceHeight,edgeIndex:frame.edgeIndex,sourceGround:frame.ground,origin:frame.origin,tangent:frame.tangent,outward:frame.outward,protected:false,batchId:key,first:0,count}],openings:[],batches:[{id:key,vertexCount:count,nearWest,handle:priorGeo,positions:priorGeo.attributes.position.array}]};
     const ev={sourceId:frame.id,sourceRing:frame.sourceRing,sourceHeight:frame.sourceHeight,edgeIndex:frame.edgeIndex,sourceGround:frame.ground,priorActive:true,clearancePassed:true,ownerClearancePassed:true,terrainVerified:realmAdmitted,terrainTopWorld};
     verifyAdmission([g],capture,{[g.id]:ev},boxMesh,mapActiveParts);
     stats.verifiedPriorSpans++;
     const compiled=compile([g],boxMesh),mats=new Map(compiled.materials.map(m=>[m.key,m.descriptor]));
     for(const b of compiled.batches){
       const d=hostMeshDescriptor(b,mats,nearWest),geo=geometry(d);
       if(!geo)throw Error('geometry allocation');
       stats.geometryAllocated++;
       made.push({geo,role:d.material.role,sortKey:d.material.transparent?g.id+':'+b.id:null});
     }
     if(!made.length)throw Error('empty replacement');
     // No scene mutation or prior disposal occurs during prepare. All resources are new/owned.
     return {key,groupId:g.id,sourceId:g.sourceId,visualOwner:realmAdmitted?null:g.sourceId,made,parts:compiled.stats.parts,triangles:compiled.stats.triangles};
   }catch(e){
     for(const x of made)releaseGeo(x.geo);
     stats.held.push({key,reason:String(e)});
     return null;
   }
 }
 function commit(ticket,groups,priorGeo){
   if(!ticket)return false;
   if(seen.has(ticket.key)){for(const x of ticket.made)releaseGeo(x.geo);return false;}
   // Build the complete new map before changing the live pre-merge collection.
   const next=new Map(groups);
   try{
     for(const x of ticket.made){
       const k=x.sortKey?x.role+'|r02|'+x.sortKey:x.role;
       x.geo.userData.occlusionGroup=ticket.visualOwner;
       next.set(k,[...(next.get(k)||[]),x.geo]);
     }
   }catch(e){for(const x of ticket.made)releaseGeo(x.geo);stats.held.push({key:ticket.key,reason:String(e)});return false;}
   groups.clear();for(const [k,v] of next)groups.set(k,v);
   for(const x of ticket.made){pending.add(x.geo);stats.materialRoles[x.role]=(stats.materialRoles[x.role]||0)+1;}
   seen.add(ticket.key);stats.replaced++;stats.parts+=ticket.parts;stats.triangles+=ticket.triangles;stats.accepted.push(ticket.groupId);
   priorGeo.dispose();stats.priorDisposed++;return true;
 }
 function merged(geos){for(const g of geos)if(pending.delete(g))stats.geometryMerged++;}
 function dispose(){for(const g of pending)releaseGeo(g);pending.clear();}
 return {prepare,commit,merged,dispose,stats:()=>({...stats,held:stats.held.slice(),accepted:stats.accepted.slice(),materialRoles:{...stats.materialRoles},pending:pending.size})};
}
