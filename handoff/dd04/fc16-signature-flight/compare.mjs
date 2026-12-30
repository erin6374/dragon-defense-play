import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import './harness/grade.js';
const load=(folder,mode)=>JSON.parse(readFileSync(new URL('evidence/'+folder+'result-'+mode+'.json',import.meta.url)));
const keys=['x','y','vx','vy'];
function delta(a,b){
 assert.equal(a.seed,b.seed);
 assert.equal(a.frames.length,71);
 assert.equal(b.frames.length,71);
 return Object.fromEntries(keys.map(k=>[k,Math.max(...a.frames.map((f,i)=>{
  assert.equal(f.phase,b.frames[i].phase);
  assert.equal(f.i,b.frames[i].i);
  return Math.abs(f[k]-b.frames[i][k]);
 }))]));
}
const prior=load('fc15/','pad'),ref=load('fc15/','keyboard');
const pad=load('','pad'),key=load('','keyboard');
console.log('FC15 maximum input differences',delta(prior,ref));
for(const [name,a,b] of [['FC16 keyboard vs pad',key,pad],['FC15 vs FC16 keyboard',ref,key]]){
 const changes=delta(a,b);
 console.log(name,changes);
 assert(Object.values(changes).every(n=>n<1e-5));
}
const hd=load('hd/','pad');
for(const run of [key,pad,hd]){
 const m=grade(run);
 assert(run.frames.every(f=>f.calls>0));
 console.log(run.mode,run.frames[0].viewport,'pullout height',run.frames[55].y,'vy',m.pulloutVy,'glide cue y',run.frames[19].toast.top,'fire samples',run.frames.filter(f=>f.fire).length);
}
assert.throws(()=>grade({...pad,frames:pad.frames.map((f,i)=>({...f,vy:prior.frames[i].vy}))}),/climb/);
console.log('Original diagonal climb defect rejected');
