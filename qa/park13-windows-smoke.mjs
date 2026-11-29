import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const [address,version,out]=process.argv.slice(2);
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const url=new URL(address),enabled=url.searchParams.get('park13')==='1';
url.searchParams.set('qa','1');url.searchParams.set('motion','1');
const report={version,enabled,errors:[],console:[],requestFailures:[],moduleResponses:[],passed:false};
let browser,page;
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 page=await browser.newPage({viewport:{width:1024,height:576},serviceWorkers:'block'});
 page.on('pageerror',e=>report.errors.push(String(e)));
 page.on('console',m=>{if(['error','warning'].includes(m.type()))report.console.push({type:m.type(),text:m.text().slice(0,1500)});});
 page.on('requestfailed',r=>report.requestFailures.push({url:r.url(),error:r.failure()?.errorText}));
 page.on('response',r=>{if(/\.(?:m?js|bin)(?:\?|$)/.test(r.url()))report.moduleResponses.push({url:r.url(),status:r.status(),contentType:r.headers()['content-type']});});
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000,polling:500});
 report.runtime=await page.evaluate(()=>{
  const q=window.__DD_QA;const started=q.start(1);
  if(!started.ok)throw Error(started.error);
  q.renderFrame(null,0);
  return {version:window.__DD_BUILD_INFO.version,school:q.snap().renderVisibility.actualSchoolOverlayReady,
   parcels:q.northBroadModels().result.loadedCount,expansion:q.park13ExpansionStats?.()?.buildings??0,
   draws:window.__DD_RENDERER.info.render.calls};
 });
 assert.equal(report.runtime.version,version);
 assert.equal(report.runtime.school,true);
 assert.equal(report.runtime.parcels,122);
 assert.equal(report.runtime.expansion,enabled?165:0);
 assert.ok(report.runtime.draws>0);
 assert.equal(report.errors.length,0);
 report.passed=true;
}catch(e){
 report.failure=String(e);
 if(page)try{report.startup=await page.evaluate(()=>({ready:document.readyState,build:window.__DD_BUILD_INFO??null,qa:!!window.__DD_QA,renderer:!!window.__DD_RENDERER,body:document.body?.innerText?.slice(0,800)}));}catch(error){report.startupError=String(error);}
 throw e;
}finally{
 if(browser)await browser.close();
 await writeFile(out,JSON.stringify(report,null,2)+'\n');
}
