import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='t04-world-output';await mkdir(out,{recursive:true});
const report={commit:process.env.GITHUB_SHA,baseline:'aff3bfa692ee924ad913caf1437954b28db63ed0',scope:'Actual gameplay renderer, same scene paired opt-in/off, staged positions; software WebGL, synchronous readback/CPU wall-clock, not native FPS or human art approval',checks:[],errors:[]};let browser;
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1,serviceWorkers:'block'});page.on('pageerror',e=>report.errors.push(String(e)));
 await page.goto('http://127.0.0.1:8765/?qa=1&motion=1&park13=1&visualWorld=1'+(process.env.C01_COMBINED==='1'?'&c01=1':''),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000});
 assert.equal(await page.evaluate(()=>window.__DD_QA.visualWorld().enabled),true);
 for(const wave of [1,11]){
  const stage=await page.evaluate(w=>{const q=window.__DD_QA;q.start(w);q.closeCinematic();q.cinematicStage('quiet');q.clearMeteors();q.qaSettleAtmosphere();return q.inspectionBounds()},wave);
  for(const [location,x,y] of [['west-end',stage.minX+12,20],['east-end',stage.maxX-12,20],['school-near',0,12],['school-high',0,42]]){
   const pair=await page.evaluate(({x,y})=>{
    const q=window.__DD_QA,r=window.__DD_RENDERER,c=window.__DD_CAMERA,T=window.__DD_THREE;const moved=q.move(x,y);q.setCameraPan(x);q.stepFrame(3,.05);
    const samples=[];
    for(const enabled of [false,true,false]){
     q.setVisualWorld(enabled);q.renderFrame(null,0);
     const frames=[];for(let i=0;i<5;i++){const t=performance.now();q.renderFrame(null,0);r.getContext().finish();frames.push(performance.now()-t);}
     const png=r.domElement.toDataURL('image/png').split(',')[1],s=q.snap(),p=new T.Vector3(s.dragon.x,s.dragon.y,s.dragon.z).project(c);
     const sorted=[...frames].sort((a,b)=>a-b);
     samples.push({enabled,look:q.visualWorld(),dragon:s.dragon,projected:[p.x,p.y,p.z],scene:s.scene,parcels:q.northBroadModels().result.loadedCount,expansion:q.park13ExpansionStats()?.buildings,school:s.renderVisibility.actualSchoolOverlayReady,smoke:q.getCinematicStats(),frameMs:frames,p50Ms:sorted[2],maxMs:sorted[4],png});
    }
    return {samples,moved:moved.ok};
   },{x,y});
   assert.ok(pair.moved);const [off,on,restored]=pair.samples;
   assert.equal(off.parcels,122);assert.equal(on.parcels,122);assert.equal(off.expansion,165);assert.equal(on.expansion,165);assert.ok(off.school&&on.school);assert.ok(Math.abs(on.dragon.x-x)<.01);
   assert.ok(on.look.fogDensity>off.look.fogDensity);assert.equal(restored.look.fogDensity,off.look.fogDensity);assert.equal(restored.look.fogColor,off.look.fogColor);assert.equal(restored.look.skylineOpacity,off.look.skylineOpacity);
   assert.ok(on.projected.every(Number.isFinite)&&Math.abs(on.projected[0])<1&&Math.abs(on.projected[1])<1,'Paulo out of view '+JSON.stringify(on.projected));
   assert.equal(on.scene.meshes,off.scene.meshes);assert.equal(on.scene.textures,off.scene.textures);assert.ok(on.png.length>1000&&off.png!==on.png,'no visible framebuffer change');
   for(const [i,s] of pair.samples.entries()){await writeFile(out+'/'+wave+'-'+location+'-'+['i06-look','t04','restored'][i]+'.png',Buffer.from(s.png,'base64'));delete s.png;}
   report.checks.push({wave,location,...pair});console.log('T04_VIEW '+JSON.stringify({wave,location,off:{fog:off.look.fogDensity,ms:off.p50Ms,scene:off.scene},on:{fog:on.look.fogDensity,ms:on.p50Ms,scene:on.scene}}));
  }
 }
 const gl=await page.evaluate(()=>{const gl=window.__DD_RENDERER.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)});
 report.glRenderer=gl;assert.deepEqual(report.errors,[]);
}catch(e){report.errors.push(String(e));console.error(e)}
finally{report.passed=report.errors.length===0&&report.checks.length===8;await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log('T04_SUMMARY '+JSON.stringify({passed:report.passed,checks:report.checks.length,errors:report.errors,renderer:report.glRenderer}));await browser?.close();process.exitCode=report.passed?0:1;}
