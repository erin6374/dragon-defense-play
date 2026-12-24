import {performance} from 'node:perf_hooks';
import {createMotionBackend} from './motion.mjs';
import {integrateFragment} from '../../src/simulation/structural-dynamics.js';
const records=[];
const specs=count=>Array.from({length:count},(_,i)=>({id:String(i),position:{x:(i%16)*1.1,y:2+Math.floor(i/16)*1.1,z:(i%3)*1.1},halfExtents:{x:.45,y:.45,z:.45}}));
function measure(step){
  const elapsed=[];
  for(let i=0;i<420;i++){const t=performance.now();step();if(i>=60)elapsed.push(performance.now()-t);}
  elapsed.sort((a,b)=>a-b);
  return {samples:elapsed.length,medianMs:+elapsed[Math.floor(elapsed.length*.5)].toFixed(3),p95Ms:+elapsed[Math.floor(elapsed.length*.95)].toFixed(3)};
}
for (const count of [32,128,256]){
  const selected=await createMotionBackend({enabled:true,legacyFactory:()=>null,capacity:count});
  if(selected.mode!=='rapier') throw Error(selected.reason);
  const w=selected.backend;
  const input=specs(count);
  try{
    for(const spec of input)w.add(spec);
    const rapier=measure(()=>{w.advance(1/60);for(const spec of input)w.snapshot(spec.id);});
    // Existing visual integrator, synthetic cubes only. No city assets or game events.
    const pieces=specs(count).map(s=>({position:s.position,size:{x:.9,y:.9,z:.9},velocity:{x:0,y:0,z:0},spin:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0},settled:false}));
    const legacy=measure(()=>{for(const p of pieces){if(!p.settled)p.settled=integrateFragment(p,1/60,0);const {x,y,z}=p.position;const rot=p.rotation; if(!Number.isFinite(x+y+z+rot.x+rot.y+rot.z))throw Error('invalid transform');}});
    records.push({count,rapier,legacy});
  }finally{w.dispose();}
}
console.log(JSON.stringify({node:process.version,scope:'headless synthetic cubes, visual transform cost; legacy does not solve cube-to-cube contacts, Rapier does; not equivalent workloads or game FPS',records},null,2));
