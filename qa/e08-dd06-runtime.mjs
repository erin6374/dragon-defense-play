import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const [address='http://127.0.0.1:8873/',out='qa-output/e08-dd06']=process.argv.slice(2);
const url=new URL(address);
for(const [key,value] of Object.entries({c02:1,a04Family:1,park13:1,archExp:1,perf01:1,showcase:1,qa:1,motion:1,benchmark:1,graphics:'mobile'})){
 url.searchParams.set(key,value);
}
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report={address:url.href,errors:[]};
await mkdir(out,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:800,height:450},serviceWorkers:'block'});
 page.on('pageerror',error=>report.errors.push(String(error)));
 await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:150000});
 await page.waitForFunction(()=>window.__DD_COMBINED_READY===true&&window.__DD_QA?.dd06Frontage,null,{timeout:180000});
 report.ready=await page.evaluate(()=>{
  const qa=window.__DD_QA;
  const gl=window.__DD_RENDERER.getContext();
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  return {renderer:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
   frontage:qa.dd06Frontage(),architecture:qa.snap().renderVisibility.actualSchoolOverlayReady};
 });
 assert.match(report.ready.renderer,/SwiftShader/);
 assert.equal(report.ready.architecture,true);
 assert.ok(report.ready.frontage.ids.length>=35,'Playable frontage was not activated');
 console.log('Activated',report.ready.frontage.ids.length,'frontage owners');
 await page.locator('#start').click({timeout:60000});
 report.impacts=await page.evaluate(()=>{
  const qa=window.__DD_QA;
  const sandbox=window.__DD_SANDBOX, renderer=window.__DD_RENDERER;
  const ids=qa.dd06Frontage().ids;
  const canonical=qa.getCity().buildings;
  const candidates=ids.map(id=>qa.dd06Frontage(id)).filter(owner=>owner.ownership===owner.id);
  const owner=candidates.find(item=>item.id==='li-1050692')??candidates[0];
  if(!owner)throw Error('No actual swept roof owner was found');
  const neighbor=candidates.find(item=>item.id!==owner.id);
  qa.useTimedCampaignLessons(false);
  qa.toggleFreeFlight(true);
  qa.clearMeteors();qa.closeCinematic();
  qa.move(owner.x,Math.max(12,owner.y+4));
  const original=renderer.render;
  const hits=[];
  const timings=[];
  try{
   // Same fixed update as the game, without render stalls between each proof step.
   renderer.render=()=>{};
   for(let i=0;i<10&&qa.dd06Frontage(owner.id).damage<1;i++){
    sandbox.spawnTestMeteorAt(owner.x,.65,owner.z,7,'iron');
    const started=performance.now();
    qa.advanceSimulation(120);
    timings.push(performance.now()-started);
    const status=qa.dd06Frontage(owner.id);
    hits.push({damage:status.damage,mask:status.damageMask,visible:status.visible,ownership:status.ownership});
   }
   for(let i=0;i<8;i++)qa.advanceSimulation(120);
  }finally{renderer.render=original;}
  qa.renderFrame(null,0);
  return {owner,neighbor:qa.dd06Frontage(neighbor.id),hits,timings,settled:qa.dd06Frontage(owner.id),
   rebuild:qa.dd06Frontage().rubble,count:canonical.filter(item=>item.id===owner.id).length,
   school:qa.getSchoolHp(),draws:renderer.info.render.calls,triangles:renderer.info.render.triangles};
 });
 const {owner,neighbor,hits,settled,count,school}=report.impacts;
 assert.equal(count,1);
 assert.equal(neighbor.damage,0);
 assert.equal(school,100);
 assert.ok(hits.some(hit=>hit.damage>0&&hit.damage<1&&hit.mask&&hit.visible));
 assert.equal(settled.damage,1);
 assert.equal(settled.visible,false);
 assert.notEqual(settled.ownership,owner.id);
 assert.ok(settled.ledger.settled>0);
 await page.screenshot({path:join(out,'settled.png')});
 report.repair=await page.evaluate(id=>{
  const qa=window.__DD_QA;
  qa.repairAllBuildings();
  return qa.dd06Frontage(id);
 },owner.id);
 assert.equal(report.repair.damage,0);
 assert.equal(report.repair.visible,true);
 assert.equal(report.repair.ownership,owner.id);
 assert.equal(report.repair.ledger.settled,0);
 assert.deepEqual(report.errors,[]);
 console.log(JSON.stringify({passed:true,id:owner.id,damage:hits.map(hit=>hit.damage),rebuild:report.impacts.rebuild}));
}catch(error){
 report.failure=String(error);
 console.error(error);
 process.exitCode=1;
}finally{
 await writeFile(join(out,'dd06-runtime.json'),JSON.stringify(report,null,2)+'\n');
 await browser.close();
}
