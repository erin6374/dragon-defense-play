import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='preview12-effects-smoke-output';await mkdir(out,{recursive:true});
const report={commit:process.env.GITHUB_SHA,baseline:'ba1ddadb8bc367790a66a84c68a18e75399af9e8',scope:'Production renderer and actual game texture bank; isolated matched WebGL scenes, CPU submit only; assisted crater setup, not physical GPU/human play',checks:[],errors:[]};let browser;
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1,serviceWorkers:'block'});page.on('pageerror',e=>report.errors.push(String(e)));
 await page.goto(new URL('?qa=1&motion=1',process.argv[2]||'http://127.0.0.1:8765/').href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000});
 const isolated=await page.evaluate(async()=>{
  const T=window.__DD_THREE,bank=window.__DD_QA.getCinematicVisualBank(),candidate=(await import('/src/rendering/cinematic-effects.js')).createCinematicEffects,baseline=(await import('/qa/e03-baseline-renderer.mjs')).createCinematicEffects;
  const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(640,360,false);
  const camera=new T.PerspectiveCamera(50,16/9,.1,500),a=new T.Vector3(0,0,0);
  const frames=[];
  const pixels=()=>{const gl=renderer.getContext(),data=new Uint8Array(640*360*4);gl.readPixels(0,0,640,360,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;};
  const diff=(a,b)=>{let changed=0,luma=0;for(let i=0;i<a.length;i+=4){const d=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);if(d>=12)changed++;luma+=d/3;}return {changedPixels:changed,meanAbsChannel:luma/(a.length/4)};};
  const make=fn=>{const scene=new T.Scene();scene.background=new T.Color(0xa8b7c3);const fx=fn(T,scene,camera,bank,{waterVisuals:true});return {scene,fx};};
  const old=make(baseline),now=make(candidate);
  function capture(pair,name){
   pair.fx.flush(camera);for(let i=0;i<5;i++)renderer.render(pair.scene,camera);
   const times=[];for(let i=0;i<20;i++){const t=performance.now();renderer.render(pair.scene,camera);times.push(performance.now()-t);}
   const sorted=[...times].sort((a,b)=>a-b);
   return {name,stats:pair.fx.stats(),drawCalls:renderer.info.render.calls,meanSubmitMs:times.reduce((a,b)=>a+b,0)/times.length,p50SubmitMs:sorted[9],p95SubmitMs:sorted[18],rgba:pixels(),png:renderer.domElement.toDataURL('image/png').split(',')[1]};
  }
  function setup(pair,enabled,distance,length){
   pair.fx.reset();pair.fx.setVisualOptions?.({structureSmoke:enabled});
   camera.position.set(0,8,distance);camera.lookAt(0,6,0);
   let seed=1234;const orig=Math.random;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   try{pair.fx.demolitionDustWave(new T.Vector3(-length/2,.3,0),new T.Vector3(length/2,.3,0),1,{owner:'a'});pair.fx.begin(.3);pair.fx.fire(new T.Vector3(-3,2,0),3,1.6,0,'structure',.2,'a');pair.fx.fire(new T.Vector3(3,2,0),3,1.6,0,'structure',.2,'b');}finally{Math.random=orig;}
  }
  for(const [distance,length] of [[32,14],[130,100],[180,100]]){
   setup(old,true,distance,length);const before=capture(old,'baseline-'+distance);
   setup(now,false,distance,length);const off=capture(now,'off-'+distance);
   setup(now,true,distance,length);const on=capture(now,'on-'+distance);
   const metrics={distance,length,baselineVsOff:diff(before.rgba,off.rgba),onVsOff:diff(on.rgba,off.rgba)};
   for(const f of [before,off,on]){delete f.rgba;frames.push(f);}
   const after=now.fx.clearBuildingEffects('a');const repaired=capture(now,'owner-repaired-'+distance);delete repaired.rgba;frames.push(repaired);
   metrics.ownerClear=after;metrics.remainingOwner=now.fx.ownedEffects('b');metrics.clearedOwner=now.fx.ownedEffects('a');frames.push(metrics);
  }
  now.fx.reset();now.fx.setVisualOptions({ruptureSpray:false});now.fx.waterJet(a,.1,{rate:3,rupture:true});const defaultOff=now.fx.stats();now.fx.water(a,new T.Vector3(10,3,0));const hose=now.fx.stats();now.fx.setVisualOptions({ruptureSpray:true});now.fx.waterJet(a,.1,{rate:3,rupture:true});now.fx.begin(.05);const waterOn=capture(now,'rupture-on');delete waterOn.rgba;frames.push(waterOn);now.fx.setVisualOptions({ruptureSpray:false});const waterOff=capture(now,'rupture-off-hose-retained');delete waterOff.rgba;frames.push(waterOff);now.fx.reset();const reset=now.fx.stats();renderer.dispose();return {frames,defaultOff,hose,reset};
 });
 for(const f of isolated.frames)if(f.png){await writeFile(out+'/'+f.name+'.png',Buffer.from(f.png,'base64'));delete f.png;}
 for(const [distance,count,dust] of [[32,20,60],[130,12,132],[180,8,132]]){
  const before=isolated.frames.find(f=>f.name==='baseline-'+distance),off=isolated.frames.find(f=>f.name==='off-'+distance),on=isolated.frames.find(f=>f.name==='on-'+distance),m=isolated.frames.find(f=>f.distance===distance);
  assert.equal(before.stats.smokePuffs,40);assert.equal(off.stats.smokePuffs,0);assert.equal(on.stats.smokePuffs,count);assert.equal(on.stats.activeDustPuffs,dust);assert.ok(m.onVsOff.changedPixels>10,'smoke not distinguishable at '+distance);assert.deepEqual(m.clearedOwner,{smoke:0,dust:0});assert.ok(m.ownerClear.submitted>0);assert.ok(on.drawCalls<=before.drawCalls);
 }
 assert.equal(isolated.defaultOff.activeRuptureParticles,0);assert.ok(isolated.hose.activeWaterParticles>0);const waterOn=isolated.frames.find(f=>f.name==='rupture-on'),waterOff=isolated.frames.find(f=>f.name==='rupture-off-hose-retained');assert.ok(waterOn.stats.activeRuptureParticles>=3);assert.equal(waterOff.stats.activeRuptureParticles,0);assert.ok(waterOff.stats.activeWaterParticles>0);assert.equal(isolated.reset.submittedBillboards,0);report.checks.push({name:'Actual production-texture smoke baseline/on/off near/far, owner cleanup, water isolation',result:isolated});
 const actual=await page.evaluate(()=>{const q=window.__DD_QA;q.start(1);q.toggleFreeFlight(true);q.clearMeteors();q.repairAllBuildings();const before=q.getCinematicStats();q.triggerWaterMain();q.advanceSimulation(12);const disabled=q.getCinematicStats(),retained=q.hasWaterMainGeyser(),puddle=q.hasAsphaltWaterPuddle();q.setCinematicVisualOptions({waterVisuals:true,ruptureSpray:true});q.advanceSimulation(12);const enabled=q.getCinematicStats();q.setCinematicVisualOptions({ruptureSpray:false});const cleared=q.getCinematicStats();q.repairAllBuildings();return {before,disabled,retained,puddle,enabled,cleared,after:q.getCinematicStats()};});
 assert.equal(actual.before.ruptureSprayEnabled,false);assert.equal(actual.disabled.activeRuptureParticles,0);assert.ok(actual.retained&&actual.puddle);assert.ok(actual.enabled.activeRuptureParticles>0);assert.equal(actual.cleared.activeRuptureParticles,0);assert.equal(actual.after.activeRuptureParticles,0);report.checks.push({name:'Production water-main visual default and reversal, pipe/puddle retained',result:actual});
 await page.screenshot({path:out+'/game-water-repaired.png'});assert.equal(report.errors.length,0);
}catch(e){report.errors.push(String(e));console.error(e);}
finally{report.passed=report.errors.length===0&&report.checks.length===2;await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log('E03_SUMMARY '+JSON.stringify(report));if(browser)await browser.close().catch(()=>{});process.exitCode=report.passed?0:1;}
