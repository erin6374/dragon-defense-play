import {CAMPAIGN_LESSONS} from '../src/core/campaign-onboarding.js';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
import {installStartupDiagnostics} from './startup-diagnostics.mjs';
import {damageStages,evaluationBaseline,selectEvaluationScenarios} from '../src/core/evaluation-scenarios.js';
import {strFromU8,unzipSync} from '../vendor/three/examples/jsm/libs/fflate.module.js';

const {values} = parseArgs({options:{
  url:{type:'string'}, source:{type:'string'}, output:{type:'string',default:'qa-output/dd03-evaluation'},
  mode:{type:'string',default:'new'}, feature:{type:'string'},
  'require-panel':{type:'boolean',default:false},
}});
assert.ok(values.url, '--url must identify the running extracted package');
assert.match(values.source ?? '', /^[a-f0-9]{40}$/);
const out = resolve(values.output);
const {chromium} = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const viewport={width:960,height:540};
const seed=20261201;
const report = {schema:1, source:values.source, baseline:evaluationBaseline, mode:values.mode, renderer:null,
  scope:'Extracted package, seeded browser scenarios with trusted controls and explicit fixed-step assistance',
  config:null, fixture:{viewport,seed,isolation:'fresh browser context for each scenario'},
  results:[], startupTrace:[], startupRequests:[], errors:[]};
const runScenario={launch,onboarding,destruction,progression,finale,corridor};
const selected=selectEvaluationScenarios(values.mode,values.feature,'browser');
await mkdir(out,{recursive:true});
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_EXECUTABLE ? {executablePath:process.env.CHROMIUM_EXECUTABLE}
    : {channel:process.env.C01_BROWSER || 'chrome'}),
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],
});
let page;
const address = new URL(values.url);
report.config = Object.fromEntries(address.searchParams);
for (const [key,value] of Object.entries({qa:'1',motion:'1',benchmark:'1'})) address.searchParams.set(key,value);

async function openScenario(url=address, touch=false) {
  await page?.close();
  page = await browser.newPage({viewport:touch?{width:640,height:400}:viewport,hasTouch:touch,serviceWorkers:'block'});
  page.on('pageerror',error=>report.errors.push(String(error)));
  await installStartupDiagnostics(page,report);
  // Boot can contend with the initial nonblocking manifest request. Verify
  // served bytes separately and require the actual runtime's matching digest.
  const manifestURL=new URL('./PACKAGE-MANIFEST.json',url).href;
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window.__DD_BOOT_OK && window.__DD_COMBINED_READY === true &&
    window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady, null,{polling:250,timeout:150000});
  const renderer = await page.evaluate(() => window.__DD_STARTUP_TRACE()
    .find(event=>event.phase==='renderer'));
  assert.equal(renderer.software,true,'Software run must report the observed backend');
  report.renderer??=renderer;
  assert.equal(renderer.renderer,report.renderer.renderer);
  const response=await page.request.get(manifestURL,{timeout:30000});
  assert.equal(response.status(),200,'Manifest HTTP response');
  const manifestBytes = await response.body();
  const manifest = JSON.parse(manifestBytes);
  assert.equal(manifest.commit,values.source);
  const digest=createHash('sha256').update(manifestBytes).digest('hex');
  report.manifestSha256??=digest;
  assert.equal(digest,report.manifestSha256);
  const runtime=await page.evaluate(async()=>{
    let result=await window.__DD_QA.packageProvenance();
    if(result.status==='unavailable')result=await window.__DD_QA.packageProvenance();
    return result;
  });
  assert.equal(runtime.status,'manifest-validated');
  assert.equal(runtime.sourceCommit,values.source);
  assert.equal(runtime.manifestSha256,digest,'Runtime independently loaded the exact served manifest');
  await page.evaluate(seed=>window.__DD_BENCH_RESEED(seed),seed);
}

try {
  for (const {id} of selected) {
    try {
      const url=new URL(address);
      if(id==='onboarding')url.searchParams.delete('campaignFixture');
      else url.searchParams.set('campaignFixture','reference');
      await openScenario(url,id==='onboarding');
      const detail = await runScenario[id]();
      report.results.push({id,passed:true,...detail});
      console.log('EVALUATION PASS '+id);
    } catch(error) {
      report.results.push({id,passed:false,error:String(error.stack ?? error)});
      console.error('EVALUATION FAIL '+id,String(error));
    }
  }
} catch(error) {
  report.errors.push(String(error.stack ?? error));
} finally {
  await browser.close();
  report.passed = report.errors.length === 0 && report.results.length === selected.length &&
    report.results.every(result=>result.passed);
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({source:report.source,passed:report.passed,results:report.results,errors:report.errors}));
  if(!report.passed) process.exitCode=1;
}

