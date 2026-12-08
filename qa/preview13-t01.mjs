// T01 exact-source production browser fixture. Actual swept facade contact
// plus fixed-step meteor spawns. No damage injection or fabricated supports.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const out='preview13-t01-output';await mkdir(out,{recursive:true});
const source=process.env.QA_SOURCE_SHA||process.env.GITHUB_SHA;assert.match(source??'',/^[a-f0-9]{40}$/);
const report={source,scope:'T01 real production owner-local shell hit, staged visual-only rooms and rubble; assisted runtime, SwiftShader',fixtures:[],errors:[],passed:false};
let browser;
try{
 browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
 page.on('pageerror',e=>report.errors.push(String(e)));
 await page.addInitScript(()=>{let s=20261201;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);});
 await page.goto('http://127.0.0.1:8765/?qa=1&motion=1&t01=1'+(process.env.C01_COMBINED==='1'?'&c01=1&visualWorld=1':''),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady&&window.__DD_QA.park13ExpansionStats()?.buildings===165,undefined,{timeout:180000});
 const setup=await page.evaluate(async()=>{
  const q=window.__DD_QA,{T01_IDS,T01_BAYS}=await import('/src/rendering/t01-destruction-kit.js'),{VIEWER_TO_GAME_X:dx,VIEWER_TO_GAME_Z:dz}=await import('/src/simulation/viewer-parcels.js');
  q.start(1);q.toggleFreeFlight(true);q.toggleDragon(false);q.setMusicMuted(true);q.setSfxMuted(true);q.repairAllBuildings();
  const rows=(await Promise.all(['park13-GIS-precise-20261127.json','park13-southern-20261127.json'].map(async n=>(await (await fetch('/broad-street/park13-integration/'+n)).json()).records))).flat();
  window.__T01_IDS=rows.map(r=>r.id);
  window.__T01_FIXTURES=T01_IDS.map(id=>{const r=rows.find(r=>r.id===id),{type,bay}=T01_BAYS[id],[a,b,c,d]=bay,polys=r.polys.map(p=>p.map(ring=>ring.map(([x,z])=>[x+dx,z+dz]))),pts=polys.flat(2),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs),points=[];
   // Search the entire source footprint, prioritizing contacts near the bay.
   for(let i=1;i<18;i++)for(let j=1;j<18;j++){const x=minX+(maxX-minX)*i/18,z=minZ+(maxZ-minZ)*j/18;if(q.park13TargetAt(x,z)?.id===id)points.push({x,z});}
   const x=(a+b)/2+dx,z=(c+d)/2+dz;points.sort((p,q)=>Math.hypot(p.x-x,p.z-z)-Math.hypot(q.x-x,q.z-z));
   return {id,type,polys,points,x,z,bay:[a+dx,b+dx,c+dz,d+dz],height:r.height,span:Math.max(b-a,d-c,10)};
  });
  return {ids:T01_IDS,types:T01_IDS.map(id=>T01_BAYS[id].type),health:q.neighborhoodHealth(),school:q.getSchoolDamage(),stats:q.t01PresentationStats()};
 });
 assert.equal(setup.ids.length,24);assert.equal(setup.stats.eligible,24);assert.equal(setup.stats.active,0);report.setup=setup;
 const reps=new Set([setup.ids[0],setup.ids[10],setup.ids[12],setup.ids[21],setup.ids[23]]);
 const art=new Set(['park13-1000688','park13-1000916','park13-1002344']);
 async function capture(id,name,side=null){
  const image=await page.evaluate(({id,side})=>{
   const q=window.__DD_QA,T=window.__DD_THREE,f=window.__T01_FIXTURES.find(p=>p.id===id),cam=new T.PerspectiveCamera(48,960/540,.1,900),span=f.span;
   if(side){const vx=side.start.x-side.end.x,vz=side.start.z-side.end.z,n=Math.hypot(vx,vz)||1;cam.position.set(side.hit.point.x+vx/n*(span+8)+vz/n*span*.45,Math.max(5,f.height*.95),side.hit.point.z+vz/n*(span+8)-vx/n*span*.45);cam.lookAt(f.x,f.height*.3,f.z);}
   else{cam.position.set(f.x+span*.8,f.height+span*.65,f.z+span*1.25);cam.lookAt(f.x,f.height*.25,f.z);}
   q.renderFrame(cam,0);const r=window.__DD_RENDERER;let times=[];for(let i=0;i<5;i++){let a=performance.now();q.renderFrame(cam,0);times.push(performance.now()-a);}return {png:r.domElement.toDataURL('image/png').split(',')[1],render:{calls:r.info.render.calls,triangles:r.info.render.triangles,geometries:r.info.memory.geometries,cpuFrameMs:times}};
  },{id,side});
  assert.ok(image.png.length>1000);await writeFile(out+'/'+id+'-'+name+'.png',Buffer.from(image.png,'base64'));return image.render;
 }
 const compact=s=>({...s,rubble:{...s.rubble,signature:undefined}});
 for(const id of setup.ids){
  const rec={id,type:setup.types[setup.ids.indexOf(id)],hits:[]};report.fixtures.push(rec);
  if(reps.has(id))rec.intact=await capture(id,'intact');
  const side=await page.evaluate(id=>{
   const q=window.__DD_QA,f=window.__T01_FIXTURES.find(v=>v.id===id),y=Math.min(f.height*.6,7),edges=[];
   for(const [ring] of f.polys)for(let i=1;i<ring.length;i++){const [a,b]=ring[i-1],[c,d]=ring[i],len=Math.hypot(c-a,d-b);if(len<1)continue;edges.push({x:(a+c)/2,z:(b+d)/2,dx:c-a,dz:d-b,len});}
   edges.sort((a,b)=>Math.hypot(a.x-f.x,a.z-f.z)-Math.hypot(b.x-f.x,b.z-f.z));
   for(const e of edges)for(const sign of [-1,1]){const nx=sign*e.dz/e.len,nz=sign*-e.dx/e.len,start={x:e.x+nx*1.5,y:y+.2,z:e.z+nz*1.5},end={x:e.x-nx*.9,y:y-.2,z:e.z-nz*.9};const hit=q.park13ProbeContact(start,end);if(hit?.id===id&&hit.point.y<f.height-.5){const applied=q.park13TraceImpact(start,end,1.35);return {start,end,hit,applied,state:q.park13OwnerState(id),interior:q.park13InteriorState(id)};}}
   return null;
  },id);
  assert.ok(side,'no eligible facade '+id);assert.equal(side.applied.result?.id,id);assert.ok(Math.abs(side.state.damage-.05)<.002,id+' budget');assert.equal(side.state.proxy,'breach-triangles');assert.ok(side.interior?.visible&&!side.interior.error,id+' interior visible');rec.side={start:side.start,end:side.end,hit:side.hit};rec.partial=compact(side.state);rec.initialInterior=side.interior;
  if(art.has(id))assert.ok(side.state.rubble.count>0,id+' partial persistent debris');
  if(rec.type==='campus')assert.ok(side.state.damage===.05||Math.abs(side.state.damage-.05)<.002);
  if(reps.has(id)){rec.partialRender=await capture(id,'partial');rec.partialFacing=await capture(id,'partial-facing',rec.side);}
  for(let strike=0;strike<8;strike++){
   const hit=await page.evaluate(id=>{
    const q=window.__DD_QA,f=window.__T01_FIXTURES.find(v=>v.id===id),before=q.park13OwnerState(id);if(before.damage>=1)return null;
    // Actual roof/shell contact. Sample enough of the owner to avoid a through-hole.
    let chosen=null;
    for(const p of f.points){const probe=q.park13ProbeContact({x:p.x,y:80,z:p.z},{x:p.x,y:.7,z:p.z});if(probe?.id===id&&(!chosen||probe.point.y>chosen.y))chosen={...p,y:probe.point.y};}
    if(!chosen)throw Error('No remaining contact '+id+' damage '+before.damage);
    q.clearMeteors();const s=q.spawnTestMeteorAt(chosen.x,.7,chosen.z,3.6,'iron');if(!s.ok)throw Error(s.error);
    let after=before,steps=0;while(steps++<12&&after.damage===before.damage){q.advanceSimulation(15);after=q.park13OwnerState(id);}
    return {before,after,interior:q.park13InteriorState(id),others:window.__T01_IDS.filter(x=>x!==id&&q.park13OwnerState(x).damage>0),health:q.neighborhoodHealth(),school:q.getSchoolDamage(),steps};
   },id);
   if(!hit)break;rec.hits.push({before:compact(hit.before),after:compact(hit.after),interior:hit.interior,steps:hit.steps});
   assert.ok(Math.abs(hit.after.damage-Math.min(1,hit.before.damage+.15))<.002,id+' progression');assert.equal(hit.after.id,id);assert.equal(hit.after.collisionId,id);assert.ok(hit.after.ownerStable);assert.equal(hit.after.damage,hit.after.collisionDamage);assert.equal(hit.health,setup.health);assert.equal(hit.school,setup.school);
   assert.deepEqual([...hit.others].sort(),setup.ids.slice(0,report.fixtures.length-1).sort(),id+' isolation');
   if(hit.interior.visible){assert.ok(hit.interior.presentation.bounds.max[1]<=hit.interior.presentation.ceiling+1e-6);assert.ok(hit.interior.visibleFloors<=side.interior.visibleFloors);}
   if(art.has(id)){const prior=JSON.parse(hit.before.rubble.signature),next=JSON.parse(hit.after.rubble.signature);assert.ok(next.length>=prior.length&&JSON.stringify(next.slice(0,prior.length))===JSON.stringify(prior),id+' persistent debris prefix');if(Math.abs(hit.after.damage-.20)<.002||Math.abs(hit.after.damage-.80)<.002)await capture(id,'damage-'+Math.round(hit.after.damage*100)+'-facing',rec.side);}
   if(reps.has(id)&&Math.abs(hit.after.damage-.50)<.002){rec.severe=await capture(id,'damage-50');rec.severeFacing=await capture(id,'damage-50-facing',rec.side);}
   if(reps.has(id)&&Math.abs(hit.after.damage-.95)<.002)rec.nearTerminal=await capture(id,'damage-95-facing',rec.side);
   if(hit.after.damage===1){rec.terminal=compact(hit.after);rec.terminalInterior=hit.interior;if(reps.has(id)){rec.terminalRender=await capture(id,'terminal');rec.terminalFacing=await capture(id,'terminal-facing',rec.side);}break;}
  }
  assert.equal(rec.terminal?.damage,1,id+' terminal');assert.equal(rec.terminal.proxy,'terminal-disabled');assert.ok(rec.terminal.rubble.count>=(rec.type==='campus'?200:24),id+' rubble');assert.ok(rec.terminal.rubble.kinds.length>=2);assert.equal(rec.terminalInterior.visible,false);
  // First three and next three owners are adjacent rowhouse sets. Capture all
  // after each cluster is terminal while unrelated owners remain intact.
  if([3,6,15,18,21].includes(report.fixtures.length)){const center=setup.ids[report.fixtures.length-2];rec.cluster=await capture(center,'three-adjacent-terminal');}
 }
 const persisted=await page.evaluate(ids=>{
  const q=window.__DD_QA;q.clearMeteors();const before=ids.map(id=>q.park13OwnerState(id));for(let i=0;i<4;i++)q.advanceSimulation(120);
  return {before,after:ids.map(id=>q.park13OwnerState(id)),stats:q.park13ExpansionStats(),interiors:q.t01PresentationStats(),school:q.getSchoolDamage(),health:q.neighborhoodHealth()};
 },setup.ids);
 assert.equal(persisted.stats.rubble.owners,24);assert.ok(persisted.stats.rubble.pieces<=persisted.stats.rubble.capacity&&persisted.stats.rubble.drawObjects<=3);assert.equal(persisted.stats.rubble.collisionBodies,0);assert.equal(persisted.interiors.active,0);
 for(let i=0;i<24;i++){assert.equal(persisted.before[i].rubble.signature,persisted.after[i].rubble.signature);assert.equal(persisted.after[i].fragments,0);}
 report.persistence={stats:persisted.stats,interiors:persisted.interiors,owners:persisted.after.map(compact)};
 const repair=await page.evaluate(ids=>{const q=window.__DD_QA,a=q.park13OwnerState(ids[13]),ok=q.park13RepairOwner(ids[12]),b=q.park13OwnerState(ids[13]),first=q.park13OwnerState(ids[12]);return {ok,a,b,first,room:q.park13InteriorState(ids[12])};},setup.ids);
 assert.ok(repair.ok);assert.deepEqual(repair.a,repair.b);assert.equal(repair.first.damage,0);assert.equal(repair.first.rubble.count,0);assert.equal(repair.room.visible,false);report.repair={first:compact(repair.first),neighbor:compact(repair.b)};
 const rehit=await page.evaluate(s=>{const q=window.__DD_QA,r=q.park13TraceImpact(s.start,s.end,1.35);return {hit:r.result,state:q.park13OwnerState(s.hit.id),room:q.park13InteriorState(s.hit.id)};},report.fixtures[12].side);
 assert.equal(rehit.hit?.id,setup.ids[12]);assert.ok(rehit.state.damage>0&&rehit.room.visible);report.rehit=compact(rehit.state);
 const reset=await page.evaluate(ids=>{const q=window.__DD_QA;q.repairAllBuildings();const repaired=ids.map(id=>q.park13OwnerState(id));q.start(1);return {repaired,stats:q.park13ExpansionStats(),interiors:q.t01PresentationStats(),school:q.getSchoolDamage(),health:q.neighborhoodHealth()};},setup.ids);
 assert.ok(reset.repaired.every(s=>s.damage===0&&s.rubble.count===0&&s.proxy==='intact-prism'));assert.equal(reset.stats.rubble.pieces,0);assert.equal(reset.stats.fragments.active,0);assert.equal(reset.interiors.active,0);report.reset={stats:reset.stats,interiors:reset.interiors,school:reset.school,health:reset.health};
 for(const id of art)await capture(id,'repair-facing',report.fixtures.find(f=>f.id===id).side);
 // Baseline rollback behavior remains available on same exact branch. No
 // experimental kit in ordinary Park13 mode; comparable initial scene.
 await page.close();const legacy=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
 legacy.on('pageerror',e=>report.errors.push(String(e)));
 await legacy.addInitScript(()=>{let s=20261201;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);});
 await legacy.goto('http://127.0.0.1:8765/?qa=1&motion=1&park13=1&park13Interiors=1&t01=0',{waitUntil:'domcontentloaded'});
 await legacy.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady&&window.__DD_QA.park13ExpansionStats()?.buildings===165,undefined,{timeout:180000});
 report.rollback=await legacy.evaluate(()=>{const q=window.__DD_QA;return {newKit:q.t01PresentationStats(),rubble:q.park13ExpansionStats().rubble,legacy:q.park13InteriorState('park13-1012856')};});
 assert.equal(report.rollback.newKit,null);assert.equal(report.rollback.rubble.capacity,72);assert.ok(report.rollback.legacy.enabled);
 assert.deepEqual(report.errors,[]);report.passed=true;console.log('T01_RUNTIME '+JSON.stringify({owners:report.fixtures.length,types:[...new Set(report.fixtures.map(f=>f.type))],rubble:report.persistence.stats.rubble,interiors:report.persistence.interiors,errors:report.errors}));
}catch(e){report.fatal=String(e);console.error(e);}
finally{if(browser)await browser.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));}
if(!report.passed)process.exitCode=1;
