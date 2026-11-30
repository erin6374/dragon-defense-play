import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='qa-output/cinematic',report={sha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),views:[],errors:[]};
await mkdir(out,{recursive:true});
let browser;
try{
 assert.ok(!process.env.EXPECTED_HEAD_SHA||report.sha===process.env.EXPECTED_HEAD_SHA);
 browser=await chromium.launch({channel:process.env.QA_BROWSER_CHANNEL,executablePath:process.env.QA_BROWSER_EXECUTABLE,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
 page.on('pageerror',e=>report.errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 await page.addInitScript(()=>{let seed=1221237;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
 await page.goto('http://127.0.0.1:8765/?qa=1&motion=1&hud=cinematic');
 await page.waitForFunction(()=>window.__DD_CINEMATIC_REVIEW&&window.__DD_QA.snap().renderVisibility.actualSchoolOverlayReady,null,{timeout:90000});
 // Full material/shadow preset is intentional: the gameplay motion suite also
 // retains its separate mobile-preset performance/effect coverage.
 // The cinematic HUD can hide the settings dropdown; its production
 // change handler remains the correct way to apply the graphics preset.
 await page.evaluate(()=>{
  const select=document.getElementById('graphics');
  if(!select||![...select.options].some(o=>o.value==='cinematic'))throw Error('Cinematic graphics option unavailable');
  select.value='cinematic';select.dispatchEvent(new Event('change',{bubbles:true}));
  if(select.value!=='cinematic')throw Error('Cinematic graphics selection failed');
 });
 console.log('CINEMATIC_PRESET selected');
 for(const [name,wave,x] of [['day',1,0],['dusk',4,0],['night',7,0],['left',4,-75],['right',4,75]]){
  const state=await page.evaluate(([w,x])=>window.__DD_CINEMATIC_REVIEW.stage(w,x),[wave,x]);
  await page.evaluate(()=>window.__DD_CINEMATIC_REVIEW.frame());
  const {png,...metrics}=await page.evaluate(()=>window.__DD_CINEMATIC_REVIEW.frame());
  assert.ok(metrics.schoolReady&&metrics.lighting.materials>10);
  // Review39 contains three reference-backed trees, each with a main crown
  // and three crown clusters. The old six-tree placeholder was removed.
  assert.equal(metrics.trees,3,'Reference-backed landscape tree count');assert.equal(metrics.windCrowns,12,'Wind-responsive crown inventory');assert.equal(metrics.windPlanting,33,'All mapped wind-responsive foliage');assert.equal(metrics.lighting.extraFramePasses,0);
  // Preserve the current stronger daylight glazing and original relative night attenuation.
  const expectedStrength=3.2*(1-state.darkness)+(3.2*.16/.54)*state.darkness;
  assert.equal(metrics.lighting.strengthRange.length,2,'actual measured reflection range required');
  assert.ok(metrics.lighting.strengthRange.every(v=>Math.abs(v-expectedStrength)<.001),'reflection intensity follows absolute day/night target without compounding');
  await writeFile(`${out}/${name}.png`,Buffer.from(png,'base64'));
  report.views.push({name,...state,...metrics});console.log('CINEMATIC_VIEW '+JSON.stringify({name,schoolReady:metrics.schoolReady,lighting:metrics.lighting,sun:metrics.sun,ambient:metrics.ambient,trees:metrics.trees,windCrowns:metrics.windCrowns,windPlanting:metrics.windPlanting}));
 }
 const day=report.views.find(v=>v.name==='day'),night=report.views.find(v=>v.name==='night');
 assert.ok(night.sun<day.sun*.3&&night.ambient<day.ambient*.65,'night illumination is materially darker than daylight');
 assert.deepEqual(report.errors,[]);
}catch(error){report.errors.push(String(error));console.error(error);process.exitCode=1;}
finally{await writeFile(`${out}/report.json`,JSON.stringify(report,null,2));await browser?.close();}
