import assert from 'node:assert/strict';
import {completeOpeningLessons} from './campaign-lesson-input.mjs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {installStartupDiagnostics} from './startup-diagnostics.mjs';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const url=new URL(process.argv[2]||'http://127.0.0.1:8765/?c01=1');
const smokeOnly=process.argv.includes('--smoke-only');
const c02=url.searchParams.get('c02')==='1';
const {build,version}=c02
 ?JSON.parse(await readFile(new URL('../build-info.json',import.meta.url),'utf8'))
 :{build:'preview13-c01-rc174-bsv21.1.69',version:'5.5.0-integration.11'};
const ownerCount=c02?24:12;
const out=process.env.C01_OUTPUT||'c01-output';
const browser=await chromium.launch({
 ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{channel:process.env.C01_BROWSER||'chrome'}),
 args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],
});
const report={source:process.env.QA_SOURCE_SHA??null,checks:[],errors:[]};
const context=await browser.newContext({viewport:{width:960,height:540},serviceWorkers:'block'});
const page=await context.newPage();
await installStartupDiagnostics(page,report);
page.on('pageerror',e=>report.errors.push(String(e)));
page.on('response',r=>{if(r.status()>=400&&/\.(?:m?js|bin)(?:\?|$)/.test(r.url()))report.errors.push(r.status()+' '+r.url());});
await page.addInitScript(()=>{let seed=20261201;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
async function boot(address){
 await page.goto(address.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_BOOT_OK===true&&window.__DD_COMBINED_READY!==false,undefined,{timeout:150000});
 assert.deepEqual(await page.evaluate(()=>window.__DD_BUILD_INFO),{version,build});
 assert.match(build,c02?/^preview13-c02-/:/^preview13-c01-/);
 assert.ok((await page.locator('#start-build').innerText()).includes(build));
}
const action=id=>page.locator('#'+id).click({timeout:60000});
const render=()=>page.evaluate(()=>window.__DD_QA.stepFrame(1,0));
const state=()=>page.evaluate(()=>window.__DD_QA.inputEvidence());
const step=n=>page.evaluate(n=>window.__DD_QA.advanceSimulation(n),n);
async function check(name,run){
 const detail=await run();report.checks.push({name,detail});console.log('PASS '+name,JSON.stringify(detail??null));
}
try{
 await boot(url);
 await check('Packaged startup and menu build identity',async()=>{
  assert.equal(await page.locator('#c01-destruction').innerText(),'Destruction kit on');
  assert.equal(await page.locator('#c01-world').innerText(),'Cinematic atmosphere off');
  if(smokeOnly){
   await page.locator('#start-sandbox-direct').click({timeout:120000});
   assert.equal(await page.locator('#dd-t01-owner option').count(),ownerCount);
   assert.ok(await page.locator('#dd-tb-flight-practice').isVisible());
   const modules=['src/game.js','src/dragon/paulo-flight.js','src/rendering/t01-destruction-kit.js',
    'src/rendering/visual-world.js','broad-street/park13-integration/park13-background.mjs'];
   for(const module of modules){
    const response=await page.request.get(new URL(module,url).href);
    assert.equal(response.status(),200);
    assert.match(response.headers()['content-type'],/^(?:text|application)\/javascript\b/);
   }
  }
  return {version,build};
 });
 if(!smokeOnly){
  await check('Ordinary menu toggles atmosphere and destruction independently',async()=>{
   const worldHref=new URL(await page.locator('#c01-world').getAttribute('href'),page.url());
   assert.equal(worldHref.searchParams.get('visualWorld'),'1');
   // Align navigation budget with click/SwiftShader startup rather than expiring before real click.
   await Promise.all([page.waitForURL(u=>u.searchParams.get('visualWorld')==='1',{waitUntil:'commit',timeout:150000}),action('c01-world')]);
   await page.waitForFunction(()=>window.__DD_BOOT_OK===true&&window.__DD_COMBINED_READY!==false,undefined,{timeout:150000,polling:250});
   assert.equal(await page.locator('#c01-world').innerText(),'Cinematic atmosphere on');
   const destructionHref=new URL(await page.locator('#c01-destruction').getAttribute('href'),page.url());
   assert.equal(destructionHref.searchParams.get('t01'),'0');
   assert.equal(destructionHref.searchParams.get('visualWorld'),'1');
   await Promise.all([page.waitForURL(u=>u.searchParams.get('t01')==='0',{waitUntil:'commit',timeout:150000}),action('c01-destruction')]);
   await page.waitForFunction(()=>window.__DD_BOOT_OK===true&&window.__DD_COMBINED_READY!==false,undefined,{timeout:150000,polling:250});
   assert.equal(await page.locator('#c01-destruction').innerText(),'Destruction kit off');
   assert.equal(await page.locator('#c01-world').innerText(),'Cinematic atmosphere on');
   await action('start-sandbox-direct');
   assert.equal(await page.locator('#dd-t01-owner').count(),0);
   assert.ok(await page.locator('#dd-tb-flight-practice').isVisible());
  });
  const combined=new URL(url);
  for(const [key,value] of Object.entries({qa:'1',motion:'1',visualWorld:'1'}))combined.searchParams.set(key,value);
  await boot(combined);
  await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:120000});
  await page.selectOption('#graphics','mobile');
  await check('Campaign keyboard flight, Burst and aimed Gale with all three slices enabled',async()=>{
   await action('start');
   await completeOpeningLessons(page);
   await page.keyboard.down('KeyD');await step(18);await page.keyboard.up('KeyD');
   const moved=await state();assert.ok(moved.active&&moved.velocity[0]>10);
   await page.keyboard.press('Shift');await step(5);
   const burst=await state();assert.ok(burst.burst>0&&burst.burstCooldown>0);
   await step(120);
   await page.evaluate(()=>{
    const q=window.__DD_QA;
    q.clearMeteors();q.cinematicStage('meteors');q.move(-28,30);q.setCameraPan(-28);
    q.stepFrame(1,0);
    const {children}=window.__DD_SCENE;
    window.__C01_GALE_METEOR=children.find(({position})=>position.x===-8&&position.y===30&&position.z===12);
    if(!window.__C01_GALE_METEOR)throw Error('Missing live ordinary meteor fixture');
   });
   const point=await page.evaluate(()=>{
    const p=window.__C01_GALE_METEOR.position.clone().project(window.__DD_CAMERA);
    return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2];
   });
   await page.mouse.move(...point);
   await page.keyboard.down('KeyE');await page.waitForTimeout(760);
   const charged=await state();assert.equal(charged.holdOwner,'keyboard-wind');
   const xBefore=await page.evaluate(()=>window.__C01_GALE_METEOR.position.x);
   await page.keyboard.up('KeyE');await page.mouse.move(35,240);await step(15);
   const gale=await state(),xAfter=await page.evaluate(()=>window.__C01_GALE_METEOR.position.x);
   assert.equal(gale.gustId,charged.gustId+1);assert.ok(gale.gustTime>0&&gale.windCooldown>0);
   assert.ok(xAfter>xBefore+.25,JSON.stringify({xBefore,xAfter}));
   await render();
   const s=await page.evaluate(()=>({fog:window.__DD_QA.visualWorld(),kit:window.__DD_QA.t01PresentationStats()}));
   assert.ok(s.fog.enabled&&s.fog.fogDensity>.0015);assert.equal(s.kit.eligible,ownerCount);
   return {launchSpeed:moved.velocity[0],burst:burst.burst,xBefore,xAfter,fog:s.fog.fogDensity};
  });
  await check('Practice releases its target and controls before owner inspection',async()=>{
   await page.evaluate(()=>window.__DD_QA.toggleFreeFlight(true));
   await action('dd-tb-flight-practice');
   assert.equal((await state()).practice.length,1);
   assert.ok(await page.locator('#dd-t01-owner').isHidden());
   await page.keyboard.down('KeyE');
   await action('dd-tb-practice-tools');
   await page.keyboard.up('KeyE');
   const returned=await state();
   assert.equal(returned.holdOwner,null);assert.equal(returned.practice.length,0);
   assert.ok(await page.locator('#dd-tb-meteor-tool').evaluate(e=>e.classList.contains('active')));
   await page.selectOption('#dd-t01-owner','park13-1000689');
   await render();
   assert.ok(await page.locator('#dd-t01-repair').isVisible());
   const fog=await page.evaluate(()=>window.__DD_QA.visualWorld().fogDensity);
   assert.ok(fog<.0015);
   await page.keyboard.press('Shift');await page.keyboard.press('KeyF');await render();
   const inspected=await state();assert.equal(inspected.burst,0);assert.equal(inspected.gasCooldown,0);
   await action('dd-t01-small');await step(90);await render();
   assert.equal(await page.locator('#dd-t01-status').getAttribute('data-damage'),'5');
   await action('dd-t01-repair');await render();
   assert.equal(await page.locator('#dd-t01-status').getAttribute('data-damage'),'0');
   await action('dd-t01-street');await render();
   assert.ok(await page.locator('#dd-tb-flight-practice').isVisible());
   assert.ok(await page.evaluate(()=>window.__DD_QA.visualWorld().fogDensity)>.0015);
   await action('dd-tb-flight-practice');await step(1);
   assert.equal((await state()).practice.length,1);
   return {inspectionFog:fog,inspectedDamage:5,repairedDamage:0};
  });
 }
 assert.deepEqual(report.errors,[]);
}catch(error){
 report.errors.push(String(error));
 throw error;
}finally{
 await browser.close();
 await mkdir(out,{recursive:true});
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
}
