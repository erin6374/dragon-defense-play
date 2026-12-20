// CPU-side real structural + rubble benchmark, not the GPU draw time.
// node qa/dd06-overnight-stress.mjs [relative structural-city module]
import * as THREE from '../vendor/three/build/three.module.js';
import {performance} from 'node:perf_hooks';
import {writeFileSync} from 'node:fs';
const {createStructuralCity}=await import(new URL(process.argv[2]??'../src/rendering/structural-city.js',import.meta.url));
const scene=new THREE.Scene(),mat=color=>new THREE.MeshStandardMaterial({color});
const city=createStructuralCity(THREE,scene,{getBuilding:(_,c)=>mat(c),concrete:mat(0x99938a),roof:mat(0x605b55),blackMetal:mat(0x393a3a)},{componentRubble:true,sparsePresentationRestore:true});
const types=['rowhouse','masonry','timber','concrete','steel','institutional'];
const owners=Array.from({length:12},(_,i)=>{
 const x=i*36,w=i%3===0?8:14,d=14+i%3*2;
 return city.addBuilding({id:'stress-'+i,name:'stress-'+i,viewerParcel:true,rubbleArchetype:types[i%6],x,z:0,w,d,h:12,stories:4,polys:[[[[x-w/2,-d/2],[x+w/2,-d/2],[x+w/2,d/2],[x-w/2,d/2],[x-w/2,-d/2]]]]});
});
city.finalize();
const frames=[],phase=[],peaks={activeFragments:0,activeSmallDebris:0,structuralInstancesSubmitted:0,submittedDebrisInstances:0,submittedDustInstances:0,dustPendingEvents:0};
const tick=n=>{for(let i=0;i<n;i++){
 const t=performance.now();city.update(1/60);frames.push(performance.now()-t);
 const s=city.stats();for(const k of Object.keys(peaks))peaks[k]=Math.max(peaks[k],s[k]??0);
}};
for(const [target,n] of [[.15,180],[.35,240],[.65,360],[1,1800]]){
 const start=performance.now();
 for(const b of owners){
  if(target===1)city.forceDamage(b,1);
  else city.impact(b,new THREE.Vector3(b.x,4,b.front-.02),4,2,{budget:target-b.damage});
 }
 const admissionMs=performance.now()-start;
 tick(n);phase.push({damage:target,admissionMs,stats:city.stats(),rebuild:city.rubbleRebuildStats()});
}
frames.sort((a,b)=>a-b);
const p=q=>frames[Math.min(frames.length-1,Math.floor(q*frames.length))];
const settled=owners.map(b=>({id:b.id,archetype:b.rubbleArchetype,report:city.rubbleReport(b)}));
const count=()=>{let geometries=new Set(),meshes=0,triangles=0;scene.traverseVisible(o=>{if(!o.isMesh)return;meshes++;geometries.add(o.geometry);triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);});return {meshes,geometryObjects:geometries.size,trianglesAcrossVisibleLevels:triangles};};
const settledGeometry=count(), t=performance.now();city.restore();const resetMs=performance.now()-t;
const out={node:process.version,fixtures:owners.length,frames:frames.length,updateMs:{p50:p(.5),p95:p(.95),p99:p(.99),max:p(1)},peaks,phase,settled,settledGeometry,resetMs,afterReset:{stats:city.stats(),geometry:count(),rebuild:city.rubbleRebuildStats()}};
console.log(JSON.stringify(out,null,2));
