import {createBenchmarkWindow,compareBenchmarkWindows} from '../../src/rendering/perf01/benchmark-window.js';
function run({createBenchmarkWindow,compareBenchmarkWindows}){
 let checks=0;const check=(x,m)=>{if(!x)throw Error(m);checks++};const rejects=(fn,m)=>{let ok=false;try{fn()}catch{ok=true}check(ok,m)};
 let now=0,rec=false;const base={source:'a'.repeat(40),scenario:'high-load',seed:17,preset:'balanced',backend:'software-fixture',viewport:'1280x720',durationTargetMs:1000,capture:'off',optimization:'off'};
 const w=createBenchmarkWindow({maxFrames:100,maxIncidents:2,clock:()=>now,recording:()=>rec});
 const sample=(frameMs=20,drawCalls=200)=>({frameMs,simMs:2,prepareMs:3,renderMs:5,captureMs:rec?4:0,drawCalls,triangles:10000,focused:true,visible:true,forced:false});
 function arm(meta,draw=200,ms=20){rec=meta.capture==='on';w.start(meta);for(let i=0;i<10;i++){now+=100;w.frame(sample(ms,draw));}return w.stop();}
 const off=arm(base),on=arm({...base,optimization:'on'},100,15),capture=arm({...base,capture:'on'},200,24);
 check(off.valid&&on.valid&&capture.valid,'valid arms');check(off.distributions.frameMs.p99===20,'p99');check(off.distributions.drawCalls.mean===200,'draw mean');
 const ab=compareBenchmarkWindows(off,on);check(ab.savedMeanDrawCalls===100&&ab.frameP95Improved,'optimization delta');
 const cap=compareBenchmarkWindows(off,capture,{mode:'capture'});check(cap.delta.captureMs.meanDelta===4&&cap.delta.frameMs.p95Delta===4,'capture delta');
 rejects(()=>compareBenchmarkWindows(off,capture),'capture not optimization');rejects(()=>compareBenchmarkWindows(off,{...on,meta:{...on.meta,seed:18}}),'seed mismatch');rejects(()=>compareBenchmarkWindows(off,{...on,durationMs:1600}),'duration mismatch');rejects(()=>compareBenchmarkWindows(off,on,{mode:'unknown'}),'mode mismatch');
 rec=false;w.start(base);rejects(()=>w.start(base),'nested');for(let i=0;i<3;i++)w.frame(sample(150));now+=1000;const incidents=w.stop();check(incidents.incidents.length===2&&incidents.stalls100===3,'bounded incidents');check(incidents.rows[1].precedingRenderMs===5,'preceding render');
 w.start(base);w.frame({...sample(),forced:true});now+=1000;check(!w.stop().valid,'forced invalid');
 w.start(base);w.frame({...sample(),drawCalls:NaN});now+=1000;check(!w.stop().valid,'invalid sample');
 w.start(base);w.frame(sample());rec=true;now+=1000;check(!w.stop().valid,'capture changed at stop');rec=false;
 w.start(base);rec=true;w.frame(sample());rec=false;now+=1000;check(w.stop().captureMismatch===1,'capture changed midframe');
 const tiny=createBenchmarkWindow({maxFrames:1,maxMs:100,clock:()=>now,recording:()=>false});tiny.start(base);tiny.frame(sample());tiny.frame(sample());check(tiny.stop().dropped===1,'sample cap');tiny.start(base);now+=101;tiny.frame(sample());check(tiny.stop().expired,'timeout');
 rejects(()=>w.start({...base,source:'unknown'}),'source required');check(w.stop()===null,'idle stop');
 return {checks,syntheticComparison:ab,syntheticCapture:cap};
}
console.log(JSON.stringify(run({createBenchmarkWindow,compareBenchmarkWindows}),null,2));
