// P03: assisted meteor spawn, actual production fixed steps, exact A01 parcels.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='preview12-physics-output';await mkdir(out,{recursive:true});
const source=process.env.QA_SOURCE_SHA||process.env.GITHUB_SHA;
if(!/^[a-f0-9]{40}$/.test(source??''))throw Error('Exact source SHA required');
const report={source,scope:'assisted production meteor impacts, software renderer; not real-time FPS or visual approval',fixtures:[],errors:[],passed:false};
let browser;
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
 page.on('pageerror',e=>report.errors.push(String(e)));
 await page.addInitScript(()=>{let s=20261130;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);});
 await page.goto('http://127.0.0.1:8765/?qa=1&motion=1&benchmark=1&park13=1'+(process.env.C01_COMBINED==='1'?'&c01=1&visualWorld=1':''),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady&&window.__DD_QA.park13ExpansionStats()?.buildings===165,undefined,{timeout:180000});
 await page.addStyleTag({content:'#dd-sandbox-toolbar,#dd-inspector-card,#bottom,#hud,#dd-insp-card,#performance-lab-panel{visibility:hidden!important}'});
 for(const fixture of [
  {id:'park13-1012856',path:'park13-GIS-precise-20261127.json'},
  {id:'park13-1003184',path:'park13-southern-20261127.json'}
 ]){
  const init=await page.evaluate(async({id,path})=>{
   const q=window.__DD_QA,T=window.__DD_THREE;
   const {VIEWER_TO_GAME_X:dx,VIEWER_TO_GAME_Z:dz}=await import('/src/simulation/viewer-parcels.js');
   const response=await fetch('/broad-street/park13-integration/'+path);
   if(!response.ok)throw Error('Fixture source unavailable');
   const r=(await response.json()).records.find(x=>x.id===id);
   if(!r)throw Error('Missing A01 fixture '+id);
   q.start(1);q.toggleFreeFlight(true);q.toggleDragon(false);q.setMusicMuted(true);q.setSfxMuted(true);q.repairAllBuildings();
   const xy=r.polys.flat(2),xs=xy.map(p=>p[0]+dx),zs=xy.map(p=>p[1]+dz);
   const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
   const points=[];
   for(let i=2;i<=18;i++)for(let j=2;j<=18;j++){
    const x=minX+(maxX-minX)*i/20,z=minZ+(maxZ-minZ)*j/20;
    // Inset samples: verify owner around the intended contact, not just on a shared edge.
    if([[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].every(([ox,oz])=>q.park13TargetAt(x+ox,z+oz)?.id===id))points.push({x,z});
   }
   if(points.length<2)throw Error('No two interior samples '+id);
   const axis=maxX-minX>maxZ-minZ?'x':'z';
   points.sort((a,b)=>a[axis]-b[axis]);
   const pair=[points[0],points.at(-1)];
   if(Math.hypot(pair[0].x-pair[1].x,pair[0].z-pair[1].z)<4)throw Error('Insufficient separation '+id);
   const center={x:(minX+maxX)/2,z:(minZ+maxZ)/2};
   const span=Math.max(maxX-minX,maxZ-minZ,10);
   const cam=new T.PerspectiveCamera(48,960/540,.1,900);
   cam.position.set(center.x+span*.8,r.height+span*.7,center.z+span*1.2);
   cam.lookAt(center.x,r.height*.5,center.z);
   window.__DD_P03_CAM=cam;q.renderFrame(cam,0);
   return {id,pair,roof:q.park13TargetAt(pair[0].x,pair[0].z),stats:q.park13ExpansionStats(),health:q.neighborhoodHealth(),school:q.getSchoolDamage()};
  },fixture);
  const record={fixture,init,hits:[]};report.fixtures.push(record);
  assert.equal(init.roof.id,fixture.id);assert.equal(init.roof.damage,0);assert.equal(init.stats.damaged,0);
  async function capture(name){
   const png=await page.evaluate(()=>window.__DD_RENDERER.domElement.toDataURL('image/png').split(',')[1]);
   assert.ok(png.length>1000);await writeFile(out+'/'+fixture.id+'-'+name+'.png',Buffer.from(png,'base64'));
  }
  await capture('intact');
  for(const [i,size,budget] of [[0,1.35,.05],[1,3.6,.15]]){
   const hit=await page.evaluate(({point,size})=>{
    const q=window.__DD_QA;q.clearMeteors();
    const before=q.park13TargetAt(point.x,point.z);
    const result=q.spawnTestMeteorAt(point.x,.7,point.z,size,'iron');
    if(!result.ok)throw Error(result.error);
    let after=before,steps=0;
    while(steps<12&&after?.damage===before.damage){q.advanceSimulation(15);steps++;after=q.park13TargetAt(point.x,point.z);}
    q.renderFrame(window.__DD_P03_CAM,0);
    return {before,after,steps,stats:q.park13ExpansionStats(),health:q.neighborhoodHealth(),school:q.getSchoolDamage()};
   },{point:init.pair[i],size});
   record.hits.push(hit);
   assert.equal(hit.before.id,fixture.id);assert.equal(hit.after?.id,fixture.id);
   assert.ok(Math.abs(hit.after.damage-hit.before.damage-budget)<.002,'Unexpected expansion impact budget');
   assert.equal(hit.stats.damaged,1,'Unexpected additional damaged expansion parcel');
   assert.equal(hit.health,init.health,'Campaign health changed');assert.equal(hit.school,init.school,'School damage changed');
   assert.ok(hit.stats.fragments.active>0);assert.ok(hit.stats.fragments.active<=hit.stats.fragments.capacity);
   await capture('impact-'+(i+1));
  }
  record.repaired=await page.evaluate(({x,z})=>{
   const q=window.__DD_QA;q.spawnTestMeteorAt(x,.7,z,4,'iron');q.spawnMeteorBarrage(4,x,z);q.repairAllBuildings();
   q.renderFrame(window.__DD_P03_CAM,0);
   return {roof:q.park13TargetAt(x,z),stats:q.park13ExpansionStats(),meteors:q.meteorsList().length};
  },init.pair[0]);
  assert.equal(record.repaired.roof.damage,0);assert.equal(record.repaired.roof.y,init.roof.y);
  assert.equal(record.repaired.stats.damaged,0);assert.equal(record.repaired.stats.breached,0);assert.equal(record.repaired.stats.fragments.active,0);assert.equal(record.repaired.meteors,0);
  await capture('repaired');
  await page.waitForTimeout(900);
  record.afterDelay=await page.evaluate(()=>{const q=window.__DD_QA;q.advanceSimulation(10);return {damaged:q.park13ExpansionStats().damaged,fragments:q.park13ExpansionStats().fragments.active,meteors:q.meteorsList().length};});
  assert.deepEqual(record.afterDelay,{damaged:0,fragments:0,meteors:0});
 }
 assert.equal(report.errors.length,0);report.passed=true;
}catch(e){report.fatal=String(e);console.error(e);}
finally{if(browser)await browser.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));}
if(!report.passed)process.exitCode=1;