async function onboarding(){
  const lesson=()=>page.evaluate(()=>window.__DD_QA.campaignLesson());
  const step=frames=>page.evaluate(frames=>window.__DD_QA.advanceSimulation(frames),frames);
  const input=()=>page.evaluate(()=>window.__DD_QA.inputEvidence());
  async function activate(selector,mouse=false){
    const target=page.locator(selector);
    await target.waitFor({state:'visible',timeout:90000});
    await target.evaluate(button=>button.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
    const box=await target.boundingBox({timeout:90000});
    assert.ok(box&&box.width>0&&box.height>0,'Instruction control is outside the rendered viewport');
    const pointer=mouse?page.mouse:page.touchscreen;
    const x=box.x+box.width/2,y=box.y+box.height/2;
    const size=page.viewportSize();
    assert.ok(x>=0&&x<size.width&&y>=0&&y<size.height,selector+' is outside the rendered viewport');
    if(mouse)await pointer.click(x,y);else await pointer.tap(x,y);
  }
  await page.selectOption('#graphics','mobile');
  await activate('#start');
  await page.waitForFunction(()=>window.__DD_QA.campaignLesson().current?.id==='meteor',null,{timeout:90000});
  const began=await lesson();
  assert.equal(began.current?.id,'meteor');
  assert.match(await page.locator('#campaign-lesson-text').innerText(),/before it hits the school/i);
  const before=await input();
  await activate('#campaign-lesson-pause');
  await page.waitForFunction(()=>window.__DD_QA.campaignLesson().paused);
  await page.keyboard.down('KeyW');await page.keyboard.press('Space');
  await step(120);await page.keyboard.up('KeyW');
  const frozen=await lesson();
  assert.ok(frozen.paused);
  assert.deepEqual(frozen.current,began.current);
  assert.equal(frozen.elapsed,began.elapsed);
  assert.deepEqual((await input()).dragon,before.dragon);
  assert.equal((await input()).shots,before.shots);
  await activate('#campaign-lesson-pause');
  await page.waitForFunction(()=>!window.__DD_QA.campaignLesson().paused);
  await step(30);
  const moving=await lesson();
  assert.equal(moving.elapsed,began.elapsed);
  assert.ok(moving.current.position[1]<began.current.position[1]-5);
  assert.deepEqual(moving.view,began.view);
  for(let i=0;i<4;i++)await step(120);
  assert.equal((await lesson()).current.id,'meteor','The opening card expired without Continue');
  assert.equal((await lesson()).elapsed,0);
  for(const [index,id] of CAMPAIGN_LESSONS.entries()){
    assert.equal((await lesson()).current?.id,id);
    if(id==='radar')await page.keyboard.press('Enter');
    else await activate('#campaign-lesson-skip',id==='finale');
    await page.waitForFunction(next=>(window.__DD_QA.campaignLesson().current?.id??null)===next,
      CAMPAIGN_LESSONS[index+1]??null,{timeout:90000});
  }
  const restored=await lesson();
  assert.equal(restored.camera,'player');
  assert.deepEqual(restored.history.map(card=>card.id),CAMPAIGN_LESSONS);
  assert.ok(restored.history.every(card=>card.reason==='continued'));
  const dimensions=await page.locator('#mobile-up').boundingBox();
  assert.ok(dimensions);
  const cdp=await page.context().newCDPSession(page);
  const {x,y,width,height}=dimensions;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]});
  try{
    await page.waitForFunction(()=>window.__DD_QA.inputEvidence().actions.includes('moveUp'));
    await step(54);
  }
  finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
  assert.ok((await input()).dragon[1]>before.dragon[1]+3,'Paulo did not respond to touch movement after the cut');
  await activate('#restart');
  await page.waitForFunction(()=>window.__DD_QA.campaignLesson().history.length===0);
  assert.deepEqual((await lesson()).history,[]);
  assert.equal((await lesson()).current?.id,'meteor');
  await page.keyboard.press('Enter');
  const retry=await lesson();
  assert.equal(retry.current?.id,'radar');
  assert.equal(retry.history.at(-1).reason,'continued');
  const finale=await page.evaluate(()=>{
    const qa=window.__DD_QA,start=qa.start(15);
    if(!start.ok)throw Error(start.error);
    qa.advanceSimulation(1);
    return qa.campaignLesson();
  });
  assert.equal(finale.current,null,'A later wave interrupted ordinary gameplay');
  return {began,frozen,moving,restored,retry,finale};
}

