import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const [address,version,out]=process.argv.slice(2);
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const url=new URL(address),enabled=url.searchParams.get('park13')==='1';
url.searchParams.set('qa','1');url.searchParams.set('motion','1');
const report={version,enabled,errors:[],passed:false};
let browser;
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1024,height:576},serviceWorkers:'block'});
 page.on('pageerror',e=>report.errors.push(String(e)));
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000});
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
}finally{
 if(browser)await browser.close();
 await writeFile(out,JSON.stringify(report,null,2)+'\n');
}
