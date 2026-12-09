// Read-only exact C01 reproduction. Assisted real test-meteor spawns, not direct damage.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const mode=process.argv[2]||'baseline',baseline=mode.startsWith('baseline'),source=process.argv[3],out=process.env.LEGACY_OUTPUT||'legacy-'+mode+'-output';await mkdir(out,{recursive:true});
const url=new URL(process.env.LEGACY_URL||'http://127.0.0.1:8765/');
const combined=url.searchParams.get('c02')==='1';
for(const key of ['qa','motion',baseline?'c01':'t01'])url.searchParams.set(key,'1');
const report={mode,source,fixtures:[],errors:[],passed:false};
let browser;
try{
 browser=await chromium.launch({
  ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{channel:'chrome'}),
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
 });
 const page=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
 page.on('pageerror',e=>report.errors.push(String(e)));
 await page.addInitScript(()=>{let s=20261202,n=0;window.legacyRng=()=>({seed:s,calls:n});Math.random=()=>{n++;return ((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);};});
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady,undefined,{timeout:180000});
 const ids=mode==='baseline-large'?['1050174','1007131','1542243']:['1000951','1007131','1542243','1050174','1005656','1547386'];
 const points=await page.evaluate(ids=>{
  const q=window.__DD_QA;q.start(1);q.toggleFreeFlight(true);q.toggleDragon(false);q.setMusicMuted(true);q.setSfxMuted(true);q.repairAllBuildings();
  const list=q.getCity().buildings;
  window.legacyState=id=>{const b=list.find(b=>b.id===id),e=window.__DD_NORTH_BROAD.findEntry(id);return {damage:b.damage,pressure:b.pressure,visible:e.model.visible,entryDamage:e.damage,full:!!b.fullCollapseReconciled,detached:b.structuralParts.filter(p=>p.state!=='attached').length,structural:b.structuralParts.length,attached:b.parts.filter(p=>p.state==='attached').length,strikes:e.impactMask?.strikes()??0,fireDamage:b.fireDamage??0};};
  window.legacyTrace={events:[],phase:'setup',tick:0,target:null};
  const trace=window.legacyTrace;
  for(const b of list){const desc=Object.getOwnPropertyDescriptor(b,'damage');if(!desc||!desc.configurable||!desc.writable||!('value' in desc))throw Error('nontraceable damage '+b.id);let value=desc.value;Object.defineProperty(b,'damage',{configurable:desc.configurable,enumerable:desc.enumerable,get(){return value;},set(next){const prev=value;value=next;if(next!==prev&&trace.events.length<5000){trace.events.push({phase:trace.phase,tick:trace.tick,target:trace.target,owner:b.id,prev,next,rng:window.legacyRng(),stack:new Error('damage write').stack});}}});}
  window.legacyEvidence=()=>({rng:window.legacyRng(),fires:q.getFiresCount(),snap:q.snap(),owners:list.filter(b=>b.damage>0||b.fireDamage>0).map(b=>({id:b.id,damage:b.damage,fireDamage:b.fireDamage,nextFireDamageAt:b.nextFireDamageAt}))});
  return ids.map(id=>{const b=list.find(v=>v.id===id);if(!b)return {id,error:'missing'};const candidates=[];for(let i=1;i<20;i++)for(let j=1;j<20;j++){const x=b.x-b.w/2+b.w*i/20,z=b.z-b.d/2+b.d*j/20,hit=q.park13ProbeContact({x,y:80,z},{x,y:.7,z});if(hit?.kind==='building'&&hit.id===id)candidates.push({x,z,score:Math.hypot(x-b.x,z-b.z)});}
  candidates.sort((a,b)=>a.score-b.score);return {id,name:b.name,h:b.h,w:b.w,d:b.d,...candidates[0],error:candidates.length?null:'no contact'};});
 },ids);
 if(combined)assert.ok(points.every(p=>!p.error),'C02 legacy contact missing '+JSON.stringify(points.filter(p=>p.error)));
 async function capture(f,name){const png=await page.evaluate(f=>{const q=window.__DD_QA,T=window.__DD_THREE,r=window.__DD_RENDERER,b=q.getCity().buildings.find(b=>b.id===f.id),cam=new T.PerspectiveCamera(48,960/540,.1,900),span=Math.max(b.w,b.d,8);cam.position.set(b.x+span*.55,b.h+span*.48,b.z+span*1.05+5);cam.lookAt(b.x,b.h*.35,b.z);q.renderFrame(cam,0);return r.domElement.toDataURL('image/png').split(',')[1];},f);await writeFile(out+'/'+f.id+'-'+name+'.png',Buffer.from(png,'base64'));}
 for(const f of points){if(f.error){report.fixtures.push(f);continue;}
 const before=await page.evaluate(id=>{const q=window.__DD_QA;q.repairAllBuildings();q.clearMeteors();return window.legacyState(id);},f.id);
 const result={...f,before,hits:[]};report.fixtures.push(result);await capture(f,'intact');
 const sizes=mode==='baseline-large'?[8]:mode==='baseline'?[1.35,3.6]:[1.35,8,3.6];
 for(const size of sizes){
 const hit=await page.evaluate(({f,size})=>{const q=window.__DD_QA,ls=window.legacyState,other=q.getCity().buildings.filter(b=>b.id!==f.id).map(b=>[b.id,b.damage]),before=ls(f.id);q.clearMeteors();
 const audit=window.legacyTrace;audit.target=f.id;audit.phase='impact-'+size;audit.tick=0;audit.events.length=0;const initial=window.legacyEvidence();
 const spawn=q.spawnTestMeteorAt(f.x,Math.max(.7,f.h*.55),f.z,size,'iron');if(!spawn.ok)throw Error(spawn.error);
 const trace=[];for(let i=0;i<60;i++){audit.tick=i+1;q.advanceSimulation(15);const s=ls(f.id);trace.push({t:(i+1)*.25,...s});}
 const final=window.legacyEvidence();const events=audit.events.slice();audit.phase='after-hit';
 return {size,before,trace,initial,final,events,after:ls(f.id),school:q.getSchoolDamage(),others:q.getCity().buildings.filter(b=>b.id!==f.id&&b.damage!==other.find(x=>x[0]===b.id)?.[1]).map(b=>({id:b.id,damage:b.damage}))};
 },{f,size});result.hits.push(hit);console.log('LEGACY_OWNER_TRACE '+JSON.stringify({id:f.id,size,initial:{rng:hit.initial.rng,fires:hit.initial.fires,owners:hit.initial.owners},final:{rng:hit.final.rng,fires:hit.final.fires,owners:hit.final.owners},cross:hit.events.filter(e=>e.owner!==f.id).slice(0,15),other:hit.others}));await capture(f,'hit-'+result.hits.length);
 if(mode==='candidate'){assert.ok(hit.after.damage>=hit.before.damage);assert.ok(hit.trace.every((s,i)=>!i||s.damage>=hit.trace[i-1].damage-1e-8));assert.equal(hit.school,0);assert.equal(hit.others.length,0);assert.ok(hit.after.detached<=Math.floor(hit.after.structural*hit.after.damage+1e-6),'proxy detached beyond committed gauge');assert.ok(Math.abs(hit.after.damage-Math.min(1,hit.before.damage+(size===1.35?.10:.50)))<.002,'legacy hit budget mismatch');if(result.hits.length===1||result.hits.length===2)assert.ok(hit.after.damage<1&&hit.after.visible,'premature collapse');}
 if(hit.after.damage>=.999)break;
 }
 const after=await page.evaluate(({id,x,z,h})=>{const q=window.__DD_QA,T=window.__DD_THREE;const before=window.legacyState(id),trace=[];q.clearMeteors();if(before.damage>=.999)q.spawnTestMeteorAt(x,Math.max(.7,h*.55),z,1.35,'iron');const cam=new T.PerspectiveCamera(48,960/540,.1,900);cam.position.set(x+8,h+12,z+25);cam.lookAt(x,h*.35,z);for(let i=0;i<32;i++){q.advanceSimulation(15);q.renderFrame(cam,0);trace.push(window.legacyState(id));}return {before,after:window.legacyState(id),visibleFrames:trace.filter(s=>s.visible).length,minDamage:Math.min(...trace.map(s=>s.damage)),maxAttached:Math.max(...trace.map(s=>s.attached))};},f);result.persistence=after;
 if(mode==='candidate'){assert.equal(after.after.damage,after.before.damage);assert.equal(after.after.visible,after.before.visible);assert.ok(after.after.damage>=.999&&!after.after.visible&&after.after.full,'terminal not reached');assert.equal(after.visibleFrames,0,'terminal model reappeared');assert.equal(after.minDamage,1);assert.ok(after.maxAttached<=1,'terminal proxy reassembled');}
 if(combined){
  const water=await page.evaluate(()=>window.__DD_QA.waterVisualAudit());
  result.terminalWater={particles:water.activeWaterParticles,billboards:water.renderedWaterBillboards,waterfalls:water.waterfalls.filter(w=>w.visible).length};
  assert.equal(water.enabled,false);
  assert.equal(water.waterBillboards,0);
  assert.deepEqual(result.terminalWater,{particles:0,billboards:0,waterfalls:0});
  console.log('C02 dry terminal collapse '+f.id+' '+JSON.stringify(result.terminalWater));
 }
 result.repair=await page.evaluate(id=>{window.__DD_QA.repairAllBuildings();return window.legacyState(id);},f.id);await capture(f,'repair');
 if(mode==='candidate'){assert.equal(result.repair.damage,0);assert.equal(result.repair.visible,true);}
 }
 console.log('LEGACY_REPORT '+JSON.stringify(report.fixtures.map(f=>({id:f.id,name:f.name,error:f.error,hits:f.hits?.map(h=>({size:h.size,before:h.before,after:h.after,peak:Math.max(...h.trace.map(s=>s.damage)),transitions:h.trace.filter((s,i)=>!i||s.visible!==h.trace[i-1].visible).map(s=>({t:s.t,damage:s.damage,visible:s.visible})),others:h.others})),persistence:f.persistence,repair:f.repair}))));
 assert.deepEqual(report.errors,[]);report.passed=true;
}catch(e){report.fatal=String(e);console.error(e);}
finally{if(browser)await browser.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));}
if(!report.passed)process.exitCode=1;