async function capture(name) {
  const frame = await page.evaluate(() => {
    const started = performance.now();
    window.__DD_QA.renderFrame(null,0);
    const renderer = window.__DD_RENDERER;
    return {cpuMs:performance.now()-started, drawCalls:renderer.info.render.calls,
      triangles:renderer.info.render.triangles, image:renderer.domElement.toDataURL('image/png')};
  });
  const file = name+'.png';
  assert.match(frame.image,/^data:image\/png;base64,/);
  assert.ok(frame.drawCalls>0 && frame.triangles>0);
  await writeFile(join(out,file),Buffer.from(frame.image.split(',')[1],'base64'));
  return {file,cpuMs:frame.cpuMs,drawCalls:frame.drawCalls,triangles:frame.triangles};
}

async function launch() {
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.evaluate(()=>window.__DD_PERF_UI.exportReport()),
  ]);
  const saved = join(out,'session-telemetry.json');
  await download.saveAs(saved);
  const {session} = JSON.parse(await readFile(saved,'utf8'));
  const {package:pack,architecture,renderer,client} = session.provenance;
  assert.equal(pack.sourceCommit,values.source);
  assert.equal(pack.manifestSha256,report.manifestSha256);
  assert.equal(renderer.renderer,report.renderer.renderer);
  assert.equal(architecture.a04Active,true);
  assert.equal(architecture.a04ReplacementGroups,1007);
  assert.equal(architecture.admittedExpandedRecords,8517);
  assert.equal(session.provenance.launchFlags.c02,report.config.c02);
  const frames=[await capture('canonical-start')];
  if(values['require-panel']){
    await page.evaluate(()=>window.__DD_PERF_UI.open());
    try{
      const lab=page.locator('#performance-lab-panel');
      await lab.getByRole('button',{name:'Run New Features'}).waitFor();
      await lab.getByRole('button',{name:'Run Full Benchmark'}).waitFor();
      await lab.getByRole('combobox',{name:'Benchmark scenario'}).selectOption('launch');
      const [panelFile]=await Promise.all([page.waitForEvent('download',{timeout:300000}),
        lab.getByRole('button',{name:'Run selected scenario'}).click({noWaitAfter:true,timeout:90000})]);
      const panelPath=join(out,'panel-feature-benchmark.zip');
      await panelFile.saveAs(panelPath);
      const files=unzipSync(new Uint8Array(await readFile(panelPath)));
      const panelReport=JSON.parse(strFromU8(files['report.json']));
      assert.equal(panelReport.passed,true,JSON.stringify(panelReport.results));
      assert.equal(panelReport.session.provenance.package.sourceCommit,values.source);
      assert.equal(panelReport.results[0].id,'launch');
      assert.ok(files['launch.png'].length>0);
      const clip=panelReport.results[0].video;
      assert.ok(clip&&files[clip.file].length===clip.bytes&&panelReport.results[0].gameFrames>=2);
      const playback=await verifyVideoPlayback(browser,Buffer.from(files[clip.file]),clip.mime);
      assert.ok(playback.pts>0&&playback.width===clip.width&&playback.height===clip.height);
    }finally{
      await page.evaluate(()=>window.__DD_PERF_UI.close());
    }
  }
  return {architecture,client,timing:session.provenance.timing,frames};
}

async function verifyVideoPlayback(browser,data,mime){
  const viewer=await browser.newPage();
  try{
    const url='http://recording.test/';
    await viewer.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><video muted playsinline width="640"></video>'}));
    await viewer.route(url+'clip',route=>route.fulfill({contentType:mime,body:data}));
    await viewer.goto(url);
    return await viewer.evaluate(async()=>{
      const video=document.querySelector('video');
      const frames=new Set();
      let timer;
      function frame(_,metadata){
        frames.add(metadata.mediaTime);
        if(frames.size<2)video.requestVideoFrameCallback(frame);
      }
      video.requestVideoFrameCallback(frame);
      video.src='/clip';
      try{
        return await new Promise((resolve,reject)=>{
          const check=()=>{
            if(frames.size>=2){
              clearInterval(timer);
              resolve({pts:Math.max(...frames),width:video.videoWidth,height:video.videoHeight});
            }else if(video.error||video.ended){
              clearInterval(timer);
              reject(Error('Video presented only '+frames.size+' distinct timestamps; media error '+(video.error?.code??'none')));
            }
          };
          timer=setInterval(check,100);
          setTimeout(()=>reject(Error('Video playback timed out with '+frames.size+' distinct timestamps')),75000);
          video.playbackRate=3;
          video.play().catch(reject);
        });
      }finally{clearInterval(timer);}
    });
  }finally{await viewer.close();}
}

