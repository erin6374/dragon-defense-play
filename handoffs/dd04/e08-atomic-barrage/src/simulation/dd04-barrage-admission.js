// Reuse the canonical append-only admission. Parent retirement is part of
// the same synchronous scene transaction, before publishing any effects.
import {admitMeteorBatch} from './meteor-admission.js';
export function admitBarrageReplacement(meteors,scene,parent,capacity,count,launch){
 const index=meteors.indexOf(parent);
 if(index<0)return {status:'stale'};
 if(meteors.length-1+count>capacity)return {status:'capacity'};
 const before=meteors.slice(),objects=scene.children.slice(),old=new Set(objects);
 if(!admitMeteorBatch(meteors,scene,count,launch))return {status:'admission-failed'};
 const children=meteors.slice(before.length);
 try{
  if(meteors[index]!==parent||parent.mesh.parent!==scene)throw Error('parent missing');
  scene.remove(parent.mesh);
  if(parent.plume)scene.remove(parent.plume);
  if(parent.mesh.parent===scene||parent.plume?.parent===scene||scene.children.includes(parent.mesh)||scene.children.includes(parent.plume))throw Error('parent attached');
  meteors.splice(index,1);
  if(meteors.length!==before.length-1+count)throw Error('incorrect replacement');
 }catch{
  for(const o of [...scene.children])if(!old.has(o))scene.remove(o);
  for(const o of objects)if(o.parent!==scene||!scene.children.includes(o))scene.add(o);
  scene.children.splice(0,scene.children.length,...objects);
  meteors.splice(0,meteors.length,...before);
  return {status:'retirement-failed'};
 }
 return {status:'committed',children};
}
