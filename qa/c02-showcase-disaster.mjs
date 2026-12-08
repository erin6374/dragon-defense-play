import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for(const flag of ['1','0']){
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const url=new URL(process.argv[2]);url.searchParams.set('c02','1');url.searchParams.set('qa','1');url.searchParams.set('disasterRealism',flag);
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__DD_BOOT_OK&&window.__DD_COMBINED_READY!==false&&window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,null,{timeout:120000});
  await page.evaluate(async()=>{await window.__DD_QA.combinedReadiness?.();});
  const before=await page.evaluate(()=>({stats:window.__DD_QA.showcaseDisasterStats(),water:window.__DD_QA.waterVisualAudit().enabled}));
  assert.equal(before.water,false);
  if(flag==='0')assert.equal(before.stats,null);
  else{
   assert.equal(before.stats.enabled,true);
   await page.locator('#start').click();
   await page.waitForFunction(()=>window.__DD_QA.snap().active,null,{timeout:30000});
   await page.evaluate(()=>{
    const q=window.__DD_QA;
    q.igniteAt(0,8,-20);
    for(let i=0;i<8&&q.showcaseDisasterStats().spawnCounts.fire===0;i++)q.stepFrame(1,0.05);
   });
   await page.waitForFunction(()=>window.__DD_QA.showcaseDisasterStats().spawnCounts.fire>0,null,{timeout:30000});
   const repaired=await page.evaluate(()=>{window.__DD_QA.repairAllBuildings();return window.__DD_QA.showcaseDisasterStats();});
   for(const key of ['fire','crater','impact','damageDust','heatedDamage'])assert.equal(repaired.spawnCounts[key],0);
   for(const key of ['wakes','ringsAndCraterHalos','streaks','plumes','ash'])assert.equal(repaired[key],0);
  }
  assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Opt-in disaster boot, suppressed water route, fire and repair plus explicit off verified.');
}finally{await browser.close();}
