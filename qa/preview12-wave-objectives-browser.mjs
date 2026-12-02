import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {wavePhase} from '../src/simulation/wave-objectives.js';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base='1057953cdb59fd017943f7bc9a4eb809ef9d19da',out='preview12-wave-objectives-output';await mkdir(out,{recursive:true});
const report={commit:process.env.GITHUB_SHA,baseline:base,scope:'Exact G06 game.js overlay and candidate in Chromium with seeded fixed steps. Normal wave 1 uses the campaign start button and unmodified encounters. Tail and school-impact fixtures stage production meteors; satellite hits use the QA bridge. No human campaign or hardware performance certification.',checks:[],errors:[],metrics:[]};let browser;
const check=(name,fn)=>{fn();report.checks.push(name);console.log('PASS '+name)};
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const variant of ['baseline','candidate']){
  const ctx=await browser.newContext({viewport:{width:1280,height:720},serviceWorkers:'block'});
  if(variant==='baseline'){const body=execFileSync('git',['show',base+':src/game.js'],{encoding:'utf8',maxBuffer:4*1024*1024});await ctx.route('**/src/game.js',r=>r.fulfill({status:200,contentType:'text/javascript',body}));}
  const page=await ctx.newPage();page.on('pageerror',e=>report.errors.push(variant+': '+String(e)));
  await page.goto(new URL('?qa=1&motion=1&benchmark=1',process.argv[2]||'http://127.0.0.1:8765/').href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000});
  await page.locator('#difficulty').selectOption('normal');
  async function start(wave){
   return page.evaluate(w=>{
    window.__DD_BENCH_RESEED(87654);
    const result=window.__DD_QA.start(w);
    if(!result.ok)throw Error(result.error);
    return result.result;
   },wave);
  }
  async function step(frames){await page.evaluate(n=>window.__DD_QA.advanceSimulation(n),frames);}
  async function state(){return page.evaluate(()=>window.__DD_QA.g07Objective());}
  async function screenshot(name){await page.screenshot({path:out+'/'+name+'.png',timeout:120000});}
  async function capture(name){await page.evaluate(()=>{const q=window.__DD_QA;q.g07Objective();q.renderFrame(null,0);});await screenshot(name);}
  if(variant==='candidate'){
   await page.evaluate(()=>window.__DD_BENCH_RESEED(87654));
   await page.locator('#start').click();
   const initial=await state(),timeline=[];
   assert.equal(initial.wave,1);
   assert.equal(initial.initial,6);
   let recovery;
   for(let i=0;i<120;i++){
    await step(30);
    const {wave,active,hp,remaining,airborne,between,view}=await state();
    const sample={atSeconds:(i+1)*.5,wave,active,hp,remaining,airborne,between,phase:view?.phase};
    timeline.push(sample);
    if(!active||wave!==1)break;
    if(between>0&&!recovery){
     recovery=sample;
     await capture('normal-wave-1-clear');
    }
   }
   report.normalOpening={initial,timeline};
   check('Normal campaign start clears the full opening wave into wave 2',()=>{
    assert.ok(timeline.some(s=>s.wave===1&&s.remaining===0&&s.airborne>0));
    assert.ok(timeline.filter(s=>s.wave===1&&(s.remaining>0||s.airborne>0)).every(s=>s.between===0));
    assert.ok(recovery,'The opening never entered recovery');
    assert.equal(recovery.remaining,0);
    assert.equal(recovery.airborne,0);
    assert.equal(recovery.phase,'WAVE CLEAR');
    assert.equal(timeline.at(-1).wave,2);
    assert.equal(timeline.at(-1).active,true);
   });
   await capture('normal-wave-2-opening');
  }
  for(const w of [6,12]){
   await start(w);const samples=[];
   for(let i=0;i<=24;i++){if(i)await step(30);samples.push(await page.evaluate(()=>{const q=window.__DD_QA,s=q.snap();return {time:s.elapsed,wave:s.wave,active:s.active,remaining:s.campaign.remaining,count:s.counts.meteors,fragments:s.counts.fragmentMeteors,health:s.hp};}));}
   const first=samples.find(s=>s.count>0)?.time??null,empty=samples.filter(s=>s.count===0&&s.remaining>0).length*.5;
   const phases={};
   for(const phase of ['opening','escalation','climax','resolution']){
    const inPhase=samples.filter(s=>wavePhase(samples[0].remaining,s.remaining)===phase);
    if(inPhase.length)phases[phase]={
     samples:inPhase.length,
     sampledEmptySeconds:inPhase.filter(s=>s.count===0&&s.remaining>0).length*.5,
     peakListCount:Math.max(...inPhase.map(s=>s.count)),
     meanListCount:inPhase.reduce((sum,s)=>sum+s.count,0)/inPhase.length,
    };
   }
   report.metrics.push({variant,wave:w,samples,phases,firstListThreat:first,sampledEmptySeconds:empty,peakListCount:Math.max(...samples.map(s=>s.count)),meanListCount:samples.reduce((a,s)=>a+s.count,0)/samples.length});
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
   const destroyed=await page.evaluate(()=>window.__DD_QA.destroyAllSatellites());assert.ok(destroyed.ok,destroyed.error);await step(120);await step(60);const won=await page.evaluate(()=>({state:window.__DD_QA.snap(),panel:document.getElementById('panel').innerText}));await screenshot('wave-15-victory');
   check('Finale retains all-satellites gate and actual victory panel',()=>{assert.ok(finale.satellites>0);assert.equal(still.wave,15);assert.equal(still.active,true);assert.equal(won.state.active,false);assert.match(won.panel,/PHILADELPHIA SAVED/);});report.finale={initial:finale,still,won:{active:won.state.active,panel:won.panel}};
   assert.equal(await page.locator('#difficulty').count(),0);
   await page.locator('#ending-block').click();
   await page.getByRole('button',{name:'PLAY AGAIN'}).click();
   const replay=await state();
   check('Victory replay uses the saved start wave after the startup controls are removed',()=>{
    assert.equal(replay.wave,15);
    assert.equal(replay.active,true);
    assert.equal(replay.hp,100);
    assert.equal(replay.satellites,finale.satellites);
   });
   report.finale.replay=replay;
   await start(6);
   const strikes=[];
   for(let i=0;i<16;i++){
    const impact=await page.evaluate(()=>window.__DD_QA.stageSchoolMeteor());
    assert.ok(impact.ok,impact.error);
    const {owner,healthDamage,snapshot}=impact.result;
    assert.equal(owner,'school');
    assert.ok(healthDamage>0);
    strikes.push({healthDamage,hp:snapshot.hp,wave:snapshot.wave});
    if(!snapshot.active)break;
   }
   const failed=await page.locator('#panel').innerText();
   await screenshot('failure');
   await page.locator('#again').click();
   const retry=await state();
   await capture('retry');
   await step(120);
   const resumed=await state();
   check('Production school impacts cause failure and Retry restores the configured wave',()=>{
    assert.equal(strikes.at(-1).hp,0);
    assert.match(failed,/GAME OVER/);
    assert.match(failed,/Tech Freire could not withstand the attack/);
    assert.match(failed,/RETRY FROM WAVE 6/);
    assert.equal(retry.wave,6);
    assert.equal(retry.hp,100);
    assert.equal(retry.active,true);
    assert.equal(retry.remaining,retry.initial);
    assert.equal(resumed.wave,6);
    assert.ok(resumed.remaining<retry.remaining&&resumed.airborne>0);
   });
   report.retry={strikes,failed,retry,resumed};
  }
  await ctx.close();
 }
 check('Seeded pilot budgets unchanged; samples recorded for both versions',()=>{for(const w of [6,12]){const a=report.metrics.find(m=>m.variant==='baseline'&&m.wave===w),b=report.metrics.find(m=>m.variant==='candidate'&&m.wave===w);assert.equal(a.samples[0].remaining,b.samples[0].remaining);assert.ok(b.firstListThreat!==null);assert.ok(a.samples.length===25&&b.samples.length===25);}});
}catch(e){report.errors.push(String(e));console.error(e);}
finally{report.passed=report.errors.length===0&&report.checks.length===8;await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log('G07_SUMMARY '+JSON.stringify(report));if(browser)await browser.close().catch(()=>{});process.exitCode=report.passed?0:1;}
