import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createReadStream} from 'node:fs';
import {mkdir,stat,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname,relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

function validateLive(before,after,outcome){
 const tol=1e-6;
 if(outcome?.owner!=='school'||outcome.crunched!==true||outcome.settled!==true)throw Error('Live meteor did not settle through school owner');
 const direct=outcome.damage,fire=after.fire-before.fire,delta=after.school-before.school;
 if(![before.school,after.school,before.fire,after.fire,direct,fire,delta].every(Number.isFinite))throw Error('Missing authoritative damage telemetry');
 if(direct<=0||direct>.15+tol)throw Error('Direct meteor damage cap exceeded or missing');
 if(before.school<0||after.school>1||delta<=0||fire<0||before.fire<0||before.session!==after.session||!Number.isFinite(before.session))throw Error('Invalid damage accounting interval');
 if(Math.abs(delta-direct-fire)>tol)throw Error('Unattributed school damage or missing direct damage');
 return {direct,fire,delta,residual:delta-direct-fire};
}

if(process.argv[2]==='--self-test'){
 const before={"school":0.2,"fire":0.01,"session":1},after={"school":0.35004,"fire":0.01004,"session":1},meteor={"owner":"school","crunched":true,"settled":true,"damage":0.15};
 validateLive(before,after,meteor);
 validateLive(before,{...after,school:.35,fire:.01},meteor);
 for(const [b,e,o] of [[before,{...after,school:.36},{...meteor,damage:.16}],[before,{...after,school:.35008},meteor],[before,{...after,fire:undefined},meteor],[before,after,{...meteor,settled:false}],[before,after,{...meteor,owner:'parcel'}],[before,{...after,session:2},meteor],[before,{...after,fire:.009},meteor],[before,after,{...meteor,damage:0}]])assert.throws(()=>validateLive(b,e,o));
 console.log('10 live damage accounting checks passed');process.exit(0);
}
const [destination,checkout]=process.argv.slice(2);
assert.ok(destination&&checkout,'Usage: node qa/perf01/impact-benchmark.mjs OUTPUT DETACHED_CHECKOUT');
const root=resolve(checkout),out=resolve(destination);
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
assert.equal(git('status','--porcelain','--untracked-files=no'),'','Use an exact clean checkout');
const head=git('rev-parse','HEAD'),tree=git('rev-parse','HEAD^{tree}');
const driver=execFileSync('nvidia-smi',['--query-gpu=name,driver_version','--format=csv,noheader'],{encoding:'utf8'}).trim();
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)));
const presets=(process.env.PERF06_PRESETS??'mobile,balanced,cinematic').split(',');
const repeats=Number(process.env.PERF06_REPEATS??5);
const duration=Number(process.env.PERF06_PHASE_MS??(process.env.PERF06_IMPACT_FIXTURE==='live-drop'?4500:1650));
const completionLimit=Number(process.env.PERF06_COMPLETION_MS??8000);
assert.ok(Number.isFinite(completionLimit)&&completionLimit>=duration&&completionLimit<=15000);
const traced=process.env.PERF06_TRACE==='1';
const cpuProfile=process.env.PERF06_CPU_PROFILE==='1';
const impactFixture=process.env.PERF06_IMPACT_FIXTURE??'contact';
const seed=130602;
const repairCycles=Number(process.env.PERF06_REPAIR_CYCLES??0);
assert.ok(Number.isInteger(repairCycles)&&repairCycles>=0&&repairCycles<=20,'Repair cycles must be 0..20');
assert.ok(Number.isInteger(repeats)&&repeats>0&&duration>=500);
assert.ok(['contact','penetration','live-drop'].includes(impactFixture));
assert.ok(presets.every(p=>['mobile','balanced','cinematic'].includes(p)));
const arms=['reference','cap','small','cap-small','instances','both'];
const chosen=(process.env.PERF06_ARMS??'reference,cap,small,cap-small').split(',');
assert.ok(chosen.length&&chosen.every(a=>arms.includes(a)||a==='default'));
const browserArgs=process.env.PERF06_DISABLE_SHADER_DISK==='1'?['--disable-gpu-shader-disk-cache']:[];
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css',
  '.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.wav':'audio/wav','.ogg':'audio/ogg'};
