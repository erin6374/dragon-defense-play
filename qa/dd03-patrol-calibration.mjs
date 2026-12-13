import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const [address,source,output,waveFilter='1,2',modeFilter='unattended,stationary,mobile']=process.argv.slice(2);
assert.match(source??'',/^[a-f0-9]{40}$/);
const waves=waveFilter.split(',').map(Number),modes=modeFilter.split(',');
const difficulties=(process.env.DD03_DIFFICULTIES??'normal').split(',');
assert.ok(waves.every(wave=>Number.isInteger(wave)&&wave>=1&&wave<=15));
assert.ok(modes.every(mode=>['unattended','stationary','mobile'].includes(mode)));
assert.ok(difficulties.every(mode=>['easy','normal','hard'].includes(mode)));
const profile=process.env.DD03_FLIGHT??'assisted';
const draw=process.env.DD03_PATROL_RENDER==='1';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({
 ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{channel:'chrome'}),
 args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
const diagnostic=process.env.DD03_PATROL_DIAGNOSTIC==='ignore-school';
const report={source,profile,rendered:draw,renderer:'Chromium SwiftShader',diagnostic:diagnostic?'ignore-school in every arm':'ordinary defeat rules',assistance:{flight:profile,aim:'scripted projectile lead through normal input',position:'normal spawn',powerups:'earned only',finale:'unassisted survival and orbital engagement, not staged victory'},seed:20261213,arms:[]};
try{
 const page=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
 const url=new URL(address);
 for(const [name,value] of Object.entries({qa:1,motion:1,benchmark:1,flight:profile}))url.searchParams.set(name,value);
 const manifest=await (await page.request.get(new URL('PACKAGE-MANIFEST.json',url).href)).json();
 assert.equal(manifest.commit,source);
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_COMBINED_READY&&window.__DD_QA?.combatEvidence,null,{timeout:180000});
 for(const difficulty of difficulties)for(const wave of waves)for(const mode of modes){
  const result=await page.evaluate(async({wave,difficulty,mode,draw,diagnostic})=>{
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
   const point=new T.Vector3(),muzzle=point.clone();
   function fire(m){
    muzzle.fromArray(q.combatEvidence().muzzle);
    if(!leadDefenseTarget(m,muzzle,camera.position,point,64,campaignBreathReach(difficulty)/64))return false;
    point.project(camera);
    if(Math.max(Math.abs(point.x),Math.abs(point.y))>.98)return false;
    const rect=renderer.domElement.getBoundingClientRect();
    window.dispatchEvent(new PointerEvent('pointermove',{
     clientX:rect.left+(point.x+1)*rect.width/2,clientY:rect.top+(1-point.y)*rect.height/2
    }));
    press('Space',true);press('Space',false);
    return true;
   }
   window.__DD_BENCH_RESEED(20261213);
   const started=q.start(wave);if(started?.ok===false)throw Error(started.error);
   q.closeCinematic();
   q.patrolDiagnostic(diagnostic?'school':false);
   q.renderFrame(null,.05);
   const step=mode==='unattended'?60:12,limit=(wave===15?180:120)*60/step;
   const targets=new Map(),samples=[];
   let travel=0,lastX=q.snap().dragon.x,peakX=0,minX=lastX,maxX=lastX,schoolMinimum=100,termination=null;
   for(let tick=0;tick<=limit;tick++){
    const state=q.snap(),storm=q.stormState(),{x,y}=state.dragon;
    for(const root of storm.roots)if(!targets.has(root.id))targets.set(root.id,{
     region:root.region,target:root.target,initial:root.position,speed:Math.hypot(...root.velocity),clock:storm.clock
    });
    travel+=Math.abs(x-lastX);lastX=x;peakX=Math.max(peakX,Math.abs(x));minX=Math.min(minX,x);maxX=Math.max(maxX,x);schoolMinimum=Math.min(schoolMinimum,state.hp);
    const threats=state.meteors.filter(m=>!m.grounded&&m.hp>0&&(wave===15?!m.powerup:m.stage&&m.stage!=='supply'));
    const satellites=wave===15?(window.__DD_ORBITAL_THEATER?.satellites??[]).map(s=>({destroyed:s.destroyed,position:s.root.position.toArray()})):[];
    const remainingSatellites=satellites.filter(s=>!s.destroyed);
    const drained=wave<15&&tick>12&&state.meteorEncounter?.pending===0&&threats.length===0;
    const victory=wave===15&&Boolean(document.getElementById('ending-block'));
    const finaleGate=wave===15?{satellites:satellites.length,remaining:remainingSatellites.length,cleared:state.encounterGates.satellitesCleared,boss:state.encounterGates.bossSpawned}:null;
    const done=victory||!state.active||drained||state.wave!==wave||tick===limit;
    if(done||tick%(60/step)===0)samples.push({elapsed:state.elapsed,block:storm.patrol,school:state.hp,
     position:[x,y],intercepts:q.combatEvidence().intercepts,reason:state.defeatAftermath.reason,active:state.active,finaleGate,escort:state.encounterGates.escort,pending:state.meteorEncounter?.pending??null});
    if(done){termination=victory?'victory':!state.active?'defeat':state.wave!==wave?'next-wave':drained?'barrages-drained':'time-limit';break;}
    if(mode==='unattended'){q.advanceSimulation(step);continue;}
    threats.sort((a,b)=>(b.patrolRegion?40:0)-(a.patrolRegion?40:0)+.22*(Math.abs(a.x-x)-Math.abs(b.x-x))+.08*(a.y-b.y));
    const regional=threats.find(m=>m.patrolRegion);
    const satellite=remainingSatellites.sort((a,b)=>Math.abs(a.position[0]-x)-Math.abs(b.position[0]-x))[0];
    const dx=(satellite?.position[0]??regional?.x??storm.forecast?.regions.find(r=>r.offset)?.offset??x)-x;
    const height=satellite?Math.min(345,Math.max(285,satellite.position[1]-18)):regional?Math.min(93,Math.max(42,regional.y-35)):65;
    press('KeyA',mode==='mobile'&&dx< -21);press('KeyD',mode==='mobile'&&dx>21);
    press('KeyF',mode==='mobile'&&Math.abs(dx)>65);
    press('KeyW',y<height-2.5);press('KeyS',y>height+4);
    // Wave 15 is an unassisted survival/orbital-engagement probe, not a
    // substitute for the separately staged, collision-verified victory video.
    // Only ordinary inputs; no staged powerup, camera pan, or satellite damage.
    const orbitalTarget=satellite&&{x:satellite.position[0],y:satellite.position[1],z:satellite.position[2],vx:0,vy:0,vz:0};
    if(!orbitalTarget||!fire(orbitalTarget))threats.some(fire);
    q.advanceSimulation(step-3);q.renderFrame(null,.05);
   }
   for(const key of [...keys])press(key,false);
   q.patrolDiagnostic(false);
   return {wave,difficulty,mode,profile:q.flightProfile(),travel,peakX,minX,maxX,schoolMinimum,termination,
    shots:q.inputEvidence().shots,targets:[...targets.values()],samples,projectileContacts:q.combatEvidence().contacts};
  },{wave,difficulty,mode,draw,diagnostic});
  assert.ok(result.samples.length&&result.termination,'Incomplete calibration arm');
  assert.ok(result.samples.every(sample=>Number.isFinite(sample.block.physicalDamage)&&sample.block.health>=0&&sample.block.health<=100),'Invalid physical damage telemetry');
  if(mode==='unattended')assert.equal(result.shots,0,'Unattended arm fired a shot');
  if(wave===15){assert.equal(result.samples[0].finaleGate.satellites,12,'Finale satellite inventory missing');
   if(result.termination==='victory')assert.equal(result.samples.at(-1).finaleGate.remaining,0,'Victory without clearing satellites');}
  if(result.termination==='defeat')assert.ok(result.samples.at(-1).reason,'Unclassified defeat');
  if(mode==='stationary')assert.ok(result.travel<5,'Stationary-horizontal arm moved laterally: '+result.travel);
  report.arms.push(result);
  await writeFile(output,JSON.stringify(report,null,2)+'\n');
  const last=result.samples.at(-1);
  console.log(difficulty,wave,mode,'block',last.block.health,'school',last.school,'travel',Math.round(result.travel),'intercepts',last.intercepts);
 }
}finally{await browser.close();}
