// G03: actual browser keyboard, mouse, emulated touch; deterministic assisted simulation.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='preview12-input-output';await mkdir(out,{recursive:true});
const report={commit:process.env.GITHUB_SHA||null,scope:'Real browser keyboard/mouse/CDP touch input; QA start/position and accelerated fixed simulation; synthetic window blur and mouse pointercancel explicitly identified. Not physical Android or human campaign.',checks:[],errors:[]};
let browser,page,context,cdp;
const state=()=>page.evaluate(()=>window.__DD_QA.inputEvidence());
const advance=n=>page.evaluate(n=>window.__DD_QA.advanceSimulation(n),n);
const action=(s,a)=>s.actions.includes(a);
const record=async(name,fn)=>{const result=await fn();report.checks.push({name,pass:true,result});console.log('PASS '+name+' '+JSON.stringify(result));};
async function start(){
 await page.evaluate(()=>{const q=window.__DD_QA;for(const res of [q.start(1),q.move(0,25)])if(!res.ok)throw Error(res.error);q.stepFrame(1,.016);});
 const s=await state();assert.ok(s.active&&!s.paused&&!s.stun);return s;
}
async function canvasPoint(){
 return page.evaluate(()=>{const c=window.__DD_RENDERER.domElement,r=c.getBoundingClientRect();
 for(const [u,v] of [[.5,.35],[.65,.4],[.35,.4],[.5,.5],[.7,.55]]){const x=Math.floor(r.left+r.width*u),y=Math.floor(r.top+r.height*v);if(document.elementFromPoint(x,y)===c)return {x,y};}
 throw Error('No unobstructed canvas pointer target');});
}
async function point(id){const l=page.locator('#'+id);await l.waitFor({state:'visible'});const b=await l.boundingBox();assert.ok(b);const p={x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)};assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,p),id);return p;}
const touch=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,hasTouch:true,serviceWorkers:'block'});
 page=await context.newPage();page.on('pageerror',e=>report.errors.push(String(e)));
 cdp=await context.newCDPSession(page);
 await page.goto(new URL('?qa=1&motion=1'+(process.env.C01_COMBINED==='1'?'&c01=1&visualWorld=1':''),process.argv[2]||'http://127.0.0.1:8765/').href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000});
 await start();
 await record('Keyboard aliases retain actual flight after first key release',async()=>{
  await page.keyboard.down('KeyD');await page.keyboard.down('ArrowRight');
  const before=await state();await advance(18);await page.keyboard.up('KeyD');
  const held=await state();assert.ok(action(held,'moveRight'));await advance(18);const moved=await state();
  await page.keyboard.up('ArrowRight');const released=await state();assert.ok(!action(released,'moveRight'));
  assert.ok(moved.dragon[0]>held.dragon[0]+2&&moved.dragon[0]>before.dragon[0]+3);
  await advance(60);const coast=await state();assert.ok(Math.abs(coast.velocity[0])<2);return {before,held,moved,released,coast};
 });
 await record('Normal mouse release fires exactly once; synthetic mouse pointercancel never fires',async()=>{
  await start();const p=await canvasPoint();await page.mouse.move(p.x,p.y);
  const before=await state();await page.mouse.click(p.x,p.y);const fired=await state();assert.equal(fired.shots,before.shots+1);assert.equal(fired.holdOwner,null);
  await advance(30);const ready=await state();assert.equal(ready.cooldown,0);
  await page.mouse.down();assert.equal((await state()).holdOwner,'mouse');
  await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointercancel',{pointerType:'mouse',pointerId:1,bubbles:true})));
  await page.mouse.up();const canceled=await state();assert.equal(canceled.shots,fired.shots);assert.equal(canceled.gustId,fired.gustId);assert.equal(canceled.holdOwner,null);return {before,fired,canceled};
 });
 await record('Keyboard and right-mouse gas are independent in both release orders',async()=>{
  await start();const p=await canvasPoint();await page.mouse.move(p.x,p.y);const evidence=[];
  for(const first of ['mouse','key']){
   await page.keyboard.down('KeyF');await page.mouse.down({button:'right'});
   const both=await state();assert.ok(both.gasHolding&&action(both,'releaseGas')&&(both.activeMouseButtons&2));
   if(first==='mouse')await page.mouse.up({button:'right'});else await page.keyboard.up('KeyF');
   const one=await state();assert.ok(one.gasHolding);await advance(2);const boosting=await state();assert.ok(boosting.boosting);
   if(first==='mouse')await page.keyboard.up('KeyF');else await page.mouse.up({button:'right'});
   await advance(2);const end=await state();assert.ok(!end.gasHolding&&!end.boosting&&!action(end,'releaseGas'));evidence.push({first,both,one,boosting,end});await advance(75);
  }return evidence;
 });
 await record('Emulated touch and keyboard flight remain independently held',async()=>{
  await start();const p=await point('mobile-up');await page.keyboard.down('KeyW');await touch('touchStart',[{...p,id:1}]);
  await page.keyboard.up('KeyW');const held=await state();assert.ok(action(held,'moveUp'));await advance(24);const moved=await state();assert.ok(moved.dragon[1]>held.dragon[1]+2);
  await touch('touchEnd');const released=await state();assert.ok(!action(released,'moveUp'));return {held,moved,released};
 });
 await record('Actual CDP touchCancel clears fire without triggering an attack',async()=>{
  await start();const p=await point('mobile-fire'),before=await state();
  await touch('touchStart',[{...p,id:2}]);const held=await state();assert.ok(action(held,'fire')&&String(held.holdOwner).startsWith('mobile:'));
  await touch('touchCancel');
  // CDP can acknowledge cancellation before the page handles the pointer event.
  await page.waitForFunction(()=>window.__DD_QA.inputEvidence().holdOwner===null,undefined,{timeout:2000});
  const after=await state();assert.equal(after.holdOwner,null);assert.ok(!action(after,'fire'));assert.equal(after.shots,before.shots);assert.equal(after.gustId,before.gustId);return {before,held,after};
 });
 await record('Emulated short touch tap fires once',async()=>{
  await start();const p=await point('mobile-fire'),before=await state();await page.touchscreen.tap(p.x,p.y);const after=await state();
  assert.equal(after.shots,before.shots+1);assert.equal(after.holdOwner,null);assert.ok(!action(after,'fire'));return {before,after};
 });
 await record('Pause and synthetic focus-loss clear held input without attack',async()=>{
  await start();const p=await canvasPoint();await page.mouse.move(p.x,p.y);await page.keyboard.down('KeyD');await page.mouse.down();const before=await state();assert.ok(before.holdOwner==='mouse'&&action(before,'moveRight'));
  await page.keyboard.press('KeyP');const paused=await state();assert.ok(paused.paused&&!paused.actions.length&&!paused.holdOwner);await page.mouse.up();await page.keyboard.up('KeyD');await page.keyboard.press('KeyP');const resumed=await state();assert.ok(!resumed.paused&&resumed.shots===before.shots);
  await page.keyboard.down('KeyW');await page.mouse.down();await page.evaluate(()=>window.dispatchEvent(new Event('blur')));const cleared=await state();assert.ok(!cleared.actions.length&&!cleared.holdOwner&&!cleared.gasHolding);await page.mouse.up();await page.keyboard.up('KeyW');assert.equal((await state()).shots,resumed.shots);return {before,paused,resumed,cleared};
 });
 await page.evaluate(()=>window.__DD_QA.renderFrame(null,0));await page.screenshot({path:out+'/input-smoke.png'});
}catch(e){report.errors.push(String(e));if(page)try{report.failureEvidence=await state();await page.screenshot({path:out+'/failure.png'});}catch{}console.error(e);}
finally{report.passed=report.errors.length===0&&report.checks.length===7;await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log('INPUT_SUMMARY '+JSON.stringify(report));if(browser)await browser.close().catch(()=>{});process.exitCode=report.passed?0:1;}
