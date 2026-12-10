import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../src/rendering/disaster-realism-exp.js',import.meta.url),'utf8');
const start=src.indexOf('      const fireScanCount');
const end=src.indexOf('        const pos = f?.root?.position;',start);
assert.ok(start>=0 && end>start);
const run=new Function('fires','profile','fireScanCursor','seen',src.slice(start,end)+'\nseen.push(f); }\nreturn fireScanCursor;');
for(const detail of [0,1,2]){
 let cursor=0,seen=[];
 const fires=Array.from({length:81},(_,i)=>i);
 for(let i=0;i<14;i++){
  const before=seen.length;
  cursor=run(fires,{detail},cursor,seen);
  assert.ok(seen.length-before<=(detail===0?6:12));
 }
 assert.equal(new Set(seen).size,81);
 assert.equal(run([],{detail},cursor,seen),0);
}
