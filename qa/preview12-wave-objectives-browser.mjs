import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base='1057953cdb59fd017943f7bc9a4eb809ef9d19da',out='preview12-wave-objectives-output';await mkdir(out,{recursive:true});
const report={commit:process.env.GITHUB_SHA,baseline:base,scope:'Exact G06 game.js overlay and candidate, seeded fixed-step assisted runtime. Tail fixtures close sources explicitly and allow actual meteor impacts; final satellites hit through existing QA bridge. No human campaign or hardware performance certification.',checks:[],errors:[],metrics:[]};let browser;
const check=(name,fn)=>{fn();report.checks.push(name);console.log('PASS '+name)};
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const variant of ['baseline','candidate']){
  const ctx=await browser.newContext({viewport:{width:1280,height:720},serviceWorkers:'block'});
  if(variant==='baseline'){const body=execFileSync('git',['show',base+':src/game.js'],{encoding:'utf8',maxBuffer:4*1024*1024});await ctx.route('**/src/game.js',r=>r.fulfill({status:200,contentType:'text/javascript',body}));}
  const page=await ctx.newPage();page.on('pageerror',e=>report.errors.push(variant+': '+String(e)));
  await page.goto(new URL('?qa=1&motion=1&benchmark=1',process.argv[2]||'http://127.0.0.1:8765/').href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000});
  async function start(wave){return page.evaluate(w=>{let seed=87654;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);document.getElementById('difficulty').value='normal';const q=window.__DD_QA,r=q.start(w);if(!r.ok)throw Error(r.error);return q.snap();},wave);}
  async function step(frames){await page.evaluate(n=>window.__DD_QA.advanceSimulation(n),frames);}
  async function state(){return page.evaluate(()=>window.__DD_QA.g07Objective());}
  async function capture(name){await page.evaluate(()=>{const q=window.__DD_QA;q.g07Objective();q.renderFrame(null,0);});await page.screenshot({path:out+'/'+name+'.png'});}
  for(const w of [6,12]){
   await start(w);const samples=[];
   for(let i=0;i<=24;i++){if(i)await step(30);samples.push(await page.evaluate(()=>{const q=window.__DD_QA,s=q.snap();return {time:s.elapsed,wave:s.wave,active:s.active,remaining:s.campaign.remaining,count:s.counts.meteors,fragments:s.counts.fragmentMeteors,health:s.hp};}));}
   const first=samples.find(s=>s.count>0)?.time??null,empty=samples.filter(s=>s.count===0&&s.remaining>0).length*.5;
   report.metrics.push({variant,wave:w,samples,firstListThreat:first,sampledEmptySeconds:empty,peakListCount:Math.max(...samples.map(s=>s.count)),meanListCount:samples.reduce((a,s)=>a+s.count,0)/samples.length});
   if(variant==='candidate')await capture('wave-'+w+'-pressure');
  }
  if(variant==='candidate'){
   for(const w of [1,6]){
    await start(w);await capture('wave-'+w+'-start');
    const staged=await page.evaluate(()=>window.__DD_QA.g07PrepareTail());assert.ok(staged.ok,staged.error);assert.equal(staged.result.airborne,1);
    await capture('wave-'+w+'-tail');
    await step(15);const held=await state();assert.equal(held.wave,w);assert.equal(held.airborne,1);assert.equal(held.between,0);
    const timeline=[];for(let i=0;i<12;i++){await step(30);const s=await state();timeline.push(s);if(s.wave!==w)break;}
    report['tail'+w]={staged:staged.result,held,timeline};
    check('Wave '+w+' real falling tail resolves before natural advancement',()=>{assert.ok(timeline.some(s=>s.wave===w&&s.airborne===0));assert.equal(timeline.at(-1).wave,w+1);assert.ok(timeline.filter(s=>s.wave===w).every(s=>s.hunters===0));});
   }
   await start(12);const staged=await page.evaluate(()=>window.__DD_QA.g07PrepareTail());assert.ok(staged.ok,staged.error);await step(120);await step(120);const pending=await state();await capture('wave-12-pending');await step(120);const escort=await state();await capture('wave-12-escort');
   check('Scheduled escort blocks premature advancement even after ordinary source drains',()=>{assert.equal(pending.wave,12);assert.equal(pending.escortPending,true);assert.equal(pending.airborne,0);assert.equal(pending.between,0);assert.equal(escort.wave,12);assert.equal(escort.escortActive,true);});
   report.escort={pending,escort};
   await start(15);const finale=await state();await capture('wave-15-objective');await step(120);const still=await state();
   const destroyed=await page.evaluate(()=>window.__DD_QA.destroyAllSatellites());assert.ok(destroyed.ok,destroyed.error);await step(120);await step(60);const won=await page.evaluate(()=>({state:window.__DD_QA.snap(),panel:document.getElementById('panel').innerText}));await page.screenshot({path:out+'/wave-15-victory.png'});
   check('Finale retains all-satellites gate and actual victory panel',()=>{assert.ok(finale.satellites>0);assert.equal(still.wave,15);assert.equal(still.active,true);assert.equal(won.state.active,false);assert.match(won.panel,/PHILADELPHIA SAVED/);});report.finale={initial:finale,still,won:{active:won.state.active,panel:won.panel}};
   await start(6);const hit=await page.evaluate(()=>window.__DD_QA.hitSchool(100));assert.ok(hit.ok,hit.error);const failed=await page.locator('#panel').innerText();await page.screenshot({path:out+'/failure.png'});await page.locator('#again').click();const retry=await state();await capture('retry');
   check('Actual failure and configured-wave retry',()=>{assert.match(failed,/GAME OVER/);assert.match(failed,/RETRY FROM WAVE 6/);assert.equal(retry.wave,6);assert.equal(retry.hp,100);assert.equal(retry.active,true);});report.retry={failed,retry};
  }
  await ctx.close();
 }
 check('Seeded pilot budgets unchanged; samples recorded for both versions',()=>{for(const w of [6,12]){const a=report.metrics.find(m=>m.variant==='baseline'&&m.wave===w),b=report.metrics.find(m=>m.variant==='candidate'&&m.wave===w);assert.equal(a.samples[0].remaining,b.samples[0].remaining);assert.ok(b.firstListThreat!==null);assert.ok(a.samples.length===25&&b.samples.length===25);}});
}catch(e){report.errors.push(String(e));console.error(e);}
finally{report.passed=report.errors.length===0&&report.checks.length===6;await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log('G07_SUMMARY '+JSON.stringify(report));if(browser)await browser.close().catch(()=>{});process.exitCode=report.passed?0:1;}
