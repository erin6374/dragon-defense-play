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
export function createPark13TreePrototype(T,manifest){
 const plan=planPark13TreeBatches(manifest),root=new T.Group();
 root.name='Park13 opt-in vegetation prototype';
 const matrix=new T.Matrix4(),pos=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),color=new T.Color();
 let triangles=0,instances=0;
 const specs=[['trunks',()=>new T.CylinderGeometry(.42,.5,1,6)],['broadleaf',()=>new T.IcosahedronGeometry(.5,1)],['conifer',()=>new T.ConeGeometry(.5,1,8)]];
 for(const [key,make] of specs){
  const rows=plan[key];if(!rows.length)continue;
  const geometry=make(),material=new T.MeshStandardMaterial({color:0xffffff,roughness:1});
  const mesh=new T.InstancedMesh(geometry,material,rows.length);mesh.name='Park13 tree '+key;
  rows.forEach((r,i)=>{
   pos.set(r.x,r.y,r.z);scale.set(r.w,r.h,r.d);matrix.compose(pos,q,scale);
   mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(r.color));
  });
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();
  triangles+=(geometry.index?.count??geometry.attributes.position.count)/3*rows.length;
  instances+=rows.length;root.add(mesh);
 }
 return {root,stats:{trees:plan.treeCount,drawObjects:root.children.length,triangles,instances},
  dispose(){for(const mesh of root.children){mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();}root.clear();}};
}
