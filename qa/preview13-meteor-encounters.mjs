// Runs the ordinary campaign entry point in real Chromium/WebGL. The QA clock
// advances production fixed steps between browser inputs and rendered captures.
import assert from 'node:assert/strict';
import {awaitDefeatResults} from './defeat-aftermath-acceptance.mjs';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createMeteorEncounter,encounterFragmentPlan} from '../src/simulation/meteor-encounters.js';

const playwright=process.env.PLAYWRIGHT_MODULE;
const {chromium}=await import(playwright?pathToFileURL(resolve(playwright)).href:'playwright');
const candidate=process.argv[2]||'http://127.0.0.1:3000/';
const baseline=process.argv[3];
const out=resolve(process.env.M01_EVIDENCE||'meteor-encounter-output');
const selected=process.env.M01_CASE?.toLowerCase();
await mkdir(out,{recursive:true});
const report={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
 testedAt:new Date().toISOString(),browser:null,renderer:null,selected:selected??null,checks:[],errors:[]};
const browser=await chromium.launch({headless:true,
 ...(process.env.DD_QA_CHROMIUM?{executablePath:process.env.DD_QA_CHROMIUM}:{channel:'chrome'}),
 args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
report.browser=browser.version();
const round=value=>Math.round(value*100)/100;

async function start(base,wave=1,difficulty='normal',realtime=false){
 const viewport=realtime?{width:640,height:400}:{width:960,height:600};
 const page=await browser.newPage({viewport,serviceWorkers:'block'});
 page.on('pageerror',error=>report.errors.push(String(error)));
 page.on('console',message=>{if(/shader error|shader compilation|GL_INVALID_OPERATION|WebGL context lost/i.test(message.text()))report.errors.push(message.text());});
 await page.addInitScript(()=>{
  let state=751303;
  Math.random=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296;
 });
 const url=new URL(base);
 if(!url.searchParams.has('c02'))url.searchParams.set('c01','1');
 for(const [key,value] of Object.entries({qa:'1',benchmark:'1',campaignFixture:'reference',wave:String(wave)}))url.searchParams.set(key,value);
 url.searchParams.set(realtime?'fps':'motion',realtime?'30':'1');
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_QA?.snap().renderVisibility.actualSchoolOverlayReady&&window.__DD_COMBINED_READY!==false,undefined,{timeout:90000});
 await page.selectOption('#difficulty',difficulty);
 if(realtime)await page.selectOption('#graphics','mobile');
 else await page.evaluate(()=>{
  // Startup asset callbacks can draw random numbers in a different order across browsers.
  let state=751303;
  Math.random=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296;
 });
 await page.click('#start');
 assert.equal(await page.evaluate(()=>Boolean(window.__DD_START_ERROR)),false);
 return page;
}

const step=(page,frames=30)=>page.evaluate(frames=>{
 const q=window.__DD_QA;q.advanceSimulation(frames);
 const snapshot=q.snap();
 if(!('meteorEncounter' in snapshot)){
  const live=q.meteorsList();
  snapshot.meteors.forEach((meteor,index)=>{meteor.grounded=live[index].grounded;});
 }
 return snapshot;
},frames);

async function capture(page,name,realtime=false){
 if(!realtime)await page.evaluate(()=>window.__DD_QA.renderFrame(null,0));
 await page.screenshot({path:resolve(out,name+'.png'),timeout:60000});
}

async function fireAt(page,stage,id=null){
 await page.evaluate(()=>window.__DD_QA.renderFrame(null,0));
 const p=await page.evaluate(async ({stage,id})=>{
  const {leadDefenseTarget}=await import('/src/simulation/defense-zone.js');
  const q=window.__DD_QA,s=q.snap(),camera=window.__DD_CAMERA,T=window.__DD_THREE;
  const meteor=s.meteors.filter(m=>m.stage===stage&&(id===null||m.id===id)).sort((a,b)=>Math.abs(a.x)-Math.abs(b.x))[0];
  if(!meteor)return null;
  const muzzle=new T.Vector3(...q.combatEvidence().muzzle),target=new T.Vector3();
  if(!leadDefenseTarget(meteor,muzzle,camera.position,target,64,125/64))return null;
  target.project(camera);
  return {id:meteor.id,hp:meteor.hp,x:(target.x+1)*innerWidth/2,y:(1-target.y)*innerHeight/2};
 },{stage,id});
 assert.ok(p&&p.x>0&&p.x<960&&p.y>0&&p.y<600,`${stage} aim should be inside the gameplay viewport: ${JSON.stringify(p)}`);
 await page.mouse.move(p.x,p.y);
 await page.keyboard.press('Space');
 let state;
 for(let attempt=0;attempt<20;attempt++){
  state=await step(page,4);
  const original=state.meteors.find(meteor=>meteor.id===p.id);
  if(!original||original.hp<p.hp)return state;
 }
 return state;
}

function sizes(meteors){return meteors.map(m=>({stage:m.stage,barrage:m.barrage,size:round(m.size),speed:round(-m.vy),height:round(m.y)}));}

async function runWave(page,wave,{captureLive=false,seconds=90,continueAfterBlock=false}={}){
 const spawns=new Map();
 let snapshot,queuedUntil=0,drainedAt=null,firstClear=null,peak=0,shown=false;
 let previousPending=0,hadEscort=false,escortHoldingAfterBarrage=false,admittedParents=null;
 let steeringKey;
 const escortTransitions=[];
 let lastEscortKey='';
 try{
  if(continueAfterBlock)await page.evaluate(()=>window.__DD_QA.patrolDiagnostic('block'));
  for(let tick=0;tick<seconds*2;tick++){
   // Use ordinary flight to evade the late-wave hunter while letting the barrages land.
   if(wave===14&&tick%12===0){
    if(steeringKey)await page.keyboard.up(steeringKey);
    steeringKey=tick%24===0?'KeyD':'KeyA';
    await page.keyboard.down(steeringKey);
   }
   snapshot=await step(page);
   if(snapshot.wave!==wave)break;
   const {elapsed,campaign,meteors,encounterGates,chapterTransition}=snapshot;
   if(encounterGates?.escort&&tick%6===0){
    await page.evaluate(()=>{
     const qa=window.__DD_QA;
     // A departing transport retires according to the production player view.
     // Give that view a real frame while this fixture advances simulation by hand.
     if(qa.evacuationStats?.().departure.active)qa.renderFrame(null,0);
    });
   }
   if(encounterGates?.escort&&tick%6===0){
    const escort=await page.evaluate(()=>window.__DD_QA.evacuationStats());
    const key=[escort.aircraftId,escort.phase,escort.departure.active,escort.retirementReason].join(':');
    if(key!==lastEscortKey){escortTransitions.push({elapsed,...escort});lastEscortKey=key;}
   }
   admittedParents=snapshot.meteorEncounter?.admittedParents??admittedParents;
   assert.ok(Number.isFinite(elapsed));
   if(campaign.remaining>0)queuedUntil=elapsed;
   if(drainedAt===null&&previousPending>0&&campaign.remaining===0)drainedAt=elapsed;
   previousPending=campaign.remaining;
   peak=Math.max(peak,meteors.filter(m=>!m.grounded).length);
   for(const m of meteors)if(m.stage&&m.id&&!spawns.has(m.id))spawns.set(m.id,m);
   hadEscort||=encounterGates?.escort===true;
   escortHoldingAfterBarrage||=encounterGates?.escort===true&&campaign.remaining===0&&campaign.between===0&&!meteors.some(m=>m.stage==='parent');
   if(captureLive&&!shown&&elapsed>=8.5){
    shown=true;
    await capture(page,`wave-${wave}-barrage`);
   }
   if(campaign.between>0&&firstClear===null){
    firstClear={time:round(elapsed),hp:snapshot.hp,live:meteors.filter(m=>!m.grounded).length,
     impacts:snapshot.meteorEncounter?.impacts??null};
    if(firstClear.impacts){assert.equal(firstClear.live,0);assert.equal(campaign.remaining,0);}
   }
   if(!snapshot.active||chapterTransition.active)break;
  }
 }finally{
  if(steeringKey)await page.keyboard.up(steeringKey);
  if(continueAfterBlock)await page.evaluate(()=>window.__DD_QA.patrolDiagnostic(null));
 }
 return {wave,peak,queuedUntil:round(queuedUntil),drainedAt:drainedAt===null?null:round(drainedAt),
  cleanup:firstClear&&drainedAt!==null?round(firstClear.time-drainedAt):null,firstClear,
  spawns:sizes([...spawns.values()]),admittedParents,hadEscort,escortHoldingAfterBarrage,escortTransitions,final:{wave:snapshot.wave,
   time:round(snapshot.elapsed),active:snapshot.active,hp:snapshot.hp,lives:snapshot.dragon.lives,
   settlement:snapshot.chapterTransition.active,gates:snapshot.encounterGates}};
}

async function check(name,test){
 if(selected&&!name.toLowerCase().includes(selected))return;
 try{const result=await test();report.checks.push({name,pass:true,result});console.log('PASS '+name);}
 catch(error){report.checks.push({name,pass:false,error:error.stack||String(error)});console.error('FAIL '+name,error);}
 await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));
}

