import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&/shader|THREE.WebGLProgram/i.test(m.text()))errors.push(m.text());});
 const url=new URL(process.argv[2]);for(const [k,v] of Object.entries({c02:1,qa:1,archExp:1,perf01:1,showcase:1}))url.searchParams.set(k,v);
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_BOOT_OK&&window.__DD_COMBINED_READY!==false&&window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,null,{timeout:120000});
 const result=await page.evaluate(async()=>{const q=window.__DD_QA;await q.combinedReadiness();return {arch:q.expandedArchitectureStats(),authored:q.showcaseAuthoredStats(),atmos:q.showcaseAtmosStats(),urban:q.showcaseUrbanStats(),disaster:q.showcaseDisasterStats(),startup:q.combinedStartup(),water:q.waterVisualAudit().enabled};});
 assert.equal(result.arch.state,'ready');assert.equal(result.arch.renderedIds.length,8517);assert.ok(result.arch.renderedIds.includes('li-1000272')&&result.arch.renderedIds.includes('li-1000797'));assert.equal(result.arch.autoAssignDamageOwner,false);
 assert.equal(result.startup.gameStarts,1);assert.equal(result.startup.preparations,1);assert.equal(result.water,false);
 assert.ok(result.authored.facadeIds.every(id=>result.arch.renderedIds.includes(id)));assert.ok(result.authored.facadeIds.length>0,'no A01 storefronts mounted');
 assert.equal(result.authored.facadeIds.length,23);assert.ok(result.authored.realmIds.length>=6);
 const a02=result.authored.a02;assert.equal(a02.enabled,true);assert.ok(a02.detailIds.length>0);assert.ok(a02.signIds.length>0);assert.ok(a02.realmPatches.length>0);
 assert.ok(a02.detailIds.every(id=>result.arch.renderedIds.includes(id)&&!result.authored.facadeIds.includes(id)));assert.ok(a02.signIds.every(id=>result.authored.facadeIds.includes(id.split(':')[0])));
 assert.equal(a02.detailIds.length,71);assert.equal(a02.signIds.length,23);assert.ok(a02.realmPatches.length>=34);
 const a03=result.authored.a03;assert.equal(a03.enabled,true);assert.ok(a03.parts>0);assert.ok(a03.enhancedIds.length>0);
 assert.ok(a03.newIds.every(id=>result.arch.renderedIds.includes(id)&&!a02.detailIds.includes(id)&&!result.authored.facadeIds.includes(id)));assert.ok(a03.enhancedIds.every(id=>a02.detailIds.includes(id)));
 assert.ok(a03.parts<=1339);assert.ok(result.atmos.patched>=4);assert.equal(result.urban.enabled,true);assert.equal(result.disaster.enabled,true);
 console.log('A01 FULL OPT-IN',JSON.stringify({authored:result.authored,atmos:result.atmos,startup:result.startup}));
 await page.locator('#start').click();await page.waitForFunction(()=>window.__DD_QA.snap().active,null,{timeout:30000});
 await page.waitForTimeout(1000);assert.deepEqual(errors,[]);
 // Explicit rollback of A03 only, preserving the frozen 94-profile composition.
 url.searchParams.set('authoredA03','0');await page.goto(url.href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__DD_BOOT_OK&&window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,null,{timeout:120000});
 const off=await page.evaluate(async()=>{const q=window.__DD_QA;await q.combinedReadiness();return q.showcaseAuthoredStats();});
 assert.equal(off.a03.enabled,false);assert.equal(off.a03.parts,0);assert.deepEqual(off.facadeIds,result.authored.facadeIds);assert.deepEqual(off.a02.detailIds,a02.detailIds);assert.deepEqual(off.a02.signIds,a02.signIds);assert.deepEqual(off.a02.realmPatches,a02.realmPatches);assert.deepEqual(errors,[]);
}finally{await browser.close();}
