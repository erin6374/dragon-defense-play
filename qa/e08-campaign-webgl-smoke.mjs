import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

// Real WebGL fixed-step startup smoke, not a native GPU or unassisted campaign benchmark.
const root=path.resolve(process.argv[2]||'.'),out=path.resolve(process.argv[3]||'e08-webgl-smoke');
await fs.mkdir(out,{recursive:true});
const report={source:process.env.GITHUB_SHA||null,mode:'software WebGL fixed-step startup smoke',renderer:null,waves:[],pageErrors:[],failures:[],screenshots:[]};
const MIME={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.wasm':'application/wasm'};
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(['/favicon.ico','/__game_telemetry','/__qa_upload'].includes(url.pathname)){req.resume();res.writeHead(204).end();return;}
  const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  try{const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream'}).end(data);}
  catch(e){if(url.pathname==='/PACKAGE-MANIFEST.json')res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({source:report.source}));else res.writeHead(404).end();}
 }catch(e){res.writeHead(500).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
 browser=await chromium.launch({executablePath:process.env.E08_BROWSER,headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
 page.on('pageerror',e=>report.pageErrors.push(String(e)));
 await page.addInitScript(()=>{let seed=20261219;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&motion=1&benchmark=1&graphics=low',{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.__DD_COMBINED_READY===true&&!!window.__DD_QA,null,{timeout:180000});
 report.renderer=await page.evaluate(()=>{const gl=__DD_RENDERER.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);});
 const capture=new Set([1,5,9,13,17]);let lastDark=-1,lastPhase=-1;
 for(let wave=1;wave<=17;wave++){
  const row=await page.evaluate(w=>{
   const q=__DD_QA;q.setMusicMuted(true);q.setSfxMuted(true);
   const start=q.start(w,{guardian:true,seed:20261219}),atmosphere=q.qaSettleAtmosphere();
   const s=q.snap(),evac=q.evacuationStats?.(),orbital=q.orbitalStats?.();
   return {requested:w,wave:s.wave,active:s.active,hp:s.hp,schoolDamage:s.schoolDamage,damage:s.neighborhood.damageSum,
    fires:q.getFires().length,craters:q.getCraters().length,phase:s.atmosphere.phase,darkness:s.atmosphere.darkness,
    rescueRequired:evac?.fleet?.required??0,boss:s.encounterGates.bossSpawned,objectiveRoster:orbital?.objectives,
    chapter:q.guardianEvidence().mission.chapter,started:start.ok,atmosphereResolved:atmosphere.ok,errors:s.lastErrors.filter(e=>!e.ok)};
  },wave);
  report.waves.push(row);console.log(JSON.stringify({wave:row.wave,chapter:row.chapter,health:row.hp,fires:row.fires,craters:row.craters,rescue:row.rescueRequired,boss:row.boss}));
  assert.ok(row.started&&row.active&&row.atmosphereResolved,'start failed W'+wave);
  assert.equal(row.wave,wave);assert.equal(row.chapter,Math.min(5,Math.floor((wave-1)/4)+1));assert.deepEqual(row.errors,[]);
  assert.ok(row.phase>=lastPhase&&row.darkness>=lastDark,'atmospheric discontinuity W'+wave);lastPhase=row.phase;lastDark=row.darkness;
  assert.equal(row.rescueRequired,wave>=9&&wave<=12?wave-8:0);
  if(wave===6){assert.equal(row.fires,0);assert.equal(row.craters,0);assert.equal(row.schoolDamage,0);assert.equal(row.damage,0);}
  if(wave===17){
   assert.ok(row.boss);assert.equal(row.objectiveRoster.armada.total,5);assert.equal(row.objectiveRoster.satellites.total,12);
   assert.equal(row.objectiveRoster.warships.total,4);assert.ok(row.objectiveRoster.targets.every(t=>t.outcome===null));
  }
  if(capture.has(wave)){
   await page.evaluate(()=>__DD_QA.renderFrame(null,1/60));
   const name='wave-'+String(wave).padStart(2,'0')+'.png';await page.screenshot({path:path.join(out,name)});report.screenshots.push(name);
  }
  await page.evaluate(()=>__DD_QA.advanceSimulation(60));
 }
 // Record actual Wave 12 light concurrency and actor phases without forced boarding.
 report.rescueObservation=await page.evaluate(()=>{
  const q=__DD_QA;q.start(12,{guardian:true,seed:20261219});q.qaSettleAtmosphere();
  let peak=0,peakActors=0,seconds=0;const states=[];
  for(let i=0;i<12;i++){
   q.advanceSimulation(120);seconds+=2;
   const s=q.snap(),actors=q.rescueFleetActors?.()??[];
   peak=Math.max(peak,s.lighting.activeRescues);peakActors=Math.max(peakActors,actors.length);
   states.push({seconds,lights:s.lighting.activeRescues,actors:actors.map(a=>({id:a.id,phase:a.phase})),active:s.active});if(!s.active)break;
  }
  q.renderFrame(null,0);return {seconds,peak,peakActors,states};
 });
 await page.screenshot({path:path.join(out,'wave-12-rescue-observation.png')});report.screenshots.push('wave-12-rescue-observation.png');
 report.retry=await page.evaluate(()=>{const q=__DD_QA,r=q.start(17,{guardian:true,seed:20261219});return {ok:r.ok,remaining:q.orbitalStats().objectives.targets.filter(t=>!t.outcome).length};});
 assert.ok(report.retry.ok);assert.equal(report.retry.remaining,21);assert.deepEqual(report.pageErrors,[]);
}catch(error){report.failures.push(String(error?.stack||error));process.exitCode=1;}
finally{
 await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
 if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));
}
