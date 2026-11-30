import {groundWindStrength} from '../simulation/ground-wind.js';
// Independent opt-in vegetation prototype; not connected to live gameplay.
// All dimensions are explicit metres; no conversion of unknown inventory units.
// Only an independently approved placement manifest may enter this renderer.
export function planPark13TreeBatches(manifest){
 if(manifest?.renderApproved!==true||!Array.isArray(manifest.trees))throw Error('Approved tree manifest required');
 if(manifest.trees.length>300)throw Error('Park13 tree prototype budget exceeded');
 const trunks=[],broadleaf=[],conifer=[],ids=new Set();
 const put=(list,id,x,y,z,w,h,d,color)=>list.push({id,x,y,z,w,h,d,color});
 for(const t of manifest.trees){
  const {id,x,z,groundY,heightM,canopyDiameterM,trunkDiameterM,form}=t;
  if(typeof id!=='string'||!id.trim()||ids.has(id))throw Error('Duplicate or invalid tree ID');ids.add(id);
  if(![x,z,groundY,heightM,canopyDiameterM,trunkDiameterM].every(Number.isFinite)||
     heightM<1||heightM>35||canopyDiameterM<.4||canopyDiameterM>25||
     trunkDiameterM<.025||trunkDiameterM>2||trunkDiameterM>=canopyDiameterM||
     !['broadleaf','conifer'].includes(form))throw Error('Invalid explicit metre dimensions/form '+id);
  // Trunk top overlaps the lower crown, base exactly at supplied terrain.
  const crownH=heightM*(form==='conifer'?.78:.60),bottom=heightM-crownH;
  const trunkH=bottom+crownH*.42;
  put(trunks,id,x,groundY+trunkH/2,z,trunkDiameterM,trunkH,trunkDiameterM,0x77634b);
  if(form==='conifer'){
   put(conifer,id,x,groundY+bottom+crownH/2,z,canopyDiameterM,crownH,canopyDiameterM,0x405c40);
  }else{
   put(broadleaf,id,x,groundY+bottom+crownH/2,z,canopyDiameterM,crownH,canopyDiameterM,0x627e4c);
   // Two connected lower lobes within the original crown envelope; no
   // independent floating foliage and no expansion of the measured diameter.
   for(const side of [-1,1])put(broadleaf,id,x+side*canopyDiameterM*.20,
     groundY+bottom+crownH*.40,z,canopyDiameterM*.56,crownH*.70,canopyDiameterM*.64,
     side<0?0x718a55:0x506e44);
  }
 }
 return {treeCount:ids.size,trunks,broadleaf,conifer};
}
// Root-anchored affine bend: all components of a tree share the same
// transform, preserving overlap and the original ground contact.
export function advancePark13TreeBend(state,tree,dt,origin,dx,dz,pulse){
 if(!Number.isFinite(dt)||dt<=0)return state;
 const len=Math.hypot(dx,dz);
 const active=origin&&Number.isFinite(origin.x)&&Number.isFinite(origin.z)&&Number.isFinite(len)&&len>0&&Number.isFinite(pulse)&&pulse>0;
 const ux=active?dx/len:0,uz=active?dz/len:0;
 const force=active?groundWindStrength(tree.x,0,tree.z,origin.x,0,origin.z,ux,0,uz)*Math.min(1,pulse)*.16:0;
 const a=1-Math.exp(-Math.min(dt,.25)*8);
 let x=state.x+(ux*force-state.x)*a,z=state.z+(uz*force-state.z)*a;
 if(Math.hypot(x,z)<1e-5)x=z=0;
 return x===state.x&&z===state.z?state:{x,z};
}
export function createPark13TreePrototype(T,manifest){
 const plan=planPark13TreeBatches(manifest),root=new T.Group();
 root.name='Park13 opt-in vegetation prototype';
 const matrix=new T.Matrix4(),pos=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),color=new T.Color();
 const trees=new Map(manifest.trees.map(t=>[t.id,{tree:t,bend:{x:0,z:0},parts:[]}]));
 let triangles=0,instances=0;
 const specs=[['trunks',()=>new T.CylinderGeometry(.42,.5,1,6)],['broadleaf',()=>new T.IcosahedronGeometry(.5,1)],['conifer',()=>new T.ConeGeometry(.5,1,8)]];
 for(const [key,make] of specs){
  const rows=plan[key];if(!rows.length)continue;
  const geometry=make(),material=new T.MeshStandardMaterial({color:0xffffff,roughness:1});
  const mesh=new T.InstancedMesh(geometry,material,rows.length);mesh.name='Park13 tree '+key;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  rows.forEach((r,i)=>{
   pos.set(r.x,r.y,r.z);scale.set(r.w,r.h,r.d);matrix.compose(pos,q,scale);
   mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(r.color));
   trees.get(r.id).parts.push({mesh,i,r});
  });
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();
  // Bound all possible affine displacements without per-frame recompute.
  mesh.boundingSphere.radius+=Math.max(...rows.map(r=>Math.max(0,r.y+r.h/2-trees.get(r.id).tree.groundY)*.16));
  triangles+=(geometry.index?.count??geometry.attributes.position.count)/3*rows.length;
  instances+=rows.length;root.add(mesh);
 }
 // API uses the same local coordinates as manifest; no implicit world transform.
 function updateWind(dt,origin=null,dx=0,dz=0,pulse=0){
  let updated=0,peak=0;const dirty=new Set();
  for(const state of trees.values()){
   const next=advancePark13TreeBend(state.bend,state.tree,dt,origin,dx,dz,pulse);
   peak=Math.max(peak,Math.hypot(next.x,next.z));
   if(next===state.bend)continue;
   state.bend=next;
   for(const {mesh,i,r} of state.parts){
    const height=r.y-state.tree.groundY;
    pos.set(r.x+next.x*height,r.y,r.z+next.z*height);scale.set(r.w,r.h,r.d);matrix.compose(pos,q,scale);
    matrix.elements[4]=next.x*r.h;matrix.elements[6]=next.z*r.h;
    mesh.setMatrixAt(i,matrix);dirty.add(mesh);updated++;
   }
  }
  for(const mesh of dirty)mesh.instanceMatrix.needsUpdate=true;
  return {updated,peak,dirtyBatches:dirty.size};
 }
 return {root,stats:{trees:plan.treeCount,drawObjects:root.children.length,triangles,instances},updateWind,
  dispose(){for(const mesh of root.children){mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();}root.clear();}};
}
