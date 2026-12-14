// Integrated campaign state-machine smoke test. Combat/escort/satellite
// outcomes are deliberately assisted. This is NOT a human full playthrough.
// Revalidate all campaign waves after isolating sandbox orbital projectiles.
import assert from 'node:assert/strict';
import {awaitDefeatResults} from './defeat-aftermath-acceptance.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out=process.env.CAMPAIGN_EVIDENCE||'integration-campaign-output';
await mkdir(out,{recursive:true});
const base=new URL(process.argv[2]||'http://127.0.0.1:8765/');
base.searchParams.set('qa','1');
base.searchParams.set('campaignFixture','reference');
const report={commit:process.env.GITHUB_SHA||null,scope:'assisted campaign progression, actual browser and production wave/settlement functions; not unassisted gameplay',waves:[],boundaries:[],errors:[]};
async function assertResultLayer(page){
 const result=await page.evaluate(()=>{
  const layer=id=>Number.parseInt(getComputedStyle(document.getElementById(id)).zIndex,10)||0;
  const overlay=layer('overlay');
  const hud=['toast','dd-inspector-card','dd-sandbox-toolbar','incoming-radar','wind-meter','developer-lab-link','meteor-zone-key'].map(id=>({id,z:layer(id)}));
  const settings=layer('dd-unified-settings'),cinematic=layer('cinematic-player');
  return {overlay,hud,settings,cinematic};
 });
 assert.ok(result.hud.every(x=>x.z<result.overlay),'Result panel obscured by HUD: '+JSON.stringify(result));
 assert.ok(result.overlay<result.settings&&result.overlay<result.cinematic,'Result overlay must remain below settings and cinematic layers');
 return result;
}
let browser;
try{
 browser=await chromium.launch({
  ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{channel:'chrome'}),
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
 });
 const page=await browser.newPage({viewport:{width:960,height:540},acceptDownloads:true,serviceWorkers:'block'});
 page.on('pageerror',e=>report.errors.push(String(e)));
 const ready=()=>page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady&&
  window.__DD_COMBINED_READY===true,undefined,{timeout:180000,polling:250});
 const playingFrames=()=>page.waitForFunction(()=>window.__DD_QA.snap().frameTimes.frames>=2,
  undefined,{timeout:180000,polling:250});
 await page.goto(base.href,{waitUntil:'domcontentloaded'});
 await ready();
 await page.locator('#start-training').click({timeout:90000});
 await playingFrames();
 assert.ok(await page.evaluate(()=>window.__DD_QA.trainingStats().active),'Training UI failed to start');
 const trainingBefore=await page.evaluate(()=>window.__DD_QA.trainingStats());
 await page.keyboard.press('Tab');
 report.training=await page.evaluate(before=>{
  const q=window.__DD_QA;
  const after=q.snap();return {before,after:{wave:after.wave,active:after.active,paused:after.paused,remaining:after.campaign.remaining,meteors:after.counts.meteors},
   encounterPending:after.meteorEncounter?.pending??0,training:q.trainingStats()};
 },trainingBefore);
 assert.equal(report.training.training.active,false);assert.equal(report.training.after.wave,1);
 assert.ok(report.training.after.active&&!report.training.after.paused);
 if(report.training.encounterPending){
  report.training.launched=await page.evaluate(()=>{
   const q=window.__DD_QA;
   q.advanceSimulation(120);
   q.advanceSimulation(60);
   return q.snap().meteors.some(m=>m.stage==='parent');
  });
  assert.ok(report.training.launched,'Campaign did not launch its first scheduled meteor after training');
 }else{
  assert.ok(report.training.after.meteors>0,'Campaign did not start its opening meteor after training');
 }
 for(let wave=1;wave<=15;wave++){
  const initial=await page.evaluate(()=>{const q=window.__DD_QA,s=q.snap();return {wave:s.wave,active:s.active,paused:s.paused,remaining:s.campaign.remaining,meteors:s.counts.meteors,bossMeteors:s.counts.bossMeteors,transition:s.chapterTransition,escort:q.evacuationStats()};});
  assert.equal(initial.wave,wave);assert.ok(initial.active&&!initial.paused&&!initial.transition.active,'Wave not playable '+wave);
  report.waves.push(initial);console.log('CAMPAIGN_WAVE '+JSON.stringify(initial));
  if(wave===15)break;
  const result=await page.evaluate(()=>{
   const q=window.__DD_QA;
   if(q.snap().encounterGates?.scheduledEscort){
    const wave=q.snap().wave;
    q.clearMeteors();
    q.advanceProgress(3);
    if(q.snap().wave!==wave)throw Error('Advanced while a secondary escort was due');
    for(let i=0;i<4&&!q.evacuationStats().active;i++)q.advanceSimulation(120);
    if(!q.evacuationStats().isSecondary)throw Error('Scheduled secondary escort did not launch');
   }
   // Resolve the escort objective explicitly rather than bypassing the wave.
   const escort=q.evacuationStats(),escortTrace=[];
   if(escort.active){
    // The inter-run fires phase lasts six simulated seconds. A single
    // advanceSimulation(120) advances only two seconds, not six.
    // Never award another escape until a new transport is actually loaded.
    for(let i=0;i<escort.TOTAL_RUNS+1&&q.evacuationStats().active;i++){
     const approach=q.evacuationStats();
     if(approach.phase==='approach'){
      // Real aircraft start beyond the current camera, so run until touchdown.
      for(let j=0;j<180&&q.evacuationStats().phase==='approach';j++)q.advanceSimulation(15);
      const landed=q.evacuationStats();
      if(landed.phase!=='loading'||landed.aircraftId!==approach.aircraftId||landed.chopperPos[1]>=approach.chopperPos[1]){
       throw Error('Approaching transport did not land with a stable aircraft ID '+JSON.stringify({approach,landed}));
      }
     }
     const before=q.evacuationStats();
     if(!['loading','escort'].includes(before.phase))throw Error('Unexpected transport phase '+JSON.stringify(before));
     q.triggerChopperEscape();
     for(let j=0;j<4&&q.evacuationStats().phase==='fires';j++){
      q.extinguishAllFires();q.clearMeteors();q.advanceSimulation(120);
     }
     const after=q.evacuationStats();escortTrace.push({before,after});
     if(after.active&&after.currentRun!==before.currentRun+1)throw Error('Transport did not advance '+JSON.stringify(escortTrace));
    }
    if(q.evacuationStats().active)throw Error('Escort still active '+JSON.stringify(escortTrace));
   }
   q.clearMeteors();
   q.advanceProgress(3);
   const s=q.snap();return {wave:s.wave,paused:s.paused,transition:s.chapterTransition,escort:q.evacuationStats(),escortTrace};
  });
  if(result.escortTrace.length){report.escorts??=[];report.escorts.push({wave,trace:result.escortTrace});console.log('CAMPAIGN_ESCORT '+JSON.stringify(result.escortTrace));}
  if([2,5,10,14].includes(wave)){
   assert.ok(result.transition.active&&result.transition.phase==='calm','Missing settlement after '+wave);
   const stages=await page.evaluate(()=>{
    const q=window.__DD_QA,phases=[];
    for(const duration of [7,13,3]){const r=q.advanceSettlement(duration);if(!r.ok)throw Error(r.error);const s=q.snap();phases.push({phase:s.chapterTransition.phase,wave:s.wave,paused:s.paused,next:s.chapterTransition.postCutsceneWave});}
    return phases;
   });
   assert.equal(stages[0].phase,'cleanup');assert.equal(stages[1].phase,'fade');assert.ok(stages[2].paused,'Missing cinematic');
   await page.locator('#cinematic-player').waitFor({state:'visible'});
   await page.screenshot({path:out+'/chapter-after-'+wave+'.png'});
   const cinematic=await page.evaluate(()=>({src:document.getElementById('cinematic-frame').getAttribute('src'),title:document.getElementById('cinematic-chapter').textContent}));
   assert.ok(cinematic.src?.includes('embedded=1'));
   await page.locator('#cinematic-skip').click();
   const after=await page.evaluate(()=>{const q=window.__DD_QA;const s=q.snap();const r=q.advanceSettlement(6);if(!r.ok)throw Error(r.error);const t=q.snap();return {departure:s.chapterTransition.phase,wave:t.wave,paused:t.paused,transition:t.chapterTransition,remaining:t.campaign.remaining};});
   assert.equal(after.departure,'departure');assert.equal(after.wave,wave+1);assert.ok(!after.paused&&!after.transition.active&&after.remaining>0);
   const boundary={wave,stages,cinematic,after};report.boundaries.push(boundary);console.log('CAMPAIGN_BOUNDARY '+JSON.stringify(boundary));
  }else assert.equal(result.wave,wave+1,'Wave progression blocked at '+wave);
 }
 const finale=await page.evaluate(()=>{
  const q=window.__DD_QA,before=q.snap();
  q.destroyAllSatellites();q.advanceProgress(2.3);
  const waiting={active:q.snap().active,gate:q.progressionGate()};
  // This assisted campaign fixture checks both endings after proving the
  // scheduler preserved the actual airborne finale threats.
  q.clearMeteors();q.advanceProgress(2.3);
  const after=q.snap();
  return {before:{wave:before.wave,bosses:before.counts.bossMeteors},waiting,
   after:{active:after.active,wave:after.wave},heading:document.querySelector('#panel h1')?.textContent};
 });
 assert.ok(finale.before.bosses>0,'Finale bosses were not spawned');
 assert.equal(finale.waiting.active,true);
 assert.equal(finale.waiting.gate.gate,'final-threat-drain');
 assert.ok(finale.waiting.gate.blockers.length>0);
 assert.equal(finale.after.active,false);assert.match(finale.heading,/PHILADELPHIA SAVED/);
 report.resultLayers={choice:await assertResultLayer(page)};
 await page.locator('#ending-block').click();assert.match(await page.locator('#panel h2').innerText(),/ACCOUNTABILITY VICTORY/);
 report.resultLayers.accountability=await assertResultLayer(page);
 await page.screenshot({path:out+'/ending.png'});
 // Exercise the second ending and both restart paths independently of the
 // assisted full campaign. The victory setup is explicitly assisted.
 await page.locator('#again').click();
 const restarted=await page.evaluate(()=>window.__DD_QA.snap());
 assert.equal(restarted.wave,1);assert.equal(restarted.hp,100);assert.equal(restarted.dragon.lives,3);assert.ok(restarted.active&&!restarted.paused);
 await page.reload({waitUntil:'domcontentloaded'});
 await ready();
 await page.evaluate(()=>{const r=window.__DD_QA.start(15);if(!r.ok)throw Error(r.error);});
 await playingFrames();
 await page.evaluate(()=>{const q=window.__DD_QA;q.destroyAllSatellites();q.clearMeteors();q.advanceProgress(2.3);});
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await page.locator('#ending-wait').click({timeout:30000});
 assert.match(await page.locator('#panel h2').innerText(),/ESCAPE ENDING/);
 report.resultLayers.escape=await assertResultLayer(page);
 await page.screenshot({path:out+'/ending-escape.png'});
 await page.reload({waitUntil:'domcontentloaded'});
 await ready();
 await page.evaluate(()=>{const r=window.__DD_QA.start(1);if(!r.ok)throw Error(r.error);});
 await playingFrames();
 const immediateDefeat=await page.evaluate(()=>{const q=window.__DD_QA;q.hitSchool(100);return q.snap();});
 assert.equal(immediateDefeat.defeatAftermath.pending,true);assert.equal(immediateDefeat.defeatAftermath.progress,0);
 await awaitDefeatResults(page);
 assert.match(await page.locator('#panel h1').innerText(),/GAME OVER/);
 const defeated=await page.evaluate(()=>window.__DD_QA.snap());assert.equal(defeated.active,false);assert.equal(defeated.hp,0);
 report.resultLayers.defeat=await assertResultLayer(page);
 await page.screenshot({path:out+'/defeat.png'});
 await page.locator('#again').click();
 const recovered=await page.evaluate(()=>window.__DD_QA.snap());
 assert.equal(recovered.wave,1);assert.equal(recovered.hp,100);assert.equal(recovered.dragon.lives,3);assert.ok(recovered.active&&!recovered.paused);
 report.endings={accountability:true,escape:true,defeat:true,restartAfterVictory:true,restartAfterDefeat:true};
 console.log('CAMPAIGN_ENDINGS '+JSON.stringify(report.endings));
 report.finale=finale;assert.equal(report.waves.length,15);assert.equal(report.boundaries.length,4);assert.equal(report.errors.length,0);report.passed=true;
 console.log('CAMPAIGN_SUMMARY '+JSON.stringify({waves:report.waves.map(w=>w.wave),boundaries:report.boundaries.map(b=>b.wave),training:report.training.after,finale}));
}catch(e){report.passed=false;report.fatal=String(e);console.error(e);}
finally{if(browser)await browser.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));}
if(!report.passed)process.exitCode=1;