async function destruction() {
  await page.locator('#start-sandbox-direct').click();
  const owner = page.locator('#dd-t01-owner');
  assert.equal(await owner.locator('option').count(),24);
  await owner.selectOption('park13-1000688');
  await page.locator('#dd-t01-focus').click();
  const frames = [await capture('building-intact')];
  const statuses = [];
  for(const damage of damageStages){
    const button=damage===damageStages[0]?'small':'large';
    await page.locator('#dd-t01-'+button).click();
    const status = await page.evaluate(() => {
      const q=window.__DD_QA;
      q.advanceSimulation(90);
      q.advanceSimulation(90);
      q.stepFrame(1,0);
      return Number(document.getElementById('dd-t01-status').dataset.damage);
    });
    statuses.push(status);
    assert.equal(status,damage);
    if([5,50,100].includes(damage)) frames.push(await capture('building-damage-'+damage));
  }
  await owner.selectOption('park13-1003376');
  await page.evaluate(()=>window.__DD_QA.stepFrame(1,0));
  assert.equal(await page.locator('#dd-t01-status').getAttribute('data-damage'),'0');
  await owner.selectOption('park13-1000688');
  await page.locator('#dd-t01-repair').click();
  frames.push(await capture('building-repaired'));
  assert.equal(await page.locator('#dd-t01-status').getAttribute('data-damage'),'0');
  await page.locator('#dd-t01-street').click();
  await page.locator('#dd-tb-exit').click();
  return {statuses,frames};
}

async function progression() {
  const fixture = await page.evaluate(() => {
    const q=window.__DD_QA;
    const start=q.start(3);
    if(!start.ok) throw Error(start.error);
    q.closeCinematic();
    const frames=[];
    for(let i=0;i<24;i++){
      q.advanceSimulation(60);
      frames.push({time:q.snap().elapsed,gate:q.progressionGate(),escort:q.evacuationStats()});
    }
    return {wave:q.snap().wave,samples:frames};
  });
  assert.equal(fixture.wave,3);
  assert.ok(fixture.samples.some(sample=>sample.gate.gate==='entries'));
  const durations = {};
  fixture.samples.forEach((sample,i) => {
    const seconds=(fixture.samples[i+1]?.time ?? sample.time)-sample.time;
    durations[sample.gate.gate]=(durations[sample.gate.gate]??0)+seconds;
  });
  return {...fixture,durations,frames:[await capture('wave-three')]};
}

