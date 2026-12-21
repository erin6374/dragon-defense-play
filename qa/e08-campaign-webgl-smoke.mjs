import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

// Real WebGL fixed-step startup smoke, not a native GPU or unassisted campaign benchmark.
const root=path.resolve(process.argv[2]||'.'),out=path.resolve(process.argv[3]||'e08-webgl-smoke');
await fs.mkdir(out,{recursive:true});
const report={source:process.env.GITHUB_SHA||null,mode:'software WebGL fixed-step startup smoke',renderer:null,waves:[],pageErrors:[],shaderErrors:[],failures:[],screenshots:[]};
const MIME={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.wasm':'application/wasm'};
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(['/favicon.ico','/__game_telemetry','/__qa_upload'].includes(url.pathname)){req.resume();res.writeHead(204).end();return;}
  const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  try{const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream'}).end(data);}
  catch(e){if(url.pathname==='/PACKAGE-MANIFEST.json')res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({source:report.source}));else res.writeHead(404).end();}
 }catch(e){res.writeHead(500).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
 browser=await chromium.launch({executablePath:process.env.E08_BROWSER,headless:true,args:['--disable-accelerated-video-encode','--enable-webgl','--ignore-gpu-blocklist','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
 page.on('pageerror',e=>report.pageErrors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS/i.test(m.text()))report.shaderErrors.push(m.text());});
 await page.addInitScript(()=>{let seed=20261219;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&motion=1&benchmark=1&graphics=low',{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.__DD_COMBINED_READY===true&&!!window.__DD_QA,null,{timeout:180000});
 report.renderer=await page.evaluate(()=>{const gl=__DD_RENDERER.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);});
 report.startup=await page.evaluate(()=>({navigation:performance.getEntriesByType('navigation')[0]?.toJSON(),trace:window.__DD_STARTUP_TRACE?.(),rendererMemory:{...__DD_RENDERER.info.memory}}));
 // Preserve production rendering; record wall-clock CPU submission plus
 // resource counts without asserting any native-GPU FPS from SwiftShader.
 report.renderSamples=[];
 const capture=new Set([1,5,9,13,17]);let lastDark=-1,lastPhase=-1;
 for(let wave=1;wave<=17;wave++){
  const row=await page.evaluate(w=>{
   const q=__DD_QA;q.setMusicMuted(true);q.setSfxMuted(true);
   const start=q.start(w,{guardian:true,seed:20261219}),atmosphere=q.qaSettleAtmosphere();
   const s=q.snap(),evac=q.evacuationStats?.(),orbital=q.orbitalStats?.();
   return {requested:w,wave:s.wave,active:s.active,hp:s.hp,schoolDamage:s.schoolDamage,damage:s.neighborhood.damageSum,
    fires:q.getFires().length,craters:q.getCraters().length,phase:s.atmosphere.phase,darkness:s.atmosphere.darkness,
    rescueRequired:evac?.fleet?.required??0,boss:s.encounterGates.bossSpawned,objectiveRoster:orbital?.objectives,
    chapter:q.guardianEvidence().mission.chapter,hudWave:document.getElementById('wave').textContent,powerHud:document.getElementById('power-status').textContent,started:start.ok,atmosphereResolved:atmosphere.ok,errors:s.lastErrors.filter(e=>!e.ok)};
  },wave);
  report.waves.push(row);console.log(JSON.stringify({wave:row.wave,chapter:row.chapter,health:row.hp,fires:row.fires,craters:row.craters,rescue:row.rescueRequired,boss:row.boss}));
  assert.ok(row.started&&row.active&&row.atmosphereResolved,'start failed W'+wave);
  assert.equal(row.wave,wave);assert.equal(row.chapter,Math.min(5,Math.floor((wave-1)/4)+1));assert.equal(row.hudWave,wave+'/17');assert.deepEqual(row.errors,[]);
  assert.ok(row.phase>=lastPhase&&row.darkness>=lastDark,'atmospheric discontinuity W'+wave);lastPhase=row.phase;lastDark=row.darkness;
  assert.equal(row.rescueRequired,wave>=9&&wave<=12?wave-8:0);
  assert.ok(row.powerHud.startsWith("FIRE STREAK"),"Power HUD must initialize immediately");
  assert.equal(row.powerHud.includes("SATS"),wave===17,"Satellite indicator must be exclusive to finale");
  if(wave===6){assert.equal(row.fires,0);assert.equal(row.craters,0);assert.equal(row.schoolDamage,0);assert.equal(row.damage,0);}
  if(wave===17){
   assert.ok(row.boss);assert.equal(row.objectiveRoster.armada.total,5);assert.equal(row.objectiveRoster.satellites.total,12);
   assert.equal(row.objectiveRoster.warships.total,4);assert.ok(row.objectiveRoster.targets.every(t=>t.outcome===null));
  }
  if(capture.has(wave)){
   const timing=await page.evaluate(w=>{
    const begin=performance.now();__DD_QA.renderFrame(null,1/60);const wallMs=performance.now()-begin;
    const info=__DD_RENDERER.info;
    return {wave:w,wallMs,drawCalls:info.render.calls,triangles:info.render.triangles,memory:{...info.memory},contextLost:__DD_RENDERER.getContext().isContextLost()};
   },wave);
   report.renderSamples.push(timing);assert.equal(timing.contextLost,false);
   row.cameraFocus=await page.evaluate(()=>__DD_QA.showcaseAtmosStats()?.focus??null);
   if(row.cameraFocus){assert.ok(row.cameraFocus.every(Number.isFinite));assert.equal(row.cameraFocus[3],1);}
   row.guardianHud=await page.evaluate(()=>{
    const evidence=__DD_QA.guardianEvidence(),panel=document.getElementById('guardian-controls'),meter=document.getElementById('guardian-charge-meter');
    const rect=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};};
    return {enabled:evidence.enabled,charge:evidence.charge,meter:meter.value,hidden:panel.hidden,visible:getComputedStyle(panel).display!=='none',
     panel:rect(panel),leftRail:rect(document.getElementById('hud')),rightRail:rect(document.getElementById('hud-controls')),threat:rect(document.getElementById('top-edge-threat-pill')),toast:rect(document.getElementById('toast'))};
   });
   assert.ok(row.guardianHud.enabled&&!row.guardianHud.hidden&&row.guardianHud.visible,'Guardian HUD must be visible in Guardian play W'+wave);
   assert.equal(row.guardianHud.meter,row.guardianHud.charge);
   assert.ok(row.guardianHud.panel.left>=row.guardianHud.leftRail.right&&row.guardianHud.panel.right<=row.guardianHud.rightRail.left,'Guardian panel overlaps a side rail');
   assert.ok(row.guardianHud.panel.top>=row.guardianHud.threat.bottom,'Guardian panel overlaps threat warning');
   assert.ok(row.guardianHud.toast.bottom===0||row.guardianHud.toast.top>=row.guardianHud.panel.bottom,'Guardian panel overlaps the campaign announcement');
   const name='wave-'+String(wave).padStart(2,'0')+'.png';await page.screenshot({path:path.join(out,name)});report.screenshots.push(name);
  }
  await page.evaluate(()=>__DD_QA.advanceSimulation(60));
 }
 // Record actual Wave 12 light concurrency after rendering (the pool is
 // synchronized inside renderFrame, never in fixed-step simulation alone).
 await page.evaluate(()=>{const q=__DD_QA;q.start(12,{guardian:true,seed:20261219});q.qaSettleAtmosphere();});
 report.rescueObservation={seed:20261219,difficulty:'normal',seconds:0,peak:0,peakPrimaryEvacuation:0,peakActors:0,states:[]};
 for(let i=0;i<23;i++){
  const sample=await page.evaluate(()=>{
   const q=__DD_QA;q.advanceSimulation(120);q.advanceSimulation(120);q.renderFrame(null,0);
   const s=q.snap(),actors=q.rescueFleetActors?.()??[],stats=q.evacuationStats();
   const owners=s.lighting.rescueOwners;
   return {seconds:s.elapsed,lights:s.lighting.activeRescues,owners,primaryEvacuation:owners.filter(l=>l.kind==='primary'&&l.role==='evacuation').length,
    actors:actors.map(a=>({id:a.id,phase:a.phase,role:a.role,pos:a.chopperPos})),active:s.active,escaped:stats.escapedCount??stats.fleet?.escaped??null,crashed:stats.fleet?.crashed??null,defeat:s.defeatAftermath,parents:s.meteors.filter(m=>!m.grounded&&m.stage==='parent').length,
    targeted:s.meteors.filter(m=>m.escortThreat||m.escortAircraftId!==null).length,admittedParents:s.meteorEncounter?.admittedParents??0,fleetCompleted:stats.fleet?.completed??false};
  });
  const r=report.rescueObservation;r.states.push(sample);r.seconds=sample.seconds;r.peakActors=Math.max(r.peakActors,sample.actors.length);
  assert.equal(sample.targeted,0,'E08 must not generate helicopter-intercept meteors');assert.notEqual(sample.defeat.reason,'evacuation');
  assert.ok(sample.parents<=2,'evacuation parent density cap');
  assert.ok(sample.lights<=4);assert.equal(new Set(sample.owners.filter(l=>l.kind==='primary').map(l=>l.id)).size,sample.owners.filter(l=>l.kind==='primary').length);
  const eligible=sample.actors.filter(a=>a.role==='evacuation'&&['approach','loading','ready','escort'].includes(a.phase)&&a.pos?.[1]<36).length;
  if(eligible===4&&sample.lights===4)assert.equal(sample.primaryEvacuation,4,'support/facade must not displace required transport lights');
  if(sample.lights>r.peak||sample.primaryEvacuation>r.peakPrimaryEvacuation){
   await page.screenshot({path:path.join(out,'wave-12-rescue-observation.png')});
   if(!report.screenshots.includes('wave-12-rescue-observation.png'))report.screenshots.push('wave-12-rescue-observation.png');
  }
  r.peak=Math.max(r.peak,sample.lights);r.peakPrimaryEvacuation=Math.max(r.peakPrimaryEvacuation,sample.primaryEvacuation);
  if(!sample.active||i>=13&&sample.fleetCompleted)break;
 }
 console.log('Rescue render observation',JSON.stringify({lights:report.rescueObservation.peak,primaryEvacuation:report.rescueObservation.peakPrimaryEvacuation,actors:report.rescueObservation.peakActors,seconds:report.rescueObservation.seconds}));
 // Stage only Paulo's position and power-up; the real physical collision
 // destroys a satellite and writes the actual objective ledger. No forced
 // retirement, no victory simulation. Verify no duplicate award on another step.
 report.orbitalContact=await page.evaluate(()=>{
  const q=__DD_QA;q.start(17,{guardian:true,seed:20261219});q.qaSettleAtmosphere();
  const before=q.snap(),target=q.orbitalTargets().filter(t=>!t.destroyed&&Math.abs(t.position[2]-15)<8).sort((a,b)=>Math.abs(a.position[0])-Math.abs(b.position[0]))[0];
  if(!target)throw new Error('No satellite within normal flight depth');
  const power=q.activatePowerup('purple_ram'),move=q.move(target.position[0],target.position[1]);
  if(!power.ok||!move.ok)throw new Error('Unable to stage Paulo');
  q.advanceSimulation(1);const contact=q.orbitalStats().objectives.targets.find(t=>t.id===target.id),after=q.snap();
  q.advanceSimulation(1);const second=q.orbitalStats().objectives.targets.find(t=>t.id===target.id);
  return {target,contact,second,scoreDelta:after.score-before.score,secondScoreDelta:q.snap().score-after.score,remaining:q.orbitalStats().objectives.targets.filter(t=>!t.outcome).length};
 });
 console.log('Real satellite contact',JSON.stringify(report.orbitalContact));
 assert.equal(report.orbitalContact.contact.outcome?.source,'ram');assert.equal(report.orbitalContact.contact.outcome?.player,true);assert.deepEqual(report.orbitalContact.contact,report.orbitalContact.second);
 assert.equal(report.orbitalContact.scoreDelta,1000);assert.equal(report.orbitalContact.secondScoreDelta,0);assert.equal(report.orbitalContact.remaining,20);
 report.retry=await page.evaluate(()=>{const q=__DD_QA,r=q.start(17,{guardian:true,seed:20261219});return {ok:r.ok,remaining:q.orbitalStats().objectives.targets.filter(t=>!t.outcome).length};});
 assert.ok(report.retry.ok);assert.equal(report.retry.remaining,21);
 report.resetSamples=[];
 for(let i=0;i<3;i++){
  const sample=await page.evaluate(()=>{
   const q=__DD_QA;q.start(13,{guardian:true,seed:20261219});q.qaSettleAtmosphere();q.advanceSimulation(60);q.renderFrame(null,0);
   const info=__DD_RENDERER.info,s=q.snap();return {wave:s.wave,memory:{...info.memory},calls:info.render.calls,triangles:info.render.triangles,rescueLights:s.lighting.activeRescues,contextLost:__DD_RENDERER.getContext().isContextLost()};
  });
  report.resetSamples.push(sample);assert.equal(sample.wave,13);assert.equal(sample.rescueLights,0);assert.equal(sample.contextLost,false);
 }
 // Do not treat cache warmup or one software renderer's resource counts as
 // proof of a native leak (or absence of a leak). Retain comparable samples.
 // Reuse the fixed-step engine and real keyboard and pointer listeners.
 // Each policy gets the same seed, fleet, elapsed budget and graphics settings.
 report.evacuationPolicies=[];
 for(const policy of ['passive','novice','active']){
  const sample=await page.evaluate(policy=>{
   const q=__DD_QA,seed=20261219,prior=Math.random;
   let rng=seed;
   Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
   const held=new Set(),times=[];
   function key(code,on){
    if(held.has(code)===on)return;
    if(on)held.add(code);else held.delete(code);
    window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,cancelable:true,bubbles:true}));
   }
   try{
    q.start(12,{guardian:true,seed});q.qaSettleAtmosphere();q.renderFrame(null,0);
    const canvas=__DD_RENDERER.domElement,rect=canvas.getBoundingClientRect();
    let targeted=0,travel=0,previous=q.inputEvidence().dragon[0],peak=0;
    for(let i=0;i<136;i++){
     const s=q.snap();if(!s.active||s.wave!==12)break;
     const rocks=s.meteors.filter(m=>!m.grounded&&!m.powerup&&m.vy<0);
     targeted+=rocks.filter(m=>m.escortThreat||m.escortAircraftId!=null).length;
     peak=Math.max(peak,rocks.filter(m=>m.stage==='parent').length);
     const target=rocks.sort((a,b)=>a.y/-a.vy-b.y/-b.vy)[0];
     const dx=target?target.x-s.dragon.x:0;
     if(policy!=='passive'){
      const mobile=policy==='active';
      key('KeyD',mobile&&dx>28);key('KeyA',mobile&&dx<-28);
      key('KeyW',mobile&&!!target&&s.dragon.y<65);
      if(target&&(mobile||i%4===0)){
       const v=new __DD_THREE.Vector3(target.x,target.y+(mobile?target.vy*.45:0),target.z).project(__DD_CAMERA);
       canvas.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true,clientX:rect.left+(1+v.x)*rect.width/2,clientY:rect.top+(1-v.y)*rect.height/2}));
      }
      key('Space',!!target&&(mobile||i%4===0));
     }
     const start=performance.now();q.advanceSimulation(30);times.push(performance.now()-start);
     const x=q.inputEvidence().dragon[0];travel+=Math.abs(previous-x);previous=x;
    }
    const f=q.evacuationStats().fleet,s=q.snap();
    times.sort((a,b)=>a-b);
    const row={policy,seed,seconds:s.elapsed,score:s.score,shots:q.inputEvidence().shots,intercepts:q.combatEvidence().intercepts,
     travel:Math.round(travel),escaped:f?.escaped,crashed:f?.crashed,completed:f?.completed,schoolDamage:s.schoolDamage,
     peak,targeted,p95BatchMs:times[Math.floor(times.length*.95)],maxBatchMs:times.at(-1)};
    // An escape is recorded before the aircraft is retired. Preserve the
    // matched window above, then observe normal cleanup without more input.
    for(const code of held)key(code,false);
    for(let i=0;i<=12;i++){
     const fleet=q.evacuationStats().fleet;
     row.retired=fleet?.aircraft.filter(a=>a.role==='evacuation'&&a.state==='retired'&&a.outcome).length;
     if(fleet?.completed){row.completionObservedBy=s.elapsed+i*2;break;}
     if(i===12||!q.snap().active)break;
     if(i%2===0)q.renderFrame(null,0);
     q.advanceSimulation(120);
    }
    return row;
   }finally{for(const code of held)key(code,false);Math.random=prior;}
  },policy);
  report.evacuationPolicies.push(sample);console.log('E08 matched',JSON.stringify(sample));
  assert.equal(sample.targeted,0);assert.ok(sample.peak<=2);
  assert.equal(sample.retired,4);assert.ok(sample.completionObservedBy);
 }
 console.log('E08 render/reset',JSON.stringify([report.renderSamples,report.resetSamples]));
 // Real canvas MediaRecorder: exercise start, overlapping stop rejection,
 // final-data download and browser decode (no audio track in this capture).
 await page.evaluate(()=>{const q=__DD_QA;q.start(1,{guardian:true,seed:20261219});q.qaSettleAtmosphere();q.renderFrame(null,1/60);});
 await page.bringToFront();
 // Cinematic HUD deliberately hides the legacy toolbar button. Invoke the
 // same opener the Settings modal uses, then click the real visible Record.
 await page.evaluate(()=>document.getElementById('performance-lab-btn').click());
 await page.locator('#performance-lab-panel').waitFor({state:'visible'});
 const downloads=[];page.on('download',download=>downloads.push(download));
 await page.locator('[data-lab-video]').click();
 assert.equal(await page.evaluate(()=>__DD_CAPTURE.recording()),true);
 // UI chrome is not in the canvas stream; leave the lab open so a
 // second Playwright click/scroll cannot spend the recording time budget.
 const clipBegin=Date.now();const frameSamples=[];
 const recorderStatus=()=>page.evaluate(()=>({active:__DD_CAPTURE.recording(),finalizing:__DD_CAPTURE.finalizing(),status:document.querySelector('[data-capture-status]')?.textContent,history:__DD_CAPTURE.history(),visibility:document.visibilityState,focused:document.hasFocus()}));
 // Slow software renders can each consume several real seconds. Never
 // require ten frames regardless of wall time: the manual recorder itself
 // auto-stops at 25s. Bound the test and retain actual state before asserting.
 for(let i=0;i<48&&Date.now()-clipBegin<8500;i++){
  // The QA loop already drives production renders. Avoid a second wait
  // for the software compositor between each explicit frame.
  const frame=await page.evaluate(()=>{
   const begin=performance.now();__DD_QA.renderFrame(null,1/30);
   return {renderMs:performance.now()-begin,active:__DD_CAPTURE.recording(),finalizing:__DD_CAPTURE.finalizing()};
  });
  frameSamples.push(frame);
  if(!frame.active||frame.finalizing||(frameSamples.length>=5&&Date.now()-clipBegin>=6200))break;
  await page.waitForTimeout(120);
 }
 report.recording={...(await recorderStatus()),frameSamples,wallBeforeStopMs:Date.now()-clipBegin};
 console.log('Recorder before explicit stop',JSON.stringify({status:report.recording.status,active:report.recording.active,finalizing:report.recording.finalizing,frames:frameSamples,wallBeforeStopMs:report.recording.wallBeforeStopMs}));
 assert.ok(report.recording.active&&!report.recording.finalizing,'Recording ended before manual stop: '+report.recording.status);
 const overlap=await page.evaluate(()=>{
  const c=__DD_CAPTURE,stop=c.stop(),repeat=c.stop(),busyStart=c.start();return {stop,repeat,busyStart,finalizing:c.finalizing()};
 });
 report.recording.overlap=overlap;
 assert.deepEqual(overlap,{stop:true,repeat:false,busyStart:false,finalizing:true});
 await page.waitForFunction(()=>!__DD_CAPTURE.recording(),null,{timeout:20000});
 Object.assign(report.recording,await recorderStatus());
 console.log('Recorder finalization',JSON.stringify({status:report.recording.status,history:report.recording.history.map(r=>({file:r.file,bytes:r.encodedBytes,frames:r.renderedFrames}))}));
 const captureMeta=report.recording.history.filter(row=>row.kind==='video').at(-1);
 assert.ok(captureMeta,'No finalized video: '+report.recording.status);
 const video=downloads.find(d=>d.suggestedFilename().endsWith('.webm'))??await page.waitForEvent('download',{predicate:d=>d.suggestedFilename().endsWith('.webm'),timeout:15000});
 const videoPath=path.join(out,'capture-finalization.webm');await video.saveAs(videoPath);
 const bytes=await fs.readFile(videoPath);
 const decode=await page.evaluate(async encoded=>{
  const raw=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([raw],{type:'video/webm'}));
  const video=document.createElement('video');video.muted=true;video.preload='auto';
  try{return await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(new Error('Video decode timed out')),10000);
   video.onloadeddata=()=>{clearTimeout(timeout);resolve({width:video.videoWidth,height:video.videoHeight,readyState:video.readyState});};
   video.onerror=()=>{clearTimeout(timeout);reject(new Error(video.error?.message||'Video decode failed'));};
   video.src=url;
  });}finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url);}
 },bytes.toString('base64'));
 Object.assign(report.recording,{bytes:bytes.length,metadata:captureMeta,decode});
 assert.ok(bytes.length>0&&decode.width>0&&decode.height>0);assert.equal(captureMeta.encodedBytes,bytes.length);assert.ok(captureMeta.renderedFrames>0);assert.ok(captureMeta.copiedFrames>0);
 assert.deepEqual(report.pageErrors,[]);assert.deepEqual(report.shaderErrors,[]);
}catch(error){report.failures.push(String(error?.stack||error));process.exitCode=1;}
finally{
 await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
 if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));
}
