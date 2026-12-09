// DD10 A05 terrain witness: reusable source-only, no competing renderer.
import {intersectionArea,AREA_TOLERANCE} from '../../broad-street/park13-integration/park13-polygon-overlap.mjs';
import {PUBLIC_REALM} from './authored-corridor-geometry.mjs';
export const METADATA={
  "assignment": "P13-D06-ARCH-EXP",
  "authorization": 7535278916,
  "claim": 7416129036,
  "base": "66aae331c3771ea370d5d1b12603b22f581c7e73",
  "host": "9176906d870c3d364ce17af15fbd8b85a002e63e",
  "sourceBlobs": {
    "broad-street/park13-integration/park13-polygon-overlap.mjs": "3c99db147855d001bf367f8774b50ce389ad9ae8",
    "src/rendering/authored-corridor-geometry.mjs": "049a66e539521426410a6e2ba52bf2f69a5a79c9",
    "src/rendering/expanded-neighborhood-layers.js": "3a89e5511606696329311de8469505e1401453cb",
    "src/simulation/neighborhood-terrain.js": "8cd63de6323f36e481884eb47c3dc06d0f507cc7"
  },
  "units": "metres",
  "offset": [
    255.88,
    -0.34,
    22.06
  ],
  "status": "candidate, no actual admission",
  "validation": {
    "checks": 25,
    "fixtureOnly": true,
    "realAdmissions": 0
  }
};
export function captureTerrainMeshes(entries){
 // Only existing mesh objects supplied by the canonical host. No allocations,
 // generated support, bounds-only substitute or guessed visibility.
 if(!Array.isArray(entries)||!entries.length)throw Error("terrain capture absent");
 const seen=new Set(),surfaces=[];
 for(const {mesh,activeAtAdmission,activeAfterActivation} of entries){
  if(!mesh||!mesh.uuid||seen.has(mesh.uuid)||typeof activeAtAdmission!=="boolean"||typeof activeAfterActivation!=="boolean")throw Error("invalid terrain identity/visibility");
  seen.add(mesh.uuid);
  if(!activeAfterActivation)continue; // explicit host visibility decision, not inferred from detached root
  mesh.updateWorldMatrix(true,false);
  const m=Array.from(mesh.matrixWorld.elements),a=mesh.geometry?.attributes?.position,ix=mesh.geometry?.index;
  if(m.length!==16||!m.every(Number.isFinite)||Math.abs(m[3])+Math.abs(m[7])+Math.abs(m[11])+Math.abs(m[15]-1)>1e-8||!a||a.itemSize!==3||!Number.isInteger(a.count))throw Error("invalid actual terrain buffer/matrix");
  const total=ix?ix.count:a.count;
  if(!Number.isInteger(total)||total%3||total===0)throw Error("invalid triangle count");
  // Restrict to complete registered terrain geometries. Partial draw-range and
  // instanced surfaces require a separate witness adapter rather than guessing.
  const range=mesh.geometry.drawRange;
  if(mesh.isInstancedMesh||(range&&(range.start!==0||(Number.isFinite(range.count)&&range.count<total))))throw Error("unsupported terrain geometry layout");
  const read=i=>{
    const k=ix?ix.getX(i):i;
    if(!Number.isInteger(k)||k<0||k>=a.count)throw Error("invalid terrain index");
    const x=a.getX(k),y=a.getY(k),z=a.getZ(k);
    const v=[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
    if(!v.every(Number.isFinite))throw Error("nonfinite world vertex");return v;
  };
  const triangles=[];
  for(let i=0;i<total;i+=3){
    const v=[read(i),read(i+1),read(i+2)],q=v.map(([x,,z])=>[x,z]);
    const area2=(q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0]);
    if(Math.abs(area2)<1e-10)continue;
    const minY=Math.min(...v.map(x=>x[1])),maxY=Math.max(...v.map(x=>x[1]));
    // Upward-facing top triangles only for support. Other projected geometry is
    // retained as a conservative higher-surface veto, never positive support.
    triangles.push({index:i/3,ring:[...q,q[0]],minY,maxY,upward:area2<0});
  }
  if(!triangles.length)throw Error("terrain has no projected triangles");
  surfaces.push({meshId:mesh.uuid,name:mesh.name||"",matrix:m,activeAtAdmission,activeAfterActivation,triangles});
 }
 if(!surfaces.length)throw Error("no active support meshes");
 return {schema:1,coordinateSpace:"world-metres",surfaces};
}
export function measureRealmSupport(site,capture,intersectionArea,AREA_TOLERANCE,offset=[255.88,-.34,22.06]){
 const hold=(reason,extra={})=>({status:"held",siteId:site?.id,reason,terrainTopWorld:null,...extra});
 if(!site?.ground?.ring||!Number.isFinite(site.ground.top)||!capture||capture.coordinateSpace!=="world-metres"||!Array.isArray(capture.surfaces)||!capture.surfaces.length)return hold("missing actual support capture");
 if(JSON.stringify(offset)!==JSON.stringify([255.88,-.34,22.06]))return hold("unexpected root transform");
 const expected=site.ground.top+offset[1]-.015,tol=.002,flat=.0001;
 const ring=site.ground.ring.map(([x,z])=>[x+offset[0],z+offset[2]]);
 if(JSON.stringify(ring[0])!==JSON.stringify(ring.at(-1)))ring.push(ring[0]);
 const polys=[[ring]],area=intersectionArea(polys,polys);
 if(!(area>AREA_TOLERANCE))return hold("invalid source polygon");
 const eligible=[],higher=[],meshIds=new Set(),heights=[];
 for(const s of capture.surfaces){
   if(s.activeAfterActivation!==true||!s.meshId||!Array.isArray(s.triangles))return hold("invalid active mesh capture");
   for(const q of s.triangles){
     if(!Number.isFinite(q.minY)||!Number.isFinite(q.maxY)||q.minY>q.maxY)return hold("invalid triangle height");
     if(q.maxY>expected+tol)higher.push([q.ring]);
     if(q.upward===true&&q.maxY-q.minY<=flat&&Math.abs(q.minY-expected)<=tol&&Math.abs(q.maxY-expected)<=tol&&intersectionArea(polys,[[q.ring]])>AREA_TOLERANCE){
       eligible.push([q.ring]);meshIds.add(s.meshId);heights.push(q.minY,q.maxY);
     }
   }
 }
 const supportedArea=eligible.length?intersectionArea(polys,eligible):0,higherOverlapArea=higher.length?intersectionArea(polys,higher):0;
 const data={siteArea:area,supportedArea,higherOverlapArea,expectedTerrainTopWorld:expected,meshIds:[...meshIds].sort(),measuredMinY:heights.length?Math.min(...heights):null,measuredMaxY:heights.length?Math.max(...heights):null};
 if(higherOverlapArea>AREA_TOLERANCE)return hold("incompatible higher surface",data);
 if(area-supportedArea>AREA_TOLERANCE||!heights.length)return hold("incomplete actual support",data);
 if(data.measuredMaxY-data.measuredMinY>flat)return hold("nonuniform support datum",data);
 return {status:"verified",siteId:site.id,terrainTopWorld:data.measuredMaxY,...data};
}
export function createTerrainWitnessAdapter({entries,intersectionArea,AREA_TOLERANCE}){
 // Borrow only: the host creates existing strips once before realm admission.
 // The existing environment builder takes ownership of the same meshes. No
 // disposal, duplication or graph mutation by this adapter.
 let snapshot=captureTerrainMeshes(entries),closed=false;
 return Object.freeze({measure(site){if(closed)throw Error("witness adapter closed");return measureRealmSupport(site,snapshot,intersectionArea,AREA_TOLERANCE);},close(){snapshot=null;closed=true;},get closed(){return closed;}});
}
export function testTerrainWitness({sites,specs,slab,intersectionArea,AREA_TOLERANCE}){
 let checks=0,disposals=0;const assert=(v,m)=>{checks++;if(!v)throw Error(m)},reject=(fn,m)=>{let ok=false;try{fn()}catch(e){ok=true}assert(ok,m)};
 const matrix=(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1];
 // Source-derived triangle BUFFER FIXTURES, not measured live terrain.
 function plane(id,x0,z0,x1,z1,y,offset=[0,0,0],active=true){
  const arr=[x0,y,z0,x0,y,z1,x1,y,z1,x0,y,z0,x1,y,z1,x1,y,z0],a={itemSize:3,count:6,getX:i=>arr[3*i],getY:i=>arr[3*i+1],getZ:i=>arr[3*i+2]};
  return {mesh:{uuid:id,name:id,matrixWorld:{elements:matrix(...offset)},geometry:{attributes:{position:a},drawRange:{start:0,count:Infinity},dispose(){disposals++}},updateWorldMatrix(){}},activeAtAdmission:false,activeAfterActivation:active};
 }
 const strips=specs.map(({cx,cz,w,d},i)=>plane("strip-"+i,cx-w/2,cz-d/2,cx+w/2,cz+d/2,-.24,[255.88,-.34,22.06]));
 const foreground=plane("foreground",slab.minX,slab.minZ,slab.maxX,slab.maxZ,slab.top);
 const unadmitted=new Set(["osm-450683442","osm-786026732","osm-911080589","osm-911080590","osm-973544569","vac-356087","vac-517092"]);
 const expected=new Set(["osm-964435643","osm-973544668","osm-973625204"]),rows=[];
 const adapter=createTerrainWitnessAdapter({entries:[...strips,foreground],intersectionArea,AREA_TOLERANCE});
 for(const s of sites.filter(x=>!unadmitted.has(x.id))){
   const r=adapter.measure(s),groups=s.parts.filter(p=>["wheel-stop","pedestrian-path-panel","landscape-planter"].includes(p.role)).length;
   assert((r.status==="verified")===expected.has(s.id),"source fixture admission "+s.id);if(r.status==="verified")assert(Math.abs(r.terrainTopWorld+.58)<1e-9,"actual transformed vertex fixture");
   rows.push({id:s.id,groups,status:r.status,reason:r.reason||null,supportedArea:r.supportedArea,higherOverlapArea:r.higherOverlapArea});
 }
 assert(rows.length===10&&rows.reduce((n,r)=>n+r.groups,0)===132,"ten site ledger");
 assert(rows.filter(r=>r.status==="verified").reduce((n,r)=>n+r.groups,0)===27,"27 fixture-only potential");
 const s=sites.find(x=>x.id==="osm-964435643");
 const missing=createTerrainWitnessAdapter({entries:[foreground],intersectionArea,AREA_TOLERANCE});assert(missing.measure(s).status==="held","missing real strip");
 const over=plane("higher",-1000,150,-800,250,-.22,[255.88,-.34,22.06]);const higher=createTerrainWitnessAdapter({entries:[...strips,foreground,over],intersectionArea,AREA_TOLERANCE});assert(higher.measure(s).reason==="incompatible higher surface","higher overlap veto");
 over.activeAfterActivation=false;const hidden=createTerrainWitnessAdapter({entries:[...strips,foreground,over],intersectionArea,AREA_TOLERANCE});assert(hidden.measure(s).status==="verified","explicit future-hidden slab excluded");
 reject(()=>captureTerrainMeshes([strips[0],strips[0]]),"duplicate mesh");
 reject(()=>captureTerrainMeshes([{...strips[0],activeAfterActivation:undefined}]),"unknown visibility");
 reject(()=>captureTerrainMeshes([{...strips[0],mesh:{...strips[0].mesh,isInstancedMesh:true}}]),"unsupported instancing");
 assert(measureRealmSupport(s,null,intersectionArea,AREA_TOLERANCE).status==="held","missing capture");
 assert(measureRealmSupport(s,captureTerrainMeshes(strips),intersectionArea,AREA_TOLERANCE,[255.88,0,22.06]).status==="held","wrong frame");
 adapter.close();adapter.close();reject(()=>adapter.measure(s),"closed witness");assert(disposals===0,"borrowed geometry never disposed");
 return {checks,rows,fixtureOnly:true,realAdmissions:0,heldOriginal:38,heldInteriors:23};
}
export function createA05TerrainWitness(entries){return createTerrainWitnessAdapter({entries,intersectionArea,AREA_TOLERANCE});}
export function testA05TerrainWitness(){return testTerrainWitness({sites:PUBLIC_REALM,specs:[{"cx":-140,"cz":-470,"w":2360,"d":760},{"cx":-140,"cz":440,"w":2360,"d":820},{"cx":-1025,"cz":-30,"w":590,"d":120},{"cx":720,"cz":-30,"w":640,"d":120}],slab:{"minX":-1200,"maxX":1200,"minZ":-136.5,"maxZ":98.5,"top":-0.57},intersectionArea,AREA_TOLERANCE});}
// HOST: prepare the existing four terrain strips once before realm admission, keep the same mesh handles for later environment finalization. Supply actual meshes and explicit activation visibility. measure(site) supplies terrainTopWorld only on verified; preserve canPlaceRealm, route/owner/part checks, exact prior span verifyAdmission and resource lifetime. Adapter borrows meshes; host owns their release/rollback. No source-defined fixture is runtime evidence. Do not alter 38 originally unadmitted or 23 interior groups.
