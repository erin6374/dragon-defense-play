import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out=process.env.T02_OUTPUT||'preview13-paulo-output';
const candidateURL=process.argv[2]||'http://127.0.0.1:3000/';
const baselineURL=process.argv[3];
await mkdir(out,{recursive:true});
const browser=await chromium.launch({
 ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{channel:'chrome'}),
 args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
const report={checks:[],errors:[],response:{},resources:{}};
async function launch(url){
 const page=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block',hasTouch:true});
 page.on('pageerror',error=>report.errors.push(String(error)));
 await page.goto(new URL('?qa=1&motion=1',url).href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:120000});
 return page;
}
const state=page=>page.evaluate(()=>window.__DD_QA.inputEvidence());
const step=(page,n)=>page.evaluate(n=>window.__DD_QA.advanceSimulation(n),n);
const render=page=>page.evaluate(()=>window.__DD_QA.stepFrame(1,0));
async function reset(page){
 await page.evaluate(()=>{
  let seed=87346;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const q=window.__DD_QA;
  for(const result of [q.start(1),q.move(0,26)])if(!result.ok)throw Error(result.error);
 });
}
async function response(page){
 await reset(page);
 await page.keyboard.down('KeyD');await step(page,6);
 const launch=(await state(page)).velocity[0];
 await step(page,12);await page.keyboard.up('KeyD');await step(page,12);
 const brake=(await state(page)).velocity[0];
 await page.keyboard.down('KeyD');await step(page,18);await page.keyboard.up('KeyD');
 await page.keyboard.down('KeyA');await step(page,8);await page.keyboard.up('KeyA');
 return {launchAfter100ms:launch,coastAfter200ms:brake,reversalAfter133ms:(await state(page)).velocity[0]};
}
async function resources(page){
 await reset(page);
 return page.evaluate(()=>{
  const q=window.__DD_QA, times=[];
  const graphics=document.getElementById('graphics');
  graphics.value='mobile';
  graphics.dispatchEvent(new Event('change'));
  q.stepFrame(2,.016);
  for(let n=0;n<5;n++){
   const start=performance.now();
   q.stepFrame(1,.016);
   const gl=window.__DD_RENDERER.getContext();
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
   times.push(performance.now()-start);
  }
  return {medianSoftwareFrameMs:times.sort((a,b)=>a-b)[2],...q.snap().scene};
 });
}
async function check(name,run){
 await run();report.checks.push(name);console.log('PASS '+name);
}
try{
 if(baselineURL){
  const baseline=await launch(baselineURL);
  console.log('I06 ready');
  report.response.I06=await response(baseline);
  console.log('I06 response sampled');
  report.resources.I06=await resources(baseline);
  await baseline.close();
 }
 const page=await launch(candidateURL);
 console.log('T02 ready');
 report.response.T02=await response(page);
 if(baselineURL)report.resources.T02=await resources(page);
 if(baselineURL)await check('Faster launch, shorter coast and faster reversal than I06',async()=>{
  assert.ok(report.response.T02.launchAfter100ms>report.response.I06.launchAfter100ms);
  assert.ok(report.response.T02.coastAfter200ms<report.response.I06.coastAfter200ms);
  assert.ok(report.response.T02.reversalAfter133ms<report.response.I06.reversalAfter133ms);
  for(const metric of ['meshes','textures','drawCalls','triangles']){
   assert.ok(report.resources.T02[metric]<=report.resources.I06[metric]*1.05,metric+' exceeded the sample budget');
  }
 });
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:120000});
 await page.locator('#start-sandbox-direct').click();
 await page.evaluate(()=>{window.__DD_QA.move(0,26);});
 await page.evaluate(()=>{
  const graphics=document.getElementById('graphics');
  graphics.value='mobile';
  graphics.dispatchEvent(new Event('change'));
 });
 const practice=page.locator('#dd-tb-flight-practice');
 const screenshot=async name=>{await render(page);await page.screenshot({path:out+'/'+name+'.png',timeout:120000});};
 const hp=()=>page.evaluate(()=>window.__DD_QA.snap().hp);
 await check('Sandbox burst intercept spends a charge and leaves school health alone',async()=>{
  const before=await hp();
  await practice.click();
  assert.ok(await page.locator('#dd-tb-practice-tools').isVisible());
  assert.ok(await page.locator('#dd-tb-meteor-tool').isHidden());
  assert.equal((await state(page)).practice.length,1);
  await page.keyboard.press('Shift');
  await step(page,11);
  assert.equal(await page.evaluate(()=>window.__DD_PAULO_PREVIEW.snapshot().pose.pose),'burst');
  await screenshot('01-burst');
  await step(page,4);
  const result=await state(page);
  assert.equal(result.practice.length,0);
  assert.equal(result.burst,0);
  assert.ok(result.burstRecovery&&result.burstCooldown>0);
  assert.equal(await hp(),before);
  await page.keyboard.press('Shift');
  assert.equal((await state(page)).burst,0);
  await screenshot('02-recovery');
 });
 await check('Gale takes keyboard aim, deflects a real target, and keeps its release heading',async()=>{
  await step(page,120);await step(page,60);
  await practice.click();await render(page);
  const point=await page.evaluate(()=>{
   const [x,y,z]=window.__DD_QA.inputEvidence().practice[0].position;
   const {innerWidth:w,innerHeight:h}=window;
   window.__DD_CAMERA.updateMatrixWorld(true);
   const p=new window.__DD_THREE.Vector3(x,y,z).project(window.__DD_CAMERA);
   return [(p.x+1)*w/2,(1-p.y)*h/2];
  });
  await page.mouse.move(...point);
  await page.keyboard.down('KeyE');await page.waitForTimeout(740);
  await screenshot('03-gale-ready');
  const before=await state(page);
  assert.equal(before.holdOwner,'keyboard-wind');
  await page.keyboard.up('KeyE');
  await page.mouse.move(40,260);
  await step(page,12);
  const after=await state(page);
  assert.ok(after.gustTime>0&&after.windCooldown>0);
  assert.equal(after.gustId,before.gustId+1);
  assert.equal(after.practice[0].deflected,true);
  assert.deepEqual(after.galeStreet,[44,15]);
  assert.ok(after.practice[0].velocity[0]>before.practice[0].velocity[0]);
  report.gale={before:before.practice[0],after:after.practice[0],streetInstances:after.galeStreet};
  await screenshot('04-gale');
 });
 await check('Reversing a burst, blurring a gale and cancelling a touch are safe',async()=>{
  const advanceRecharge=async()=>{await step(page,120);await step(page,120);await step(page,30);};
  await advanceRecharge();
  await page.keyboard.down('KeyD');await page.keyboard.press('Shift');await step(page,3);
  await page.keyboard.up('KeyD');await page.keyboard.down('KeyA');await step(page,10);await page.keyboard.up('KeyA');
  const brake=await state(page);assert.ok(brake.burstRecovery&&brake.velocity[0]<0);
  await page.keyboard.down('KeyE');
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await page.keyboard.up('KeyE');
  assert.equal((await state(page)).gustId,brake.gustId);
  const cdp=await page.context().newCDPSession(page);
  await advanceRecharge();
  await page.locator('#mobile-dash').evaluate(btn=>{btn.closest('#mobile-controls').style.display='block';});
  const box=await page.locator('#mobile-dash').boundingBox();
  const point={x:box.x+box.width/2,y:box.y+box.height/2,id:1};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  assert.equal((await state(page)).burst,0);
  await page.locator('#mobile-dash').tap();
  assert.notEqual((await state(page)).burst,0);
  await page.locator('#mobile-dash').evaluate(btn=>{btn.closest('#mobile-controls').style.display='';});
 });
 await check('Real movement reaches both map ends and reverses cleanly',async()=>{
  const [west,east]=(await state(page)).flightBounds;
  for(const [key,edge] of [['KeyD',east],['KeyA',west]]){
   const initial=(await state(page)).dragon[0];
   const maxSteps=Math.ceil(Math.abs(edge-initial)/44)+2;
   await page.keyboard.down(key);
   for(let i=0;i<maxSteps;i++){
    await step(page,120);
    if((await state(page)).dragon[0]===edge)break;
   }
   assert.equal((await state(page)).dragon[0],edge);
   await step(page,120);
   assert.equal((await state(page)).dragon[0],edge);
   await page.keyboard.up(key);
  }
  report.boundaries={west,east};
  await page.keyboard.down('KeyD');await step(page,20);await page.keyboard.up('KeyD');
  assert.ok((await state(page)).velocity[0]>0);
 });
 assert.deepEqual(report.errors,[]);
}catch(error){
 report.errors.push(String(error));
 throw error;
}finally{
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 await browser.close();
}
