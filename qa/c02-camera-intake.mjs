import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {completeOpeningLessons} from './campaign-lesson-input.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [enabled,viewport] of [[false,{width:1280,height:720}],[true,{width:1280,height:720}],[true,{width:720,height:1280}]]){
  const page=await browser.newPage({viewport,serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&/shader|THREE.WebGLProgram/i.test(m.text()))errors.push(m.text());});
  const url=new URL(process.argv[2]);for(const [k,v] of Object.entries({c02:1,qa:1,archExp:1,perf01:1,showcase:1,adaptiveCam:enabled?1:0}))url.searchParams.set(k,v);
  await page.goto(url.href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__DD_BOOT_OK&&window.__DD_COMBINED_READY!==false&&window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,null,{timeout:120000});
  const initial=await page.evaluate(async()=>{const q=window.__DD_QA;await q.combinedReadiness();return {arch:q.expandedArchitectureStats(),auth:q.showcaseAuthoredStats(),startup:q.combinedStartup(),water:q.waterVisualAudit().enabled};});
  assert.equal(initial.arch.renderedIds.length,8517);assert.ok(initial.arch.renderedIds.includes('li-1000272')&&initial.arch.renderedIds.includes('li-1000797'));assert.equal(initial.arch.autoAssignDamageOwner,false);assert.equal(initial.auth.facadeIds.length,23);assert.equal(initial.auth.a02.detailIds.length,71);assert.equal(initial.auth.a02.signIds.length,23);assert.equal(initial.startup.gameStarts,1);assert.equal(initial.startup.preparations,1);assert.equal(initial.water,false);
  await page.locator('#start').click();await page.waitForFunction(()=>window.__DD_QA.snap().active,null,{timeout:30000});
  await completeOpeningLessons(page);
  if(!enabled){
   const x=await page.evaluate(()=>({state:window.__DD_QA.adaptiveCameraState(),frame:window.__DD_QA.cameraFrameOrder(),projection:window.__DD_QA.cameraProjectionState()}));
   assert.equal(x.state.enabled,false);assert.equal(x.frame.order,'simulation-before-pose');assert.equal(x.projection.fov,52);
  }else for(const [mode,fov] of [['adaptive',52],['rooftop',49],['close',60],['architectural',52]]){
   const prevPose=await page.evaluate(()=>window.__DD_QA.cameraFrameOrder().renderPose||0);
   await page.evaluate(mode=>window.__DD_QA.setAdaptiveCameraMode(mode,{immediate:true}),mode);
   await page.mouse.move(viewport.width*.55,viewport.height*.45);
   await page.waitForFunction(({mode,fov,prevPose})=>{const q=window.__DD_QA,f=q.cameraFrameOrder();return q.adaptiveCameraState().mode===mode&&f.order==='pose-before-simulation'&&f.renderPose>prevPose&&Math.abs(q.cameraProjectionState().fov-fov)<.1;},{mode,fov,prevPose},{timeout:30000});
   const x=await page.evaluate(()=>{const q=window.__DD_QA,p=q.cameraProjectionState(),v=new window.__DD_THREE.Vector3(p.reticle.x,p.reticle.y,p.reticle.z).project(window.__DD_CAMERA);return {p,frame:q.cameraFrameOrder(),atmos:q.showcaseAtmosStats(),ndc:[v.x,v.y]};});
   assert.ok(Math.abs(x.p.fov-fov)<.1);assert.equal(x.frame.simPose,x.frame.renderPose);assert.ok(Math.abs(x.ndc[0]-.1)<.03&&Math.abs(x.ndc[1]-.1)<.03,'aim projection diverged: '+JSON.stringify(x.ndc));
   if(mode==='architectural'){assert.equal(x.atmos.eye[3],0);assert.equal(x.atmos.visibleOutlines,0);}
   console.log('CAMERA INTAKE',JSON.stringify({mode,viewport,ndc:x.ndc,frame:x.frame,atmos:x.atmos}));
  }
  assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser.close();}
