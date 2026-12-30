import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const [base,patched]=process.argv.slice(2);
async function probe(root,hz){
 const get=p=>import(pathToFileURL(resolve(root,p)));
 const T=await get('vendor/three/build/three.module.js');
 const {createPauloRig}=await get('src/dragon/paulo-rig.js');
 const rig=createPauloRig(T);
 let before,after;
 for(let i=0;i<=hz;i++){
  const bank=i<hz;
  rig.applyPose(i/hz,'fire',1,i/hz,{wingover:bank?1:0},bank?'bank':'flight');
  const pose=[rig.root.rotation.z,rig.head.rotation.y,rig.tail[0].rotation.y,rig.wings[1].shoulder.rotation.x];
  if(i===hz-1)before=pose;if(i===hz)after=pose;
 }
 rig.dispose();
 return after.map((x,i)=>Math.abs(x-before[i]));
}
for(const hz of [30,60,120]){
 const old=await probe(base,hz),next=await probe(patched,hz);
 console.log({hz,old,next});
 assert(next[0]<old[0]*.5&&next[1]<old[1]*.5);
}
