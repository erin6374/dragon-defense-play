import assert from 'node:assert/strict';import {mkdir,writeFile} from 'node:fs/promises';import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='a10-interior-output';await mkdir(out,{recursive:true});
const report={source:process.env.QA_SOURCE_SHA,scope:'actual Three.js presentation adapter; synthetic snapshots; not production destruction',runs:[],errors:[]};
let browser;try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1120,height:750}});page.on('pageerror',e=>report.errors.push(String(e)));
 await page.goto('http://127.0.0.1:8765/qa/a10-interior-visibility.html');await page.waitForFunction(()=>window.__A10,undefined,{timeout:30000});assert.equal(await page.evaluate(()=>window.__A10.error),null);
 const ids=['park13-1012856','park13-1003184'];
 const apply=async(id,damage,proxy)=>assert.equal(await page.evaluate(s=>window.__A10.apply(s),{id,damage,proxy}),true);
 const lod=async(id,lod)=>assert.equal(await page.evaluate(([id,lod])=>window.__A10.lod(id,lod),[id,lod]),true);
 const capture=async(id,label,expected,instances)=>{const r=await page.evaluate(id=>window.__A10.render(id),id);assert.equal(r.interiorDraws,expected);assert.equal(r.state.instances,instances);assert.equal(r.state.visibleMeshes,expected);report.runs.push({id,label,...r});await page.screenshot({path:out+'/'+id+'-'+label+'.png'});return r};
 const [a,b]=ids;
 const intact={};for(const id of ids)intact[id]=await capture(id,'intact',0,0);
 await apply(a,.05,'breach-triangles');const an=await capture(a,'breach-near',1,6);assert.deepEqual(an.states[1],intact[b].state);
 await lod(a,'far');const af=await capture(a,'breach-far',1,2);assert.ok(af.triangles<an.triangles&&af.pixelHash!==an.pixelHash);assert.ok(af.state.componentIds.every(id=>an.state.componentIds.includes(id)));
 await apply(b,.15,'breach-triangles');const bn=await capture(b,'breach-near',1,9);assert.deepEqual(bn.states[0],af.state);
 await lod(b,'far');const bf=await capture(b,'breach-far',1,3);assert.ok(bf.triangles<bn.triangles&&bf.pixelHash!==bn.pixelHash);assert.ok(bf.state.componentIds.every(id=>bn.state.componentIds.includes(id)));
 await apply(a,.95,'breach-triangles');const ap=await capture(a,'progressive-far',1,2);assert.equal(ap.pixelHash,af.pixelHash);assert.deepEqual(ap.states[1],bf.state);
 await apply(a,1,'terminal-disabled');const at=await capture(a,'terminal',0,0);assert.deepEqual(at.states[1],bf.state);assert.notEqual(at.pixelHash,af.pixelHash);
 await apply(a,0,'intact-prism');const ar=await capture(a,'repair',0,0);assert.equal(ar.pixelHash,intact[a].pixelHash);assert.deepEqual(ar.states[1],bf.state);
 await apply(b,1,'terminal-disabled');const bt=await capture(b,'terminal',0,0);assert.notEqual(bt.pixelHash,bf.pixelHash);
 await apply(b,0,'intact-prism');const br=await capture(b,'repair',0,0);assert.equal(br.pixelHash,intact[b].pixelHash);
 await apply(a,.2,'breach-triangles');await apply(b,.2,'breach-triangles');assert.equal(await page.evaluate(()=>window.__A10.reset()),true);
 for(const id of ids){const r=await capture(id,'reset',0,0);assert.equal(r.pixelHash,intact[id].pixelHash)}
 assert.deepEqual(report.errors,[]);report.passed=true;
}catch(e){report.errors.push(String(e));report.passed=false;process.exitCode=1;}finally{await browser?.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,runs:report.runs.map(r=>({id:r.id,label:r.label,interiorDraws:r.interiorDraws,drawCalls:r.drawCalls,triangles:r.triangles,pixelHash:r.pixelHash})),errors:report.errors}));}
