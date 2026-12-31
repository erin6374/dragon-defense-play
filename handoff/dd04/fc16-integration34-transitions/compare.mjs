import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=(group,mode)=>JSON.parse(readFileSync(new URL('evidence/'+group+'/result-'+mode+'.json',import.meta.url)));
for(const mode of ['keyboard','pad']){
 const a=read('stock',mode),b=read('candidate',mode);
 assert.equal(a.frames.length,71);assert.equal(b.frames.length,110);
 for(const r of [a,b]){
  assert.equal(r.status,'PASS');assert.equal(r.seed,1704);
  assert(r.frames.every(f=>f.version==='5.5.0-integration.34'));
 }
 for(const field of ['x','y','vx','vy','zoom','fov']){
  const diff=Math.max(...a.frames.map((f,i)=>Math.abs(f[field]-b.frames[i][field])));
  console.log(mode,field,'max difference for original route',diff);
  assert(diff<1e-5);
 }
 const angleStep=(frames,k)=>Math.max(...frames.slice(1).map((f,i)=>Math.max(...f[k].map((v,j)=>Math.abs(v-frames[i][k][j])))));
 console.log('first pullout peak wing joint step',mode,[a,b].map(r=>angleStep(r.frames.slice(42,51),'angles')));
 console.log('soar vx',mode,b.frames[80].vx,'repeat climb vy',b.frames.at(-1).vy);
}
