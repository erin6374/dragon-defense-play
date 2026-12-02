// Exact I06 source baseline versus exact T01 source on one software
// WebGL runner. Same seed/camera/owner and real swept hit. Synchronized
// CPU+software WebGL elapsed timing, not physical GPU or FPS.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='preview13-t01-perf-output';await mkdir(out,{recursive:true});
const report={source:process.env.QA_SOURCE_SHA||process.env.GITHUB_SHA,baseline:'aff3bfa692ee924ad913caf1437954b28db63ed0',scope:'same runner, software WebGL, exact I06 and T01, sync elapsed samples',cases:[],errors:[],passed:false};
let browser;
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const [mode,url] of [['I06','http://127.0.0.1:8766/?qa=1&motion=1&park13=1&park13Interiors=1'],['T01','http://127.0.0.1:8765/?qa=1&motion=1&t01=1']]){
  const page=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
  page.on('pageerror',e=>report.errors.push(String(e)));
  await page.addInitScript(()=>{let s=20261201;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);});
  await page.goto(url,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady&&window.__DD_QA.park13ExpansionStats()?.buildings===165,undefined,{timeout:180000});
  const result=await page.evaluate(()=>{
   const q=window.__DD_QA,T=window.__DD_THREE,r=window.__DD_RENDERER,gl=r.getContext();
   q.start(1);q.toggleFreeFlight(true);q.toggleDragon(false);q.setMusicMuted(true);q.setSfxMuted(true);q.repairAllBuildings();q.qaSettleAtmosphere();
   const id='park13-1012856',x=-370.23,z=-158.9,cam=new T.PerspectiveCamera(48,960/540,.1,900);cam.position.set(x+3,11,z-23);cam.lookAt(x,3,z);
   const measure=()=>{for(let i=0;i<3;i++){q.renderFrame(cam,0);gl.finish();}const elapsed=[];for(let i=0;i<9;i++){const t=performance.now();q.renderFrame(cam,0);gl.finish();elapsed.push(performance.now()-t);}const s=elapsed.slice().sort((a,b)=>a-b);return {samples:elapsed,medianMs:s[4],maxMs:s.at(-1),calls:r.info.render.calls,triangles:r.info.render.triangles,geometries:r.info.memory.geometries};};
   const intact=measure();let strike=null;
   for(const xx of [x,x-.5,x+.5]){const start={x:xx,y:4.4,z:z-10},end={x:xx,y:4,z:z+1};const p=q.park13ProbeContact(start,end);if(p?.id===id){strike=q.park13TraceImpact(start,end,1.35);break;}}
   if(strike?.result?.id!==id)throw Error('Matched facade hit unavailable');
   const partial=measure(),state=q.park13OwnerState(id);return {intact,partial,damage:state.damage,proxy:state.proxy,stats:q.park13ExpansionStats(),rooms:q.park13InteriorState(id)};
  });
  assert.ok(Math.abs(result.damage-.05)<.002);assert.equal(result.proxy,'breach-triangles');report.cases.push({mode,...result});await page.close();
 }
 assert.deepEqual(report.errors,[]);report.passed=true;console.log('T01_PERF '+JSON.stringify(report));
}catch(e){report.fatal=String(e);console.error(e);}
finally{if(browser)await browser.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));}
if(!report.passed)process.exitCode=1;
