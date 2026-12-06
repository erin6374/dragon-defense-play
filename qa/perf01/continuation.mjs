import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createReadStream} from 'node:fs';
import {mkdir,stat,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname,relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [destination,...checkouts]=process.argv.slice(2);
assert.ok(destination&&checkouts.length,'Usage: node qa/perf01/continuation.mjs OUTPUT COMBINED_CHECKOUT [CANDIDATE_CHECKOUT...]');
const output=resolve(destination);
const repeats=Number(process.env.PERF01_REPEATS??3);
const cases=(process.env.PERF01_CASES??'wave3,wave6').split(',');
assert.ok(Number.isInteger(repeats)&&repeats>0&&cases.every(c=>['wave3','wave6','stress'].includes(c)));
const disableGraphite=process.env.PERF01_GRAPHITE==='0';
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)));
const device=execFileSync('nvidia-smi',['--query-gpu=name,driver_version','--format=csv,noheader'],{encoding:'utf8'}).trim();
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css',
  '.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.wav':'audio/wav','.ogg':'audio/ogg'};
await mkdir(output,{recursive:true});

async function serve(dir) {
  const root=resolve(dir);
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
  assert.equal(git('status','--porcelain','--untracked-files=no'),'','Benchmark requires an exact clean checkout');
  const source=git('rev-parse','HEAD');
  const tree=git('rev-parse','HEAD^{tree}');
  const server=createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,'http://localhost');
      const name=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
      const path=relative(root,name);
      if (path.startsWith('..')||/^[a-z]:/i.test(path)) return res.writeHead(403).end();
      const file=await stat(name);
      if (!file.isFile()) return res.writeHead(404).end();
      res.writeHead(200,{'Content-Type':mime[extname(name)]??'application/octet-stream',
        'Cache-Control':'no-store','Content-Length':file.size});
      createReadStream(name).on('error',()=>res.destroy()).pipe(res);
    } catch {res.writeHead(404).end();}
  });
  await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes);});
  const url=new URL('http://127.0.0.1:'+server.address().port+'/');
  url.search='c02=1&qa=1&benchmark=1&archExp=1&perf01=1';
  return {source,tree,server,url};
}

