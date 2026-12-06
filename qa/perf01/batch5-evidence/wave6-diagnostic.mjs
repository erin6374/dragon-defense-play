import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve, extname, relative } from 'node:path';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const [rootArg, out, scenario = 'wave3', probe = 'plain'] = process.argv.slice(2);
const root = resolve(rootArg);
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const server=createServer(async (req,res)=>{
  try {
    const {pathname}=new URL(req.url,'http://localhost');
    const f=resolve(root,'.'+decodeURIComponent(pathname==='/'?'/index.html':pathname));
    if (relative(root,f).startsWith('..')) return res.writeHead(403).end();
    const s=await stat(f);if(!s.isFile())return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':mime[extname(f)]??'application/octet-stream','Cache-Control':'no-store','Content-Length':s.size});
    createReadStream(f).on('error',()=>res.destroy()).pipe(res);
  } catch {res.writeHead(404).end();}
});
await new Promise((ok,fail)=>{server.on('error',fail);server.listen(0,'127.0.0.1',ok);});
const url=new URL('http://127.0.0.1:'+server.address().port+'/');
url.searchParams.set('archExp','1');url.searchParams.set('perf01','1');
const styles={
  canvas:'canvas { filter:none !important; }',
  hud:'#hud > div { backdrop-filter:none !important; }',
  both:'canvas { filter:none !important; } #hud > div { backdrop-filter:none !important; }',
  barrageHidden:'#meteor-barrage-alert {visibility:hidden !important;}',
  barrageFlat:'#meteor-barrage-alert {background:none !important;box-shadow:none !important;border-color:transparent !important;}',
  barrageNoBorder:'#meteor-barrage-alert {border-color:transparent !important;}',
  barrageNoShadow:'#meteor-barrage-alert {box-shadow:none !important;}',
  healthDisplayNone:'#hud {display:none !important;}',
  healthHidden:'#hud,#school-wire {visibility:hidden !important;}',
  vignette:'#game-vignette { visibility:hidden !important; }',
  evac:'#dd-evac-notice {visibility:hidden !important;}',
  evacShadow:'#dd-evac-notice {box-shadow:none !important;}',
  evacContain:'#dd-evac-notice {contain:layout paint style;}',
  evacOpaque:'#dd-evac-notice {background:linear-gradient(180deg,#101c30,#08101c) !important;}',
  evacNoGradient:'#dd-evac-notice {background:none !important;}',
  evacNoBorder:'#dd-evac-notice {border-color:transparent !important;}',
  evacPlain:'#dd-evac-notice {background:none !important;border-color:transparent !important;box-shadow:none !important;}',
  evacLayer:'#dd-evac-notice {will-change:transform;}',
  toastShadow:'#toast {filter:none !important;}',
  toast:'body #toast {visibility:hidden !important;}',
  alerts:'#toast,#hunter-warning,#meteor-barrage-alert,#power-status,#chapter-fade {visibility:hidden !important;}',
  topHUD:'#hud,#campaign-chapter-label,#model-status {visibility:hidden !important;}',
  bottomHUD:'#bottom,#notice,#meteor-zone-key,#game-build,#developer-lab-link {visibility:hidden !important;}'

};
for (const flag of ['c02', 'qa', 'benchmark']) url.searchParams.set(flag, '1');
const night = scenario === 'wave6';
const wave = night ? 6 : 3;
const categories = ['toplevel', 'devtools.timeline', 'blink.user_timing', 'v8', 'disabled-by-default-v8.gc'];
if (process.env.C02_GPU_TRACE === '1') categories.push(
  'gpu', 'cc', 'viz', 'dawn', 'disabled-by-default-gpu.service', 'disabled-by-default-devtools.timeline.frame',
);
if (process.env.C02_CPU_TRACE === '1') categories.push('disabled-by-default-v8.cpu_profiler');
await mkdir(out, { recursive: true });
const report = { probe, source: process.env.QA_SOURCE_SHA, scenario, flags: Object.fromEntries(url.searchParams), categories, errors: [] };
const browserArgs = (probe==='graphiteOff'||process.env.C02_DISABLE_GRAPHITE === '1') ? ['--disable-skia-graphite'] : [];
report.browserArgs = browserArgs;
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: browserArgs });
const tracing = await browser.newBrowserCDPSession();
let traceStarted = false;

