import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const [address,source,output,waveFilter='1,2',modeFilter='unattended,stationary,partial,mobile']=process.argv.slice(2);
assert.match(source??'',/^[a-f0-9]{40}$/);
const waves=waveFilter.split(',').map(Number),modes=modeFilter.split(',');
const difficulties=(process.env.DD03_DIFFICULTIES??'normal').split(',');
assert.ok(waves.every(wave=>Number.isInteger(wave)&&wave>=1&&wave<=15));
assert.ok(modes.every(mode=>['unattended','stationary','partial','mobile'].includes(mode)));
assert.ok(difficulties.every(mode=>['easy','normal','hard'].includes(mode)));
const profile=process.env.DD03_FLIGHT??'assisted';
const draw=process.env.DD03_PATROL_RENDER==='1';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({
 ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{channel:'chrome'}),
 args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
const diagnostic=process.env.DD03_PATROL_DIAGNOSTIC==='ignore-school';
const sequence=process.env.DD03_PATROL_SEQUENCE==='chapter';
const guardian=process.env.DD03_GUARDIAN==='1';
const report={source,profile,campaign:guardian?'aerial-guardian':'classic',rendered:draw,renderer:'Chromium SwiftShader',diagnostic:diagnostic?'ignore-school in every arm':'ordinary defeat rules',assistance:{flight:profile,aim:'estimated lead through normal input; 0.35s acquisition, 0.4s shot cadence, seeded 6px aim error; partial 0.7s cadence/50% engagement duty cycle',position:'normal spawn',powerups:'earned only',onboarding:'skips instructions in each arm while retaining the production campaign schedule',finale:'unassisted survival and orbital engagement, not staged victory'},seed:20261213,sequence,arms:[]};
try{
 const page=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
 const url=new URL(address);
 for(const [name,value] of Object.entries({qa:1,motion:1,benchmark:1,flight:profile}))url.searchParams.set(name,value);
 const manifest=await (await page.request.get(new URL('PACKAGE-MANIFEST.json',url).href)).json();
 assert.equal(manifest.commit,source);
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_COMBINED_READY&&window.__DD_QA?.combatEvidence,null,{timeout:180000});
 for(const difficulty of difficulties)for(const wave of waves)for(const mode of modes){
  const result=await page.evaluate(async({wave,difficulty,mode,draw,diagnostic,sequence,guardian})=>{
   const q=window.__DD_QA,renderer=window.__DD_RENDERER,camera=window.__DD_CAMERA,T=window.__DD_THREE;
   const {leadDefenseTarget}=await import('./src/simulation/defense-zone.js');
   const {campaignBreathReach}=await import('./src/simulation/patrol-defense.js');
   // Simulation calibration uses the production camera and input. Full rendered
   // evidence is a separate benchmark and can also be enabled for this probe.
   if(!draw)renderer.render=()=>{};
   const field=document.getElementById('difficulty');
   field.value=difficulty;field.dispatchEvent(new Event('change'));
   const keys=new Set();
   function press(code,on){
    if(keys.has(code)===on)return;
    if(on)keys.add(code);else keys.delete(code);
    window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}));
   }
   const point=new T.Vector3(),muzzle=point.clone(),acquired=new Map();
   let aimSeed=20261213,lastShot=-Infinity,lateralCommands=0;
   const random=()=>((aimSeed=Math.imul(1664525,aimSeed)+1013904223|0)>>>0)/4294967296;
   function fire(m,now){
    const id=m.id??'satellite-'+m.x;
    if(now-lastShot<(mode==='partial'?.7:.4))return false;
    muzzle.fromArray(q.combatEvidence().muzzle);
    if(!leadDefenseTarget(m,muzzle,camera.position,point,64,campaignBreathReach(difficulty)/64))return false;
    point.project(camera);
    if(Math.max(Math.abs(point.x),Math.abs(point.y))>.98){acquired.delete(id);return false;}
    if(!acquired.has(id)){acquired.set(id,now);return false;}
    if(now-acquired.get(id)<.35)return false;
    const rect=renderer.domElement.getBoundingClientRect();
    window.dispatchEvent(new PointerEvent('pointermove',{
     clientX:rect.left+(point.x+1)*rect.width/2+(random()-.5)*12,clientY:rect.top+(1-point.y)*rect.height/2+(random()-.5)*12
    }));
    press('Space',true);press('Space',false);lastShot=now;
    return true;
   }
   window.__DD_BENCH_RESEED(20261213);
   const started=q.start(wave,{guardian,seed:20261213});if(started?.ok===false)throw Error(started.error);
   q.closeCinematic();
   q.patrolDiagnostic(diagnostic?'school':false);
   q.renderFrame(null,.05);
   const step=mode==='unattended'?60:12,limit=(sequence?600:wave===3?300:wave===15?180:180)*60/step;
   const boundaries=q.campaignBoundaries().map(chapter=>chapter.start);
   if(sequence&&(!boundaries.includes(wave)||wave===15))throw Error('Sequence must begin at a multi-wave chapter start');
   const endWave=sequence?boundaries.find(start=>start>wave)-1:wave;
   const targets=new Map(),samples=[];
   let travel=0,lastX=q.snap().dragon.x,peakX=0,minX=lastX,maxX=lastX,schoolMinimum=100,termination=null;
   for(let tick=0;tick<=limit;tick++){
    if(q.campaignLesson?.().current){
     for(const code of [...keys])press(code,false);
     press('Enter',true);press('Enter',false);
    }
    const state=q.snap(),storm=q.stormState(),{x,y}=state.dragon;
    for(const root of storm.roots)if(!targets.has(root.id))targets.set(root.id,{
     region:root.region,target:root.target,initial:root.position,speed:Math.hypot(...root.velocity),clock:storm.clock
    });
    travel+=Math.abs(x-lastX);lastX=x;peakX=Math.max(peakX,Math.abs(x));minX=Math.min(minX,x);maxX=Math.max(maxX,x);schoolMinimum=Math.min(schoolMinimum,state.hp);
    const threats=state.meteors.filter(m=>!m.grounded&&m.hp>0&&(state.wave===15?!m.powerup:m.stage&&m.stage!=='supply'));
    const satellites=wave===15?(window.__DD_ORBITAL_THEATER?.satellites??[]).map(s=>({destroyed:s.destroyed,position:s.root.position.toArray()})):[];
    const remainingSatellites=satellites.filter(s=>!s.destroyed);
    const victory=wave===15&&Boolean(document.getElementById('ending-block'));
    const finaleGate=wave===15?{satellites:satellites.length,remaining:remainingSatellites.length,cleared:state.encounterGates.satellitesCleared,boss:state.encounterGates.bossSpawned}:null;
    const chapterDone=state.wave===endWave&&state.chapterTransition.active;
    const done=victory||!state.active||chapterDone||state.wave>endWave||tick===limit;
    if(done||tick%(60/step)===0)samples.push({wave:state.wave,elapsed:state.elapsed,block:storm.patrol,school:state.hp,
     position:[x,y],intercepts:q.combatEvidence().intercepts,reason:state.defeatAftermath.reason,active:state.active,finaleGate,escort:state.encounterGates.escort,pending:state.meteorEncounter?.pending??null});
    if(done){termination=victory?'victory':!state.active?'defeat':chapterDone?'chapter-settlement':state.wave>endWave?'next-wave':'time-limit';break;}
    if(mode==='unattended'){q.advanceSimulation(step-3);q.renderFrame(null,.05);continue;}
    threats.sort((a,b)=>(b.patrolRegion?40:0)-(a.patrolRegion?40:0)+.22*(Math.abs(a.x-x)-Math.abs(b.x-x))+.08*(a.y-b.y));
    const regional=threats.find(m=>m.patrolRegion);
    const satellite=remainingSatellites.sort((a,b)=>Math.abs(a.position[0]-x)-Math.abs(b.position[0]-x))[0];
    const dx=(satellite?.position[0]??regional?.x??storm.forecast?.regions.find(r=>r.offset)?.offset??x)-x;
    const height=satellite?Math.min(345,Math.max(285,satellite.position[1]-18)):regional?Math.min(93,Math.max(42,regional.y-35)):65;
    const engaging=mode!=='partial'||Math.floor(state.elapsed/5)%2===0;
    const moving=engaging&&(mode==='mobile'||mode==='partial');
    const left=moving&&dx< -21,right=moving&&dx>21;
    if(left||right)lateralCommands++;
    press('KeyA',left);press('KeyD',right);
    press('KeyF',moving&&Math.abs(dx)>65);
    press('KeyW',y<height-2.5);press('KeyS',y>height+4);
    // Wave 15 is an unassisted survival/orbital-engagement probe, not a
    // substitute for the separately staged, collision-verified victory video.
    // Only ordinary inputs; no staged powerup, camera pan, or satellite damage.
    const orbitalTarget=satellite&&{x:satellite.position[0],y:satellite.position[1],z:satellite.position[2],vx:0,vy:0,vz:0};
    if(engaging&&(!orbitalTarget||!fire(orbitalTarget,state.elapsed)))threats.some(m=>fire(m,state.elapsed));
    q.advanceSimulation(step-3);q.renderFrame(null,.05);
   }
   for(const key of [...keys])press(key,false);
   q.patrolDiagnostic(false);
   return {wave,endWave,difficulty,mode,profile:q.flightProfile(),travel,peakX,minX,maxX,schoolMinimum,termination,lateralCommands,neighborhoodWaves:q.patrolEvidence(),
    shots:q.inputEvidence().shots,targets:[...targets.values()],samples,projectileContacts:q.combatEvidence().contacts,
    instructions:q.campaignLesson?.().history??[],guardian:guardian?q.guardianEvidence():null};
  },{wave,difficulty,mode,draw,diagnostic,sequence,guardian});
  assert.ok(result.samples.length&&result.termination,'Incomplete calibration arm');
  assert.ok(result.samples.every(sample=>Number.isFinite(sample.block.physicalDamage)&&sample.block.health>=0&&sample.block.health<=100),'Invalid physical damage telemetry');
  if(mode==='unattended')assert.equal(result.shots,0,'Unattended arm fired a shot');
  if(wave===15){assert.equal(result.samples[0].finaleGate.satellites,12,'Finale satellite inventory missing');
   if(result.termination==='victory')assert.equal(result.samples.at(-1).finaleGate.remaining,0,'Victory without clearing satellites');}
  if(result.termination==='defeat')assert.ok(result.samples.at(-1).reason,'Unclassified defeat');
  if(mode==='stationary')assert.equal(result.lateralCommands,0,'Stationary arm commanded lateral movement');
  assert.ok(result.neighborhoodWaves.length,'Missing per-wave physical damage ledger');
  for(const row of result.neighborhoodWaves){
   assert.ok(row.start>=0&&row.start<=100&&row.end>=0&&row.end<=100,'Invalid physical integrity');
   assert.ok(row.impacts.every(i=>i.physical>=0&&i.after>=i.before),'Invalid physical impact attribution');
   if(row.endStats)assert.equal(row.end===0,row.endStats.total>0&&row.endStats.destroyed===row.endStats.total,'Structural defeat preceded actual destruction');
  }
  if(sequence)for(let i=1;i<result.neighborhoodWaves.length;i++){
   const prev=result.neighborhoodWaves[i-1],next=result.neighborhoodWaves[i];
   if(next.wave<=result.endWave)assert.ok(Math.abs(prev.end-next.start)<1e-6,'Unexpected between-wave reconstruction');
  }
  report.arms.push(result);
  await writeFile(output,JSON.stringify(report,null,2)+'\n');
  const last=result.samples.at(-1);
  console.log(difficulty,wave,mode,'block',last.block.health,'school',last.school,'travel',Math.round(result.travel),'intercepts',last.intercepts);
 }
}finally{await browser.close();}
