// DD-10 A04B source-only optimization and isolated atomic intake contract.
// No scene attachment, collision/damage ownership, shader, terrain or staging changes.
// Host must supply actual live clearance/owner/terrain/opening evidence and atomically swap detached GPU resources separately.
import {boxMesh} from './authored-corridor-geometry.mjs';
import {ROWHOUSE_DETAILS,COMMERCIAL_DETAILS} from './authored-corridor-a02.mjs';
import {A04} from './authored-corridor-a04.mjs';
export const METADATA = {
  "schema": 1,
  "assignment": "P13-D06-ARCH-EXP A04B",
  "authorization": 7499485245,
  "claim": 7416129036,
  "base": "4224e0bdbe8e47c482a83270f50ab5b858c76b6a",
  "sourceBlobs": {
    "authored-corridor-geometry.mjs": "049a66e539521426410a6e2ba52bf2f69a5a79c9",
    "authored-corridor-a02.mjs": "6acd2682aa6a380b699ba8764048ffa044a76131",
    "authored-corridor-a03.mjs": "c75195f61c6a1249cc75d8ad47cd464c3ad52ca0",
    "authored-corridor-a04.mjs": "c2e23035a32d2341afba58d4a86bd35146ca47b3"
  },
  "offset": [
    255.88,
    -0.34,
    22.06
  ],
  "coordinateSpace": "viewer local; apply existing root once",
  "activation": "off by default, detached registry only, host owns scene resource swap; no source-wide runtime activation",
  "materialPolicy": "exact shader/opacity/night/backing signature, vertex colors sRGB converted to linear by host, per-source visual group, individual transparent sort unit",
  "priorIdentity": "phase:sourceId:priorPartIndex; A02/A03 native part ID checked as part of exact descriptor; host must map exact active prior geometry; no fabricated aliases",
  "validation": {
    "checks": 18738,
    "extension": {
      "remainingBefore": 44,
      "refined": 32,
      "held": 12,
      "scopedRefinedAfter": 102,
      "scopedTotal": 114,
      "replacements": 543,
      "parts": 1058,
      "roles": {
        "lit-window-backing-refined": 52,
        "window-sill-shadow": 202,
        "window-sill-cap": 202,
        "window-lintel-shadow": 202,
        "window-lintel-cap": 202,
        "roof-cornice-shadow": 32,
        "roof-cornice-cap": 32,
        "commercial-fascia-shadow": 7,
        "commercial-fascia-cap": 7,
        "door-leaf-core": 24,
        "door-inset-panel": 48,
        "door-lintel-shadow": 24,
        "door-lintel-cap": 24
      },
      "containmentChecks": 1058,
      "pairChecks": 539,
      "exactPriorChecks": 543
    },
    "a04Before": {
      "parts": 1708,
      "unculledTriangles": 20496,
      "triangles": 20496,
      "culledFaces": 0,
      "opaqueBatches": 198,
      "transparentBatches": 46,
      "materialKeys": 8,
      "batches": 244,
      "faceChecks": 0
    },
    "a04Optimized": {
      "parts": 1708,
      "unculledTriangles": 20496,
      "triangles": 18000,
      "culledFaces": 1248,
      "opaqueBatches": 198,
      "transparentBatches": 46,
      "materialKeys": 8,
      "batches": 244,
      "faceChecks": 624
    },
    "extensionOptimized": {
      "parts": 1058,
      "unculledTriangles": 12696,
      "triangles": 12696,
      "culledFaces": 0,
      "opaqueBatches": 90,
      "transparentBatches": 0,
      "materialKeys": 3,
      "batches": 90,
      "faceChecks": 0
    },
    "combined": {
      "parts": 2766,
      "unculledTriangles": 33192,
      "triangles": 30696,
      "culledFaces": 1248,
      "opaqueBatches": 288,
      "transparentBatches": 46,
      "materialKeys": 9,
      "batches": 334,
      "faceChecks": 624
    }
  }
};
export function buildExtension(A04,ROWHOUSE_DETAILS,COMMERCIAL_DETAILS){
 const round=n=>Math.round(n*1e6)/1e6, clone=x=>JSON.parse(JSON.stringify(x)), bounds=p=>p.center.map((n,i)=>[n-p.size[i]/2,n+p.size[i]/2]), rgb=(c,f)=>[16,8,0].reduce((n,s)=>n+(Math.round(((c>>s)&255)*f)<<s),0);
 const source=new Map([...ROWHOUSE_DETAILS,...COMMERCIAL_DETAILS].map(x=>[x.id,x])), groups=[], inventory=[],roles={};let containmentChecks=0,pairChecks=0,exactPriorChecks=0;
 for(const entry of A04.inventory){
   if(entry.a04Parts){inventory.push({...entry,a04bStatus:"A04-preserved",a04bParts:0});continue;}
   const f=source.get(entry.id);
   if(!f||!entry.detailAfter){inventory.push({...entry,a04bStatus:"held; no admitted A02 profile",a04bParts:0});continue;}
   let count=0;
   for(let j=0;j<f.parts.length;j++){
     const p=f.parts[j],bb=bounds(p),[u,y,n]=p.center,[w,h,depth]=p.size,id=f.id+":a04b:A02:"+j;
     let parts=[];
     const make=(role,center,size,color,extra={})=>({...p,id:id+":"+parts.length,role,center:center.map(round),size:size.map(round),color,...extra,occlusionGroup:f.id,requiresClearance:true});
     if(["window-sill","window-lintel","door-lintel","roof-cornice","commercial-fascia"].includes(p.role)){
       // Preserve the original external envelope and keep a full-width structural course.
       const split=bb[1][0]+h*.43;
       parts.push(make(p.role+"-shadow",[u,(bb[1][0]+split)/2,n],[w,split-bb[1][0],depth*.78],rgb(p.color,.83)));
       parts.push(make(p.role+"-cap",[u,(split+bb[1][1])/2,n],[w,bb[1][1]-split,depth],p.color));
     }else if(p.role==="door-leaf"){
       // Shallow panel relief on existing A02 door, never a fabricated shell opening.
       const skin=Math.min(.008,depth*.3),front=bb[2][1];
       parts.push(make("door-leaf-core",[u,y,(bb[2][0]+front-skin)/2],[w,h,depth-skin],p.color));
       for(const v of [-.23,.23])parts.push(make("door-inset-panel",[u,y+v*h,front-skin/2],[w*.76,h*.38,skin],rgb(p.color,.88)));
     }else if(p.role==="window-backing"&&p.opaqueBacking===true&&p.nightEmissive>0){
       parts.push(make("lit-window-backing-refined",p.center,p.size,p.color,{nightEmissive:Math.min(.65,p.nightEmissive+.08),opaqueBacking:true}));
     }else continue;
     for(let k=0;k<parts.length;k++){
       const q=parts[k],qb=bounds(q);containmentChecks++;
       if(q.size.some(v=>!Number.isFinite(v)||v<=0)||qb.some(([l,r],i)=>l<bb[i][0]-2e-6||r>bb[i][1]+2e-6))throw Error("extension envelope "+id);
       for(let l=0;l<k;l++){pairChecks++;const ob=bounds(parts[l]);if(qb.every(([lo,hi],i)=>Math.min(hi,ob[i][1])-Math.max(lo,ob[i][0])>2e-6))throw Error("extension overlap "+id);}
       roles[q.role]=(roles[q.role]||0)+1;
     }
     exactPriorChecks++;if(!p.id||p.occlusionGroup!==f.id)throw Error("source part identity");
     groups.push({id,sourceId:f.id,priorPhase:"A02",priorPartIndex:j,priorPart:clone(p),existingOwnerId:null,requiresPriorPartActive:true,requiresExactSourceMatch:true,requiresLiveClearance:true,sourceRing:clone(f.sourceRing),sourceHeight:f.sourceHeight,edgeIndex:f.edgeIndex,origin:clone(f.origin),tangent:clone(f.tangent),outward:clone(f.outward),coordinateSpace:"facade-local u,y,n",parts,transaction:"replace exact prior part atomically; no new opening, owner or footprint"});
     count+=parts.length;
   }
   inventory.push({...entry,a04bStatus:count?"A04B-source-refinement":"held; no supported prior part",a04bParts:count,a04bIntegrated:false});
 }
 const summary={remainingBefore:inventory.filter(x=>!x.a04Parts).length,refined:inventory.filter(x=>x.a04bParts>0).length,held:inventory.filter(x=>!x.a04Parts&&!x.a04bParts).length,scopedRefinedAfter:inventory.filter(x=>x.a04Parts||x.a04bParts).length,scopedTotal:inventory.length,replacements:groups.length,parts:groups.reduce((n,g)=>n+g.parts.length,0),roles,containmentChecks,pairChecks,exactPriorChecks};
 return {groups,inventory,summary};
}
export function compileBatches(records,boxMesh,{cullInternal=true}={}){
 // Host uses vertexColors with linear conversion from packed sRGB; material shared by exact shader/opacity/emissive signature.
 // Keep each translucent pane as its own sort unit, and every source visual group separate.
 const materials=new Map(),batches=new Map(),ids=new Set(),groupIds=new Set(),stats={parts:0,unculledTriangles:0,triangles:0,culledFaces:0,opaqueBatches:0,transparentBatches:0,materialKeys:0,batches:0,faceChecks:0};
 const material=(p)=>({role:p.materialRole||p.material||"paint",variant:p.material||null,opacity:p.opacity??1,nightEmissive:p.nightEmissive??0,opaqueBacking:p.opaqueBacking===true,vertexColors:true,colorSpace:"srgb-packed-to-linear-at-upload"});
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
 for(const g of records){
   if(groupIds.has(g.id))throw Error("duplicate group "+g.id);groupIds.add(g.id);
   const faces=[],faceMap=new Map();
   for(const p of g.parts){
     if(ids.has(p.id)||p.occlusionGroup!==g.sourceId||p.size.some(v=>!(v>0)&&Number.isFinite(v)))throw Error("bad part "+p.id);ids.add(p.id);
     const mat=material(p),mkey=JSON.stringify(mat),transparent=mat.opacity<1,canCull=!transparent&&!/glass/i.test(mat.role+" "+mat.variant);
     if(!Number.isFinite(mat.opacity)||mat.opacity<0||mat.opacity>1||!Number.isFinite(mat.nightEmissive))throw Error("material scalar");
     materials.set(mkey,mat);
     const batchKey=JSON.stringify([g.sourceId,mkey,transparent?p.id:null]);
     const mesh=boxMesh(p,g.sourceGround?null:g);
     if(mesh.positions.length!==24||mesh.indices.length!==36||mesh.positions.some(x=>!Number.isFinite(x)))throw Error("bad box mesh");
     stats.parts++;stats.unculledTriangles+=12;
     const points=Array.from({length:8},(_,i)=>mesh.positions.slice(i*3,i*3+3));
     for(let i=0;i<36;i+=6){
       const idx=mesh.indices.slice(i,i+6),pts=idx.map(j=>points[j]);
       const normal=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])),len=Math.hypot(...normal);
       if(!(len>0))throw Error("degenerate face "+p.id);
       const unit=normal.map(x=>x/len);
       const key=[...new Set(pts.map(v=>JSON.stringify(v)))].sort().join("|");
       const face={p,g,mkey,batchKey,transparent,canCull,pts,unit,key,removed:false};
       faces.push(face);
       if(canCull){if(!faceMap.has(key))faceMap.set(key,[]);faceMap.get(key).push(face);}
     }
   }
   // Only remove exactly coincident full opposite faces of distinct opaque boxes within one atomic group.
   // Never remove a face shared across separately activated groups, transparent parts, or partial overlaps.
   if(cullInternal)for(const pair of faceMap.values()){
     if(pair.length!==2)continue;stats.faceChecks++;
     const [a,b]=pair;if(a.p.id===b.p.id||dot(a.unit,b.unit)>-.999999)continue;
     a.removed=b.removed=true;stats.culledFaces+=2;
   }
   for(const f of faces){
     if(f.removed)continue;
     let out=batches.get(f.batchKey);
     if(!out){out={id:f.batchKey,sourceId:g.sourceId,materialKey:f.mkey,transparent:f.transparent,positions:[],normals:[],colorsSRGB:[],ranges:[]};batches.set(f.batchKey,out);}
     const first=out.positions.length/3;
     for(const pt of f.pts){out.positions.push(...pt);out.normals.push(...f.unit);out.colorsSRGB.push((f.p.color>>16)&255,(f.p.color>>8)&255,f.p.color&255);}
     const prev=out.ranges[out.ranges.length-1];
     if(prev&&prev.partId===f.p.id&&prev.groupId===g.id&&prev.first+prev.count===first)prev.count+=6;else out.ranges.push({groupId:g.id,partId:f.p.id,first,count:6});
     stats.triangles+=2;
   }
 }
 const result=[...batches.values()];
 for(const b of result){if(b.transparent)stats.transparentBatches++;else stats.opaqueBatches++;if(b.positions.length!==b.normals.length||b.positions.length!==b.colorsSRGB.length||b.positions.length%9||b.positions.some(v=>!Number.isFinite(v)))throw Error("batch invalid");}
 stats.batches=result.length;stats.materialKeys=materials.size;
 if(stats.unculledTriangles-stats.triangles!==2*stats.culledFaces)throw Error("cull accounting");
 return {batches:result,materials:[...materials].map(([key,descriptor])=>({key,descriptor})),stats};
}
export function createAtomicIntake(initialEntries,authorizedRecords,boxMesh){
 // Pure detached visual-part registry. Host owns actual scene/resource swap, culling and disposal.
 // All source records and evidence are immutable snapshots; no mutation of active registry on failed prepare.
 const copy=x=>JSON.parse(JSON.stringify(x)), freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){Object.freeze(x);for(const v of Object.values(x))freeze(v);}return x;}, same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const priorKey=g=>g.priorPhase+":"+g.sourceId+":"+g.priorPartIndex;
 const catalog=new Map();
 for(const g of authorizedRecords){if(catalog.has(g.id))throw Error("duplicate catalog group");catalog.set(g.id,freeze(copy(g)));}
 const initial=freeze(copy(initialEntries));if(new Set(initial.map(x=>x.key)).size!==initial.length)throw Error("duplicate initial key");
 let snapshot=freeze({revision:0,entries:initial,compiled:null,enabled:false}),active=null,pending=new WeakMap();
 function prepare(groupIds,evidenceById,{enabled=true,compile=compileBatches}={}){
   if(!enabled){if(active)throw Error("disable active transaction by rollback");return null;}
   if(active||snapshot.enabled)throw Error("intake already active");
   if(!Array.isArray(groupIds)||!groupIds.length||new Set(groupIds).size!==groupIds.length)throw Error("invalid selection");
   const previous=snapshot, map=new Map(previous.entries.map(x=>[x.key,x])), records=[];
   for(const id of groupIds){
     const g=catalog.get(id),e=evidenceById[id];
     if(!g||!e||e.sourceId!==g.sourceId||e.priorPhase!==g.priorPhase||e.priorActive!==true||e.clearancePassed!==true||e.ownerClearancePassed!==true||!same(e.sourceRing,g.sourceRing))throw Error("source/clearance gate "+id);
     if(g.sourceGround){if(e.terrainVerified!==true||!same(e.sourceGround,g.sourceGround))throw Error("terrain gate "+id);}
     else if(e.sourceHeight!==g.sourceHeight||e.edgeIndex!==g.edgeIndex)throw Error("edge/height gate "+id);
     if(g.requiresActiveA01WallCut&&e.openingVerified!==true)throw Error("opening gate "+id);
     if(g.priorPart){
       const key=priorKey(g),old=map.get(key);
       if(!old||old.sourceId!==g.sourceId||old.phase!==g.priorPhase||old.partIndex!==g.priorPartIndex||!same(old.part,g.priorPart)||e.priorKey!==key||(g.priorPart.id&&old.part.id!==g.priorPart.id))throw Error("exact prior ID/geometry gate "+id);
       map.delete(key);
     }
     for(const p of g.parts){if(map.has(p.id))throw Error("duplicate candidate "+p.id);map.set(p.id,{key:p.id,sourceId:g.sourceId,phase:"A04-family",part:p,groupId:g.id});}
     records.push(g);
   }
   const compiled=compile(records,boxMesh);
   if(!compiled||!Array.isArray(compiled.batches))throw Error("compile failed");
   const next=freeze({revision:previous.revision+1,entries:[...map.values()].map(copy),compiled:copy(compiled),enabled:true});
   const ticket=freeze({revision:previous.revision,groupIds:groupIds.slice(),compiled:next.compiled});
   pending.set(ticket,{previous,next});return ticket;
 }
 function commit(ticket){
   const item=ticket&&pending.get(ticket);
   if(!item||item.previous!==snapshot||active)throw Error("stale or foreign ticket");
   pending.delete(ticket);
   const handle=freeze({revision:item.next.revision,groupIds:ticket.groupIds.slice()});active={handle,previous:item.previous,next:item.next};snapshot=item.next;return handle;
 }
 function rollback(handle){
   if(!active||handle!==active.handle||snapshot!==active.next)throw Error("stale or foreign rollback");
   // Restore exact previous entries and compiled resource reference. Increment revision to invalidate old tickets.
   snapshot=freeze({...active.previous,revision:snapshot.revision+1});active=null;pending=new WeakMap();return snapshot;
 }
 return Object.freeze({read:()=>snapshot,prepare,commit,rollback,disable:()=>active?rollback(active.handle):snapshot});
}
export function runA04BTests(A04,ROWHOUSE_DETAILS,COMMERCIAL_DETAILS,boxMesh){
 const ext=buildExtension(A04,ROWHOUSE_DETAILS,COMMERCIAL_DETAILS),a04=[...A04.replacements,...A04.additions],all=[...a04,...ext.groups];
 const before=compileBatches(a04,boxMesh,{cullInternal:false}),after=compileBatches(a04,boxMesh),full=compileBatches(all,boxMesh),extension=compileBatches(ext.groups,boxMesh);
 let checks=0;const assert=(x,m)=>{checks++;if(!x)throw Error(m);},throws=(fn,m)=>{let ok=false;try{fn()}catch(e){ok=true;}assert(ok,m);};
 assert(ext.summary.refined===32&&ext.summary.held===12&&ext.summary.scopedRefinedAfter===102,"fixed scope");
 assert(before.stats.parts===1708&&before.stats.triangles===20496&&after.stats.triangles<before.stats.triangles,"optimization");
 assert(after.stats.batches<=before.stats.batches&&after.stats.materialKeys<=before.stats.materialKeys,"batch/material regression");
 const key=g=>g.priorPhase+":"+g.sourceId+":"+g.priorPartIndex;
 const prior=all.filter(g=>g.priorPart).map(g=>({key:key(g),sourceId:g.sourceId,phase:g.priorPhase,partIndex:g.priorPartIndex,part:g.priorPart}));
 const sentinel={key:"unrelated-owner",sourceId:"protected-owner",phase:"legacy",part:{value:"unchanged"}};
 const evidence=Object.fromEntries(all.map(g=>[g.id,{sourceId:g.sourceId,priorPhase:g.priorPhase,priorActive:true,clearancePassed:true,ownerClearancePassed:true,sourceRing:g.sourceRing,sourceHeight:g.sourceHeight,edgeIndex:g.edgeIndex,sourceGround:g.sourceGround,terrainVerified:true,openingVerified:true,priorKey:g.priorPart?key(g):null}]));
 const store=createAtomicIntake([...prior,sentinel],all,boxMesh),initial=store.read(),ids=all.map(g=>g.id);
 assert(store.prepare(ids,evidence,{enabled:false})===null&&store.read()===initial,"off parity");
 for(const g of all){
   const bad={...evidence[g.id]};
   for(const [field,value] of [["sourceId","bad"],["priorPhase","bad"],["sourceRing",[]],["priorActive",false],["clearancePassed",false],["ownerClearancePassed",false],...(g.sourceGround?[["terrainVerified",false],["sourceGround",{}]]:[["edgeIndex",-1],["sourceHeight",-1]]),...(g.priorPart?[["priorKey","wrong"]]:[]),...(g.requiresActiveA01WallCut?[["openingVerified",false]]:[])]){
      throws(()=>store.prepare([g.id],{[g.id]:{...bad,[field]:value}}),"gate "+field);assert(store.read()===initial,"failure unchanged");
   }
 }
 throws(()=>store.prepare(ids,evidence,{compile(){throw Error("injected resource failure");}}),"compile failure");assert(store.read()===initial,"compile rollback");
 const ticket=store.prepare(ids,evidence),stale=store.prepare([ids[0]],evidence);
 assert(store.read()===initial,"prepare detached");const handle=store.commit(ticket);
 assert(store.read().enabled&&store.read().entries.length===full.stats.parts+1,"full activation count");
 assert(store.read().entries.some(x=>x.key===sentinel.key&&JSON.stringify(x)===JSON.stringify(sentinel)),"protected sentinel");
 assert(!store.read().entries.some(x=>prior.some(p=>p.key===x.key)),"no duplicate prior");
 throws(()=>store.commit(stale),"stale ticket");throws(()=>store.prepare(ids,evidence),"double mount");
 const restored=store.rollback(handle);assert(!restored.enabled&&JSON.stringify(restored.entries)===JSON.stringify(initial.entries),"exact rollback");
 assert(store.disable()===restored,"idempotent off");throws(()=>store.rollback(handle),"stale rollback");throws(()=>store.commit(ticket),"stale commit after rollback");
 const g=all.find(x=>x.priorPart),wrong=prior.map(x=>x.key===key(g)?{...x,part:{...x.part,color:0}}:x),badStore=createAtomicIntake(wrong,all,boxMesh);throws(()=>badStore.prepare([g.id],evidence),"wrong exact prior geometry");
 const dupStore=createAtomicIntake([...prior,{key:g.parts[0].id,sourceId:g.sourceId,phase:"existing",part:g.parts[0]}],all,boxMesh);throws(()=>dupStore.prepare([g.id],evidence),"existing candidate duplicate");
 return {checks,extension:ext.summary,a04Before:before.stats,a04Optimized:after.stats,extensionOptimized:extension.stats,combined:full.stats};
}
export function getA04B(){return buildExtension(A04,ROWHOUSE_DETAILS,COMMERCIAL_DETAILS);}
export function createA04FamilyIntake(initialEntries){return createAtomicIntake(initialEntries,[...A04.replacements,...A04.additions,...getA04B().groups],boxMesh);}
export function testA04B(){return runA04BTests(A04,ROWHOUSE_DETAILS,COMMERCIAL_DETAILS,boxMesh);}
// DD03: invoke testA04B() from Node ESM, stage selected groups only after live evidence, compile off startup critical path.
// Use existing visual owner fades and shared materials, per-pane sorting, source-local root, and one PERF01. Do not mount both old/new.
// prepare() builds detached data; renderer must allocate resources off-scene and atomically swap at frame boundary or keep old resources.
// rollback()/disable() restore prior registry exactly; host must retain old scene resources until rollback window closes. No GPU success implied.
