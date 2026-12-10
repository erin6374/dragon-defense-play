// Isolated R02 smoke, not a replacement for the R01 16-job compatibility suite.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {loadavg,availableParallelism} from 'node:os';
import {performance} from 'node:perf_hooks';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({channel:process.env.C01_BROWSER||'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report={source:process.env.QA_SOURCE_SHA,checks:{},diagnostics:{},errors:[]};
const output='qa-output/r02-host';
await mkdir(output,{recursive:true});
async function open(flag,fail=false){
 const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 if(fail)await page.route('**/r02-a04-host.mjs',route=>route.abort());
 const url=new URL(process.argv[2]);url.searchParams.set('qa','1');if(flag!==undefined)url.searchParams.set('a04Family',flag);
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_BOOT_OK&&window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,null,{timeout:180000});
 await page.waitForFunction(()=>window.__DD_QA?.expandedArchitectureStats()?.state==='ready'&&!document.querySelector('#start')?.disabled,null,{timeout:180000});
 const data=await page.evaluate(()=>{
   const q=window.__DD_QA,arch=q.expandedArchitectureStats(),auth=q.showcaseAuthoredStats(),t044=q.t044Stats(),startup=q.combinedStartup();
   return {arch:{state:arch.state,ids:arch.renderedIds,offset:arch.offset,owner:arch.autoAssignDamageOwner},auth,t044: t044.records.length,
      startup:{starts:startup.gameStarts,preparations:startup.preparations,error:startup.error},water:q.waterVisualAudit().enabled,
      owners:q.getCity().buildings.map(b=>b.id).sort(),school:q.park13ProbeContact({x:0,y:95,z:-20},{x:0,y:-1,z:0})};
 });
 assert.equal(data.arch.ids.length,8517);assert.equal(new Set(data.arch.ids).size,8517);
 assert.equal(data.arch.owner,false);assert.deepEqual(data.arch.offset,[255.88,-.34,22.06]);
 assert.equal(data.t044,25);assert.equal(data.startup.starts,1);assert.equal(data.startup.preparations,1);
 assert.equal(data.startup.error,null);assert.equal(data.water,false);
 assert.equal(data.auth.facadeIds.length,23);assert.equal(data.auth.a02.detailIds.length,71);assert.equal(data.auth.a02.signIds.length,23);
 assert.deepEqual(errors,[]);return {page,data,errors};
}
async function startNormal(page){
 const t0=performance.now();
 await page.bringToFront();
 await page.waitForFunction(()=>window.__DD_BOOT_OK===true&&window.__DD_COMBINED_READY!==false,
    undefined,{timeout:150000,polling:250});
 const readinessMs=performance.now()-t0;
 const pre=await page.evaluate(async()=>{
   const started=performance.now(),frames=[];
   await new Promise(resolve=>{
     let done=false;
     const finish=()=>{if(!done){done=true;clearTimeout(timer);resolve();}};
     const timer=setTimeout(finish,3000);
     const frame=now=>{if(done)return;frames.push(now);if(frames.length>=4)finish();else requestAnimationFrame(frame);};
     requestAnimationFrame(frame);
   });
   const button=document.querySelector('#start');
   return {ready:window.__DD_COMBINED_READY!==false,boot:window.__DD_BOOT_OK===true,
     focus:document.hasFocus(),visibility:document.visibilityState,buttonDisabled:button?.disabled,
     rafSamples:frames.length,rafIntervalsMs:frames.slice(1).map((t,i)=>t-frames[i]),
     sampleMs:performance.now()-started,startup:window.__DD_QA.combinedStartup()};
 });
 report.diagnostics.normalLaunch={readinessMs,pre,host:{parallelism:availableParallelism(),loadavg:loadavg()},clickCompleted:false};
 console.log('R02_NORMAL_PRECLICK',JSON.stringify(report.diagnostics.normalLaunch));
 assert.equal(pre.ready,true);assert.equal(pre.boot,true);assert.equal(pre.buttonDisabled,false);
 const clickStart=performance.now();
 try{
   await page.locator('#start').click({timeout:60000});
   report.diagnostics.normalLaunch.clickCompleted=true;
   report.diagnostics.normalLaunch.clickMs=performance.now()-clickStart;
   await page.waitForFunction(()=>window.__DD_QA.snap().active===true,null,{timeout:60000,polling:250});
   report.diagnostics.normalLaunch.activeMs=performance.now()-clickStart;
 }finally{
   report.diagnostics.normalLaunch.elapsedMs=performance.now()-clickStart;
   console.log('R02_NORMAL_ACTION',JSON.stringify(report.diagnostics.normalLaunch));
 }
}
function parity(a,b,exactBatches=false){
 assert.deepEqual(a.arch,b.arch);assert.deepEqual(a.owners,b.owners);assert.deepEqual(a.school,b.school);
 for(const k of ['facadeIds','realmIds','partCounts','a02'])assert.deepEqual(a.auth[k],b.auth[k],k);
 const {batches:ab,...a03a}=a.auth.a03,{batches:bb,...a03b}=b.auth.a03;
 assert.deepEqual(a03a,a03b,'A03 admitted parts');
 if(exactBatches){assert.equal(ab,bb);assert.equal(a.auth.batches,b.auth.batches);}
 assert.deepEqual(a.startup,b.startup);
}
try{
 if(process.argv.includes('--normal-launch')){
  // No activation flag injected by QA: use the extracted launcher's actual URL.
  const normal=await open(undefined);const r=normal.data.auth.r02;
  assert.equal(new URL(process.argv[2]).searchParams.get('a04Family'),'1');
  assert.equal(r.enabled,true);assert.equal(r.replaced,1007);
  assert.equal(r.accepted.length,1007);assert.equal(new Set(r.accepted).size,1007);
  assert.equal(r.priorDisposed,1007);assert.equal(r.pending,0);assert.equal(r.interiorHeld,23);
  assert.equal(r.held.length,132);assert.equal(r.activePrior,1139);
  report.checks.normalLaunchAdmission=normal.data;
  console.log('R02_NORMAL_LAUNCH_ADMISSION',r.replaced);
  await startNormal(normal.page);
  assert.deepEqual(normal.errors,[]);report.checks.normalLaunch=normal.data;
  console.log('R02_NORMAL_LAUNCH_ACTUAL_REPLACEMENTS',r.replaced);
  await normal.page.close();
 }else{
 const off=await open('0');assert.equal(off.data.auth.r02.enabled,false);report.checks.off=off.data;await off.page.close();
 const on=await open('1');parity(off.data,on.data);
 const r=on.data.auth.r02;assert.equal(r.enabled,true);assert.equal(r.replaced,1007);assert.equal(r.pending,0);
 assert.equal(r.interiorHeld,23);assert.equal(r.accepted.length,r.replaced);assert.equal(new Set(r.accepted).size,r.replaced);
 assert.equal(r.activePrior,r.replaced+r.held.length);assert.ok(r.verifiedPriorSpans>=r.replaced);
 assert.equal(r.priorDisposed,r.replaced);assert.equal(r.geometryAllocated,r.geometryMerged+r.geometryReleased);
 assert.equal(Object.values(r.materialRoles).reduce((a,b)=>a+b,0),r.geometryMerged);
 assert.ok(Object.keys(r.materialRoles).length>0);
 console.log('R02_ACTUAL_ADMISSION',JSON.stringify({activePrior:r.activePrior,replaced:r.replaced,verifiedPriorSpans:r.verifiedPriorSpans,interiorHeld:r.interiorHeld,held:r.held,materialRoles:r.materialRoles,geometryAllocated:r.geometryAllocated,geometryMerged:r.geometryMerged,geometryReleased:r.geometryReleased,priorDisposed:r.priorDisposed}));
 await on.page.locator('#start').click();await on.page.waitForFunction(()=>window.__DD_QA.snap().active,null,{timeout:30000});
 await on.page.screenshot({path:output+'/on.png'});assert.deepEqual(on.errors,[]);
 report.checks.on=on.data;
 await on.page.evaluate(()=>window.__DD_QA.expandedArchitectureDispose());
 assert.equal(await on.page.evaluate(()=>!!window.__DD_SCENE.getObjectByName('DD-10 expanded architecture')),false);
 await on.page.close();
 const clean=await open(undefined);parity(on.data,clean.data,true);
 assert.equal(clean.data.auth.r02.enabled,true);
 assert.equal(clean.data.auth.r02.replaced,1007);
 report.checks.cleanDefault=clean.data;await clean.page.close();
 const failed=await open('1',true);parity(off.data,failed.data,true);assert.equal(failed.data.auth.r02.enabled,false);assert.ok(failed.data.auth.r02.error);assert.deepEqual(failed.errors,[]);
 report.checks.failedImport=failed.data;await failed.page.close();
 const rollback=await open('0');parity(off.data,rollback.data,true);assert.equal(rollback.data.auth.r02.enabled,false);
 report.checks.rollback=rollback.data;await rollback.page.close();
 }
}catch(e){report.errors.push(e.stack||String(e));}
finally{await browser.close();await writeFile(output+'/report.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify({source:report.source,checks:Object.keys(report.checks),errors:report.errors}));
if(report.errors.length)process.exitCode=1;