async function run({source,tree,url},scenario,repeat) {
  const wave={wave3:3,wave6:6,stress:14}[scenario];
  const preset=wave===3?'balanced':'cinematic';
  const label=[source.slice(0,12),scenario,repeat].join('-');
  const report={source,tree,scenario,repeat,device,flags:Object.fromEntries(url.searchParams),errors:[]};
  const dir=resolve(output,label);
  await mkdir(dir,{recursive:true});
  let browser;
  try {
    browser=await chromium.launch({channel:'chrome',headless:false,
      args:disableGraphite?['--disable-skia-graphite']:[]});
    report.browser=browser.version();
    const session=await browser.newBrowserCDPSession();
    const {gpu}=await session.send('SystemInfo.getInfo');
    report.browserGraphics=Object.fromEntries(Object.entries(gpu.featureStatus).filter(([k])=>/graphite|raster|compositing|webgl/.test(k)));
    if (disableGraphite) assert.match(report.browserGraphics.skia_graphite,/^disabled/);
    const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
    page.on('pageerror',e=>report.errors.push(String(e)));
    page.on('console',m=>{
      if (/shader error|shader compilation|program not valid|GL_INVALID_OPERATION|WebGL context lost/i.test(m.text())) report.errors.push(m.text());
    });
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.bringToFront();
    await page.waitForFunction(()=>window.__DD_BOOT_OK&&window.__DD_BENCHMARK&&
      window.__DD_QA.snap().renderVisibility.actualSchoolOverlayReady,null,{timeout:120000});
    report.ready=await page.evaluate(async preset=>{
      const q=window.__DD_QA,b=window.__DD_BENCHMARK,r=window.__DD_RENDERER;
      await q.combinedReadiness();
      const graphics=document.getElementById('graphics');
      graphics.value=preset;
      graphics.dispatchEvent(new Event('change'));
      b.reseed(20261204);
      b.setCap(45);
      const gl=r.getContext(),extension=gl.getExtension('WEBGL_debug_renderer_info');
      const canvas=r.domElement,hud=document.querySelector('#hud > div');
      const notice=document.getElementById('dd-evac-notice');
      if (notice) {
        let previous;
        const events=window.__perf01NoticeEvents=[];
        new MutationObserver(()=>{
          const text=notice.style.display==='none'?'':notice.textContent;
          if(text&&text!==previous) events.push({utc:performance.timeOrigin+performance.now(),text});
          previous=text;
        }).observe(notice,{attributes:true,attributeFilter:['style'],childList:true,subtree:true});
      }
      return {renderer:extension&&gl.getParameter(extension.UNMASKED_RENDERER_WEBGL),
        context:gl.getContextAttributes(),startup:q.combinedStartup(),architecture:q.expandedArchitectureStats(),
        presentation:{canvasFilter:getComputedStyle(canvas).filter,hudBackdrop:getComputedStyle(hud).backdropFilter,
          noticeBackground:notice&&getComputedStyle(notice).backgroundImage.split('(')[0]}};
    },preset);
    assert.match(report.ready.renderer,/NVIDIA GeForce RTX 3060.*D3D11/);
    assert.equal(report.ready.architecture.state,'ready');
    assert.equal(report.ready.startup.perf01.warmup.state,'ready');
    await page.locator('#start-wave').fill(String(wave));
    const point=()=>page.evaluate(()=>{
      const q=window.__DD_QA,r=window.__DD_RENDERER;
      return {memory:{...r.info.memory,programs:r.info.programs.length},
        presentationRestore:q.getCity().presentationRestoreStats?.()};
    });
    const click=async id=>{
      const pre=await point();
      await page.evaluate(id=>{
        const button=document.getElementById(id);
        const samples=window.__perf01ButtonTimings=[];
        for (const type of ['pointerdown','click']){
          let start;
          function begin(event) {
            if (!button.contains(event.target)) return;
            window.removeEventListener(type,begin,true);
            start=performance.now();
            performance.mark('perf01-'+id+'-'+type+'-begin');
          }
          function end(event) {
            if (!button.contains(event.target)||start===undefined) return;
            window.removeEventListener(type,end);
            samples.push({type,startUTC:performance.timeOrigin+start,elapsedMs:performance.now()-start});
            performance.mark('perf01-'+id+'-'+type+'-end');
          }
          window.addEventListener(type,begin,true);
          window.addEventListener(type,end);
        }
      },id);
      await page.locator('#'+id).click();
      return {id,pre,post:await point(),events:await page.evaluate(()=>window.__perf01ButtonTimings)};
    };
    const arm=()=>page.evaluate(scenario=>window.__DD_BENCHMARK.start(scenario),scenario);
    report.actions=[];
    if (wave===6) await arm();
    report.actions.push(await click('start'));
    if (wave===3) await arm();
    if (scenario==='stress') {
      report.stress=await runStress(page,arm);
      assert.ok(Math.max(...report.stress.map(s=>s.fragments))>=8);
      assert.ok(Math.max(...report.stress.map(s=>s.fires))>=2);
      assert.ok(report.stress.at(-1).damage>report.stress[0].damage);
    } else {
      for (const [index,key] of ['KeyD','KeyA','KeyD','KeyA'].entries()) {
        if (wave===6&&index===2) report.actions.push(await click('restart'));
        await page.keyboard.down(key);
        await page.keyboard.down('KeyW');
        await page.waitForTimeout(850);
        await page.keyboard.up('KeyW');
        await page.waitForTimeout(4100);
        await page.keyboard.up(key);
      }
    }
    const {samples,scene,...metrics}=await page.evaluate(()=>window.__DD_BENCHMARK.stop());
    report.metrics=metrics;
    report.observations={wave:scene.wave,elapsed:scene.elapsed,focus:samples.filter(f=>f.focused).length,
      contextLost:samples.filter(f=>f.contextLost).length};
    report.noticeEvents=await page.evaluate(()=>window.__perf01NoticeEvents);
    report.end=await point();
    assert.equal(scene.wave,wave);
    assert.equal(metrics.testSettings.preset,preset);
    assert.equal(metrics.testSettings.fpsCap,45);
    assert.equal(metrics.droppedSamples,0);
    assert.ok(report.observations.focus>=samples.length*.95);
    assert.equal(report.observations.contextLost,0);
    assert.equal(report.actions.every(action=>action.events.length===2),true);
    if (wave===3) assert.ok(report.noticeEvents.length>0,'The route did not display an evacuation notice');
    await writeFile(resolve(dir,'frames.json'),JSON.stringify(samples));
  } catch(e) {report.errors.push(String(e.stack??e));}
  finally {
    await browser?.close();
    await writeFile(resolve(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
  }
  console.log(label,JSON.stringify({metrics:report.metrics&&Object.fromEntries(
    ['p50FrameMs','p95FrameMs','p99FrameMs','maxFrameMs','stalls50','stalls100','maxRendererSubmitMs'].map(k=>[k,report.metrics[k]])),
    errors:report.errors}));
  return report.errors.length===0;
}

async function runStress(page,arm) {
  await page.evaluate(()=>{
    const q=window.__DD_QA;
    q.toggleFreeFlight(true);
    q.clearMeteors();
    q.setLevelAtmosphere(5);
    q.move(0,20);
  });
  await page.waitForTimeout(450);
  await arm();
  const phases=[];
  for (const damage of [.24,.54,.86]) {
    phases.push(await page.evaluate(damage=>{
      const q=window.__DD_QA, r=window.__DD_RENDERER;
      const began=performance.now();
      const parcel=q.getCity().buildings.find(b=>b.id==='1050174');
      if (!parcel) throw Error('Stress parcel missing');
      q.damageNorthBroad(parcel.id,damage);
      q.actualSchoolImpact();
      for (const [x,y,z] of [[-19,5,-4],[0,8,4],[21,8.8,-1]]) q.igniteAt(x,y,z);
      if (damage===.24) q.stageBossForVisualQA();
      for (let i=0;i<6;i++) q.fragmentOne();
      const state=q.snap();
      return {utc:performance.timeOrigin+began,actionMs:performance.now()-began,damage:parcel.damage,
        fires:q.getFiresCount(),fragments:state.counts.fragmentMeteors,debris:state.counts.debris,
        memory:{...r.info.memory,programs:r.info.programs.length}};
    },damage));
    await page.waitForTimeout(4100);
  }
  return phases;
}

const sources=[];
let failed=false;
try {
  for (const dir of checkouts) sources.push(await serve(dir));
  for (let repeat=1;repeat<=repeats;repeat++){
    const ordered=repeat%2===1?sources:[...sources].reverse();
    for (const scenario of cases) for (const source of ordered) {
      if (!await run(source,scenario,repeat)) failed=true;
    }
  }
} finally {for(const {server} of sources)server.close();}
if(failed)process.exitCode=1;
