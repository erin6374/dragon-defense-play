import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const [output,...directories]=process.argv.slice(2);
assert.ok(output&&directories.length,
  'Usage: node qa/perf01/summarize-impact-benchmark.mjs RESULTS_JSON RUN_DIRECTORY ...');
const round=(ms)=>+ms.toFixed(2);
const sum=(items,by)=>items.reduce((total,item)=>total+by(item),0);

function profileSummary(profile){
  if(!profile)return null;
  const nodes=new Map(profile.nodes.map(node=>[node.id,node]));
  const parents=new Map(profile.nodes.flatMap(node=>(node.children??[]).map(child=>[child,node.id])));
  const wholePhase=new Map();
  const penetrationCallback=new Map();
  for(const [index,id] of profile.samples.entries()){
    const {url,lineNumber,functionName}=nodes.get(id).callFrame;
    if(!url)continue;
    const key=`${url.replace(/^http:\/\/127\.0\.0\.1:\d+\//,'')}:${lineNumber+1} ${functionName||'(anonymous)'}`;
    const ms=(profile.timeDeltas[index]??0)/1000;
    wholePhase.set(key,(wholePhase.get(key)??0)+ms);
    for(let ancestor=id;ancestor;ancestor=parents.get(ancestor)){
      if(nodes.get(ancestor).callFrame.functionName!=='stageSchoolMeteor')continue;
      penetrationCallback.set(key,(penetrationCallback.get(key)??0)+ms);
      break;
    }
  }
  const top=times=>[...times].sort((a,b)=>b[1]-a[1]).slice(0,25)
    .map(([source,ms])=>({source,selfSampledMs:round(ms)}));
  return {wholePhase:top(wholePhase),penetrationCallback:top(penetrationCallback),
    penetrationCallbackSampledMs:round(sum([...penetrationCallback.values()],ms=>ms))};
}

const phaseSummary=({phase,trigger,metrics,before,after,newRenderMeshes,profile})=>{
  const start=metrics.resourceAuditAtStart?.counters??{};
  const end=metrics.resourceAudit?.counters??{};
  const newCounters=Object.fromEntries(Object.entries(end).map(([name,count])=>[name,count-(start[name]??0)]));
  const oldGeometries=new Set(before.meshes.map(mesh=>mesh.geometry));
  const newGeometries=new Set(newRenderMeshes.map(mesh=>mesh.geometry).filter(id=>!oldGeometries.has(id)));
  return {phase,trigger:{...trigger,elapsed:round(trigger.elapsed)},frames:metrics.frames,
    frameMs:[metrics.p50FrameMs,metrics.p95FrameMs,metrics.p99FrameMs,metrics.maxFrameMs],
    over50:metrics.stalls50,over100:metrics.stalls100,focusedOver100:metrics.focusedStalls100,
    maxSubmitMs:metrics.maxRendererSubmitMs,drawCalls:metrics.maxDrawCalls,newRenderMeshes:newRenderMeshes.length,
    newGeometryIdentities:newGeometries.size,resourcesBefore:before.memory,resourcesAfter:after.memory,
    schoolBefore:before.school,schoolAfter:after.school,water:after.water,newCounters,profile:profileSummary(profile)};
};

function allocations(report) {
  if(!report.trace)return null;
  const events=report.trace.events;
  const originalMatrices=new Map(report.beforeStart.structural.map(mesh=>[mesh.matrix.array,mesh]));
  const originalColors=new Set(report.beforeStart.structural.map(mesh=>mesh.color?.array).filter(Boolean));
  const selectedIds=new Set(report.ready.startup.perf01.warmup.impactInstances?.records.map(mesh=>mesh.id)??[]);
  const selectedMatrices=new Set([...originalMatrices].filter(([,mesh])=>selectedIds.has(mesh.id)).map(([id])=>id));
  const prepared=events.filter(e=>e.phase==='boot'&&e.operation==='bufferData'&&selectedMatrices.has(e.array));
  const preparedHandles=new Map(prepared.map(e=>[e.array,e.buffer]));
  const reused=events.filter(e=>e.phase!=='boot'&&e.operation==='bufferSubData'&&preparedHandles.get(e.array)===e.buffer);
  const recreated=events.filter(e=>e.phase!=='boot'&&e.operation==='bufferData'&&preparedHandles.has(e.array));
  const newColors=new Set(report.phases.flatMap(phase=>phase.after.structural.map(mesh=>mesh.color?.array))
    .filter(id=>id&&!originalColors.has(id)));
  const preparedRows=prepared.map(e=>({object:originalMatrices.get(e.array).id,array:e.array,buffer:e.buffer,
    bytes:e.bytes,cpuMs:e.ms}));
  const summaries={};
  for(const [phase,list] of Object.entries(Object.groupBy(events,event=>event.phase))){
    const firstMatrix=list.filter(e=>e.operation==='bufferData'&&originalMatrices.has(e.array));
    const firstColor=list.filter(e=>e.operation==='bufferData'&&newColors.has(e.array));
    const textureStorage=list.filter(e=>e.operation==='texStorage2D').map(e=>({handle:e.texture,args:e.args,cpuMs:e.ms}));
    const arrayAllocations=list.filter(e=>e.operation==='bufferData');
    summaries[phase]={firstMatrix:firstMatrix.length,firstColor:firstColor.length,textureStorage,
      textureMips:list.filter(e=>e.operation==='generateMipmap').length,arrayAllocations:arrayAllocations.length,
      arrayAllocationCpuMs:round(sum(arrayAllocations,e=>e.ms)),
      createBuffer:list.filter(e=>e.operation==='createBuffer').length,
      deleteBuffer:list.filter(e=>e.operation==='deleteBuffer').length};
  }
  return {dropped:report.trace.dropped,events:events.length,originalMatrices:originalMatrices.size,prepared:preparedRows,
    reusedUpdates:reused.length,reusedIdentities:new Set(reused.map(e=>e.buffer)).size,
    postBootRecreated:recreated.length,bootBytes:sum(prepared,e=>e.bytes),
    bootArrayAllocationCpuMs:round(sum(prepared,e=>e.ms)),phases:summaries};
}

const groups=[];
for(const directory of directories){
  const manifest=JSON.parse(await readFile(join(directory,'index.json'),'utf8'));
  const runs=[];
  for(const {label} of manifest.runs){
    const report=JSON.parse(await readFile(join(directory,label+'.json'),'utf8'));
    const warmup=report.ready?.startup.perf01.warmup;
    runs.push({label,browser:report.browser,renderer:report.ready?.renderer,graphics:report.graphics,
      admitted:report.ready?.architecture.counts.admitted,readyMs:report.readyMs,
      errors:report.errors.map(error=>error.split('\n')[0]),textures:warmup?.impactRecords,
      instances:warmup?.impactInstances,phases:report.phases.map(phaseSummary),allocations:allocations(report)});
  }
  const {runs:listed,...configuration}=manifest;
  groups.push({configuration,runs});
}
await writeFile(output,JSON.stringify(groups,null,2)+'\n');
