// Offline review only. Never activate vegetation from unverified inventory.
// GeoJSON must already be WGS84 longitude/latitude and have explicit source date.
export function calibratePark13TreeProjection(manifest){
 const {origin,rawFeatures,records}=manifest,pairs=[];
 for(const f of rawFeatures){
  const raw=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  const local=records.find(r=>r.bin===String(f.properties.bin))?.polys;
  if(!local||raw.length!==local.length)throw Error('Missing calibration polygon');
  raw.forEach((p,k)=>p.forEach((ring,l)=>{
   if(ring.length!==local[k]?.[l]?.length)throw Error('Calibration ring mismatch');
   ring.forEach(([lon,lat],m)=>pairs.push({u:lon-origin.lon,v:lat-origin.lat,x:local[k][l][m][0],z:local[k][l][m][1]}));
  }));
 }
 let uu=0,uv=0,vv=0,ux=0,vx=0,uz=0,vz=0;
 for(const p of pairs){uu+=p.u*p.u;uv+=p.u*p.v;vv+=p.v*p.v;ux+=p.u*p.x;vx+=p.v*p.x;uz+=p.u*p.z;vz+=p.v*p.z;}
 const det=uu*vv-uv*uv;if(!(det>1e-18))throw Error('Degenerate calibration');
 const solve=(a,b)=>[(a*vv-b*uv)/det,(b*uu-a*uv)/det];
 const X=solve(ux,vx),Z=solve(uz,vz);
 const project=(lon,lat)=>{const u=lon-origin.lon,v=lat-origin.lat;return [X[0]*u+X[1]*v,Z[0]*u+Z[1]*v];};
 const maxResidual=Math.max(...pairs.map(p=>Math.hypot(X[0]*p.u+X[1]*p.v-p.x,Z[0]*p.u+Z[1]*p.v-p.z)));
 if(!Number.isFinite(maxResidual)||maxResidual>.01)throw Error('Projection differs from pinned source');
 return {project,controlPoints:pairs.length,maxResidual};
}
function ringContains(r,x,z){
 let inside=false;
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const [a,b]=r[i],[c,d]=r[j];
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
 }
 return inside;
}
function ringDistance(r,x,z){
 let distance=Infinity;
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const [a,b]=r[j],[c,d]=r[i],dx=c-a,dz=d-b,len=dx*dx+dz*dz;
  const t=len?Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/len)):0;
  distance=Math.min(distance,Math.hypot(x-a-t*dx,z-b-t*dz));
 }
 return distance;
}
function conflicts(polys,x,z,clearance){
 return polys.some(([outer,...holes])=>(ringContains(outer,x,z)&&!holes.some(r=>ringContains(r,x,z)))||[outer,...holes].some(r=>ringDistance(r,x,z)<=clearance));
}
export function reviewPark13TreeInventory(collection,{projection,bounds,buildings,roads,existingTrees,source,sourceDate,idField='id',clearance=.5}){
 if(collection?.type!=='FeatureCollection'||!Array.isArray(collection.features)||collection.crs)throw Error('Expected WGS84 GeoJSON without custom CRS');
 if(typeof source!=='string'||!source.trim()||typeof sourceDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(sourceDate)||!Number.isFinite(Date.parse(sourceDate))||new Date(sourceDate).toISOString().slice(0,10)!==sourceDate)throw Error('Explicit dated provenance required');
 if(!Number.isFinite(clearance)||clearance<0||!Array.isArray(buildings)||!Array.isArray(roads)||!Array.isArray(existingTrees)||!bounds||![bounds.minX,bounds.maxX,bounds.minZ,bounds.maxZ].every(Number.isFinite)||bounds.minX>=bounds.maxX||bounds.minZ>=bounds.maxZ)throw Error('Explicit review bounds and collision inventories required');
 const candidates=[],held=[],outside=[],inScope=[],seen=new Set();
 for(const f of collection.features){
  const id=f.id??f.properties?.[idField],p=f.geometry?.coordinates;
  if(id==null||String(id).trim()===''||seen.has(String(id)))throw Error('Missing or duplicate source tree ID');
  seen.add(String(id));
  if(f.geometry?.type!=='Point'||!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>90)throw Error('Invalid WGS84 tree point '+id);
  const [x,z]=projection.project(p[0],p[1]),record={id:String(id),lon:p[0],lat:p[1],x,z};
  if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('Invalid projected position');
  if(x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ){outside.push(record);continue;}
  inScope.push(record);
 }
 // Review every near-duplicate symmetrically, including trees that also
 // conflict with a building. No source row order decides which to retain.
 const ordered=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
 inScope.sort(ordered);outside.sort(ordered);
 for(const record of inScope){
  const {id,x,z}=record,reasons=[];
  for(const b of buildings)if(conflicts(b.polys,x,z,clearance))reasons.push('building:'+b.id);
  for(const r of roads)if(conflicts(r.polys,x,z,clearance))reasons.push('road:'+r.id);
  for(const t of existingTrees)if(Math.hypot(t.x-x,t.z-z)<=clearance)reasons.push('existing-tree:'+t.id);
  for(const t of inScope)if(t.id!==id&&Math.hypot(t.x-x,t.z-z)<=clearance)reasons.push('near-source-tree:'+t.id);
  reasons.sort();
  if(reasons.length)held.push({...record,reasons});else candidates.push({...record,status:'review-only'});
 }
 return {schema:1,source,sourceDate,clearance,candidates,held,outside,renderApproved:false};
}
