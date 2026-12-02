// Actual ordinary browser UI, not the QA bridge. User clicks the sandbox
// building selector and real test-meteor buttons.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='preview13-t01-playable-output';await mkdir(out,{recursive:true});
const source=process.env.QA_SOURCE_SHA||process.env.GITHUB_SHA;assert.match(source??'',/^[a-f0-9]{40}$/);
const report={source,scope:'ordinary UI and real meteor button clicks; SwiftShader, not human play',errors:[],stages:[],passed:false};
let browser;
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
 page.on('pageerror',e=>report.errors.push(String(e)));
 await page.addInitScript(()=>{let s=20261201;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);});
 await page.goto('http://127.0.0.1:8765/?t01=1&motion=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_BOOT_OK===true,undefined,{timeout:180000});
 assert.equal(new URL(page.url()).searchParams.has('qa'),false);
 await page.locator('#start-sandbox-direct').click({timeout:30000});
 await page.locator('#dd-t01-owner').waitFor({state:'visible',timeout:30000});
 assert.equal(await page.locator('#dd-t01-owner option').count(),12);
 const id='park13-1000689';await page.locator('#dd-t01-owner').selectOption(id);
 await page.locator('#dd-t01-focus').click();
 async function waitDamage(n){await page.waitForFunction(({id,n})=>{const s=document.getElementById('dd-t01-status');return s?.dataset.owner===id&&s.dataset.damage===String(n);},{id,n},{timeout:180000});report.stages.push(n);}
 await waitDamage(0);await page.screenshot({path:out+'/intact.png'});
 await page.locator('#dd-t01-small').click();await waitDamage(5);await page.screenshot({path:out+'/partial.png'});
 for(const n of [20,35,50,65,80,95,100]){await page.locator('#dd-t01-large').click();await waitDamage(n);if([50,95,100].includes(n))await page.screenshot({path:out+'/damage-'+n+'.png'});}
 const other='park13-1000729';await page.locator('#dd-t01-owner').selectOption(other);
 await page.waitForFunction(id=>{const s=document.getElementById('dd-t01-status');return s?.dataset.owner===id&&s.dataset.damage==='0';},other,{timeout:30000});
 await page.screenshot({path:out+'/adjacent-intact.png'});
 await page.locator('#dd-t01-street').click();await page.locator('#dd-tb-exit').click();
 await page.locator('#dd-sandbox-toolbar').waitFor({state:'hidden',timeout:30000});
 assert.deepEqual(report.errors,[]);report.passed=true;console.log('T01_PLAYABLE '+JSON.stringify(report));
}catch(e){report.fatal=String(e);console.error(e);}
finally{if(browser)await browser.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));}
if(!report.passed)process.exitCode=1;
