import * as T from './vendor/three/build/three.module.js';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createPauloRig} from './src/dragon/paulo-rig.js';
import {createPauloPoseDriver} from './src/dragon/paulo-pose-driver.js';
import {createWingFilter} from './src/dragon/fc15-flight.js';
function geometry(root,path,rig=false){
 root.updateMatrixWorld(true);
 const p=new T.Vector3(),n=new T.Vector3(),m=new T.Matrix3(),a=new Float32Array(rig?600000:18000000);
 let k=0;root.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh||!o.geometry?.attributes?.position)return;
  const g=o.geometry,c=o.material.color,att=g.attributes,idx=g.index;
  m.getNormalMatrix(o.matrixWorld);
  for(let j=0;j<(idx?.count??att.position.count);j++){
   const i=idx?idx.getX(j):j;
   p.fromBufferAttribute(att.position,i).applyMatrix4(o.matrixWorld);
   if(att.normal)n.fromBufferAttribute(att.normal,i).applyNormalMatrix(m);
   const l=.70+.48*(.76*n.y+.4*n.z-.55*n.x);
   a[k++]=p.x;a[k++]=p.y;a[k++]=p.z;
   if(rig){
    const rgb=o.material.vertexColors&&att.color;
    a[k++]=l*Math.sqrt((c?.r??.6)*(rgb?rgb.getX(i):1));
    a[k++]=l*Math.sqrt((c?.g??.4)*(rgb?rgb.getY(i):1));
    a[k++]=l*Math.sqrt((c?.b??.3)*(rgb?rgb.getZ(i):1));
   }
   else {a[k++]=l*.42;a[k++]=l*.56;a[k++]=l*.68;}
  }
 });
 assert(k<=a.length);writeFileSync('../frames/'+path,a.subarray(0,k));
}
const rig=createPauloRig(T),driver=createPauloPoseDriver(rig),filter=createWingFilter(),camera=new T.PerspectiveCamera(38,640/476,.1,200);
for(let i=0;i<540;i++){
 const t=i/60,phase=t%3,turning=t>=3&&t<6;
 driver.update(1/60,{horizontalVelocity:36,moving:true,horizontal:1,facing:1,gliding:!turning,turning,fireAttack:phase>=.5&&phase<2.5});
 filter(rig,1/60);
 if(i%2)continue;
 if(t<6)camera.position.set(-4,31,20);else camera.position.set(-5,2,29);
 camera.lookAt(-.8,0,0);camera.updateMatrixWorld();
 const id=process.argv[2]+i/2;
 writeFileSync('../frames/cam'+id,new Float32Array(camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements));
 geometry(rig.root,'d'+id,true);
}
