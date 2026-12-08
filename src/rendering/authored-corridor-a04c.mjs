// DD-10 A04C: detached host adapter and source-only detail extension, no runtime mounting.
import {FACADES,PUBLIC_REALM,boxMesh} from './authored-corridor-geometry.mjs';
import {NEW_PROFILES,ENHANCEMENTS} from './authored-corridor-a03.mjs';
import {A04} from './authored-corridor-a04.mjs';
import {getA04B,compileBatches} from './authored-corridor-a04b.mjs';
export const METADATA = {
  "schema": 1,
  "assignment": "P13-D06-ARCH-EXP A04C",
  "authorization": 7506203356,
  "claim": 7416129036,
  "base": "1de76be6acc21c5d10ccc6b17e5b6c72300f375b",
  "sourceBlobs": {
    "authored-corridor-geometry.mjs": "049a66e539521426410a6e2ba52bf2f69a5a79c9",
    "authored-corridor-a02.mjs": "6acd2682aa6a380b699ba8764048ffa044a76131",
    "authored-corridor-a03.mjs": "c75195f61c6a1249cc75d8ad47cd464c3ad52ca0",
    "authored-corridor-a04.mjs": "c2e23035a32d2341afba58d4a86bd35146ca47b3",
    "authored-corridor-a04b.mjs": "256386c9d355123c298dd1f1e1c9485d03626017"
  },
  "hostReference": {
    "staging": "8923d291ff5efcd8bef6eceb08fbc21832c295b8",
    "restoration": "b697ef7ee81d7e5300121fb9e69e0cc3b1ee22a4",
    "expandedArchitectureBlob": "9b662d0c71418c61c05c0dcb5618af1b7df4582f"
  },
  "offset": [
    255.88,
    -0.34,
    22.06
  ],
  "policy": "detached source only; actual host must instrument admitted per-part ranges before merge, protect prior resources and use synchronous atomic CAS; no new footprints or renderer",
  "validation": {
    "checks": 3089,
    "mappedGroups": 1200,
    "priorParts": 1177,
    "openingWitnesses": 23,
    "hostDescriptors": 334,
    "hostMaterialRoles": 9,
    "combinedTriangles": 34536,
    "combinedPrimitiveCount": 3086,
    "fullLifetime": {
      "retained": 0,
      "alloc": 465,
      "disposed": 465,
      "acq": 22,
      "rel": 22,
      "liveGeo": 0,
      "liveMat": 0,
      "log": [
        "next",
        "initial"
      ]
    },
    "extension": {
      "buildings": 45,
      "scopedBuildings": 43,
      "realmSites": 3,
      "groups": 160,
      "parts": 320,
      "netAddedParts": 160,
      "held": 12,
      "roles": {
        "storefront-header-shadow-course": 23,
        "storefront-header-cap-course": 23,
        "storefront-bulkhead-shadow-course": 46,
        "storefront-bulkhead-cap-course": 46,
        "entry-panel-shadow-course": 23,
        "entry-panel-cap-course": 23,
        "cornice-bracket-shadow-course": 37,
        "cornice-bracket-cap-course": 37,
        "masonry-belt-shadow-course": 7,
        "masonry-belt-cap-course": 7,
        "porch-fascia-shadow-course": 5,
        "porch-fascia-cap-course": 5,
        "planter-shadow-course": 19,
        "planter-cap-course": 19
      },
      "containment": 320,
      "pairs": 160
    }
  }
};
export function buildA04C(FACADES,PUBLIC_REALM,NEW_PROFILES,ENHANCEMENTS,A04,A04B){
 const clone=x=>JSON.parse(JSON.stringify(x)), round=x=>Math.round(x*1e6)/1e6, bounds=p=>p.center.map((n,i)=>[n-p.size[i]/2,n+p.size[i]/2]),shade=(c,k)=>[16,8,0].reduce((n,s)=>n+(Math.round(((c>>s)&255)*k)<<s),0);
 const key=(phase,id,i)=>phase+":"+id+":"+i;
 const occupied=new Set([...A04.replacements,...A04B.groups].map(g=>key(g.priorPhase,g.sourceId,g.priorPartIndex)));
 const held=new Set(A04B.inventory.filter(x=>!x.a04Parts&&!x.a04bParts).map(x=>x.id));
 const groups=[],roles={},owners=new Set(),realm=new Set();let containment=0,pairs=0;
 function refine(f,p,i,phase,parts){
   const priorKey=key(phase,f.id,i);if(occupied.has(priorKey)||held.has(f.id))return;
   occupied.add(priorKey);const id=f.id+":a04c:"+phase+":"+i,bb=bounds(p);
   const built=parts.map((q,j)=>({...q,id:id+":"+j,occlusionGroup:f.id,requiresClearance:true}));
   for(let j=0;j<built.length;j++){
     const q=built[j],qb=bounds(q);containment++;
     if(q.size.some(v=>!Number.isFinite(v)||v<=0)||qb.some(([lo,hi],k)=>lo<bb[k][0]-2e-6||hi>bb[k][1]+2e-6))throw Error("containment "+id);
     for(let k=0;k<j;k++){pairs++;const rb=bounds(built[k]);if(qb.every(([l,h],m)=>Math.min(h,rb[m][1])-Math.max(l,rb[m][0])>2e-6))throw Error("overlap "+id);}
     roles[q.role]=(roles[q.role]||0)+1;
   }
   const isRealm=phase==="A01-realm";(isRealm?realm:owners).add(f.id);
   groups.push({id,sourceId:f.id,priorPhase:phase,priorPartIndex:i,priorPart:clone(p),existingOwnerId:null,requiresPriorPartActive:true,requiresExactSourceMatch:true,requiresLiveClearance:true,sourceRing:clone(f.sourceRing),...(isRealm?{sourceGround:clone(f.ground),coordinateSpace:"viewer-local xyz"}:{sourceHeight:f.sourceHeight,edgeIndex:f.edgeIndex,origin:clone(f.origin),tangent:clone(f.tangent),outward:clone(f.outward),coordinateSpace:"facade-local u,y,n"}),parts:built,transaction:"exact prior envelope replacement; no new footprint, opening or owner"});
 }
 function horizontal(p,role,material,ratio=.32,depth=.78){
   const [u,y,n]=p.center,[w,h,d]=p.size,lo=y-h/2,cut=lo+h*ratio,hi=y+h/2;
   return [{...p,role:role+"-shadow-course",materialRole:material,center:[u,(lo+cut)/2,n].map(round),size:[w,cut-lo,d*depth].map(round),color:shade(p.color,.82)},{...p,role:role+"-cap-course",materialRole:material,center:[u,(cut+hi)/2,n].map(round),size:[w,hi-cut,d].map(round)}];
 }
 for(const f of FACADES)for(let i=0;i<f.parts.length;i++){
   const p=f.parts[i];
   if(p.role==="bulkhead")refine(f,p,i,"A01",horizontal(p,"storefront-bulkhead","masonry",.26,.79));
   else if(p.role==="entry-upper-panel")refine(f,p,i,"A01",horizontal(p,"entry-panel","metal",.35,.7));
   else if(p.role==="header")refine(f,p,i,"A01",horizontal(p,"storefront-header","masonry",.17,.88));
 }
 for(const f of [...NEW_PROFILES,...ENHANCEMENTS])for(let i=0;i<f.parts.length;i++){
   const p=f.parts[i];
   if(p.role==="porch-fascia")refine(f,p,i,"A03",horizontal(p,"porch-fascia",p.materialRole||"paint",.35,.75));
   else if(p.role==="commercial-belt-course")refine(f,p,i,"A03",horizontal(p,"masonry-belt",p.materialRole||"masonry",.37,.82));
   else if(p.role==="cornice-bracket")refine(f,p,i,"A03",horizontal(p,"cornice-bracket",p.materialRole||"masonry",.52,.72));
 }
 for(const f of PUBLIC_REALM)for(let i=0;i<f.parts.length;i++){
   const p=f.parts[i];
   if(p.role==="landscape-planter")refine(f,p,i,"A01-realm",horizontal(p,"planter", "concrete",.77,.83));
 }
 const inventory=A04B.inventory.map(x=>({...x,a04cGroups:groups.filter(g=>g.sourceId===x.id).length,a04cParts:groups.filter(g=>g.sourceId===x.id).reduce((n,g)=>n+g.parts.length,0),a04cIntegrated:false,a04cStatus:held.has(x.id)?"held-preserved":owners.has(x.id)?"additional-source-refinement":"preserved"}));
 const parts=groups.reduce((n,g)=>n+g.parts.length,0);
 return {groups,inventory,realmInventory:PUBLIC_REALM.map(f=>({id:f.id,name:f.name,groups:groups.filter(g=>g.sourceId===f.id).length,parts:groups.filter(g=>g.sourceId===f.id).reduce((n,g)=>n+g.parts.length,0)})),summary:{buildings:owners.size,scopedBuildings:inventory.filter(x=>x.a04cParts).length,realmSites:realm.size,groups:groups.length,parts,netAddedParts:parts-groups.length,held:held.size,roles,containment,pairs}};
}
export function materialForHost(d,nearWest){
 // These are exact role strings accepted by the pinned C02 roleMaterial(role,west).
 if(typeof nearWest!=="boolean"||!d||d.vertexColors!==true||!Number.isFinite(d.opacity)||d.opacity<=0||d.opacity>1||!Number.isFinite(d.nightEmissive)||d.nightEmissive<0||d.nightEmissive>1)throw Error("material evidence");
 let role;
 if(d.opacity<1){if(d.nightEmissive>0||d.opaqueBacking||!["glass","upperGlass"].includes(d.role))throw Error("unsupported transparent combination");role="glass:"+d.opacity;}
 else if(d.nightEmissive>0)role="lit:"+d.nightEmissive;
 else if(/glass/i.test(d.role)||/glass/i.test(d.variant||""))role="opaqueGlass";
 else if(["masonry","metal","paint","concrete","roofing","interior","ground","foliage","asphalt"].includes(d.role))role=d.role==="roofing"||d.role==="interior"?"masonry":d.role;
 else throw Error("unknown material role "+d.role);
 return {role,nearWest,key:role+":"+Number(nearWest),transparent:d.opacity<1,nightGlow:d.nightEmissive};
}
export function hostMeshDescriptor(batch,materials,nearWest){
 const m=materials.get(batch.materialKey);if(!m)throw Error("missing material descriptor");
 const material=materialForHost(m,nearWest);
 if(material.transparent!==batch.transparent)throw Error("transparent sort mismatch");
 const srgb=v=>{if(!Number.isInteger(v)||v<0||v>255)throw Error("color byte");const x=v/255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4);};
 const count=batch.positions.length/3;
 if(!Number.isInteger(count)||count%3||batch.positions.length!==batch.normals.length||batch.positions.length!==batch.colorsSRGB.length||batch.positions.some(v=>!Number.isFinite(v))||batch.normals.some(v=>!Number.isFinite(v)))throw Error("mesh descriptor");
 let end=0;const visualGroupRanges=batch.ranges.map(r=>{if(r.first!==end||r.count<=0||r.count%3||!r.partId||!r.groupId)throw Error("range coverage");end+=r.count;return {group:batch.sourceId,first:r.first,count:r.count,partId:r.partId,transactionGroup:r.groupId};});
 if(end!==count)throw Error("incomplete ranges");
 return {id:batch.id,sourceId:batch.sourceId,material,position:Float32Array.from(batch.positions),normal:Float32Array.from(batch.normals),color:Float32Array.from(batch.colorsSRGB,srgb),visualGroupRanges,coordinateSpace:"viewer-local; root offset applied by host once"};
}
export function mapActiveParts(records,capture,evidence){
 // Captured from actual successful admission before merging. Building-level group ranges alone are insufficient.
 const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y), byKey=new Map(), occupied=new Map(), selected=[], seen=new Set();
 if(!capture||!Array.isArray(capture.activeParts)||!Array.isArray(capture.openings)||!Array.isArray(capture.batches)||!Array.isArray(records)||!records.length)throw Error("capture absent");
 const batches=new Map(capture.batches.map(b=>[b.id,b]));if(batches.size!==capture.batches.length)throw Error("duplicate batch");
 for(const p of capture.activeParts){
   if(byKey.has(p.key)||typeof p.batchId!=="string"||!Number.isInteger(p.first)||!Number.isInteger(p.count)||p.first<0||p.count!==36||p.first%3)throw Error("invalid active range");
   const b=batches.get(p.batchId);if(!b||p.first+p.count>b.vertexCount||!Number.isInteger(b.vertexCount)||b.vertexCount%3||typeof b.nearWest!=="boolean"||!b.handle||!p.nativePartId)throw Error("missing active batch");
   const prev=occupied.get(p.batchId)||[];if(prev.some(q=>Math.min(q.first+q.count,p.first+p.count)>Math.max(q.first,p.first)))throw Error("overlapping prior range");
   prev.push(p);occupied.set(p.batchId,prev);byKey.set(p.key,p);
 }
 for(const g of records){
   if(seen.has(g.id)||g.existingOwnerId!==null)throw Error("duplicate or protected candidate");seen.add(g.id);
   const ev=evidence[g.id];if(!ev||ev.sourceId!==g.sourceId||ev.clearancePassed!==true||ev.ownerClearancePassed!==true||ev.priorActive!==true||!same(ev.sourceRing,g.sourceRing))throw Error("clearance/source gate "+g.id);
   if(g.sourceGround){if(ev.terrainVerified!==true||!same(ev.sourceGround,g.sourceGround))throw Error("terrain gate");}
   else if(ev.edgeIndex!==g.edgeIndex||ev.sourceHeight!==g.sourceHeight)throw Error("edge/height gate");
   let prior=null,nearWest;
   if(g.priorPart){
     const key=g.priorPhase+":"+g.sourceId+":"+g.priorPartIndex,p=byKey.get(key);
     if(!p||p.protected!==false||p.sourceId!==g.sourceId||p.phase!==g.priorPhase||p.partIndex!==g.priorPartIndex||!same(p.part,g.priorPart)||!same(p.sourceRing,g.sourceRing)||(g.priorPart.id&&p.nativePartId!==g.priorPart.id)||(!g.sourceGround&&(p.edgeIndex!==g.edgeIndex||p.sourceHeight!==g.sourceHeight))||(g.sourceGround&&!same(p.sourceGround,g.sourceGround)))throw Error("exact admitted prior missing "+g.id);
     if(selected.some(x=>x.prior?.key===key))throw Error("prior double replacement");
     prior=p;nearWest=batches.get(p.batchId).nearWest;
   }else{
     const witnesses=capture.openings.filter(o=>o.sourceId===g.sourceId&&o.edgeIndex===g.edgeIndex&&o.sourceHeight===g.sourceHeight&&same(o.sourceRing,g.sourceRing)&&o.wallCutActive===true&&o.protected===false&&typeof o.nearWest==="boolean"&&o.openingHandle);
     if(witnesses.length!==1||ev.openingVerified!==true)throw Error("missing exact active wall opening");nearWest=witnesses[0].nearWest;
   }
   selected.push({record:g,prior,nearWest});
 }
 return selected;
}
export function createResourceIntake(host,authorizedRecords,compileBatches,boxMesh){
 // Host contract: capture() returns immutable exact active admission inventory with a stable scene token;
 // composeDetached() builds complete replacement scene state including unchanged vertex ranges;
 // compareSwap(old,new) is synchronous atomic CAS and must not mutate on false/throw.
 // retainScene/releaseScene protect all old host-owned resources during the rollback window.
 // acquireMaterial/releaseMaterial are host shared cache leases; never dispose shared material directly.
 const catalog=new Map(authorizedRecords.map(g=>[g.id,g]));if(catalog.size!==authorizedRecords.length)throw Error("duplicate authorization");
 let staged=null,active=null;const errors=[];
 function cleanup(bundle){
   if(!bundle||bundle.released)return;bundle.released=true;
   for(const geo of bundle.geometries.slice().reverse()){try{host.disposeGeometry(geo);}catch(e){errors.push("geometry disposal: "+String(e));}}
   for(const lease of bundle.materials.values()){try{host.releaseMaterial(lease);}catch(e){errors.push("material release: "+String(e));}}
   if(bundle.retained){try{host.releaseScene(bundle.base);}catch(e){errors.push("scene release: "+String(e));}}
 }
 function prepare(ids,evidence,{enabled=true}={}){
   if(!enabled){if(staged||active)throw Error("use cancel or rollback");return null;}
   if(staged||active||!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw Error("invalid transaction");
   const records=ids.map(id=>{const g=catalog.get(id);if(!g)throw Error("unknown source ID");return g;});
   const capture=host.capture(),base=capture.token;if(host.current()!==base)throw Error("stale capture");
   const selected=mapActiveParts(records,capture,evidence),bundle={base,geometries:[],materials:new Map(),retained:false,released:false,next:null};
   try{
     host.retainScene(base);bundle.retained=true;
     const meshes=[];
     for(const west of [false,true]){
       const subset=selected.filter(x=>x.nearWest===west).map(x=>x.record);if(!subset.length)continue;
       const compiled=compileBatches(subset,boxMesh),mats=new Map(compiled.materials.map(m=>[m.key,m.descriptor]));
       for(const b of compiled.batches){
         const descriptor=hostMeshDescriptor(b,mats,west),key=descriptor.material.key;
         if(!bundle.materials.has(key)){const lease=host.acquireMaterial(descriptor.material);if(!lease)throw Error("material lease failed");bundle.materials.set(key,lease);}
         const geo=host.allocateGeometry(descriptor);if(!geo)throw Error("geometry allocation failed");bundle.geometries.push(geo);
         meshes.push({descriptor,geometry:geo,materialLease:bundle.materials.get(key)});
       }
     }
     bundle.next=host.composeDetached(base,{remove:selected.filter(x=>x.prior).map(x=>x.prior),add:meshes,selected});
     if(!bundle.next||bundle.next===base||host.current()!==base)throw Error("host detached composition failed");
     const ticket=Object.freeze({ids:Object.freeze(ids.slice()),meshCount:meshes.length,materialLeases:bundle.materials.size});staged={ticket,bundle};return ticket;
   }catch(e){cleanup(bundle);throw e;}
 }
 function cancel(ticket){if(!staged||staged.ticket!==ticket)throw Error("stale cancel");const {bundle}=staged;staged=null;cleanup(bundle);}
 function commit(ticket){
   if(!staged||staged.ticket!==ticket||active)throw Error("stale commit");const {bundle}=staged;
   if(host.current()!==bundle.base){cancel(ticket);throw Error("stale host scene");}
   let ok=false;
   try{ok=host.compareSwap(bundle.base,bundle.next)===true;}catch(e){if(host.current()===bundle.base){cancel(ticket);}throw e;}
   if(!ok){if(host.current()===bundle.base){cancel(ticket);}throw Error("host swap rejected");}
   if(host.current()!==bundle.next)throw Error("host CAS contract violated");
   staged=null;const handle=Object.freeze({ticket});active={handle,bundle};return handle;
 }
 function rollback(handle){
   if(!active||active.handle!==handle)throw Error("stale rollback");const {bundle}=active;
   if(host.current()!==bundle.next||host.compareSwap(bundle.next,bundle.base)!==true||host.current()!==bundle.base)throw Error("rollback CAS rejected; retain live resources");
   active=null;cleanup(bundle);return bundle.base;
 }
 function disable(){if(staged)cancel(staged.ticket);if(active)return rollback(active.handle);return host.current();}
 return Object.freeze({prepare,commit,cancel,rollback,disable,status:()=>({staged:!!staged,active:!!active,cleanupErrors:errors.slice()})});
}
export function testA04C(A04,A04B,A04C,compileBatches,boxMesh){
 const all=[...A04.replacements,...A04.additions,...A04B.groups,...A04C.groups],byId=new Set(),priorKeys=new Set();let checks=0;
 const assert=(ok,m)=>{checks++;if(!ok)throw Error(m);},throws=(fn,m)=>{let ok=false;try{fn()}catch(e){ok=true;}assert(ok,m);};
 const key=g=>g.priorPhase+":"+g.sourceId+":"+g.priorPartIndex;
 for(const g of all){assert(!byId.has(g.id),"group unique");byId.add(g.id);if(g.priorPart){assert(!priorKeys.has(key(g)),"prior unique");priorKeys.add(key(g));}}
 const evidence=Object.fromEntries(all.map(g=>[g.id,{sourceId:g.sourceId,priorActive:true,clearancePassed:true,ownerClearancePassed:true,sourceRing:g.sourceRing,sourceHeight:g.sourceHeight,edgeIndex:g.edgeIndex,sourceGround:g.sourceGround,terrainVerified:true,openingVerified:true}]));
 const activeParts=all.filter(g=>g.priorPart).map((g,i)=>({key:key(g),sourceId:g.sourceId,phase:g.priorPhase,partIndex:g.priorPartIndex,nativePartId:g.priorPart.id||key(g),part:g.priorPart,sourceRing:g.sourceRing,sourceHeight:g.sourceHeight,edgeIndex:g.edgeIndex,sourceGround:g.sourceGround,protected:false,batchId:"prior:"+(i%3),first:Math.floor(i/3)*36,count:36}));
 const batches=Array.from({length:3},(_,i)=>({id:"prior:"+i,vertexCount:Math.ceil(activeParts.length/3)*36,nearWest:i%2===0,handle:{id:i}}));
 const openings=all.filter(g=>!g.priorPart).map(g=>({sourceId:g.sourceId,sourceRing:g.sourceRing,sourceHeight:g.sourceHeight,edgeIndex:g.edgeIndex,wallCutActive:true,protected:false,nearWest:true,openingHandle:{id:g.sourceId}}));
 const capture={token:{name:"initial"},activeParts,batches,openings};
 const mapped=mapActiveParts(all,capture,evidence);assert(mapped.length===all.length,"all candidate IDs mapped");
 const badOne=all.find(g=>g.priorPart),open=all.find(g=>!g.priorPart),realm=all.find(g=>g.sourceGround);
 for(const [field,v] of [["sourceId","wrong"],["sourceRing",[]],["clearancePassed",false],["ownerClearancePassed",false],["priorActive",false],["edgeIndex",-1],["sourceHeight",-1]])throws(()=>mapActiveParts([badOne],capture,{...evidence,[badOne.id]:{...evidence[badOne.id],[field]:v}}),"reject "+field);
 throws(()=>mapActiveParts([badOne],{...capture,activeParts:activeParts.filter(p=>p.key!==key(badOne))},evidence),"missing actual prior");
 throws(()=>mapActiveParts([badOne],{...capture,activeParts:activeParts.map(p=>p.key===key(badOne)?{...p,protected:true}:p)},evidence),"protected prior");
 throws(()=>mapActiveParts([badOne],{...capture,activeParts:activeParts.map(p=>p.key===key(badOne)?{...p,part:{...p.part,color:-1}}:p)},evidence),"prior geometry mismatch");
 throws(()=>mapActiveParts([open],{...capture,openings:[]},evidence),"no real opening");
 throws(()=>mapActiveParts([realm],capture,{...evidence,[realm.id]:{...evidence[realm.id],terrainVerified:false}}),"terrain");
 throws(()=>mapActiveParts([badOne],{...capture,activeParts:[...activeParts,{...activeParts[0],key:"other"}]},evidence),"range overlap");
 const compiled=compileBatches(all,boxMesh),mats=new Map(compiled.materials.map(m=>[m.key,m.descriptor]));
 let verts=0,materialKeys=new Set();
 for(const b of compiled.batches){const d=hostMeshDescriptor(b,mats,true);assert(d.position.length===d.color.length&&d.color.every(v=>v>=0&&v<=1),"linear colors");assert(d.visualGroupRanges.every(r=>r.group===b.sourceId),"group preserved");verts+=d.position.length/3;materialKeys.add(d.material.key);}
 assert(verts===compiled.stats.triangles*3,"triangle count");
 function fixture(fail={}){
   let current=capture.token,retained=0,alloc=0,disposed=0,acq=0,rel=0,swap=0;const liveGeo=new Set(),liveMat=new Set(),log=[];
   const host={current:()=>current,capture:()=>({...capture,token:current}),retainScene(){retained++;},releaseScene(){retained--;if(retained<0)throw Error("unbalanced scene");},acquireMaterial(m){if(fail.material===acq+1)throw Error("injected material");const lease={m,id:++acq};liveMat.add(lease);return lease;},releaseMaterial(l){if(!liveMat.delete(l))throw Error("double release");rel++;},allocateGeometry(d){if(fail.geometry===alloc+1)throw Error("injected geometry");const g={d,id:++alloc};liveGeo.add(g);return g;},disposeGeometry(g){if(!liveGeo.delete(g))throw Error("double dispose");disposed++;},composeDetached(base,plan){if(fail.compose)throw Error("injected compose");return {name:"next",base,plan};},compareSwap(old,next){swap++;if(fail.swap===swap||current!==old)return false;current=next;log.push(next.name);return true;}};
   return {host,stats:()=>({retained,alloc,disposed,acq,rel,liveGeo:liveGeo.size,liveMat:liveMat.size,log}),change:()=>{current={name:"external"};}};
 }
 const ids=all.map(g=>g.id),subset=[badOne.id,open.id,realm.id];
 const f=fixture(),t=createResourceIntake(f.host,all,compileBatches,boxMesh);
 assert(t.prepare(subset,evidence,{enabled:false})===null&&f.host.current()===capture.token,"off parity");
 const ticket=t.prepare(ids,evidence);assert(f.host.current()===capture.token&&f.stats().retained===1,"detached retains old");
 assert(ticket.meshCount>0&&ticket.materialLeases>0&&f.stats().liveGeo===ticket.meshCount&&f.stats().liveMat===ticket.materialLeases,"leases tracked");
 const handle=t.commit(ticket);assert(f.host.current().name==="next"&&f.stats().disposed===0,"commit retains resources");
 throws(()=>t.commit(ticket),"double commit");throws(()=>t.prepare(subset,evidence),"double prepare");
 assert(t.rollback(handle)===capture.token,"rollback exact token");assert(f.stats().liveGeo===0&&f.stats().liveMat===0&&f.stats().retained===0&&f.stats().alloc===f.stats().disposed&&f.stats().acq===f.stats().rel,"balanced lifetime");
 throws(()=>t.rollback(handle),"stale rollback");assert(t.disable()===capture.token,"off idempotent");
 const reuse=t.prepare(subset,evidence);t.cancel(reuse);assert(f.stats().liveGeo===0&&f.stats().liveMat===0,"cancel balanced");throws(()=>t.cancel(reuse),"double cancel");
 for(const fail of [{material:1},{material:2},{geometry:1},{geometry:2},{compose:true}]){
   const q=fixture(fail),v=createResourceIntake(q.host,all,compileBatches,boxMesh);throws(()=>v.prepare(ids,evidence),"injected preparation");assert(q.host.current()===capture.token&&q.stats().liveGeo===0&&q.stats().liveMat===0&&q.stats().retained===0,"failure released detached");
 }
 const reject=fixture({swap:1}),u=createResourceIntake(reject.host,all,compileBatches,boxMesh),rt=u.prepare(subset,evidence);throws(()=>u.commit(rt),"commit rejected");assert(reject.host.current()===capture.token&&reject.stats().liveGeo===0&&reject.stats().liveMat===0,"swap failure cleanup");
 const stale=fixture(),s=createResourceIntake(stale.host,all,compileBatches,boxMesh),st=s.prepare(subset,evidence);stale.change();throws(()=>s.commit(st),"stale scene");assert(stale.host.current().name==="external"&&stale.stats().liveGeo===0,"stale cleanup");
 const rb=fixture({swap:2}),w=createResourceIntake(rb.host,all,compileBatches,boxMesh),wh=w.commit(w.prepare(subset,evidence));throws(()=>w.rollback(wh),"rollback refused");assert(rb.host.current().name==="next"&&rb.stats().liveGeo>0&&rb.stats().retained===1,"failed rollback retains resources");assert(w.rollback(wh)===capture.token&&rb.stats().liveGeo===0,"rollback retry");
 return {checks,mappedGroups:mapped.length,priorParts:activeParts.length,openingWitnesses:openings.length,hostDescriptors:compiled.stats.batches,hostMaterialRoles:materialKeys.size,combinedTriangles:compiled.stats.triangles,combinedPrimitiveCount:compiled.stats.parts,fullLifetime:f.stats(),extension:A04C.summary};
}
export function getA04C(){return buildA04C(FACADES,PUBLIC_REALM,NEW_PROFILES,ENHANCEMENTS,A04,getA04B());}
export function createA04CHostIntake(host){return createResourceIntake(host,[...A04.replacements,...A04.additions,...getA04B().groups,...getA04C().groups],compileBatches,boxMesh);}
export function testA04CHandoff(){return testA04C(A04,getA04B(),getA04C(),compileBatches,boxMesh);}
// DD03: capture exact admitted A01/A02/A03 per-part source key, source frame, batch ID/native handle, vertex span and opening witness before merge. Existing visualGroupRanges alone cannot prove active parts. Rebuild affected merged batches off-scene including unaffected ranges; retain prior scene until rollback/disposal, use existing material cache/atmosphere/night controller and root transform. Host contract must be implemented/tested in actual renderer; no GPU or native certification here. Do not activate speculative held IDs or make this a restoration delivery dependency.
