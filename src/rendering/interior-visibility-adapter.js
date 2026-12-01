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
  owners.set(id,{meshes,layout,lod:'near',damage:0,proxy:'intact-prism'});
 }
 function sync(o){for(const lod of ['near','far'])o.meshes[lod].visible=o.proxy==='breach-triangles'&&o.damage>0&&o.damage<1&&lod===o.lod;}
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
 function reset(){if(disposed)return false;for(const o of owners.values()){o.damage=0;o.proxy='intact-prism';sync(o)}return true}
 function dispose(){if(disposed)return;disposed=true;for(const o of owners.values())for(const m of Object.values(o.meshes)){root.remove(m);m.geometry.dispose();m.material.dispose();m.dispose?.()}owners.clear();root.removeFromParent();}
 return {root,applyOwnerSnapshot,setLOD,describe,reset,dispose};
}
