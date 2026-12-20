// Offline diagnostic: project actual structural/dust instance transforms.
// Not native WebGL, authored façades, texturing or game camera acceptance.
// node qa/dd06-dust-diagnostic.mjs <relative structural module> <output.json>
import * as T from '../vendor/three/build/three.module.js';
import {writeFileSync} from 'node:fs';
const {createStructuralCity}=await import(new URL(process.argv[2]??'../src/rendering/structural-city.js',import.meta.url));
const mat=c=>new T.MeshStandardMaterial({color:c});
const output={};
for(const type of ['rowhouse','concrete','steel']){
 const scene=new T.Scene(),city=createStructuralCity(T,scene,{getBuilding:(_,c)=>mat(c),concrete:mat(0x99938a),roof:mat(0x605b55),blackMetal:mat(0x393a3a)},{componentRubble:true,sparsePresentationRestore:true});
 const w=type==='rowhouse'?8:14,d=14;
 const b=city.addBuilding({id:type,name:type,viewerParcel:true,rubbleArchetype:type,x:0,z:0,w,d,h:12,stories:4,polys:[[[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2],[-w/2,-d/2]]]]});
 city.finalize();city.setIntactBuildingVisible(type,true);
 // Fixed random source solely for legacy visual sampling, not owner authority.
 let seed=8541;const original=Math.random;Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const tick=n=>{for(let i=0;i<n;i++)city.update(1/60);};
 output[type]={};
 try{
 for(const [name,damage] of [['intact',0],['light',.15],['moderate',.35],['severe',.65],['collapse',1],['settled',1]]){
  if(name==='settled')tick(1300);
  else if(damage===1)city.forceDamage(b,1);
  else if(damage)city.impact(b,new T.Vector3(b.x,4,b.front-.02),4,1.8,{budget:damage-b.damage});
  if(damage&&name!=='settled')tick(30);
  const views={};
  for(const [label,distance] of [['close',1],['gameplay',1.9]]){
   const camera=new T.PerspectiveCamera(35,1.5,.1,200);
   camera.position.set(21*distance,13*distance+3,27*distance);
   camera.lookAt(0,5,0);camera.updateMatrixWorld();scene.updateMatrixWorld(true);
   const triangles=[],puffs=[],matrix=new T.Matrix4(),world=new T.Matrix4(),color=new T.Color(),v=new T.Vector3();
   const screen=pos=>{const q=pos.clone().project(camera);return [q.x,q.y,q.z];};
   scene.traverseVisible(o=>{
    if(!o.isMesh)return;
    if(o.name==='structural-dust'||o.geometry.getAttribute('dustAlpha')){
     for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);world.multiplyMatrices(o.matrixWorld,matrix);v.setFromMatrixPosition(world);
      const scale=new T.Vector3().setFromMatrixScale(world),a=o.geometry.getAttribute('dustAlpha').getX(i);
      if(scale.x<.01||a<=.001)continue;
      const c=o.instanceColor?(o.getColorAt(i,color),color.getHex()):0x8b8174;
      const center=screen(v),right=screen(v.clone().add(new T.Vector3(scale.x*.65,0,0))),up=screen(v.clone().add(new T.Vector3(0,scale.y*.7,0)));
      puffs.push({x:center[0],y:center[1],rx:Math.abs(center[0]-right[0]),ry:Math.abs(center[1]-up[1]),c,a});
     }return;
    }
    // No contact decals or alternate LODs, only true visible components.
    if(o.parent?.isLOD&&o.parent.levels[0].object!==o||o.material.transparent||!o.geometry.attributes.position)return;
    const g=o.geometry,pos=g.attributes.position,index=g.index,n=index?.count??pos.count;
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
     if(o.isInstancedMesh){o.getMatrixAt(i,matrix);world.multiplyMatrices(o.matrixWorld,matrix);}else world.copy(o.matrixWorld);
     if(new T.Vector3().setFromMatrixScale(world).lengthSq()<.001)continue;
     const base=o.material.color?.clone()??new T.Color(0x8e8376);
     if(o.instanceColor){o.getColorAt(i,color);base.multiply(color);}
     for(let j=0;j<n;j+=3){
      const points=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(pos,index?index.getX(j+k):j+k).applyMatrix4(world));
      const normal=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
      if(normal.dot(camera.position.clone().sub(points[0]))<=0)continue;
      const tint=base.clone();if(g.attributes.color){const a=g.attributes.color,k=index?index.getX(j):j;tint.multiply(new T.Color(a.getX(k),a.getY(k),a.getZ(k)));}
      const c=tint.multiplyScalar(.55+.45*Math.max(0,normal.dot(new T.Vector3(.3,.8,.5).normalize()))).getHex();
      const q=points.map(screen);
      if(q.some(a=>a[2]<-1||a[2]>1))continue;
      triangles.push({q:q.map(a=>a.slice(0,2)),z:q.reduce((a,b)=>a+b[2],0)/3,c});
     }
    }
   });
   views[label]={triangles:triangles.sort((a,b)=>b.z-a.z),puffs};
  }
  output[type][name]=views;
 }
 }finally{Math.random=original;}
}
writeFileSync(process.argv[3],JSON.stringify(output));
