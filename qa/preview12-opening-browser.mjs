// Actual browser A/B using exact baseline overlay for the two changed production files.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base='d97451249b9d007c0311559d07059aa675ef2391',out='preview12-opening-output';await mkdir(out,{recursive:true});
const report={commit:process.env.GITHUB_SHA,baseline:base,scope:'Actual browser; same seed reset before start; fixed simulation, assisted flight/intercept probe, sampled projected root centers; not human novice play',checks:[],errors:[],runs:[]};
const check=(name,fn)=>{fn();report.checks.push(name);console.log('PASS '+name);};
let browser;
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const variant of ['baseline','candidate']){
  const ctx=await browser.newContext({viewport:{width:1280,height:720},serviceWorkers:'block'});
  if(variant==='baseline')for(const path of ['src/game.js','src/simulation/fireball-balance.js']){
   const body=execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:4*1024*1024});
   await ctx.route('**/'+path,route=>route.fulfill({status:200,contentType:'text/javascript',body}));
  }
  const page=await ctx.newPage();page.on('pageerror',e=>report.errors.push(variant+': '+String(e)));
  await page.goto(new URL('?qa=1&motion=1&campaignFixture=reference',process.argv[2]||'http://127.0.0.1:8765/').href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000});
  const budgets=await page.evaluate(()=>{
   const q=window.__DD_QA,rows=[];
   for(const mode of ['easy','normal','hard'])for(let wave=1;wave<=4;wave++){
    let seed=123456;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    document.getElementById('difficulty').value=mode;
    const res=q.start(wave);if(!res.ok)throw Error(res.error);const s=q.snap();
    rows.push({mode,wave,budget:s.campaign.remaining+s.counts.meteors,remaining:s.campaign.remaining,initial:s.counts.meteors,timer:s.campaign.spawnTimer});
   }return rows;
  });
  await page.evaluate(()=>{let seed=123456;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);document.getElementById('difficulty').value='easy';const q=window.__DD_QA;const res=q.start(1);if(!res.ok)throw Error(res.error);q.stepFrame(1,0);});
  const samples=[];
  for(let sec=0;sec<=24;sec+=2){
   if(sec)await page.evaluate(()=>window.__DD_QA.advanceSimulation(120));
   const sample=await page.evaluate(()=>{const q=window.__DD_QA,s=q.snap();q.renderFrame(null,0);const camera=window.__DD_CAMERA;camera.updateMatrixWorld(true);const T=window.__DD_THREE;
    const roots=s.meteors.filter(m=>!m.fragment);const visible=roots.filter(m=>{const p=new T.Vector3(m.x,m.y,m.z).project(camera);return Math.abs(p.x)<=1&&Math.abs(p.y)<=1&&p.z>=-1&&p.z<=1;}).length;
    return {elapsed:s.elapsed,wave:s.wave,active:s.active,remaining:s.campaign.remaining,roots:roots.length,all:s.counts.meteors,visible,health:s.hp};});
   samples.push(sample);if(sample.wave!==1||!sample.active)break;
  }
  await page.evaluate(()=>{const q=window.__DD_QA;const res=q.start(1);if(!res.ok)throw Error(res.error);q.move(0,25);});
  const before=await page.evaluate(()=>window.__DD_QA.inputEvidence());
  await page.keyboard.down('KeyD');await page.evaluate(()=>window.__DD_QA.advanceSimulation(24));await page.keyboard.up('KeyD');
  const after=await page.evaluate(()=>window.__DD_QA.inputEvidence());
  const intercept=await page.evaluate(()=>window.__DD_QA.stagePlayerInterception(.7,false));assert.ok(intercept.ok,intercept.error);
  await page.screenshot({path:out+'/'+variant+'.png'});
  report.runs.push({variant,budgets,samples,firstVisible:samples.find(s=>s.visible>0)?.elapsed??null,peakRoots:Math.max(...samples.map(s=>s.roots)),peakActive:Math.max(...samples.map(s=>s.all)),flightDelta:after.dragon[0]-before.dragon[0],intercept:intercept.result});
  await ctx.close();
 }
 const [a,b]=report.runs;
 check('Twelve live budgets and Normal/Hard parity',()=>{for(const row of a.budgets){const x=b.budgets.find(v=>v.mode===row.mode&&v.wave===row.wave);assert.equal(row.budget,[6,8,12,16][row.wave-1]);assert.equal(x.budget,row.mode==='easy'?[4,6,9,12][row.wave-1]:row.budget);assert.equal(x.timer,row.timer);if(row.mode!=='easy')assert.deepEqual(x,row);}});
 check('Immediate wave one root and reduced candidate budget',()=>{assert.equal(a.samples[0].roots,1);assert.equal(b.samples[0].roots,1);assert.equal(a.samples[0].remaining,5);assert.equal(b.samples[0].remaining,3);assert.ok(b.peakRoots<=a.peakRoots);});
 check('Real key flight and staged production interception retained',()=>{for(const x of report.runs){assert.ok(x.flightDelta>2);assert.equal(x.intercept.playerShots,1);assert.equal(x.intercept.directRemoved,true);assert.ok(x.intercept.intercepts>=1);}});
}catch(e){report.errors.push(String(e));console.error(e);}
finally{report.passed=report.errors.length===0&&report.checks.length===3;await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log('G05_BROWSER_SUMMARY '+JSON.stringify(report));if(browser)await browser.close().catch(()=>{});process.exitCode=report.passed?0:1;}
