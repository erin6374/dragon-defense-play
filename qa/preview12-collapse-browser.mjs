// D07: real fixed-step meteor spawns, actual shell proxy and owner repair.
// No synthetic support roles; no direct damage state injection.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='preview12-collapse-output';await mkdir(out,{recursive:true});
const source=process.env.QA_SOURCE_SHA||process.env.GITHUB_SHA;
assert.match(source??'',/^[a-f0-9]{40}$/);
const report={source,scope:'SwiftShader, assisted fixed-step spawns plus production swept facade contact; visual rubble only',fixtures:[],errors:[],passed:false};
let browser;
const fixtures=[{id:'park13-1012856',path:'park13-GIS-precise-20261127.json'},{id:'park13-1003184',path:'park13-southern-20261127.json'}];
const compact=s=>({...s,rubble:{...s.rubble,signature:undefined}});
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
 page.on('pageerror',e=>report.errors.push(String(e)));
 await page.addInitScript(()=>{let s=20261201;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);});
 await page.goto('http://127.0.0.1:8765/?qa=1&motion=1&park13=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady&&window.__DD_QA.park13ExpansionStats()?.buildings===165,undefined,{timeout:180000});
 await page.addStyleTag({content:'#dd-sandbox-toolbar,#dd-inspector-card,#bottom,#hud,#dd-insp-card,#performance-lab-panel{visibility:hidden!important}'});
 const initial=await page.evaluate(async fixtures=>{
  const q=window.__DD_QA;
  q.start(1);q.toggleFreeFlight(true);q.toggleDragon(false);q.setMusicMuted(true);q.setSfxMuted(true);q.repairAllBuildings();
  const {VIEWER_TO_GAME_X:dx,VIEWER_TO_GAME_Z:dz}=await import('/src/simulation/viewer-parcels.js');
  const all=await Promise.all(fixtures.map(async f=>(await (await fetch('/broad-street/park13-integration/'+f.path)).json()).records));
  const ids=[...new Set(all.flat().map(r=>r.id))];
  window.__P05_IDS=ids;
  window.__P05_FIXTURES=fixtures.map((f,i)=>{
   const r=all[i].find(v=>v.id===f.id),polys=r.polys.map(p=>p.map(ring=>ring.map(([x,z])=>[x+dx,z+dz]))),pts=polys.flat(2),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
   const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs),points=[];
   for(let i=1;i<20;i++)for(let j=1;j<20;j++){
    const x=minX+(maxX-minX)*i/20,z=minZ+(maxZ-minZ)*j/20;
    if(q.park13TargetAt(x,z)?.id===f.id)points.push({x,z});
   }
   return {id:f.id,polys,points,x:(minX+maxX)/2,z:(minZ+maxZ)/2,span:Math.max(maxX-minX,maxZ-minZ,10),height:r.height};
  });
  return {health:q.neighborhoodHealth(),school:q.getSchoolDamage(),owners:ids.length};
 },fixtures);
 assert.equal(initial.owners,165);report.initial=initial;
 async function capture(f,name){
  const image=await page.evaluate(id=>{
   const q=window.__DD_QA,T=window.__DD_THREE,f=window.__P05_FIXTURES.find(p=>p.id===id),cam=new T.PerspectiveCamera(48,960/540,.1,900);
   const span=f.span;cam.position.set(f.x+span*.7,f.height+span*.65,f.z+span*1.1);cam.lookAt(f.x,f.height*.25,f.z);
   q.renderFrame(cam,0);const renderer=window.__DD_RENDERER;
   return {png:renderer.domElement.toDataURL('image/png').split(',')[1],render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries}};
  },f.id);
  assert.ok(image.png.length>1000);await writeFile(out+'/'+f.id+'-'+name+'.png',Buffer.from(image.png,'base64'));return image.render;
 }
 for(const f of fixtures){
  const rec={id:f.id,hits:[],intact:await capture(f,'intact')};report.fixtures.push(rec);
  const side=await page.evaluate(id=>{
   const q=window.__DD_QA,f=window.__P05_FIXTURES.find(p=>p.id===id),y=f.height*.6;
   for(const [ring] of f.polys)for(let i=1;i<ring.length;i++){
    const [a,b]=ring[i-1],[c,d]=ring[i],len=Math.hypot(c-a,d-b);if(len<1)continue;
    const x=(a+c)/2,z=(b+d)/2;
    for(const sign of [-1,1]){
     const nx=sign*(d-b)/len,nz=sign*(a-c)/len;
     const start={x:x+nx*1.5,y:y+.2,z:z+nz*1.5},end={x:x-nx*.8,y:y-.2,z:z-nz*.8};
     const hit=q.park13ProbeContact(start,end);
     if(hit?.id===id&&hit.point.y<f.height-.5){const applied=q.park13TraceImpact(start,end,1.35);return {hit,applied,state:q.park13OwnerState(id)};}
    }
   }
   return null;
  },f.id);
  assert.ok(side,'No eligible side facade contact');assert.equal(side.applied.result?.id,f.id);assert.ok(Math.abs(side.state.damage-.05)<.002);
  assert.equal(side.state.proxy,'breach-triangles');assert.equal(side.state.collisionId,f.id);assert.ok(side.state.ownerStable);
  rec.facade=compact(side.state);rec.breach=await capture(f,'facade');
  for(let strike=0;strike<8;strike++){
   const hit=await page.evaluate(id=>{
    const q=window.__DD_QA,f=window.__P05_FIXTURES.find(p=>p.id===id),before=q.park13OwnerState(id);
    if(before.damage>=1)return null;
    let chosen=null;
    for(const p of f.points){
     const probe=q.park13ProbeContact({x:p.x,y:28.7,z:p.z},{x:p.x,y:.7,z:p.z});
     if(probe?.id===id&&(!chosen||probe.point.y>chosen.y))chosen={...p,y:probe.point.y};
    }
    if(!chosen)throw Error('No remaining production contact '+id+' at '+before.damage);
    q.clearMeteors();const s=q.spawnTestMeteorAt(chosen.x,.7,chosen.z,3.6,'iron');if(!s.ok)throw Error(s.error);
    let after=before,steps=0;while(steps++<12&&after.damage===before.damage){q.advanceSimulation(15);after=q.park13OwnerState(id);}
    const others=window.__P05_IDS.filter(x=>x!==id&&q.park13OwnerState(x).damage>0);
    return {before,after,chosen,steps,others,health:q.neighborhoodHealth(),school:q.getSchoolDamage(),stats:q.park13ExpansionStats()};
   },f.id);
   if(!hit)break;
   rec.hits.push({...hit,before:compact(hit.before),after:compact(hit.after)});
   assert.ok(Math.abs(hit.after.damage-Math.min(1,hit.before.damage+.15))<.002,'Unexpected impact progression');
   assert.equal(hit.after.id,f.id);assert.equal(hit.after.collisionId,f.id);assert.equal(hit.after.damage,hit.after.collisionDamage);assert.ok(hit.after.ownerStable);
   assert.deepEqual(hit.others,fixtures.slice(0,report.fixtures.length-1).map(x=>x.id));assert.equal(hit.health,initial.health);assert.equal(hit.school,initial.school);
   if(hit.after.damage===1){rec.terminal=compact(hit.after);rec.terminalRender=await capture(f,'terminal');break;}
  }
  assert.equal(rec.terminal?.damage,1,'Did not reach terminal collapse');
  assert.equal(rec.terminal.proxy,'terminal-disabled');assert.ok(rec.terminal.rubble.count>0);assert.equal(rec.terminal.rubble.kinds.length,2);
 }
 const persistence=await page.evaluate(ids=>{
  const q=window.__DD_QA;q.clearMeteors();
  const before=ids.map(id=>q.park13OwnerState(id));for(let i=0;i<4;i++)q.advanceSimulation(120);
  const after=ids.map(id=>q.park13OwnerState(id)),stats=q.park13ExpansionStats();
  const contacts=window.__P05_FIXTURES.map(f=>{const p=f.points[0];return q.park13ProbeContact({x:p.x,y:100,z:p.z},{x:p.x,y:0,z:p.z});});
  return {before,after,stats,contacts};
 },fixtures.map(f=>f.id));
 assert.notEqual(persistence.before[0].rubble.signature,persistence.before[1].rubble.signature);
 for(let i=0;i<2;i++){assert.equal(persistence.after[i].rubble.signature,persistence.before[i].rubble.signature);assert.equal(persistence.after[i].fragments,0);assert.notEqual(persistence.contacts[i]?.id,fixtures[i].id);}
 assert.ok(persistence.stats.rubble.pieces<=72);assert.ok(persistence.stats.rubble.drawObjects<=2);assert.equal(persistence.stats.rubble.collisionBodies,0);
 report.persistence={...persistence,before:persistence.before.map(compact),after:persistence.after.map(compact)};
 const repair=await page.evaluate(ids=>{
  const q=window.__DD_QA,other=q.park13OwnerState(ids[1]);
  const ok=q.park13RepairOwner(ids[0]),first=q.park13OwnerState(ids[0]),second=q.park13OwnerState(ids[1]),f=window.__P05_FIXTURES[0],p=f.points[0];
  return {ok,first,second,other,contact:q.park13ProbeContact({x:p.x,y:100,z:p.z},{x:p.x,y:0,z:p.z}),stats:q.park13ExpansionStats()};
 },fixtures.map(f=>f.id));
 assert.ok(repair.ok);assert.equal(repair.first.damage,0);assert.equal(repair.first.proxy,'intact-prism');assert.equal(repair.first.rubble.count,0);assert.equal(repair.first.impacts,0);assert.equal(repair.first.fragments,0);assert.equal(repair.contact.id,fixtures[0].id);assert.ok(Math.abs(repair.contact.point.y-repair.first.height)<1e-8,'Restored roof contact height mismatch');assert.deepEqual(repair.second,repair.other);
 report.ownerRepair={...repair,first:compact(repair.first),second:compact(repair.second),other:compact(repair.other)};
 report.fixtures[0].repairedRender=await capture(fixtures[0],'owner-repaired');
 const reset=await page.evaluate(ids=>{
  const q=window.__DD_QA;q.repairAllBuildings();return {owners:ids.map(id=>q.park13OwnerState(id)),stats:q.park13ExpansionStats()};
 },fixtures.map(f=>f.id));
 for(const s of reset.owners){assert.equal(s.damage,0);assert.equal(s.proxy,'intact-prism');assert.equal(s.rubble.count,0);assert.equal(s.impacts,0);}
 assert.equal(reset.stats.rubble.pieces,0);assert.equal(reset.stats.fragments.active,0);assert.equal(reset.stats.damaged,0);
 report.reset=reset;report.fixtures[1].repairedRender=await capture(fixtures[1],'reset-repaired');
 assert.deepEqual(report.errors,[]);report.passed=true;
}catch(e){report.fatal=String(e);console.error(e);}
finally{if(browser)await browser.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));}
if(!report.passed)process.exitCode=1;