async function finale() {
  const initial = await page.evaluate(() => {
    const q=window.__DD_QA;
    const started=q.start(15);
    if(!started.ok) throw Error(started.error);
    q.closeCinematic();
    q.clearMeteors();
    q.activatePowerup('mega_fire_breath');
    return window.__DD_ORBITAL_THEATER.satellites.map(satellite=>satellite.hp);
  });
  assert.deepEqual(initial,Array(12).fill(100));
  const assistance='Wave 15 start, opening meteors cleared, scripted positioning, Mega Fire Breath and fixed steps. Playwright aims and fires through production input.';
  const samples=[];
  for(let index=0;index<initial.length;index++) {
    for(let attempt=0;attempt<8;attempt++) {
      const target=await page.evaluate(({index,attempt}) => {
        const q=window.__DD_QA;
        const satellite=window.__DD_ORBITAL_THEATER.satellites[index];
        if(satellite.destroyed) return null;
        const position=satellite.root.position;
        // Briefly leave the electrical defense range between attack runs.
        q.move(position.x,275);
        q.advanceSimulation(6);
        const rear=position.z<0;
        const offset=rear?(attempt%2===0?-25:25):-14;
        q.setCameraPan(position.x);
        q.move(position.x+offset,position.y-1);
        q.activatePowerup('mega_fire_breath');
        q.stepFrame(1,0);
        const {dragon,elapsed}=q.snap();
        const mouth=new window.__DD_THREE.Vector3(dragon.x+1.8,dragon.y+.6,dragon.z);
        const predicted=position.clone();
        if(rear) {
          // Lead the distant row using its current dodge and projectile travel time.
          const travel=mouth.distanceTo(position)/120+.08;
          const time=elapsed+travel;
          const dodge=-Math.sign(offset)*32+Math.sin(time*4+satellite.baseX)*20;
          predicted.x=satellite.baseX+dodge+(satellite.dodgeX-dodge)*Math.exp(-2.5*travel);
          predicted.y=satellite.baseY+Math.cos(time*3.5+satellite.baseX)*14;
        }
        // Normal pointer input aims along a ray onto the world's z=0 plane.
        const aim=mouth.clone().lerp(predicted,mouth.z/(mouth.z-position.z)).project(window.__DD_CAMERA);
        return {x:(aim.x+1)*innerWidth/2,y:(1-aim.y)*innerHeight/2,hp:satellite.hp};
      },{index,attempt});
      if(!target) break;
      assert.ok(target.x>=0&&target.x<viewport.width&&target.y>=0&&target.y<viewport.height,
        `Satellite ${index+1} aim outside the viewport: ${JSON.stringify(target)}`);
      await page.mouse.move(target.x,target.y);
      await page.keyboard.down('Space');
      try {await page.evaluate(()=>window.__DD_QA.advanceSimulation(30));}
      finally {await page.keyboard.up('Space');}
      const sample=await page.evaluate(index => {
        const satellite=window.__DD_ORBITAL_THEATER.satellites[index];
        const {elapsed,counts}=window.__DD_QA.snap();
        return {hp:satellite.hp,destroyed:satellite.destroyed,elapsed,shotsInFlight:counts.shots};
      },index);
      samples.push({index,attempt,hpBefore:target.hp,...sample});
      if(sample.destroyed) break;
    }
  }
  const outcome=await page.evaluate(() => {
    const q=window.__DD_QA;
    const drain=[];
    for(let step=0;step<22&&q.snap().active;step++){
      q.advanceSimulation(120);
      drain.push(q.progressionGate());
    }
    const {active,hp,encounterGates}=q.snap();
    const satellites=window.__DD_ORBITAL_THEATER.satellites.map(satellite=>({hp:satellite.hp,destroyed:satellite.destroyed}));
    return {active,schoolHealth:hp,cleared:encounterGates.satellitesCleared,satellites,drain};
  });
  await writeFile(join(out,'finale-samples.json'),JSON.stringify({source:values.source,assistance,initial,samples,outcome},null,2)+'\n');
  assert.ok(outcome.satellites.every(satellite=>satellite.destroyed&&satellite.hp<=0),'All satellites must be destroyed by the attack runs');
  assert.equal(outcome.cleared,true);
  assert.equal(outcome.active,false);
  assert.match(await page.locator('#panel h1').innerText(),/PHILADELPHIA SAVED/);
  await page.screenshot({path:join(out,'finale-victory.png')});
  await page.locator('#ending-block').click();
  const ending=await page.locator('#panel h2').innerText();
  assert.match(ending,/ACCOUNTABILITY VICTORY/);
  await page.screenshot({path:join(out,'finale-accountability.png')});
  return {assistance,initial,samples,outcome,ending,frames:[{file:'finale-victory.png'},{file:'finale-accountability.png'}]};
}

async function corridor() {
  const measure = () => page.evaluate(seed => {
    const q = window.__DD_QA;
    const bench = window.__DD_BENCHMARK;
    bench.reseed(seed);
    const start = q.start(4);
    if(!start.ok) throw Error(start.error);
    q.clearMeteors();
    q.move(-32,20);
    q.setCameraPan(-32);
    q.stepFrame(1,0);
    bench.start('matched corridor');
    q.stepFrame(12,0.1);
    const result = bench.stop();
    const ranked = result.samples.map(frame=>frame.renderMs).sort((a,b)=>a-b);
    return {drawCalls:result.samples.map(frame=>frame.drawCalls),samples:ranked,
      p95SubmitMs:ranked[Math.floor((ranked.length-1)*.95)],
      p99SubmitMs:ranked[Math.floor((ranked.length-1)*.99)],
      corridor:window.__DD_GAME_METRICS.perf07Corridor, settings:result.testSettings,
      state:{wave:result.scene.wave, hp:result.scene.hp, score:result.scene.score,
        dragon:result.scene.dragon, counts:result.scene.counts}};
  },seed);
  assert.notEqual(address.searchParams.get('perf07Corridor'),'1','start from the canonical package URL');
  const off = await measure();
  assert.equal(off.corridor,null);
  const frames = [await capture('corridor-off')];
  const enabled = new URL(address);
  enabled.searchParams.set('perf07Corridor','1');
  enabled.searchParams.set('perf07Registry','1');
  await openScenario(enabled);
  const on = await measure();
  await writeFile(join(out,'corridor-samples.json'),JSON.stringify({source:values.source,off,on},null,2)+'\n');
  assert.ok(on.corridor);
  assert.deepEqual(on.settings,off.settings);
  assert.deepEqual(on.state,off.state);
  frames.push(await capture('corridor-on'));
  return {off,on,frames,savedDraws:on.corridor.savedDraws,scope:'matched scripted snapshots, CPU submission'};
}
