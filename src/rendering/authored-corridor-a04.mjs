// DD-10 A04: candidate-only architectural detail, generated from exact A01/A03 source geometry.
// No runtime mounting, shader, new owner, collision or geography authority. Existing source modules remain unchanged.
// Interior geometry is generic; never imply surveyed furnishings. Upper windows remain opaque-backed.
import {FACADES,PUBLIC_REALM,boxMesh} from './authored-corridor-geometry.mjs';
import {ENHANCEMENTS,NEW_PROFILES,INVENTORY} from './authored-corridor-a03.mjs';
export const METADATA = {
  "schema": 1,
  "assignment": "P13-D06-ARCH-EXP A04",
  "authorization": 7498018828,
  "claim": 7416129036,
  "base": "8667f2884139a760cc20944077d88ac991953aae",
  "sourceBlobs": {
    "a01": "049a66e539521426410a6e2ba52bf2f69a5a79c9",
    "a03": "c75195f61c6a1249cc75d8ad47cd464c3ad52ca0"
  },
  "offset": [
    255.88,
    -0.34,
    22.06
  ],
  "localGround": -0.225,
  "sourceScope": "existing A01/A03 facade and realm only; no new footprints or ownership",
  "materialPolicy": "reuse existing role-based materials; no external texture/license claims",
  "activation": "default-off isolated source; exact prior geometry and live clearance required; no new light objects; replace prior part atomically or preserve prior",
  "sourceSummary": {
    "facades": 23,
    "buildingsRefined": 72,
    "scopedBuildingsRefined": 70,
    "interiorBuildings": 23,
    "roofBuildings": 49,
    "realmSites": 15,
    "replacementGroups": 474,
    "additionGroups": 23,
    "parts": 1708,
    "triangles": 20496,
    "netAddedParts": 1234,
    "netAddedTriangles": 14808,
    "rejectedInteriorParts": 0,
    "roles": {
      "masonry-pier-core": 46,
      "masonry-plinth-course": 276,
      "masonry-mortar-joint": 276,
      "masonry-upper-face": 46,
      "display-glazing-refined": 46,
      "cornice-lower-course": 23,
      "cornice-middle-course": 23,
      "cornice-cap-course": 23,
      "upper-glazing-refined": 149,
      "roof-ornament-shadow": 59,
      "roof-ornament-body": 59,
      "roof-ornament-cap": 59,
      "wheel-stop-base": 106,
      "wheel-stop-cap": 106,
      "pedestrian-paver": 90,
      "pedestrian-paver-joint": 45,
      "display-ceiling-light": 46,
      "display-wall-shelf": 46,
      "generic-display-object": 138,
      "recessed-entry-pull": 46
    },
    "assertions": {
      "mesh": 1708,
      "envelope": 1432,
      "intersection": 21815,
      "footprint": 2484,
      "source": 497,
      "ids": 1708
    }
  }
};
export function buildA04(FACADES,PUBLIC_REALM,ENHANCEMENTS,NEW_PROFILES,INVENTORY,boxMesh){
 const eps=1e-7,round=n=>Math.round(n*1e6)/1e6,vec=v=>v.map(round), eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const bounds=p=>p.center.map((v,i)=>[v-p.size[i]/2,v+p.size[i]/2]);
 const contained=(p,q)=>bounds(p).every(([lo,hi],i)=>lo>=bounds(q)[i][0]-2e-6&&hi<=bounds(q)[i][1]+2e-6);
 const overlaps=(p,q)=>bounds(p).every(([lo,hi],i)=>Math.min(hi,bounds(q)[i][1])-Math.max(lo,bounds(q)[i][0])>2e-6);
 const mk=(role,center,size,color,materialRole,extra={})=>({role,center:vec(center),size:vec(size),color,materialRole,...extra});
 const seg=(p,axis,lo,hi,role,color,materialRole,shrink={})=>{const c=p.center.slice(),s=p.size.slice();c[axis]=(lo+hi)/2;s[axis]=hi-lo;for(const [k,v] of Object.entries(shrink))s[Number(k)]*=v;return mk(role,c,s,color,materialRole)};
 const dark=(c,f)=>[16,8,0].reduce((n,sh)=>n+(Math.round(((c>>sh)&255)*f)<<sh),0);
 const replacements=[], additions=[], rejected=[], assertions={mesh:0,envelope:0,intersection:0,footprint:0,source:0,ids:0};
 const baseFrame=x=>({origin:x.origin,tangent:x.tangent,outward:x.outward});
 const pointIn=(x,z,ring)=>{let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,zi]=ring[i],[xj,zj]=ring[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;}return inside;};
 const insideFootprint=(p,f)=>{const bb=bounds(p);for(const u of [bb[0][0],p.center[0],bb[0][1]])for(const n of [bb[2][0],p.center[2],bb[2][1]]){const x=f.origin[0]+f.tangent[0]*u+f.outward[0]*n,z=f.origin[1]+f.tangent[1]*u+f.outward[1]*n;assertions.footprint++;if(!pointIn(x,z,f.sourceRing))return false;}return true;};
 const frame=(f)=>({sourceRing:f.sourceRing,sourceHeight:f.sourceHeight,edgeIndex:f.edgeIndex,...baseFrame(f)});
 const addIds=(parts,group,owner)=>parts.map((p,i)=>({...p,id:group+":"+i,occlusionGroup:owner,requiresClearance:true}));
 function replace(f,old,index,phase,parts,realm=false){
   if(!parts.length)return;
   const group=f.id+":a04:"+phase+":"+index;
   for(let i=0;i<parts.length;i++){assertions.envelope++;if(!contained(parts[i],old))throw Error("envelope "+group);for(let j=0;j<i;j++){assertions.intersection++;if(overlaps(parts[i],parts[j]))throw Error("replacement overlap "+group);}}
   replacements.push({id:group,sourceId:f.id,priorPhase:phase,priorPartIndex:index,priorPart:old,existingOwnerId:null,requiresPriorPartActive:true,requiresExactSourceMatch:true,requiresLiveClearance:true,transaction:"replace exact prior part atomically or retain it unchanged",...(realm?{sourceRing:f.sourceRing,sourceGround:f.ground,coordinateSpace:"viewer-local xyz"}:{...frame(f),coordinateSpace:"facade-local u,y,n"}),parts:addIds(parts,group,f.id)});
 }
 function attempt(f,group,parts){
   const existing=f.parts.concat(additions.filter(a=>a.sourceId===f.id).flatMap(a=>a.parts));
   const accepted=[];
   for(const p of parts){
     if(!insideFootprint(p,f)){rejected.push({id:f.id,role:p.role,reason:"footprint sample outside"});continue;}
     let hit=false;for(const q of existing.concat(accepted)){assertions.intersection++;if(overlaps(p,q)){hit=true;break;}}
     if(hit){rejected.push({id:f.id,role:p.role,reason:"prior local solid intersection"});continue;}
     accepted.push(p);
   }
   if(accepted.length){const id=f.id+":a04:"+group;additions.push({id,sourceId:f.id,priorPhase:"A01",existingOwnerId:null,requiresExactSourceMatch:true,requiresActiveA01WallCut:true,requiresLiveClearance:true,transaction:"mount accepted additions as a group only after live opening/terrain/ownership checks",...frame(f),parts:addIds(accepted,id,f.id)});}
 }
 for(const f of FACADES){
   const pieces=[];
   for(let i=0;i<f.parts.length;i++){
     const p=f.parts[i],bb=bounds(p),[w,h,d]=p.size,[u,y,n]=p.center;
     if(p.role==="masonry-pier"){
       // Divide the existing pier into a structural-looking backing and a thin coursed face.
       // No expansion of the old box; mortar bands are actual thin solids, not overlays.
       const face=Math.min(.035,d*.23),front=bb[2][1],back=bb[2][0],start=bb[1][0],end=bb[1][1],top=Math.min(end,start+1.08),count=6,step=(top-start)/count;
       const core=seg(p,2,back,front-face,"masonry-pier-core",p.color,"masonry"), parts=[core];
       for(let k=0;k<count;k++){const lo=start+k*step,hi=start+(k+1)*step,joint=Math.min(.012,step*.14);
         parts.push(mk("masonry-plinth-course",[u,(lo+hi-joint)/2,front-face/2],[w,hi-lo-joint,face],dark(p.color,k%2?1:.91),"masonry"));
         parts.push(mk("masonry-mortar-joint",[u,hi-joint/2,front-face/2],[w,joint,face],0xaaa398,"masonry"));
       }
       if(end-top>eps)parts.push(mk("masonry-upper-face",[u,(end+top)/2,front-face/2],[w,end-top,face],p.color,"masonry"));
       replace(f,p,i,"A01",parts);
     }else if(p.role==="cornice"){
       const lo=bb[1][0],hi=bb[1][1],step=(hi-lo)/3;
       replace(f,p,i,"A01",[seg(p,1,lo,lo+step,"cornice-lower-course",dark(p.color,.85),"masonry",{2:.72}),seg(p,1,lo+step,lo+2*step,"cornice-middle-course",p.color,"masonry",{2:.9}),seg(p,1,lo+2*step,hi,"cornice-cap-course",p.color,"masonry")]);
     }else if(p.role==="display-glazing"){
       // Actual transparent pane retains its exact location and bounds.
       const pane=mk("display-glazing-refined",p.center,p.size,p.color,"glass",{material:"glass",opacity:.26,nightEmissive:0});
       replace(f,p,i,"A01",[pane]);
       const nInside=bb[2][0]-.075,top=bb[1][1];
       pieces.push(mk("display-ceiling-light",[u,top-.12,nInside],[w*.76,.045,.065],0xffe7bd,"interior",{material:"interior",nightEmissive:.65}));
       const back=f.parts.filter(x=>x.role==="generic-interior-backing"&&Math.abs(x.center[0]-u)<.001)[0];
       if(back){
         const front=bounds(back)[2][1],depth=Math.min(.11,bb[2][0]-front-.04);
         if(depth>.035){
           pieces.push(mk("display-wall-shelf",[u,y+.05,front+depth/2+.006],[w*.72,.055,depth],0x786654,"masonry"));
           for(const t of [-.24,0,.24])pieces.push(mk("generic-display-object",[u+t*w,y+.18,front+depth/2+.006],[Math.min(.15,w*.13),.19,depth*.7],t===0?0xb49c77:0x82705c,"paint"));
         }
       }
     }else if(p.role==="recessed-door"){
       const front=bb[2][1]+.024;
       for(const side of [-1,1])pieces.push(mk("recessed-entry-pull",[u+side*w*.19,y,front],[.035,.28,.035],0xb6b3a6,"metal"));
     }else if(p.role==="upper-glazing"){
       // Retain opaque-shell upper window representation; no fabricated room behind it.
       const lit=Number(p.nightEmissive)>0;
       replace(f,p,i,"A01",[mk("upper-glazing-refined",p.center,p.size,lit?0x9e9278:p.color,lit?"litGlass":"glass",{material:"upperGlass",nightEmissive:lit?Math.min(.6,Number(p.nightEmissive)+.12):0,opaqueBacking:true})]);
     }
   }
   attempt(f,"interior",pieces);
 }
 for(const f of [...NEW_PROFILES,...ENHANCEMENTS])for(let i=0;i<f.parts.length;i++){
   const p=f.parts[i];if(!["roof-cornice","parapet-coping-band","roofline-frieze"].includes(p.role))continue;
   const bb=bounds(p),lo=bb[1][0],hi=bb[1][1],step=(hi-lo)/3;
   replace(f,p,i,"A03",[seg(p,1,lo,lo+step,"roof-ornament-shadow",dark(p.color,.83),p.materialRole||"masonry",{2:.7}),seg(p,1,lo+step,lo+2*step,"roof-ornament-body",p.color,p.materialRole||"masonry",{2:.9}),seg(p,1,lo+2*step,hi,"roof-ornament-cap",p.color,p.materialRole||"masonry")]);
 }
 for(const f of PUBLIC_REALM)for(let i=0;i<f.parts.length;i++){
   const p=f.parts[i],bb=bounds(p);
   if(p.role==="wheel-stop"){
      const lo=bb[1][0],hi=bb[1][1],mid=lo+(hi-lo)*.55;
      replace(f,p,i,"A01-realm",[seg(p,1,lo,mid,"wheel-stop-base",p.color,"concrete"),seg(p,1,mid,hi,"wheel-stop-cap",dark(p.color,.88),"concrete",{0:.86,2:.72})],true);
   }else if(p.role==="pedestrian-path-panel"){
      const lo=bb[0][0],hi=bb[0][1],mid=lo+(hi-lo)/2,gap=.012;
      // Two pavers over the same existing panel; narrow joint is filled, not a hole.
      replace(f,p,i,"A01-realm",[seg(p,0,lo,mid-gap/2,"pedestrian-paver",p.color,"concrete"),seg(p,0,mid-gap/2,mid+gap/2,"pedestrian-paver-joint",dark(p.color,.76),"concrete"),seg(p,0,mid+gap/2,hi,"pedestrian-paver",dark(p.color,.98),"concrete")],true);
   }
 }
 const all=[...replacements,...additions],ids=new Set(),counts={},sourceIds=new Set(),realmIds=new Set(),interiors=new Set(),roofs=new Set();
 for(const rec of all){if(ids.has(rec.id))throw Error("duplicate group "+rec.id);ids.add(rec.id);if(rec.priorPhase==="A01-realm")realmIds.add(rec.sourceId);else sourceIds.add(rec.sourceId);if(rec.priorPhase==="A03")roofs.add(rec.sourceId);if(rec.requiresActiveA01WallCut)interiors.add(rec.sourceId);
   const source=rec.priorPhase==="A01-realm"?PUBLIC_REALM.find(x=>x.id===rec.sourceId):rec.priorPhase==="A03"?[...NEW_PROFILES,...ENHANCEMENTS].find(x=>x.id===rec.sourceId):FACADES.find(x=>x.id===rec.sourceId);
   assertions.source++;if(!source||!eq(source.sourceRing,rec.sourceRing)||(!rec.sourceGround&&source.sourceHeight!==rec.sourceHeight))throw Error("source mismatch");
   if(rec.priorPart&&!eq(source.parts[rec.priorPartIndex],rec.priorPart))throw Error("prior mismatch");
   for(const p of rec.parts){assertions.ids++;if(ids.has(p.id)||p.occlusionGroup!==rec.sourceId)throw Error("part ID mismatch");ids.add(p.id);if(p.size.some(v=>!Number.isFinite(v)||v<=0))throw Error("invalid size");const mesh=boxMesh(p,rec.sourceGround?null:rec);assertions.mesh++;if(mesh.positions.length!==24||mesh.indices.length!==36||mesh.positions.some(x=>!Number.isFinite(x))||mesh.indices.some(x=>!Number.isInteger(x)||x<0||x>=8))throw Error("mesh invalid");counts[p.role]=(counts[p.role]||0)+1;}
 }
 const inventory=INVENTORY.map(x=>({...x,a04Groups:all.filter(r=>r.sourceId===x.id).length,a04Parts:all.filter(r=>r.sourceId===x.id).reduce((n,r)=>n+r.parts.length,0),a04Status:sourceIds.has(x.id)?"source-refinement-candidate":"preserved-no-new-refinement",a04Integrated:false}));
 const realmInventory=PUBLIC_REALM.map(x=>({id:x.id,name:x.name,kind:x.kind,groups:all.filter(r=>r.sourceId===x.id).length,parts:all.filter(r=>r.sourceId===x.id).reduce((n,r)=>n+r.parts.length,0),status:realmIds.has(x.id)?"source-refinement-only; requires prior admitted placement":"preserved; no new geometry"}));
 return {replacements,additions,rejected,inventory,realmInventory,summary:{facades:FACADES.length,buildingsRefined:sourceIds.size,scopedBuildingsRefined:inventory.filter(x=>x.a04Parts>0).length,interiorBuildings:interiors.size,roofBuildings:roofs.size,realmSites:realmIds.size,replacementGroups:replacements.length,additionGroups:additions.length,parts:assertions.mesh,triangles:assertions.mesh*12,netAddedParts:assertions.mesh-replacements.length,netAddedTriangles:(assertions.mesh-replacements.length)*12,rejectedInteriorParts:rejected.length,roles:counts,assertions}};
}
export const A04 = buildA04(FACADES,PUBLIC_REALM,ENHANCEMENTS,NEW_PROFILES,INVENTORY,boxMesh);
export const REPLACEMENTS=A04.replacements, ADDITIONS=A04.additions, BUILDING_INVENTORY=A04.inventory, REALM_INVENTORY=A04.realmInventory, REJECTED=A04.rejected;
// Host must independently confirm source shell and existing active geometry, real opening, no owner/route collision, and compatible materials. No mount if any condition is absent.
export function canMountA04(record,{sourceRing,sourceHeight,priorPart,priorActive=false,clearancePassed=false,openingVerified=false,terrainVerified=false}={}){
 if(!record||!priorActive||!clearancePassed||JSON.stringify(sourceRing)!==JSON.stringify(record.sourceRing))return false;
 if(record.sourceGround){if(!terrainVerified)return false;}else if(sourceHeight!==record.sourceHeight)return false;
 if(record.priorPart&&JSON.stringify(priorPart)!==JSON.stringify(record.priorPart))return false;
 if(record.requiresActiveA01WallCut&&!openingVerified)return false;
 return true;
}
// A04 is additive only for interior assemblies in proven A01 wall cuts; replacement groups must remove the exact old part and roll back on failure.
