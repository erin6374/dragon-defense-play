import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({
 ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{channel:'chrome'}),
 args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
 const errors=[];
 async function open(url){
  const page=await browser.newPage({viewport:{width:960,height:540},hasTouch:true,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(String(e)));
  const destination=new URL(url);
  destination.searchParams.set('qa','1');
  destination.searchParams.set('motion','1');
  destination.searchParams.set('campaignFixture','reference');
  await page.goto(destination.href);
  await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:120000});
  return page;
 }
 async function measure(page){
  await page.evaluate(()=>{const q=window.__DD_QA;q.start(1);q.move(0,26);});
  const velocity=()=>page.evaluate(()=>window.__DD_QA.inputEvidence().velocity[0]);
  const advance=n=>page.evaluate(n=>window.__DD_QA.advanceSimulation(n),n);
  await page.keyboard.down('KeyD');await advance(6);
  const launch=await velocity();
  await advance(12);await page.keyboard.up('KeyD');await advance(12);
  const coast=await velocity();
  await page.keyboard.down('KeyD');await advance(18);await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyA');await advance(8);await page.keyboard.up('KeyA');
  return {launch,coast,reverse:await velocity()};
 }
 const page=await open(process.argv[2]||'http://127.0.0.1:3000/');
 if(process.argv[3]){
  const previous=await open(process.argv[3]);
  const baseline=await measure(previous);
  await previous.close();
  const candidate=await measure(page);
  assert.deepEqual(candidate,baseline);
  console.log('PASS matched T02/T02.2 launch, coast and reversal',JSON.stringify({baseline,candidate}));
 }
 const state=()=>page.evaluate(()=>window.__DD_QA.inputEvidence());
 const wake=()=>page.evaluate(()=>window.__DD_QA.gasWakeEvidence());
 const step=n=>page.evaluate(n=>window.__DD_QA.advanceSimulation(n),n);
 const fixture=()=>page.evaluate(()=>{
  const q=window.__DD_QA;
  for(const r of [q.start(1),q.stageTrafficAcceptance('gas-wake')])if(!r.ok)throw Error(r.error);
 });
 await fixture();
 await page.keyboard.down('KeyD');await step(6);
 const launch=(await state()).velocity[0];
 assert.equal(launch,17.4);
 assert.match((await wake()).label,/WAKE READY/);
 const points=await page.locator('#mobile-gas').boundingBox();
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:points.x+points.width/2,y:points.y+points.height/2}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
 assert.equal((await state()).gasCooldown,0);
 await page.keyboard.press('KeyF');
 const deployed=await wake();
 assert.equal(deployed.clouds,24);
 await step(24);
 assert.ok((await state()).velocity[0]>18);
 const hit=await wake();
 assert.deepEqual(hit.responders.map(r=>r.frozen),[true,false]);
 assert.equal(hit.score-deployed.score,65);
 if(process.env.WAKE_CAPTURE){
  await page.evaluate(()=>{
   const graphics=document.getElementById('graphics');
   graphics.value='mobile';graphics.dispatchEvent(new Event('change'));
   window.__DD_QA.stepFrame(1,0);
  });
  await page.screenshot({path:process.env.WAKE_CAPTURE,timeout:120000});
 }
 await page.keyboard.press('KeyF');
 assert.equal((await wake()).clouds,deployed.clouds);
 await step(18);
 assert.match((await wake()).label,/GAS RECHARGE/);
 await page.keyboard.up('KeyD');
 await step(120);await step(40);
 assert.equal((await state()).gasCooldown,0);
 await step(45);
 assert.equal((await wake()).clouds,0);
 console.log('PASS low-pass gas wake, actual rear responder stall, forward miss, cooldown and movement',JSON.stringify({launch,deployed,hit}));
 await fixture();
 await page.keyboard.press('KeyF');await step(1);
 assert.equal((await wake()).clouds,0);
 assert.ok((await state()).gasCooldown>1&&(await state()).gasCooldown<1.15);
 console.log('PASS stationary cloud retains original cooldown');
 await fixture();
 await page.keyboard.press('Shift');await step(3);
 await page.keyboard.down('KeyA');await step(1);await page.keyboard.up('KeyA');
 assert.equal(await page.locator('#dash-label').textContent(),'BURST BRAKE');
 await page.keyboard.down('KeyE');await page.waitForTimeout(730);await page.keyboard.up('KeyE');
 await step(53);
 assert.match(await page.locator('#breath-label').textContent(),/WINGS SETTLING/);
 await page.keyboard.down('KeyD');await step(6);await page.keyboard.up('KeyD');
 assert.ok((await state()).velocity[0]>0);
 await step(16);
 assert.match(await page.locator('#breath-label').textContent(),/GALE RECHARGE/);
 console.log('PASS burst reversal and gale recovery feedback allow steering');
 assert.deepEqual(errors,[]);
}finally{
 await browser.close();
}
