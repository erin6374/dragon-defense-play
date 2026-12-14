import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out=process.env.WATER_OUTPUT||'t043-water-output';await mkdir(out,{recursive:true});
const report={candidate:process.env.GITHUB_SHA,base:process.env.WATER_BASE||'feature branch',scope:'Assisted production game paths, default URL without visual options, software renderer, not human play',checks:[],errors:[]};let browser;
const off=s=>{assert.equal(s.enabled,false);assert.equal(s.activeWaterParticles,0);assert.equal(s.waterBillboards,0);assert.equal(s.renderedWaterBillboards,0);assert.ok(s.waterfalls.every(w=>!w.visible));};
try{
 browser=await chromium.launch({
  ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{channel:'chrome'}),
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
 });
 const page=await browser.newPage({viewport:{width:800,height:450},deviceScaleFactor:1,serviceWorkers:'block'});page.on('pageerror',e=>report.errors.push(String(e)));
 await page.addInitScript(()=>{let seed=20261202;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
 const url=new URL(process.env.WATER_URL||'http://127.0.0.1:8765/');
 url.searchParams.set('qa','1');
 url.searchParams.set('motion','1');
 url.searchParams.set('campaignFixture','reference');
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000});
 const run=async(name,fn,validate)=>{const s=await page.evaluate(fn);validate(s);report.checks.push({name,result:s});console.log('T043 '+name+' '+JSON.stringify(s));};
 await run('ordinary game default and meteor road crater',async()=>{
  const q=window.__DD_QA,{isBroadRoad}=await import('/src/simulation/road-corridors.js');q.start(1);q.closeCinematic();q.cinematicStage('quiet');q.clearMeteors();let point=null;for(let u=45;u<180;u+=5){const x=-u,z=16.25;if(isBroadRoad(x,z)&&q.park13ProbeContact({x,y:30,z},{x,y:0,z})?.kind==='ground'){point={x,z};break;}}if(!point)throw Error('No verified ground fixture');const start=q.spawnTestMeteorAt(point.x,.7,point.z,3.6,'iron');if(!start.ok)throw Error(start.error);let steps=0;while(!q.getCraters().length&&steps++<16)q.advanceSimulation(15);q.renderFrame(null,0);return {...q.waterVisualAudit(),point,steps,craters:q.getCraters().length};
 },s=>{off(s);assert.ok(s.craters>0,'meteor did not produce crater');});
 await run('water main and subway flood, emergency suppression retained',()=>{
  const q=window.__DD_QA;q.triggerWaterMain(0,16.25,4.2);q.runPresetSubway();q.igniteAt(0,2,16.25);const before=q.waterVisualAudit();q.advanceSimulation(12);q.renderFrame(null,0);return {before,after:q.waterVisualAudit(),puddle:q.hasAsphaltWaterPuddle(),train:q.getSubwayCarsCount()};
 },s=>{off(s.before);off(s.after);assert.ok(s.after.blockedWaterCalls>s.before.blockedWaterCalls);assert.ok(s.puddle&&s.train===1&&s.after.waterfalls.length===2);assert.ok(s.after.runoff.runoffVolume>0);assert.ok(s.after.suppression.some(v=>v>0)||s.after.suppression.length<s.before.suppression.length,'suppression not observed');});
 await run('emergency truck and helicopter, multiple street fixtures',()=>{
  const q=window.__DD_QA;q.start(15);q.closeCinematic();q.cinematicStage('quiet');q.clearMeteors();q.triggerWaterMain(-45,16.25,4.2);q.triggerWaterMain(45,16.25,4.2);q.stageFirefighter();q.igniteAt(0,3,3);q.move(0,7);q.advanceSimulation(120);q.renderFrame(null,0);return {...q.waterVisualAudit(),responders:q.simulationDetails().helicopters.filter(h=>h.firefighting).length,fireTrucks:q.simulationDetails().cars.filter(c=>c.fireTruck).length};
 },s=>{off(s);assert.ok(s.blockedWaterCalls>0);assert.ok(s.responders>0);});
 await run('opt-in and immediate residual clearing',()=>{
  const q=window.__DD_QA;q.setCinematicVisualOptions({waterVisuals:true,ruptureSpray:true});q.runPresetSubway();q.advanceSimulation(12);q.renderFrame(null,0);const before=q.waterVisualAudit();q.setCinematicVisualOptions({waterVisuals:false});const after=q.waterVisualAudit();q.setCinematicVisualOptions({ruptureSpray:true});q.advanceSimulation(12);q.renderFrame(null,0);return {before,after,retry:q.waterVisualAudit()};
 },s=>{assert.ok(s.before.activeWaterParticles>0&&s.before.renderedWaterBillboards>0&&s.before.waterfalls.some(w=>w.visible));off(s.after);off(s.retry);});
 await run('repair and fresh campaign reset do not re-enable',()=>{
  const q=window.__DD_QA;q.repairAllBuildings();const repaired=q.waterVisualAudit();q.start(1);q.closeCinematic();q.triggerWaterMain(0,16.25,4.2);q.advanceSimulation(12);q.renderFrame(null,0);return {repaired,reset:q.waterVisualAudit()};
 },s=>{off(s.repaired);off(s.reset);assert.ok(s.reset.blockedWaterCalls>0);});
 const png=await page.evaluate(()=>window.__DD_RENDERER.domElement.toDataURL('image/png').split(',')[1]);await writeFile(out+'/ordinary-water-off.png',Buffer.from(png,'base64'));assert.deepEqual(report.errors,[]);
}catch(e){report.errors.push(String(e));console.error(e);}
finally{report.passed=report.checks.length===5&&report.errors.length===0;await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log('T043_SUMMARY '+JSON.stringify({passed:report.passed,checks:report.checks.length,errors:report.errors}));await browser?.close();process.exitCode=report.passed?0:1;}
