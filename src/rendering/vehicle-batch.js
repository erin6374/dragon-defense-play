// Bake non-animated vehicle meshes into one draw object per material.
// Wheel positions and appearance are preserved, and the emergency beacon
// stays separate so it can blink. Expensive source assets are not disposed:
// most geometry is shared by the vehicle geometry cache.
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function batchVehicleVisuals(THREE,root,{exclude=[],minGroupSize=1,batchName='batched-vehicle-material'}={}){
 const excluded=new Set(exclude.filter(Boolean));
 const source=root.children.filter(v=>v.isMesh&&!excluded.has(v)&&v.visible&&v.geometry&&v.material&&!Array.isArray(v.material));
 const materialGroups=new Map();let saved=0,generated=0,failed=0;
 for(const mesh of source){
  let g;
  try{
   mesh.updateMatrix();g=mesh.geometry.clone();g.applyMatrix4(mesh.matrix);
   if(g.index){const expanded=g.toNonIndexed();g.dispose();g=expanded;}
   if(!g.attributes.normal)g.computeVertexNormals();
   const n=g.attributes.position.count;
   if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));
   for(const attr of Object.keys(g.attributes))if(!['position','normal','uv'].includes(attr))g.deleteAttribute(attr);
   g.clearGroups();g.setDrawRange(0,Infinity);
   const key=mesh.material.uuid;
   if(!materialGroups.has(key))materialGroups.set(key,{material:mesh.material,entries:[]});
   materialGroups.get(key).entries.push({mesh,geometry:g});
  }catch(err){if(g)g.dispose();failed++;console.warn('Vehicle bake skipped component',err);}
 }
 for(const {material,entries} of materialGroups.values()){
  if(entries.length<minGroupSize){for(const e of entries)e.geometry.dispose();continue;}
  try{
   const combined=mergeGeometries(entries.map(e=>e.geometry),false);
   if(!combined)throw new Error('Incompatible geometry attributes');
   const baked=new THREE.Mesh(combined,material);
   baked.name=batchName;
   combined.computeBoundingSphere();
   baked.castShadow=false;baked.receiveShadow=false;root.add(baked);generated++;
   for(const e of entries){root.remove(e.mesh);saved++;}
  }catch(err){failed+=entries.length;console.warn('Vehicle group bake failed',err);}
  finally{for(const e of entries)e.geometry.dispose();}
 }
 return {sourceMeshes:source.length,batches:generated,drawCallsSaved:Math.max(0,saved-generated),failed};
}

// Preserve the independent steering/ladder transforms. Bake only the rigid
// children of each pivot, never flatten those pivots into the chassis.
export function batchVehicleArticulations(THREE,root,bake=batchVehicleVisuals){
 const totals={sourceMeshes:0,batches:0,drawCallsSaved:0,failed:0};
 const pivots=new Set([...(root.userData.frontSteer||[]),root.userData.ladder].filter(Boolean));
 for(const pivot of pivots){
  if(pivot.parent!==root)continue;
  const stats=bake(THREE,pivot);
  for(const k of Object.keys(totals))totals[k]+=stats[k]||0;
 }
 return totals;
}

const staticParkedMatCache=new WeakMap();
function mergeOpaquePartsWithVertexColors(THREE,root,{exclude=[],batchName='batched-parked-car-body',skipEmissive=true}={}){
 const excluded=new Set(exclude.filter(Boolean));
 const headlightMat=root.userData?.headlightMaterial||null;
 const opaqueParts=[];
 const glassExclude=[];
 root.updateMatrixWorld(true);
 const children=[...root.children];
 for(const mesh of children){
  if(!mesh.isMesh||excluded.has(mesh)||!mesh.visible||!mesh.geometry||!mesh.material||Array.isArray(mesh.material))continue;
  if(mesh.material.transparent||(skipEmissive&&(mesh.material===headlightMat||(mesh.material.emissive&&mesh.material.emissive.getHex()!==0)))){glassExclude.push(mesh);continue;}
  let g;
  try{
   mesh.updateMatrix();
   g=mesh.geometry.clone();
   g.applyMatrix4(mesh.matrix);
   if(g.index){const exp=g.toNonIndexed();g.dispose();g=exp;}
   if(!g.attributes.normal)g.computeVertexNormals();
   const n=g.attributes.position.count;
   const col=mesh.material.color||{r:0.5,g:0.5,b:0.5};
   const srcColor=g.attributes.color;
   const colors=new Float32Array(n*3);
   if(srcColor&&srcColor.itemSize===3){
    for(let i=0;i<n;i++){colors[i*3]=srcColor.getX(i)*col.r;colors[i*3+1]=srcColor.getY(i)*col.g;colors[i*3+2]=srcColor.getZ(i)*col.b;}
   }else{
    for(let i=0;i<n;i++){colors[i*3]=col.r;colors[i*3+1]=col.g;colors[i*3+2]=col.b;}
   }
   g.setAttribute('color',new THREE.BufferAttribute(colors,3));
   for(const attr of Object.keys(g.attributes))if(!['position','normal','color'].includes(attr))g.deleteAttribute(attr);
   g.clearGroups();g.setDrawRange(0,Infinity);
   opaqueParts.push({mesh,geometry:g});
  }catch(_){if(g)g.dispose();}
 }
 let mergedMesh=null;
 if(opaqueParts.length>1){
  const merged=mergeGeometries(opaqueParts.map(p=>p.geometry),false);
  for(const p of opaqueParts)p.geometry.dispose();
  if(merged){
   let mat=staticParkedMatCache.get(THREE);
   if(!mat){
    mat=new THREE.MeshStandardMaterial({vertexColors:true,metalness:0.22,roughness:0.54,envMapIntensity:0.42});
    staticParkedMatCache.set(THREE,mat);
   }
   merged.computeBoundingSphere();
   const baked=new THREE.Mesh(merged,mat);
   baked.name=batchName;
   baked.castShadow=false;baked.receiveShadow=false;
   root.add(baked);
   for(const p of opaqueParts)root.remove(p.mesh);
   glassExclude.push(baked);
   mergedMesh=baked;
  }
 }else{
  for(const p of opaqueParts)p.geometry.dispose();
 }
 if(glassExclude.length>1)batchVehicleVisuals(THREE,root,{exclude:[...excluded,...(mergedMesh?[mergedMesh]:[])]});
 return {mergedMesh,mergedCount:mergedMesh?opaqueParts.length:0};
}
export function batchStaticParkedCar(THREE,root){
 mergeOpaquePartsWithVertexColors(THREE,root,{skipEmissive:false});
 return root.children.length;
}
export function batchRigidOpaqueVehicle(THREE,root,options={}){
 return mergeOpaquePartsWithVertexColors(THREE,root,options);
}
