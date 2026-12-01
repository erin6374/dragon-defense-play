// G06 actual browser events with precisely controlled performance.now during each hold.
// No production handler or state is replaced. Fixed-step simulation advances cooldown.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='preview12-breath-output';await mkdir(out,{recursive:true});
const report={commit:process.env.GITHUB_SHA,scope:'Real Chromium mouse, keyboard, CDP touch events; controlled performance.now for exact hold boundaries; synthetic mouse pointercancel; assisted QA start/position and fixed-step cooldown, not physical device or human play',checks:[],errors:[]};
let browser,page,cdp,mousePoint,touchPoint;
const state=()=>page.evaluate(()=>window.__DD_QA.inputEvidence());
const advance=n=>page.evaluate(n=>window.__DD_QA.advanceSimulation(n),n);
const record=async(name,fn)=>{try{const result=await fn();report.checks.push({name,pass:true,result});console.log('PASS '+name+' '+JSON.stringify(result));}catch(e){report.checks.push({name,pass:false,error:String(e),state:await state().catch(()=>null)});throw e;}};
const touch=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
async function reset(){
 await page.evaluate(()=>{const q=window.__DD_QA;for(const r of [q.start(1),q.move(0,25)])if(!r.ok)throw Error(r.error);q.stepFrame(1,.016);});
 const s=await state();assert.ok(s.active&&!s.paused&&!s.stun&&s.windCooldown===0&&s.cooldown===0);return s;
}
async function clock(ms){await page.evaluate(ms=>{Object.defineProperty(performance,'now',{configurable:true,value:()=>ms});assertClock();function assertClock(){if(performance.now()!==ms)throw Error('controlled clock not applied');}},ms);}
async function restore(){await page.evaluate(()=>{delete performance.now;});}
async function down(device){
 if(device==='mouse'){await page.mouse.move(mousePoint.x,mousePoint.y);await page.mouse.down();}
 else await touch('touchStart',[{...touchPoint,id:1}]);
}
async function up(device){
 if(device==='mouse')await page.mouse.up();else await touch('touchEnd');
}
async function hold(device,ms,cancel=false){
 const before=await state();await clock(1000);
 try{
  await down(device);const held=await state();assert.ok(device==='mouse'?held.holdOwner==='mouse':String(held.holdOwner).startsWith('mobile:'));
  await clock(1000+ms);
  if(cancel){if(device==='mouse'){await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointercancel',{pointerType:'mouse',pointerId:1,bubbles:true})));await up(device);}else await touch('touchCancel');}
  else await up(device);
  const after=await state();assert.equal(after.holdOwner,null);assert.ok(!after.actions.includes('fire'));assert.equal(after.activeMouseButtons&1,0);
  return {ms,before,held,after,shots:after.shots-before.shots,gales:after.gustId-before.gustId};
 }finally{await restore();}
}
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,hasTouch:true,serviceWorkers:'block'});
 page=await context.newPage();page.on('pageerror',e=>report.errors.push(String(e)));cdp=await context.newCDPSession(page);
 await page.goto(new URL('?qa=1&motion=1',process.argv[2]||'http://127.0.0.1:8765/').href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000});
 await reset();
 mousePoint=await page.evaluate(()=>{const c=window.__DD_RENDERER.domElement,r=c.getBoundingClientRect();for(const [u,v] of [[.5,.35],[.65,.4],[.35,.4],[.5,.5]]){const x=Math.floor(r.left+r.width*u),y=Math.floor(r.top+r.height*v);if(document.elementFromPoint(x,y)===c)return {x,y};}throw Error('canvas target obstructed');});
 const btn=page.locator('#mobile-fire');await btn.waitFor({state:'visible'});const box=await btn.boundingBox();assert.ok(box);touchPoint={x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)};assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,touchPoint),'mobile-fire');
 for(const device of ['mouse','touch']){
  for(const [ms,shots,gales] of [[269,1,0],[270,0,0],[271,0,0],[699,0,0],[700,0,1],[701,0,1]]){
   await record(device+' '+ms+'ms boundary',async()=>{await reset();const x=await hold(device,ms);assert.equal(x.shots,shots);assert.equal(x.gales,gales);if(gales){assert.equal(x.after.gustTime,.85);assert.equal(x.after.windCooldown,4);}return x;});
  }
  await record(device+' gale cooldown and recovery',async()=>{
   await reset();const first=await hold(device,700);assert.equal(first.gales,1);
   const blocked=await hold(device,900);assert.equal(blocked.gales,0);assert.equal(blocked.shots,0);
   const fire=await hold(device,100);assert.equal(fire.shots,1);assert.equal(fire.gales,0);
   await advance(120);await advance(118);const almost=await state();assert.ok(almost.windCooldown>0&&almost.windCooldown<.1);
   const still=await hold(device,700);assert.equal(still.gales,0);
   await advance(4);assert.equal((await state()).windCooldown,0);const recovered=await hold(device,700);assert.equal(recovered.gales,1);return {first,blocked,fire,almost,still,recovered};
  });
  await record(device+' cancel after gale threshold',async()=>{await reset();const x=await hold(device,900,true);assert.equal(x.shots,0);assert.equal(x.gales,0);const retry=await hold(device,700);assert.equal(retry.gales,1);return {x,retry};});
 }
 await record('Space key repeat never duplicates ordinary shot',async()=>{
  await reset();const before=await state();await page.keyboard.down('Space');const first=await state();assert.equal(first.shots,before.shots+1);await advance(30);await page.keyboard.down('Space');const repeat=await state();assert.equal(repeat.shots,first.shots);await page.keyboard.up('Space');assert.ok(!(await state()).actions.includes('fire'));await page.keyboard.press('Space');const next=await state();assert.equal(next.shots,first.shots+1);return {before,first,repeat,next};
 });
 await record('Real Space input does not consume charged mouse hold',async()=>{
  await reset();const before=await state();await clock(1000);try{await down('mouse');await page.keyboard.press('Space');const held=await state();assert.equal(held.holdOwner,'mouse');assert.equal(held.shots,before.shots+1);await clock(1700);await up('mouse');const after=await state();assert.equal(after.gustId,before.gustId+1);assert.equal(after.shots,held.shots);return {before,held,after};}finally{await restore();}
 });
 await record('Powered mouse initial shot retained, release at same simulation tick does not duplicate',async()=>{
  await reset();const q=await page.evaluate(()=>window.__DD_QA.activatePowerup('fire_stream'));assert.ok(q.ok);const x=await hold('mouse',100);assert.equal(x.held.shots,x.before.shots+1);assert.equal(x.shots,1);assert.equal(x.gales,0);return x;
 });
 await page.evaluate(()=>window.__DD_QA.renderFrame(null,0));await page.screenshot({path:out+'/breath.png'});
}catch(e){report.errors.push(String(e));console.error(e);if(page)try{await page.screenshot({path:out+'/failure.png'});}catch{}}
finally{report.passed=report.errors.length===0&&report.checks.length===19&&report.checks.every(x=>x.pass);await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log('G06_BREATH_SUMMARY '+JSON.stringify(report));if(browser)await browser.close().catch(()=>{});process.exitCode=report.passed?0:1;}