await mkdir(out,{recursive:true});
const server=createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    const name=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    const path=relative(root,name);
    if(path.startsWith('..')||/^[a-z]:/i.test(path))return res.writeHead(403).end();
    const entry=await stat(name);
    if(!entry.isFile())return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':mime[extname(name)]??'application/octet-stream',
      'Cache-Control':'no-store','Content-Length':entry.size});
    createReadStream(name).on('error',()=>res.destroy()).pipe(res);
  } catch {res.writeHead(404).end();}
});
await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes);});

function installTrace() {
  const gl=WebGL2RenderingContext.prototype;
  const identities=new WeakMap(),states=new WeakMap(),events=[];
  let id=0,phase='boot',dropped=0;
  const objectId=value=>{
    if (!value||typeof value!=='object') return null;
    if (!identities.has(value))identities.set(value,++id);
    return identities.get(value);
  };
  const state=context=>{
    if(!states.has(context))states.set(context,{array:null,unit:context.TEXTURE0,textures:new Map()});
    return states.get(context);
  };
  const bytes=value=>typeof value==='number'?value:value?.byteLength??null;
  function record(operation,fields,start) {
    if(events.length>=160000){dropped++;return;}
    events.push({phase,operation,utc:performance.timeOrigin+start,ms:performance.now()-start,...fields});
  }
  function wrap(method,after) {
    const original=gl[method];
    if(typeof original!=='function')return;
    gl[method]=function(...args) {
      const start=performance.now(),result=original.apply(this,args);
      after(this,args,result,start);
      return result;
    };
  }
  wrap('createTexture',(_ctx,_args,result,start)=>record('createTexture',{texture:objectId(result)},start));
  wrap('deleteTexture',(_ctx,[texture],_result,start)=>record('deleteTexture',{texture:objectId(texture)},start));
  wrap('createBuffer',(_ctx,_args,result,start)=>record('createBuffer',{buffer:objectId(result)},start));
  wrap('deleteBuffer',(_ctx,[buffer],_result,start)=>record('deleteBuffer',{buffer:objectId(buffer)},start));
  wrap('bindBuffer',(ctx,[target,buffer])=>{if(target===ctx.ARRAY_BUFFER)state(ctx).array=objectId(buffer);});
  wrap('bufferData',(ctx,[target,data],_result,start)=>{
    if(target===ctx.ARRAY_BUFFER)record('bufferData',{buffer:state(ctx).array,array:objectId(data),bytes:bytes(data)},start);
  });
  wrap('bufferSubData',(ctx,[target,offset,data,sourceOffset=0,length=0],_result,start)=>{
    if(target===ctx.ARRAY_BUFFER)record('bufferSubData',{buffer:state(ctx).array,array:objectId(data),offset,sourceOffset,
      bytes:length?length*data.BYTES_PER_ELEMENT:Math.max(0,data.byteLength-sourceOffset*data.BYTES_PER_ELEMENT)},start);
  });
  wrap('activeTexture',(ctx,[unit])=>{state(ctx).unit=unit;});
  wrap('bindTexture',(ctx,[target,texture])=>state(ctx).textures.set(state(ctx).unit+':'+target,objectId(texture)));
  const boundTexture=(ctx,target)=>state(ctx).textures.get(state(ctx).unit+':'+target)??null;
  for(const method of ['texStorage2D','texStorage3D','generateMipmap']){
    wrap(method,(ctx,args,_result,start)=>record(method,{texture:boundTexture(ctx,args[0]),args},start));
  }
  for(const method of ['texImage2D','texSubImage2D']){
    wrap(method,(ctx,args,_result,start)=>{
      const source=args.find(a=>a&&typeof a==='object');
      record(method,{texture:boundTexture(ctx,args[0]),image:objectId(source)},start);
    });
  }
  window.__perf06Trace={
    mark(value){phase=value;},
    objectId,
    output:()=>({events,dropped})
  };
}

const manifest={head,tree,driver,seed,browserArgs,presets,repeats,duration,traced,cpuProfile,impactFixture,repairCycles,arms:chosen,runs:[]};
const save=()=>writeFile(resolve(out,'index.json'),JSON.stringify(manifest,null,2));

