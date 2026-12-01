// One instanced draw per owner and LOD; not a registered collider.
export function createExposedInteriorMesh(T,layout){
 if(!layout||!layout.components.length)return null;
 const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.88}),layout.components.length);
 const matrix=new T.Matrix4(),color=new T.Color();
 for(const [i,c] of layout.components.entries()){
  matrix.makeScale(...c.sizeM);matrix.setPosition(...c.centerM);
  mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(c.color));
 }
 mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 mesh.computeBoundingBox();mesh.computeBoundingSphere();mesh.name='A09 visual interior '+layout.buildingId;
 mesh.userData={buildingId:layout.buildingId,geometryRevision:layout.geometryRevision,visualOnly:true,componentIds:layout.components.map(c=>c.componentId)};
 return mesh;
}
