import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='t04-smoke-output';await mkdir(out,{recursive:true});
const report={source:process.env.GITHUB_SHA,scope:'Actual production texture bank, renderer and effect pool; deterministic isolated smoke samples and production street views; SwiftShader, not physical GPU',cases:[],errors:[]};
let browser;
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:800,height:450},deviceScaleFactor:1,serviceWorkers:'block'});
 page.on('pageerror',e=>report.errors.push(String(e)));
 await page.goto('http://127.0.0.1:8765/?qa=1&motion=1&park13=1&visualWorld=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000});
 const results=await page.evaluate(async()=>{
  const q=window.__DD_QA,T=window.__DD_THREE,bank=q.getCinematicVisualBank(),{createCinematicEffects}=await import('/src/rendering/cinematic-effects.js');
  const r=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});r.setSize(480,270,false);
  const c=new T.PerspectiveCamera(48,480/270,.1,800),scene=new T.Scene(),fx=createCinematicEffects(T,scene,c,bank);
  const result=[],p=new T.Vector3(0,0,0),gl=r.getContext();
  function capture(enabled,structure,d,dist){
   fx.reset();fx.setVisualOptions({structureSmoke:structure,farStructureSmoke:enabled});fx.setStructureSmokeLighting(d);
   scene.background=new T.Color(d?.025:.42,d?.037:.50,d?.065:.61);scene.fog=new T.FogExp2(scene.background,d?.0015:.00173);
   c.position.set(0,12,dist);c.lookAt(0,9,0);fx.begin(.3);
   fx.fire(p,8,3,0,'structure',.65,'a');fx.flush(c);r.render(scene,c);gl.finish();
   const times=[];for(let i=0;i<5;i++){const t=performance.now();r.render(scene,c);gl.finish();times.push(performance.now()-t);}
   const pix=new Uint8Array(480*270*4);gl.readPixels(0,0,480,270,gl.RGBA,gl.UNSIGNED_BYTE,pix);
   return {stats:fx.stats(),draws:r.info.render.calls,triangles:r.info.render.triangles,geometry:r.info.memory.geometries,textures:r.info.memory.textures,times,pix,png:r.domElement.toDataURL('image/png').split(',')[1]};
  }
  function contrast(a,b){let changed=0,total=0;for(let i=0;i<a.length;i+=4){const v=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);if(v>=9)changed++;total+=v;}return {changed,meanAbsChannel:total/(a.length/4*3)};}
  for(const d of [0,.88])for(const dist of [32,130,180,260]){
   const clear=capture(false,false,d,dist),before=capture(false,true,d,dist),after=capture(true,true,d,dist);
   const metrics={before:contrast(clear.pix,before.pix),after:contrast(clear.pix,after.pix),pair:contrast(before.pix,after.pix)};
   for(const f of [clear,before,after])delete f.pix;
   const removed=fx.clearBuildingEffects('a');const ownerClear=fx.stats();
   result.push({d,dist,clear,before,after,metrics,removed,ownerClear});
  }
  r.dispose();return result;
 });
 for(const v of results){const {before,after,metrics,d,dist}=v;for(const [name,f] of [['clear',v.clear],['before',before],['after',after]]){await writeFile(out+'/'+(d?'night':'day')+'-'+dist+'-'+name+'.png',Buffer.from(f.png,'base64'));delete f.png;}
  report.cases.push(v);assert.equal(before.stats.smokePuffs,after.stats.smokePuffs);assert.equal(before.draws,after.draws);assert.equal(before.triangles,after.triangles);assert.equal(before.geometry,after.geometry);assert.equal(before.textures,after.textures);assert.equal(v.ownerClear.smokePuffs,0);
  if(dist===32)assert.equal(metrics.pair.changed,0);else{assert.ok(metrics.pair.changed>0,'far treatment no pixel difference');assert.ok(metrics.after.changed>=metrics.before.changed,'visible footprint lost '+JSON.stringify({d,dist,metrics}));}
  console.log('T04_SMOKE '+JSON.stringify({d,dist,metrics,counts:after.stats.smokePuffs,draws:after.draws,beforeMs:before.times,afterMs:after.times}));
 }
 const actual=await page.evaluate(()=>{
  const q=window.__DD_QA,r=window.__DD_RENDERER;
  q.start(1);q.closeCinematic();q.cinematicStage('quiet');q.clearMeteors();q.qaSettleAtmosphere();q.move(0,20);q.setCameraPan(0);q.stepFrame(3,.05);
  const on=q.getCinematicStats();q.setVisualWorld(false);const off=q.getCinematicStats();q.setVisualWorld(true);const restored=q.getCinematicStats();
  return {on,off,restored};
 });
 report.switch=actual;assert.equal(actual.on.farStructureSmokeEnabled,true);assert.equal(actual.off.farStructureSmokeEnabled,false);assert.equal(actual.restored.farStructureSmokeEnabled,true);
 assert.deepEqual(report.errors,[]);
}catch(e){report.errors.push(String(e));console.error(e);}
finally{report.passed=report.cases.length===8&&report.errors.length===0;await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log('T04_SMOKE_SUMMARY '+JSON.stringify({passed:report.passed,cases:report.cases.length,errors:report.errors}));await browser?.close();process.exitCode=report.passed?0:1;}