function schedule() {
  let state=seed>>>0;
  const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const result=[];
  for(const preset of presets)for(let pair=1;pair<=repeats;pair++) {
    const order=[...chosen];
    for(let i=order.length-1;i>0;i--) {
      const j=Math.floor(rand()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    for(const arm of order)result.push({preset,pair,arm});
  }
  return result;
}

async function run(test) {
  const label=[test.preset,test.pair,test.arm].join('-');
  const report={head,tree,...test,label,phases:[],errors:[]};
  const url=new URL('http://127.0.0.1:'+server.address().port+'/');
  url.search='qa=1&benchmark=1&perf01=1';
  if(test.arm!=='default')url.searchParams.set('perf01ImpactTextures','1');
  if(test.arm==='small'||test.arm==='cap-small')url.searchParams.set('perf01ImpactSmall','1');
  if (test.arm==='cap'||test.arm==='both'||test.arm==='cap-small')url.searchParams.set('perf01ImpactSixth','1');
  if (test.arm==='instances'||test.arm==='both')url.searchParams.set('perf01ImpactInstances','1');
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.PERF06_BROWSER??'msedge',headless:false,args:browserArgs});
    report.browser=browser.version();
    const devtools=await browser.newBrowserCDPSession();
    const {gpu}=await devtools.send('SystemInfo.getInfo');
    report.graphics=Object.fromEntries(Object.entries(gpu.featureStatus).filter(([key])=>/graphite|raster|compositing|webgl/.test(key)));
    const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
    const profiler=cpuProfile?await page.context().newCDPSession(page):null;
    if(profiler){
      await profiler.send('Profiler.enable');
      await profiler.send('Profiler.setSamplingInterval',{interval:250});
    }
    page.on('pageerror',e=>report.errors.push(String(e)));
    page.on('console',msg=>{
      if(/shader error|shader compilation|program not valid|GL_INVALID_OPERATION|WebGL context lost/i.test(msg.text())) report.errors.push(msg.text());
    });
    if(traced)await page.addInitScript(installTrace);
    const start=performance.now();
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.bringToFront();
    await page.waitForFunction(()=>window.__DD_BOOT_OK&&window.__DD_BENCHMARK&&
      window.__DD_QA.snap().renderVisibility.actualSchoolOverlayReady,null,{timeout:120000});
    report.ready=await page.evaluate(async preset=>{
      const q=window.__DD_QA,r=window.__DD_RENDERER,b=window.__DD_BENCHMARK;
      await q.combinedReadiness();
      const graphics=document.getElementById('graphics');graphics.value=preset;
      graphics.dispatchEvent(new Event('change'));
      b.reseed(130602);b.setCap(45);
      const gl=r.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
      return {renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):null,startup:q.combinedStartup(),
        architecture:q.expandedArchitectureStats()};
    },test.preset);
    report.readyMs=performance.now()-start;
    assert.match(report.ready.renderer,new RegExp(process.env.PERF06_RENDERER_PATTERN??'NVIDIA GeForce RTX 3060.*D3D11','i'));
    report.expectedRenderer=process.env.PERF06_RENDERER_PATTERN??'NVIDIA GeForce RTX 3060.*D3D11';
    assert.equal(report.ready.startup.preparations,1);
    assert.equal(report.ready.startup.gameStarts,1);
    assert.equal(report.ready.startup.perf01.warmup.state,'ready');
    const warmup=report.ready.startup.perf01.warmup;
    const textureCount={reference:5,cap:6,small:5,'cap-small':6,instances:5,both:6,default:0}[test.arm];
    if(test.arm==='small'||test.arm==='cap-small'){
      assert.ok(warmup.impactSelected===textureCount||warmup.impactSelected===textureCount+1);
    }else assert.equal(warmup.impactSelected,textureCount);
    assert.equal(warmup.impactRecords.filter(record=>record.status==='api-returned').length,warmup.impactSelected);
    const expectsInstances=test.arm==='instances'||test.arm==='both';
    assert.equal(warmup.impactInstances?.status,expectsInstances?'renderer-returned':undefined);
    assert.equal(report.ready.architecture.state,'ready');
    assert.equal(report.ready.architecture.counts.admitted,8517);
    const point=()=>page.evaluate(()=>{
      const q=window.__DD_QA,r=window.__DD_RENDERER,trace=window.__perf06Trace;
      const roots=new Set(['structural-front','structural-backNear','structural-backMid','structural-backFar','structural-school']);
      const structural=[],meshes=[],smallTextures=[],seenSmall=new Set();
      window.__DD_SCENE.traverse(o=>{if(o.isMesh)meshes.push({id:o.id,name:o.name,
        geometry:o.geometry?.id,geometryType:o.geometry?.type,visible:o.visible});
        for(const mat of [o.material].flat())if(mat){
          const maps=[...Object.values(mat),...Object.values(mat.uniforms??{}).map(u=>u?.value)];
          for(const t of maps){const im=t?.image;
            if(!t?.isTexture||seenSmall.has(t)||!im||(im.naturalWidth??im.width)!==128||(im.naturalHeight??im.height)!==320)continue;
            seenSmall.add(t);smallTextures.push({uuid:t.uuid,source:t.source?.uuid,image:trace?.objectId(im),data:trace?.objectId(im.data),material:mat.name,object:o.name,version:t.version});
          }
        }
      });
      for(const root of window.__DD_SCENE.children)if(roots.has(root.name))for(const o of root.children) {
        if(!o.isInstancedMesh)continue;
        const info=a=>a?{bytes:a.array.byteLength,version:a.version,array:trace?.objectId(a.array)}:null;
        structural.push({id:o.id,uuid:o.uuid,name:o.name,root:root.name,visible:o.visible,count:o.count,
          matrix:info(o.instanceMatrix),color:info(o.instanceColor)});
      }
      return {structural,meshes,smallTextures,memory:{...r.info.memory,programs:r.info.programs.length},
        school:q.getSchoolDamage(),water:q.waterVisualAudit().enabled};
    });
    report.beforeStart=await point();
    await page.evaluate(()=>window.__perf06Trace?.mark('start'));
    await page.locator('#start-wave').fill('1');
    await page.locator('#start').click();
    await page.waitForTimeout(300);
    const schoolContact=await page.evaluate(()=>{
      const q=window.__DD_QA;
      for(let z=24;z>=-24;z-=.5){
        const hit=q.park13ProbeContact({x:0,y:60,z},{x:0,y:0,z});
        if(hit?.kind==='school')return hit.point;
      }
      return null;
    });
    assert.ok(schoolContact,'Need a production-collision-validated school contact');
    // Capture existing authoritative session export outside timed sampling.
    const damageSnapshot=()=>page.evaluate(async()=>{
      const q=window.__DD_QA,ui=window.__DD_PERF_UI;
      if(!ui?.exportReport)throw Error('Authoritative telemetry export unavailable');
      let blob;const original=URL.createObjectURL;
      URL.createObjectURL=function(value){blob=value;return original.call(this,value);};
      const click=HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click=function(){};
      let school;
      try{ui.exportReport();school=q.getSchoolDamage();}
      finally{URL.createObjectURL=original;HTMLAnchorElement.prototype.click=click;}
      if(!blob)throw Error('Missing session export');
      const {session}=JSON.parse(await blob.text());
      return {school,fire:session.schoolFireDamage,session:session.start};
    });
    for(const phase of ['cold-impact','cold-fracture','warm-repeat','late-night','retry']) {
      if(phase==='retry'){
        await page.evaluate(()=>window.__perf06Trace?.mark('repair'));
        await page.evaluate(()=>window.__DD_QA.repairAllBuildings());
        await page.locator('#restart').click();
        await page.waitForTimeout(200);
      }
      const before=await point();
      const live=impactFixture==='live-drop'&&['cold-impact','warm-repeat'].includes(phase);
      const damageBefore=live?await damageSnapshot():null;
      const profileImpact=profiler&&(phase==='cold-impact'||phase==='cold-fracture');
      if(profileImpact)await profiler.send('Profiler.start');
      const trigger=await page.evaluate(({phase,impactFixture,schoolContact})=>{
        const q=window.__DD_QA,b=window.__DD_BENCHMARK;
        window.__perf06Trace?.mark(phase);
        b.start(phase);
        const start=performance.now();
        let outcome;
        if(phase==='late-night'){
          q.setLevelAtmosphere(5);q.igniteAt(0,4,0);
        }else if(phase==='cold-fracture'){
          const hit=q.damageNorthBroad('1050174',.82);
          if(!hit.ok)throw Error(hit.error);
          outcome=hit.result;
        }else if(impactFixture==='live-drop'&&phase!=='retry'){
          // Controlled QA spawn only; normal RAF/update owns all subsequent collision and penetration.
          // No direct damage call, manual simulation ticks, or per-frame scene traversal.
          const {x,y,z}=schoolContact;
          const meteor=q.dropMeteorWithMaterial('iron',4,x,z);
          if(!meteor?.mesh||!meteor.target)throw Error('Live drop unavailable');
          meteor.target.set(x,Math.max(3,Math.min(11,y-8)),z);
          meteor.mesh.position.set(x,y+28,z);
          meteor.vel.set(0,-22,0);
          window.__perf06LiveMeteor=meteor;
          outcome={fixture:'controlled-live-drop',expectedOwner:'school',contact:schoolContact};
        }else if(impactFixture==='penetration'||phase==='retry'){
          const staged=q.stageSchoolMeteor();
          if(!staged.ok)throw Error(staged.error);
          const hit=staged.result;
          outcome={owner:hit.owner,settled:hit.settled,healthDamage:hit.healthDamage,strikes:hit.strikes,ticks:hit.ticks};
        }else{
          const {x,y,z}=schoolContact;
          const hit=q.impactProfileAt(x,y-.03,z,4,'iron');
          if(!hit.ok)throw Error(hit.error);
          outcome={owner:'school',contact:schoolContact};
        }
        return {utc:performance.timeOrigin+start,elapsed:performance.now()-start,
          school:q.getSchoolDamage(),outcome};
      },{phase,impactFixture,schoolContact});
      let completionError=null;
      if(live){
        const waitStart=performance.now();
        try{
          await page.waitForFunction(()=>{const m=window.__perf06LiveMeteor;return !!m?.crunched&&!m.crunching;},null,{timeout:completionLimit,polling:100});
        }catch(e){completionError=String(e);}
        await page.waitForTimeout(Math.max(0,duration-(performance.now()-waitStart)));
      }else await page.waitForTimeout(duration);
      const {samples,scene,...metrics}=await page.evaluate(()=>window.__DD_BENCHMARK.stop());
      metrics.timingClass=phase==='retry'||(impactFixture==='penetration'&&['cold-impact','warm-repeat'].includes(phase))?'synchronous-fixture':impactFixture==='live-drop'&&['cold-impact','warm-repeat'].includes(phase)?'controlled-live-raf':'other-fixture';
      const profile=profileImpact?(await profiler.send('Profiler.stop')).profile:undefined;
      const damageAfter=live?await damageSnapshot():null;
      const after=await point();
      if(trigger.outcome?.fixture==='controlled-live-drop'){
        trigger.liveOutcome=await page.evaluate(()=>{
          const m=window.__perf06LiveMeteor;
          delete window.__perf06LiveMeteor;
          return {owner:m?.impactOwner?.kind??null,crunched:!!m?.crunched,grounded:!!m?.grounded,settled:!!m?.crunched&&!m.crunching,damage:m?.crunchDamageDealt??0};
        });
      }
      const prior=new Set(before.meshes.map(m=>m.id));
      report.phases.push({phase,trigger,metrics,samples,before,after,profile,damageBefore,damageAfter,completionError,
        newRenderMeshes:after.meshes.filter(m=>!prior.has(m.id))});
      assert.ok(samples.length>=10);
      assert.equal(metrics.droppedSamples,0);
      assert.equal(after.water,false);
      assert.ok(samples.filter(f=>f.focused&&f.visibility==='visible').length>=samples.length*.95);
      assert.ok(samples.every(f=>!f.contextLost));
      if(phase==='cold-fracture')assert.ok(trigger.outcome?.damage>=.82);
      if(phase==='cold-impact'||phase==='retry'||phase==='warm-repeat'){
        if(impactFixture==='live-drop'&&phase!=='retry'){
          assert.equal(trigger.outcome?.fixture,'controlled-live-drop');
          assert.equal(trigger.liveOutcome?.owner,'school','Live meteor must reach authoritative school owner');
          assert.ok(trigger.liveOutcome?.crunched,'Live drop must exercise penetration');
          assert.equal(completionError,null,'Bounded live-drop completion failed');
          report.phases.at(-1).damageAccounting=validateLive(damageBefore,damageAfter,trigger.liveOutcome);
        }else {
          assert.equal(trigger.outcome?.owner,'school');
          assert.ok(after.school>before.school);
        }
      }
    }
    if(repairCycles){
      report.lifecycle=[];
      const snapshot=()=>page.evaluate(()=>{
        const q=window.__DD_QA,r=window.__DD_RENDERER;
        return {school:q.getSchoolDamage(),water:q.waterVisualAudit().enabled,
          startup:q.combinedStartup(),admitted:q.expandedArchitectureStats().counts.admitted,
          memory:{...r.info.memory,programs:r.info.programs.length}};
      });
      // Direct damage is an explicit lifecycle fixture, not gameplay frame timing.
      for(let cycle=1;cycle<=repairCycles;cycle++){
        await page.evaluate(cycle=>window.__perf06Trace?.mark('lifecycle-'+cycle),cycle);
        await page.evaluate(()=>window.__DD_QA.repairAllBuildings());
        await page.locator('#restart').click();
        await page.waitForTimeout(300);
        const before=await snapshot();
        assert.equal(before.school,0);assert.equal(before.water,false);
        await page.evaluate(({x,y,z})=>{
          const q=window.__DD_QA;
          if(!q.impactProfileAt(x,y-.03,z,4,'iron').ok)throw Error('Lifecycle school hit failed');
          if(!q.damageNorthBroad('1050174',.82).ok)throw Error('Lifecycle parcel hit failed');
        },schoolContact);
        await page.waitForTimeout(350);
        const damaged=await snapshot();
        assert.ok(damaged.school>0&&damaged.school<=.150001);
        await page.evaluate(()=>window.__DD_QA.repairAllBuildings());
        await page.waitForTimeout(350);
        const repaired=await snapshot();
        assert.equal(repaired.school,0);assert.equal(repaired.water,false);
        assert.equal(repaired.admitted,8517);
        assert.equal(repaired.startup.preparations,1);assert.equal(repaired.startup.gameStarts,1);
        report.lifecycle.push({cycle,before,damaged,repaired});
      }
    }
    if(traced){
      report.trace=await page.evaluate(()=>window.__perf06Trace.output());
      assert.equal(report.trace.dropped,0,'Trace exceeded retention cap');
    }
  } catch(e){report.errors.push(String(e.stack??e));
    if(traced&&browser){try{const page=browser.contexts()[0]?.pages()[0];if(page)report.trace=await page.evaluate(()=>window.__perf06Trace?.output());}catch(traceError){report.errors.push(String(traceError));}}
  }
  finally {
    await browser?.close();
    await writeFile(resolve(out,label+'.json'),JSON.stringify(report));
  }
  manifest.runs.push({label,errors:report.errors,readyMs:report.readyMs,
    textures:report.ready?.startup?.perf01?.warmup?.impactSelected,
    instances:report.ready?.startup?.perf01?.warmup?.impactInstances?.records?.length,
    phases:report.phases.map(({phase,metrics,trigger,newRenderMeshes})=>({
      phase,timingClass:metrics.timingClass,p95:metrics.p95FrameMs,p99:metrics.p99FrameMs,max:metrics.maxFrameMs,over100:metrics.stalls100,
      submit:metrics.maxRendererSubmitMs,triggerMs:trigger.elapsed,newRenderMeshes:newRenderMeshes.length
    }))});
  console.log(label,JSON.stringify(manifest.runs.at(-1)));
  await save();
}
try {for(const test of schedule())await run(test);}
finally {server.close();}
if(manifest.runs.some(r=>r.errors.length))process.exitCode=1;
