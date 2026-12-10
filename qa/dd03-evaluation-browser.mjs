import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
import {installStartupDiagnostics} from './startup-diagnostics.mjs';

const {values} = parseArgs({options:{
  url:{type:'string'}, source:{type:'string'}, output:{type:'string',default:'qa-output/dd03-evaluation'},
  mode:{type:'string',default:'new'}, feature:{type:'string'},
}});
assert.ok(values.url, '--url must identify the running extracted package');
assert.match(values.source ?? '', /^[a-f0-9]{40}$/);
const out = resolve(values.output);
const {chromium} = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const report = {schema:1, source:values.source, mode:values.mode, renderer:null,
  scope:'Extracted package, seeded browser scenarios with trusted controls and explicit fixed-step assistance',
  config:null, results:[], startupTrace:[], startupRequests:[], errors:[]};
const features = {
  launch:{new:true, run:launch},
  destruction:{new:true, run:destruction},
  progression:{new:true, run:progression},
};
assert.ok(['new','full','individual'].includes(values.mode));
assert.ok(values.mode !== 'individual' || Object.hasOwn(features,values.feature ?? ''), 'unknown --feature');
const selected = Object.entries(features).filter(([id,meta]) =>
  values.mode === 'full' || (values.mode === 'new' ? meta.new : id === values.feature));
await mkdir(out,{recursive:true});
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_EXECUTABLE ? {executablePath:process.env.CHROMIUM_EXECUTABLE}
    : {channel:process.env.C01_BROWSER || 'chrome'}),
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],
});
let page;
try {
  page = await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
  page.on('pageerror',error=>report.errors.push(String(error)));
  await installStartupDiagnostics(page,report);
  const url = new URL(values.url);
  report.config = Object.fromEntries(url.searchParams);
  for (const [key,value] of Object.entries({qa:'1',motion:'1',benchmark:'1'})) url.searchParams.set(key,value);
  const packageRequest = page.waitForResponse(response =>
    response.url() === new URL('./PACKAGE-MANIFEST.json',url).href && response.status() === 200,
    {timeout:150000});
  const [response] = await Promise.all([packageRequest, page.goto(url.href,{waitUntil:'domcontentloaded'})]);
  await page.waitForFunction(() => window.__DD_BOOT_OK && window.__DD_COMBINED_READY === true &&
    window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady, null,{polling:250,timeout:150000});
  report.renderer = await page.evaluate(() => window.__DD_STARTUP_TRACE()
    .find(event=>event.phase==='renderer'));
  assert.equal(report.renderer.software,true,'Software run must report the observed backend');
  const manifestBytes = await response.body();
  const manifest = JSON.parse(manifestBytes);
  assert.equal(manifest.commit,values.source);
  report.manifestSha256 = createHash('sha256').update(manifestBytes).digest('hex');
  for (const [id,{run}] of selected) {
    try {
      const detail = await run();
      report.results.push({id,passed:true,...detail});
    } catch(error) {
      report.results.push({id,passed:false,error:String(error.stack ?? error)});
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
  return {architecture,client,timing:session.provenance.timing,frames:[await capture('canonical-start')]};
}

async function destruction() {
  await page.locator('#start-sandbox-direct').click();
  const owner = page.locator('#dd-t01-owner');
  assert.equal(await owner.locator('option').count(),24);
  await owner.selectOption('park13-1000688');
  await page.locator('#dd-t01-focus').click();
  const frames = [await capture('building-intact')];
  const statuses = [];
  for(const [button,damage] of [['small',5], ...[20,35,50,65,80,95,100].map(n=>['large',n])]){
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
