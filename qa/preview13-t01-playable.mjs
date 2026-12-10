// Actual ordinary browser UI, not the QA bridge. User clicks the sandbox
// building selector and real test-meteor buttons.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {installStartupDiagnostics} from './startup-diagnostics.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='preview13-t01-playable-output';await mkdir(out,{recursive:true});
const source=process.env.QA_SOURCE_SHA||process.env.GITHUB_SHA;assert.match(source??'',/^[a-f0-9]{40}$/);
const report={source,scope:'ordinary UI and real meteor button clicks; SwiftShader, not human play',errors:[],stages:[],passed:false};
let browser;
try{
 browser=await chromium.launch({
  ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{channel:'chrome'}),
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],
 });
 const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
 await installStartupDiagnostics(page,report);
 async function click(id){
  const event=page.waitForEvent('console',{timeout:30000,predicate:message=>{
   const line=message.text();
   if(!line.startsWith('DD_INPUT '))return false;
   const input=JSON.parse(line.slice('DD_INPUT '.length));
   return input.type==='click'&&input.id===id&&input.trusted;
  }});
  await Promise.all([event,page.locator('#'+id).click({timeout:30000})]);
 }
 page.on('pageerror',e=>report.errors.push(String(e)));
 await page.addInitScript(()=>{let s=20261201;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);});
 await page.goto('http://127.0.0.1:8765/?t01=1&motion=1'+(process.env.C01_COMBINED==='1'?'&c01=1&visualWorld=1':''),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_BOOT_OK===true&&window.__DD_COMBINED_READY!==false,undefined,{timeout:180000});
 assert.equal(new URL(page.url()).searchParams.has('qa'),false);
 await click('start-sandbox-direct');
 await page.locator('#dd-t01-owner').waitFor({state:'visible',timeout:30000});
 assert.equal(await page.locator('#dd-t01-owner option').count(),24);
 const id='park13-1000688';await page.locator('#dd-t01-owner').selectOption(id);
 await click('dd-t01-focus');
 assert.ok(await page.locator('#dd-sandbox-toolbar').evaluate(e=>e.classList.contains('t01-inspection')&&e.getBoundingClientRect().width<280),'compact side panel');
 assert.equal(await page.locator('#dd-tb-meteor-tool').isVisible(),false);assert.ok(await page.locator('#dd-t01-repair').isVisible());
 async function waitDamage(n){await page.waitForFunction(({id,n})=>{const s=document.getElementById('dd-t01-status');return s?.dataset.owner===id&&s.dataset.damage===String(n);},{id,n},{timeout:180000});report.stages.push(n);}
 await waitDamage(0);await page.screenshot({path:out+'/intact.png'});
 await click('dd-t01-small');await waitDamage(5);await page.screenshot({path:out+'/partial.png'});
 // Actual ordinary UI collapse for a newly enrolled owner.
 for(const damage of [20,35,50,65,80,95,100]){await click('dd-t01-large');await waitDamage(damage);if([20,50,100].includes(damage))await page.screenshot({path:out+'/damage-'+damage+'.png'});}
 const other='park13-1003376';await page.locator('#dd-t01-owner').selectOption(other);
 await page.waitForFunction(id=>{const s=document.getElementById('dd-t01-status');return s?.dataset.owner===id&&s.dataset.damage==='0';},other,{timeout:30000});
 await page.screenshot({path:out+'/adjacent-intact.png'});
 await page.locator('#dd-t01-owner').selectOption(id);await click('dd-t01-repair');await waitDamage(0);await page.screenshot({path:out+'/repaired.png'});
 await click('dd-t01-street');assert.ok(await page.locator('#dd-tb-meteor-tool').isVisible());await click('dd-tb-exit');
 await page.locator('#dd-sandbox-toolbar').waitFor({state:'hidden',timeout:30000});
 assert.deepEqual(report.errors,[]);report.passed=true;console.log('T01_PLAYABLE '+JSON.stringify(report));
}catch(e){report.fatal=String(e);console.error(e);}
finally{if(browser)await browser.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));}
if(!report.passed)process.exitCode=1;
