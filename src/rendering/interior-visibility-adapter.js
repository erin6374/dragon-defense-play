// A10: presentation-only, owner-local visibility from committed snapshots.
// Call only after the authoritative owner has finished updating its shell.
import {buildExposedInterior} from './exposed-interior-modules.js';
import {createExposedInteriorMesh} from './exposed-interior-mesh.js';
export function createInteriorVisibilityAdapter(T,records){
 const root=new T.Group();root.name='A10 visual-only interiors (game metre frame)';
 const owners=new Map();let disposed=false;
 // Build descriptors before allocating renderer resources; fail on duplicate eligible IDs.
 const layouts=new Map();
 for(const record of records){
  const near=buildExposedInterior(record);if(!near)continue;
  if(layouts.has(near.buildingId))throw Error('Duplicate interior owner '+near.buildingId);
  layouts.set(near.buildingId,{near,far:buildExposedInterior(record,{lod:'far'})});
 }
 for(const [id,layout] of layouts){
  const meshes={near:createExposedInteriorMesh(T,layout.near),far:createExposedInteriorMesh(T,layout.far)};
  for(const mesh of Object.values(meshes)){
   mesh.visible=false;
   // Presentation mesh must not become a gameplay or generic scene raycast target.
   mesh.raycast=()=>{};
   root.add(mesh);
  }
  owners.set(id,{meshes,layout,lod:'near',damage:0,proxy:'intact-prism',ceiling:Infinity});
 }
 const matrix=new T.Matrix4(),color=new T.Color();
 // Stage-only conservative presentation mask; keep original layout/IDs and allocation.
 function setCeiling(id,ceiling){
  if(disposed||!owners.has(id)||!Number.isFinite(ceiling)||ceiling<0)return false;
  const o=owners.get(id);if(o.ceiling===ceiling)return true;o.ceiling=ceiling;
  for(const lod of ['near','far']){
   const mesh=o.meshes[lod];let count=0;
   for(const c of o.layout[lod].components){if(c.centerM[1]+c.sizeM[1]/2>ceiling+1e-9)continue;
    matrix.makeScale(...c.sizeM);matrix.setPosition(...c.centerM);mesh.setMatrixAt(count,matrix);mesh.setColorAt(count++,color.setHex(c.color));
   }
   mesh.count=count;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   mesh.computeBoundingBox();mesh.computeBoundingSphere();
  }
  sync(o);return true;
 }
 function sync(o){for(const lod of ['near','far'])o.meshes[lod].visible=o.proxy==='breach-triangles'&&o.damage>0&&o.damage<1&&lod===o.lod&&o.meshes[lod].count>0;}
 function presentation(id){const o=owners.get(id);if(!o||disposed)return null;const m=o.meshes[o.lod],active=o.layout[o.lod].components.filter(c=>c.centerM[1]+c.sizeM[1]/2<=o.ceiling+1e-9);root.updateWorldMatrix(true,true);const bounds=m.visible&&m.count?m.boundingBox.clone().applyMatrix4(m.matrixWorld):null;return {ceiling:Number.isFinite(o.ceiling)?o.ceiling:null,activeComponentIds:m.visible?active.map(c=>c.componentId):[],bounds:bounds?{min:bounds.min.toArray(),max:bounds.max.toArray()}:null,rootWorld:root.getWorldPosition(new T.Vector3()).toArray(),allocations:Object.values(o.meshes).reduce((n,m)=>n+m.instanceMatrix.count,0)};}
 function applyOwnerSnapshot(snapshot){
  if(disposed||!snapshot||!owners.has(snapshot.id))return false;
  const {id,damage,proxy}=snapshot;
  if(!Number.isFinite(damage)||damage<0||damage>1||
   !['intact-prism','breach-triangles','terminal-disabled'].includes(proxy)||
   (damage===1)!==(proxy==='terminal-disabled')||
   (proxy==='breach-triangles'&&damage===0))return false;
  const o=owners.get(id);o.damage=damage;o.proxy=proxy;sync(o);return true;
 }
 function setLOD(id,lod){
  if(disposed||!owners.has(id)||!['near','far'].includes(lod))return false;
  const o=owners.get(id);o.lod=lod;sync(o);return true;
 }
 function describe(id){
  if(disposed||!owners.has(id))return null;
  const o=owners.get(id),m=o.meshes[o.lod],layout=o.layout[o.lod];
  return {id,damage:o.damage,proxy:o.proxy,lod:o.lod,visible:m.visible,visibleMeshes:Object.values(o.meshes).filter(m=>m.visible).length,instances:m.visible?m.count:0,componentIds:layout.components.map(c=>c.componentId),geometryRevision:layout.geometryRevision};
 }
 function reset(){if(disposed)return false;for(const [id,o] of owners){o.damage=0;o.proxy='intact-prism';setCeiling(id,o.layout.near.heightM);sync(o)}return true}
 function dispose(){if(disposed)return;disposed=true;for(const o of owners.values())for(const m of Object.values(o.meshes)){root.remove(m);m.geometry.dispose();m.material.dispose();m.dispose?.()}owners.clear();root.removeFromParent();}
 return {root,applyOwnerSnapshot,setLOD,describe,setCeiling,presentation,reset,dispose};
}
