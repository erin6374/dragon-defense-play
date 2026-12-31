import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import './grade.js';
const root=process.argv[2]||'evidence';
const reports=['keyboard','pad'].map(mode=>{
 const raw=JSON.parse(readFileSync(join(root,'result-'+mode+'.json')));
 assert.equal(raw.mode,mode);
 assert.equal(raw.seed,1704);
 const metrics=grade(raw);
 console.log(mode,JSON.stringify(metrics));
 return raw;
});
const [k,p]=reports;
assert.equal(k.frames[0].version,p.frames[0].version);
const diffs={};
for(const field of ['x','y','vx','vy']){
 const distance=Math.max(...k.frames.map((f,i)=>Math.abs(f[field]-p.frames[i][field])));
 diffs[field]=distance;
 assert(distance<.00001,field+' differs across inputs');
}
console.log('Matched through second recovery. Maximum absolute differences',diffs);
console.log("End of diagonal pullout vy, keyboard and simulated pad",k.frames[55].vy,p.frames[55].vy);
const mutations={
 'accidental bank':r=>r.frames[74].stick[0]=.01,
 'lost recovery':r=>r.frames.at(-1).vy=-1,
 "weak diagonal climb":r=>r.frames[55].vy=18.05,
 'late acceleration':r=>r.frames[4].vx=1,
 'braked glide':r=>r.frames[19].vx=0,
 'flat dive':r=>r.frames.filter(f=>f.phase==='dive').forEach(f=>f.vy=0),
 'missed pullout':r=>r.frames[55].vy=-5,
 'stuck reversal':r=>r.frames[68].vx=10,
 'zoom excursion':r=>r.frames[27].zoom=1,
 'offscreen':r=>r.frames[32].ndc[0]=1.1,
 'scale excursion':r=>r.frames[12].scale*=1.3,
 'frozen wing':r=>r.frames.forEach(f=>f.angles.fill(0,0,9)),
 'joint snap':r=>r.frames[23].angles[2]+=2,
 'fire lost':r=>r.frames[41].fire=false,
 'pad aim stuck':r=>r.frames[68].aim=[1,0],
 'missing frame':r=>r.frames.pop(),
 'stalled clock':r=>r.frames[5].elapsed=r.frames[4].elapsed
};
for(const [name,change] of Object.entries(mutations)){
 const r=structuredClone(p);change(r);assert.throws(()=>grade(r),Error,name);
}
console.log(Object.keys(mutations).length,'negative controls rejected');