try{
 await check('Difficulty pacing and finite fragmentation contracts',async()=>{
  const counts=[1,8,14].map(wave=>createMeteorEncounter(wave,'normal',{opening:false}).barrages.map(entry=>entry.parents));
  assert.deepEqual(counts,[[3,3],[3,3,3],[3,3,3,3]]);
  assert.equal(createMeteorEncounter(1,'easy',{opening:false}).entries.length,4);
  assert.equal(createMeteorEncounter(2,'easy',{opening:false}).entries.length,6);
  assert.equal(createMeteorEncounter(14,'hard').barrages.length,5);
  assert.equal(createMeteorEncounter(15,'normal'),null);
  const shard=encounterFragmentPlan({encounterStage:'parent',vel:{y:-13}});
  const fireball=encounterFragmentPlan({encounterStage:'shard',vel:{y:-shard.speed}});
  assert.ok(shard.spread.length===2&&fireball.spread.length===1&&fireball.speed>shard.speed&&fireball.size<shard.size);
  assert.equal(encounterFragmentPlan({encounterStage:'fireball'}),null);
  return counts;
 });
 await check('Arrival warning and player-driven core, shard and fireball interception',async()=>{
  const page=await start(candidate);
  try{
   report.renderer=await page.evaluate(()=>{
    const gl=window.__DD_RENDERER.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
   });
   report.build=await page.evaluate(()=>window.__DD_BUILD_INFO);
   const warned=await step(page,61);
   assert.equal(warned.meteors.length,0);
   assert.equal(warned.campaign.between,0);
   assert.match(await page.locator('#meteor-barrage-alert').innerText(),/3 GIANT METEORS.*BARRAGE 1\/2\s+ARRIVAL IN 2s/s);
   await capture(page,'wave-01-warning');
   const entry=await step(page,120);
   assert.equal(entry.meteors.filter(m=>m.stage==='parent'&&m.y>90).length,1);
   await step(page,120);const ready=await step(page,101);
   const core=ready.meteors.filter(m=>m.stage==='parent').sort((a,b)=>Math.abs(a.x)-Math.abs(b.x))[0];
   assert.ok(core&&core.y>200,'World-ceiling parent must remain in the upper sky at the original entry time');
   // Only initial player positioning is assisted: all meteor movement and attacks remain production-driven.
   const positioned=await page.evaluate(({x,y})=>window.__DD_QA.move(x-18,y-30),core);
   assert.equal(positioned.ok,true);
   await capture(page,'wave-01-core');
   const hit=await fireAt(page,'parent',core.id);
   assert.equal(hit.meteors.find(m=>m.id===core.id)?.hp,2.5);
   const split=await fireAt(page,'parent',core.id),shards=split.meteors.filter(m=>m.stage==='shard');
   assert.equal(shards.length,2);
   assert.ok(shards.every(shard=>shard.size<core.size&&shard.vy<core.vy));
   await capture(page,'wave-01-shards');
   const third=await fireAt(page,'shard'),fireball=third.meteors.find(m=>m.stage==='fireball');
   assert.ok(fireball&&fireball.size<shards[0].size&&fireball.vy<shards[0].vy,'Expected a faster live fireball from one shard');
   await capture(page,'wave-01-fireball');
   const fourth=await fireAt(page,'fireball');
   assert.ok(!fourth.meteors.some(m=>m.id===fireball.id));
   assert.ok(fourth.score>third.score,'Expected real interception credit');
   assert.equal(fourth.campaign.between,0);
   assert.ok(fourth.meteors.some(m=>m.stage==='shard'),'The other live shard must still be in play');
   return {core:sizes([core]),shards:sizes(shards),fireball:sizes([fireball]),score:fourth.score};
  }finally{await page.close();}
 });
 for(const [wave,barrages] of [[1,2],[8,3],[14,4]]){
  await check(`Wave ${wave} resolves ${barrages} barrages through real impacts and progression`,async()=>{
   const page=await start(candidate,wave);
   try{
    const result=await runWave(page,wave,{captureLive:true,continueAfterBlock:true});
    assert.ok(result.firstClear&&result.cleanup<15&&result.peak<24,JSON.stringify({
     wave,cleanup:result.cleanup,peak:result.peak,drainedAt:result.drainedAt,final:result.final
    }));
    assert.equal(result.admittedParents,3*barrages);
    assert.deepEqual([...new Set(result.spawns.filter(m=>m.stage==='parent').map(m=>m.barrage))],Array.from({length:barrages},(_,i)=>i+1));
    assert.ok(result.firstClear.impacts.some(impact=>impact.crater&&impact.schoolDelta===0));
    assert.ok(result.firstClear.impacts.some(impact=>impact.owner==='building'&&impact.buildingDelta>0&&impact.schoolDelta===0));
    const schoolHits=result.firstClear.impacts.filter(impact=>impact.owner==='school');
    assert.ok(schoolHits.length&&schoolHits.every(impact=>impact.schoolDelta>=.0499&&impact.schoolDelta<=.1501));
    assert.ok(wave===14?result.final.settlement:result.final.wave===wave+1);
    return result;
   }finally{await page.close();}
  });
 }
 await check('Evacuation keeps its completion gate',async()=>{
  const page=await start(candidate,3);
  try{
   const result=await runWave(page,3,{seconds:300,continueAfterBlock:true});
   assert.ok(result.hadEscort&&result.escortHoldingAfterBarrage&&result.final.wave===4,JSON.stringify(result));
   return result;
  }finally{await page.close();}
 });
 await check('Unopposed defeat reaches Play Again and resets the real encounter',async()=>{
  const page=await start(candidate,1,'normal');
  try{
   let state,firstEnd=null;
   for(let tick=0;tick<100;tick++){
    state=await step(page,120);
    if(state.wave===2&&firstEnd===null)firstEnd=await page.evaluate(()=>window.__DD_QA.patrolEvidence()[0]);
    if(!state.active)break;
   }
   assert.equal(state.active,false);
   assert.equal(state.defeatAftermath.reason,'block');
   assert.ok(firstEnd&&firstEnd.end>=20&&firstEnd.end<=45,'First undefended Normal wave should survive around 30%: '+JSON.stringify(firstEnd));
   assert.equal(await page.evaluate(()=>window.__DD_QA.stormState().patrol.health),0);
   assert.ok(state.hp>0&&state.dragon.lives>0);
   await awaitDefeatResults(page);
   assert.match(await page.locator('#panel h1').innerText(),/GAME OVER/);
   await capture(page,'defeat');
   await page.click('#again');
   const retry=await step(page,61);
   assert.equal(retry.wave,1);assert.equal(retry.hp,100);assert.equal(retry.dragon.lives,3);
   assert.equal(await page.evaluate(()=>window.__DD_QA.stormState().patrol.health),100);
   assert.equal(retry.meteorEncounter.pending,6);assert.equal(retry.meteorEncounter.announced,1);
   return {defeat:{wave:state.wave,hp:state.hp,lives:state.dragon.lives,time:round(state.elapsed)},retry:{wave:retry.wave,hp:retry.hp,lives:retry.dragon.lives,pending:retry.meteorEncounter.pending}};
  }finally{await page.close();}
 });
 await check('Finale still spawns its boss and holds the orbital victory gate',async()=>{
  const page=await start(candidate,15);
  try{
   const initial=await step(page,1);
   assert.ok(initial.encounterGates.bossSpawned&&initial.counts.bossMeteors>0);
   assert.equal(initial.meteorEncounter,null);
   for(let index=0;index<6;index++)await step(page,120);
   const later=await step(page,1);
   assert.equal(later.wave,15);assert.equal(later.campaign.between,0);
   assert.equal(later.encounterGates.satellitesCleared,false);
   return {bossCount:initial.counts.bossMeteors,finalTime:round(later.elapsed),gates:later.encounterGates};
  }finally{await page.close();}
 });
 if(baseline)for(const wave of [1,8,14]){
  await check(`Delivered C01 comparison on wave ${wave}`,async()=>{
   const page=await start(baseline,wave);
   try{
    const result=await runWave(page,wave);
    const updated=report.checks.find(check=>check.name.startsWith(`Wave ${wave} resolves`))?.result;
    assert.ok(updated&&updated.firstClear);
    if(result.firstClear)assert.ok(updated.cleanup<result.cleanup);
    else if(result.final.active)assert.ok(result.final.time>updated.firstClear.time);
    return {...result,outcome:result.firstClear?'cleared':result.final.active?'observation limit':'defeat'};
   }finally{await page.close();}
  });
 }
 await check('Normal animation loop draws the warning and responds to keyboard flight',async()=>{
  const page=await start(candidate,1,'normal',true);
  try{
   const wait={timeout:90000,polling:250};
   await page.waitForFunction(()=>!document.getElementById('meteor-barrage-alert').hidden,undefined,wait);
   const warning=await page.locator('#meteor-barrage-alert').innerText();
   assert.match(warning,/GIANT METEORS.*BARRAGE/);
   const before=await page.evaluate(()=>window.__DD_QA.snap());
   await page.keyboard.down('KeyW');
   try{await page.waitForFunction(y=>window.__DD_QA.snap().dragon.y>y+6,before.dragon.y,wait);}
   finally{await page.keyboard.up('KeyW');}
   const after=await page.evaluate(()=>window.__DD_QA.snap());
   assert.ok(after.frameTimes.frames>before.frameTimes.frames);
   await capture(page,'wave-01-realtime',true);
   return {warning,before:before.dragon,after:after.dragon,renderedFrames:after.frameTimes.frames-before.frameTimes.frames,
    elapsed:round(after.elapsed)};
  }finally{await page.close();}
 });
}finally{
 await browser.close();
 report.passed=!report.errors.length&&report.checks.length>0&&report.checks.every(check=>check.pass);
 await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));
 process.exitCode=report.passed?0:1;
}
