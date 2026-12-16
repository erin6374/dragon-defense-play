// Engine-facing GPU batching. Keeps data/physics separate from Three.js draw calls.
export class InstancedParticlePool {
 constructor({THREE,parent,geometry,material,capacity=128}){
  this.THREE=THREE;this.capacity=capacity;this.count=0;this.temp=new THREE.Object3D();
  this.mesh=new THREE.InstancedMesh(geometry,material,capacity);
  this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  this.mesh.frustumCulled=false;this.mesh.count=0;parent.add(this.mesh);
 }
 begin(){this.count=0;}
 add(position,scale,rotation=0){if(this.count>=this.capacity)return false;
  const arr=this.mesh.instanceMatrix.array;
  if(!arr){const o=this.temp;o.position.copy(position);o.rotation.set(0,rotation,0);o.scale.setScalar(scale);o.updateMatrix();this.mesh.setMatrixAt(this.count++,o.matrix);return true;}
  const off=this.count++*16;
  if(rotation===0){
   arr[off]=scale;arr[off+1]=0;arr[off+2]=0;arr[off+3]=0;
   arr[off+4]=0;arr[off+5]=scale;arr[off+6]=0;arr[off+7]=0;
   arr[off+8]=0;arr[off+9]=0;arr[off+10]=scale;arr[off+11]=0;
  }else{
   const c=Math.cos(rotation)*scale,s=Math.sin(rotation)*scale;
   arr[off]=c;arr[off+1]=0;arr[off+2]=-s;arr[off+3]=0;
   arr[off+4]=0;arr[off+5]=scale;arr[off+6]=0;arr[off+7]=0;
   arr[off+8]=s;arr[off+9]=0;arr[off+10]=c;arr[off+11]=0;
  }
  arr[off+12]=position.x;arr[off+13]=position.y;arr[off+14]=position.z;arr[off+15]=1;
  return true;
 }
 end(){
  this.mesh.count=this.count;
  if(!this.count)return;
  const matrix=this.mesh.instanceMatrix;
  if(typeof matrix.addUpdateRange==='function'&&typeof matrix.clearUpdateRanges==='function'){
   matrix.clearUpdateRanges();matrix.addUpdateRange(0,this.count*16);
  }
  matrix.needsUpdate=true;
 }
 clear(){this.count=0;this.mesh.count=0;}
}