async function finishTrace() {
  const completed = new Promise(resolve => tracing.once('Tracing.tracingComplete', resolve));
  await tracing.send('Tracing.end');
  traceStarted = false;
  const { stream, dataLossOccurred } = await completed;
  assert.ok(stream, 'Chromium returned no trace stream');
  const chunks = [];
  try {
    while (true) {
      const result = await tracing.send('IO.read', { handle: stream });
      chunks.push(Buffer.from(result.data, result.base64Encoded ? 'base64' : 'utf8'));
      if (result.eof) break;
    }
  } finally { await tracing.send('IO.close', { handle: stream }); }
  assert.equal(dataLossOccurred, false, 'Chromium trace buffer reported lost data');
  await writeFile(join(out, 'chrome-trace.json'), Buffer.concat(chunks));
}

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
  page.on('pageerror', error => report.errors.push(String(error)));
  if (['atlasCPU','noPreserve'].includes(probe)) await page.addInitScript(probe=>{
    const native=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,options){
      if(probe==='noPreserve'&&type==='webgl2') options={...options,preserveDrawingBuffer:false};
      if(probe==='atlasCPU'&&type==='2d'&&[[128,192],[96,128]].some(([w,h])=>this.width===w&&this.height===h)){
        options={...options,willReadFrequently:true};
      }
      return native.call(this,type,options);
    };
  },probe);
  if (probe==='idempotentInspector') await page.addInitScript(()=>{
    const desc=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'hidden');
    Object.defineProperty(HTMLElement.prototype,'hidden',{...desc,set(value){
      if (this.id!=='dd-inspector-card'||Boolean(value)!==desc.get.call(this)) desc.set.call(this,value);
    }});
  });
  await page.addInitScript(()=>{
    const events=window.__perfAudio=[];
    function timed(label,invoke) {
      const t=performance.now();
      try { return invoke(); }
      finally {
        const elapsed=performance.now()-t;
        if(elapsed>=.1&&events.length<300) {
          events.push({label,utc:performance.timeOrigin+t,elapsed});
          performance.mark('perf01-audio-'+label,{startTime:t});
        }
      }
    }
    for(const name of ['AudioContext','webkitAudioContext']){
      const api=window[name];
      if(typeof api!=='function')continue;
      const proto=api.prototype;
      for(const key of ['createGain','createDynamicsCompressor','createConvolver','createBuffer','resume','decodeAudioData']){
        const native=proto[key];
        if(typeof native==='function') proto[key]=function(...args){return timed(key,()=>native.apply(this,args));};
      }
      window[name]=new Proxy(api,{construct(target,args,receiver){
        return timed(name,()=>Reflect.construct(target,args,receiver));
      }});
    }
    for(const type of ['pointerdown','click']){
      window.addEventListener(type,e=>{
        const id=e.target.closest?.('button')?.id;
        if(id) performance.mark('perf01-'+id+'-'+type+'-capture');
      },{capture:true,passive:true});
    }
  });
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  if (styles[probe]) await page.addStyleTag({content:styles[probe]});
  if(probe==='healthFillImage') await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=1;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const fill=ctx.createLinearGradient(0,0,256,0);
    fill.addColorStop(0,'#fbd64a');fill.addColorStop(1,'#35e889');
    ctx.fillStyle=fill;ctx.fillRect(0,0,256,1);
    const style=document.createElement('style');
    style.textContent='#healthbar {background-image:url('+canvas.toDataURL()+') !important;background-size:100% 100% !important;}';
    document.head.append(style);
  });

  const cpu=process.env.PERF01_CPU_PROFILE==='1'?await page.context().newCDPSession(page):null;
  if(cpu){await cpu.send('Profiler.enable');await cpu.send('Profiler.setSamplingInterval',{interval:250});}
  if (probe.startsWith('evacGradient')) await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=1;canvas.height=256;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const gradient=ctx.createLinearGradient(0,0,0,256);
    gradient.addColorStop(0,'rgba(16,28,48,.96)');
    gradient.addColorStop(1,'rgba(8,16,28,.96)');
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,1,256);
    const data=canvas.toDataURL();
    const style=document.createElement('style');
    style.id='perf01-test-decoration';
    style.textContent='#dd-evac-notice {background-image:url('+data+') !important;background-size:100% 100% !important;}';
    document.head.append(style);
    window.__PERF01_PROBE_IMAGE=data;
  });
  if (probe.startsWith('evacRaster')) await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=160;canvas.height=128;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const border=(x=28,y=28)=>{ctx.beginPath();ctx.roundRect(x,y,104,72,8);};
    for(const [offset, blur, color] of [[4,20,'rgba(0,0,0,.60)'],[0,14,'rgba(56,189,248,.35)']]) {
      ctx.save();ctx.fillStyle='#fff';ctx.shadowOffsetX=-256;ctx.shadowOffsetY=offset;
      ctx.shadowBlur=blur;ctx.shadowColor=color;border(284);ctx.fill();ctx.restore();
    }
    ctx.globalCompositeOperation='destination-out';border();ctx.fill();
    ctx.globalCompositeOperation='source-over';
    const gradient=ctx.createLinearGradient(0,28,0,100);
    gradient.addColorStop(0,'rgba(16,28,48,.96)');
    gradient.addColorStop(1,'rgba(8,16,28,.96)');
    border();ctx.fillStyle=gradient;ctx.fill();
    ctx.beginPath();ctx.roundRect(29,29,102,70,7);ctx.strokeStyle='#38bdf8';ctx.lineWidth=2;ctx.stroke();
    const style=document.createElement('style');
    style.id='perf01-test-decoration';
    window.__PERF01_PROBE_IMAGE=canvas.toDataURL();
    style.textContent='#dd-evac-notice {background:none !important;box-shadow:none !important;border-color:transparent !important;'
      +'border-image: url('+canvas.toDataURL()+') 40 fill / 40px / 28px stretch;}';
    document.head.append(style);
  });
  await page.bringToFront();
  await page.waitForFunction(() => window.__DD_BOOT_OK && window.__DD_BENCHMARK &&
    window.__DD_QA.snap().renderVisibility.actualSchoolOverlayReady, null, { timeout: 120000 });
  report.browser = browser.version();
  report.renderer = await page.evaluate(async ({ night, architecture }) => {
    const qa = window.__DD_QA, benchmark = window.__DD_BENCHMARK;
    await qa.combinedReadiness();
    if (qa.expandedArchitectureStats().state !== (architecture ? 'ready' : 'disabled')) throw Error('Wrong architecture state');
    if (qa.combinedStartup().perf01.warmup.state !== 'ready') throw Error('PERF01 not ready');
    benchmark.reseed(20261204);
    benchmark.setCap(45);
    const graphics = document.getElementById('graphics');
    graphics.value = night ? 'cinematic' : 'balanced';
    graphics.dispatchEvent(new Event('change'));
    const gl = window.__DD_RENDERER.getContext();
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  }, { night, architecture: url.searchParams.get('archExp') === '1' });
  assert.match(report.renderer, /NVIDIA GeForce RTX 3060.*D3D11/);
  if(probe==='mapHUD'){
    const dom=await page.context().newCDPSession(page);
    const {root}=await dom.send('DOM.getDocument');
    report.hudNodes={};
    for(const selector of ['#hud','#hud > div:nth-child(5)','#healthbar','#school-wire','#meteor-barrage-alert','#power-status','#toast']){
      const {nodeId}=await dom.send('DOM.querySelector',{nodeId:root.nodeId,selector});
      if(nodeId){
        const {node}=await dom.send('DOM.describeNode',{nodeId});
        report.hudNodes[selector]=node.backendNodeId;
      }
    }
  }
  const { gpu } = await tracing.send('SystemInfo.getInfo');
  report.gpuFeatures = Object.fromEntries(Object.entries(gpu.featureStatus).filter(([key]) =>
    /graphite|raster|compositing|webgl/.test(key)));
  if (browserArgs.length) assert.match(report.gpuFeatures.skia_graphite, /^disabled/);
  await page.locator('#start-wave').fill(String(wave));
  if (probe==='audio-first') {
    // Separate the same first trusted gesture from Start and its reset handler.
    await page.mouse.click(4,117);
    await page.waitForTimeout(600);
  }
  await tracing.send('Tracing.start', { transferMode: 'ReturnAsStream', traceConfig: {
    recordMode: 'recordUntilFull',
    includedCategories: categories,
  } });
  traceStarted = true;
  const click = async id => {
    await page.evaluate(id => performance.mark(`c02-action-${id}-before`), id);
    await page.click(`#${id}`);
    await page.evaluate(id => performance.mark(`c02-action-${id}-after`), id);
  };
  if (!night) await click('start');
  if (probe==='noDOM') await page.addStyleTag({content:'body > :not(canvas) { visibility:hidden !important; }'});
  if (probe==='noPresentation') await page.addStyleTag({content:'body > canvas { visibility:hidden !important; }'});
  if (probe==='mutations'||process.env.PERF01_DOM_AUDIT==='1') await page.evaluate(()=>{
    const events=window.__DD_DIAG_MUTATIONS=[];
    new MutationObserver(records=>{
      const counts={};
      for(const rec of records) {
        const node=rec.target.parentElement?.closest('[id]')??rec.target;
        const key=(rec.target.id||node.id||rec.target.nodeName)+':'+(rec.attributeName||rec.type);
        counts[key]=(counts[key]||0)+1;
      }
      if(events.length<4000)events.push({utc:performance.timeOrigin+performance.now(),counts});
    }).observe(document.body,{subtree:true,attributes:true,characterData:true,childList:true});
  });
  await page.evaluate(scenario => {
    performance.mark(`c02-sync-${Date.now()}`);
    window.__DD_BENCHMARK.start(scenario);
  }, scenario);
  if(cpu)await cpu.send('Profiler.start');
  if (night) await click('start');
  if(cpu){
    const {profile}=await cpu.send('Profiler.stop');
    await writeFile(join(out,'start.cpuprofile'),JSON.stringify(profile));
  }
  const hiddenDOM=probe==='wholeDOM6'?await page.addStyleTag({content:'body > :not(canvas) {visibility:hidden !important;}'}):null;
  for (const [index, key] of ['KeyD', 'KeyA', 'KeyD', 'KeyA'].entries()) {
    if (night && index === 2) {
      await hiddenDOM?.evaluate(style=>style.remove());
      await click('restart');
    }
    await page.keyboard.down(key);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(850);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(4100);
    await page.keyboard.up(key);
  }
  const { samples, scene, ...metrics } = await page.evaluate(() => {
    performance.mark(`c02-sync-${Date.now()}`);
    return window.__DD_BENCHMARK.stop();
  });
  report.metrics = metrics;
  report.audio=await page.evaluate(()=>window.__perfAudio);
  report.domMutations=await page.evaluate(()=>window.__DD_DIAG_MUTATIONS);
  if (probe.startsWith('evacRaster')||probe.startsWith('evacGradient')) {
    const fixture=await page.evaluate(()=>{
      const notice=document.getElementById('dd-evac-notice');
      const isolated=document.createElement('style');
      isolated.textContent='body {background:#342d40 !important;} body > :not(#dd-evac-notice) {visibility:hidden !important;}';
      document.head.append(isolated);
      notice.style.setProperty('display','block','important');
      notice.innerHTML='<b style="color:#f87171">TRANSPORT DOWN:</b> EMERGENCY EVACUATION (-300 PTS)';
      const rect=notice.getBoundingClientRect();
      return {data:window.__PERF01_PROBE_IMAGE,
        clip:{x:Math.floor(rect.x)-35,y:Math.floor(rect.y)-35,width:Math.ceil(rect.width)+70,height:Math.ceil(rect.height)+70}};
    });
    await writeFile(join(out,'notice.png'),Buffer.from(fixture.data.split(',')[1],'base64'));
    await page.screenshot({path:join(out,'notice-candidate.png'),clip:fixture.clip});
    await page.evaluate(()=>document.getElementById('perf01-test-decoration').remove());
    await page.screenshot({path:join(out,'notice-reference.png'),clip:fixture.clip});
  }
  report.observations = { wave: scene.wave, elapsed: scene.elapsed, focused: samples.filter(s => s.focused).length,
    contextLost: samples.filter(s => s.contextLost).length };
  await writeFile(join(out, 'frames.json'), JSON.stringify(samples));
  assert.equal(scene.wave, wave);
  assert.ok(report.observations.focused >= samples.length * .95);
  assert.equal(report.observations.contextLost, 0);
} catch (error) {
  report.errors.push(error.stack || String(error));
} finally {
  if (traceStarted) try { await finishTrace(); } catch (error) { report.errors.push(String(error)); }
  await browser.close();
  server.close();
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify({ source: report.source, scenario, flags: report.flags, metrics: report.metrics && {
  frames: report.metrics.frames, maxFrameMs: report.metrics.maxFrameMs, focusedStalls100: report.metrics.focusedStalls100,
  maxRendererSubmitMs: report.metrics.maxRendererSubmitMs }, errors: report.errors }));
if (report.errors.length) process.exitCode = 1;
