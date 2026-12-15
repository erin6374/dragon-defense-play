import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [address,source,out='qa-output/rescue-fleet']=process.argv.slice(2);
assert.match(source??'',/^[a-f0-9]{40}$/);
await mkdir(out,{recursive:true});
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({
 ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{channel:'chrome'}),
 args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
const report={source,assistance:'Ordinary campaign; block defeat diagnostic only; W7/W13 defended with scripted player positioning, staged Mega Fire and actual normal input projectiles; W9 moving-rock fixtures; no forced aircraft outcomes or suppressed school/dragon defeat',checks:[],errors:[]};
try{
 const page=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
 const url=new URL(address);
 for(const [k,v] of Object.entries({qa:1,motion:1,benchmark:1,c02:1}))url.searchParams.set(k,v);
 const manifest=await (await page.request.get(new URL('PACKAGE-MANIFEST.json',url).href)).json();
 assert.equal(manifest.commit,source);
 page.on('pageerror',e=>report.errors.push(String(e)));
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__DD_COMBINED_READY===true&&window.__DD_QA?.rescueFleetActors,null,{timeout:180000});
 for(const [wave,required,support] of [[3,1,0],[7,2,1],[9,3,1],[12,4,2],[13,6,3]]){
  try{
   const result=await page.evaluate(async({wave,required,support})=>{
    const q=window.__DD_QA,renderer=window.__DD_RENDERER;
    q.useReferenceCampaign(false);window.__DD_BENCH_RESEED(20261213);
    const difficulty=document.getElementById('difficulty');difficulty.value=wave>=12?'normal':'easy';difficulty.dispatchEvent(new Event('change'));
    const start=q.start(wave);if(!start.ok)throw Error(start.error);
    q.closeCinematic();q.patrolDiagnostic('block');
    const realRender=renderer.render;
    const defended=wave===7||wave===13;
    const {createFleetDefenseDriver}=await import(new URL('src/core/evaluation-fleet-defense.js',location.href).href);
    const driver=createFleetDefenseDriver({qa:q,camera:window.__DD_CAMERA,renderer});
    let latest=null,peak=0,redSeen=false,contacts=[],staged=[],speeds=new Map(),lifecycle=new Map(),samples=[],frames=[],finished=false,terminal=null;
    const skip=()=>{if(q.campaignLesson().current)window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',key:'Enter',bubbles:true}));};
    try{
     renderer.render=()=>{};
     for(let i=0;i<(defended?2000:720);i++){
      skip();if(defended)driver.step();
      q.advanceSimulation(wave===13?6:defended?9:27);q.renderFrame(null,.05);
      const state=q.snap(),fleet=q.evacuationStats().fleet;
      if(!fleet){if(!state.active)break;continue;}
      latest=fleet;const live=fleet.aircraft.filter(a=>a.state==='live');
      driver.observe(fleet,state.elapsed);terminal={wave:state.wave,active:state.active,school:state.hp,dragon:state.dragon,defeat:state.defeatAftermath,elapsed:state.elapsed};
      peak=Math.max(peak,live.filter(a=>a.role==='evacuation').length);
      redSeen||=live.some(a=>a.role==='support'&&a.flight.departure.visible);
      const lz=live.map(a=>a.flight.landingPoint);
      for(let j=0;j<lz.length;j++)for(let k=j+1;k<lz.length;k++)if(Math.hypot(...lz[j].map((v,n)=>v-lz[k][n]))<21.9)throw Error('Overlapping assigned landing sites');
      for(const m of state.meteors.filter(m=>m.escortThreat)){
       const speed=Math.hypot(m.vx,m.vy,m.vz);
       const phase=m.grounded?'grounded':m.crunching?'crunching':'freeFlight';
       const trace=lifecycle.get(m.id)??[];
       const prev=trace[trace.length-1];
       if(!prev||prev.phase!==phase)trace.push({elapsed:+state.elapsed.toFixed(3),phase,freeFlight:phase==='freeFlight',roofContact:!!(m.roofContact||m.crunching),crunching:!!m.crunching,grounded:!!m.grounded,speed:+speed.toFixed(3)});
       lifecycle.set(m.id,trace);
       if(phase==='freeFlight'){if(Math.abs(speed-38)>.05)throw Error('Escort meteor free-flight velocity '+speed);speeds.set(m.id,speed);}
       else if(phase==='crunching'){if(!m.roofContact||Math.abs(speed-16)>.05)throw Error('Escort meteor crunch velocity '+speed);}
       else if(phase==='grounded'){if(speed>.05)throw Error('Escort meteor grounded velocity '+speed);}
      }
      for(const a of live){const impact=a.flight.lastImpact;if(impact&&!contacts.some(c=>c.id===a.id&&c.impact.mode===impact.mode))contacts.push({id:a.id,role:a.role,impact});}
      if(wave===9&&peak>=2)for(const role of ['evacuation','support']){
       if(staged.some(a=>a.role===role))continue;
       const actor=q.rescueFleetActors().find(a=>a.role===role&&a.phase==='escort');
       if(!actor)continue;
       const fixture=q.stageFleetContact(actor.id,role==='support'?'structural':'rotor');
       if(fixture.ok)staged.push({id:actor.id,role,fixture:fixture.result});
      }
      if(i%4===0||fleet.completed)samples.push({elapsed:state.elapsed,gate:state.encounterGates.escort,active:state.active,fleet});
      if(!frames.length&&peak>=Math.min(2,required)){
       const target=live.find(a=>a.role==='evacuation');
       if(target){
        q.move(target.flight.chopperPos[0],Math.max(18,target.flight.chopperPos[1]+8));
        renderer.render=realRender;q.renderFrame(null,0);
        frames.push({name:'active-fleet',png:renderer.domElement.toDataURL()});
        renderer.render=()=>{};
        q.move(state.dragon.x,state.dragon.y);
       }
      }
      if(defended&&driver.evidence().visibleDepartures.length>frames.filter(f=>f.name.startsWith('departure')).length){
       renderer.render=realRender;q.renderFrame(null,0);frames.push({name:'departure-'+driver.evidence().visibleDepartures.length,png:renderer.domElement.toDataURL()});renderer.render=()=>{};
      }
      if(fleet.completed){
       finished=true;
       if(state.encounterGates.escort)throw Error('Completed required fleet still blocks progression');
       if(fleet.aircraft.filter(a=>a.role==='evacuation').some(a=>a.state!=='retired'||!a.outcome))throw Error('Premature fleet completion');
       break;
      }
      if(!state.active||state.wave!==wave)break;
     }
     return {wave,required,support,latest,peak,redSeen,contacts,staged,speeds:[...speeds.values()],lifecycle:[...lifecycle.entries()].map(([id,phases])=>({id,phases})),samples,finished,frames,terminal,defense:driver.evidence(),interceptions:q.combatEvidence().contacts.filter(c=>c.escort&&c.hp<=0)};
    }finally{renderer.render=realRender;q.patrolDiagnostic(false);}
   },{wave,required,support});
   for(const frame of result.frames??[])await writeFile(join(out,'wave-'+wave+'-'+frame.name+'.png'),Buffer.from(frame.png.split(',')[1],'base64'));
   delete result.frames;report.checks.push(result);
   assert.equal(result.latest?.required,required,'Wrong evacuation fleet count');
   assert.equal(result.latest?.aircraft.filter(a=>a.role==='support').length,support,'Wrong optional aircraft count');
   assert.ok(result.peak>=Math.min(required,wave>=12?3:2),'Missing concurrent live evacuation aircraft');
   assert.ok(result.speeds.length,'No actual escort meteor');
   if(support)assert.ok(result.redSeen,'No live red support actor');
   assert.ok(result.finished,'Required aircraft never completed genuine retirement gate: '+JSON.stringify(result.terminal));
   const launch=result.latest.release;
   assert.ok(launch,'No shared takeoff release observed');
   if(launch){
    const formation=result.latest.aircraft.filter(row=>launch.ids.includes(row.id));
    assert.equal(new Set(formation.map(row=>row.flight.takeoffAt)).size,1,'Surviving transports did not take off on one tick');
    assert.ok(formation.every(row=>row.flight.pickupCompleted&&row.flight.direction===launch.direction),'Shared release preceded boarding or diverged in direction');
    assert.equal(new Set(formation.map(row=>row.flight.departureZ)).size,formation.length,'Formation has overlapping planned flight lanes');
   }
   if(wave===7||wave===13){
    assert.ok(result.latest.escaped>=2,'Fewer than two actual successful passenger evacuations');
    assert.ok(result.defense.pickups.length>=2&&result.defense.visibleDepartures.length>=2,'Missing actual boarding or continuous visible departures');
    assert.ok(result.defense.visibleTakeoffs.length>=2,'Missing player-camera evidence of synchronized takeoff');
    assert.ok(result.interceptions.length>0,'No projectile interception of an escort meteor');
    assert.ok(result.latest.aircraft.filter(a=>a.outcome==='escaped'&&a.role==='evacuation').every(a=>a.flight.pickupCompleted&&a.flight.boardedCount===a.flight.boardingCapacity),'Escape credited without actual boarding');
   }
   if(wave===9){
    assert.equal(result.staged.length,2);
    const outcomes=result.staged.map(staged=>result.latest.aircraft.find(a=>a.id===staged.id));
    assert.ok(outcomes.every(a=>a.outcome==='crashed'),'Physical staged rocks did not cause genuine crashes');
    assert.ok(new Set(outcomes.map(a=>a.flight.lastImpact?.mode)).size>=2,'No differentiated physical crashes');
   }
   console.log('PASS rescue fleet wave',wave,'peak',result.peak,'escaped',result.latest.escaped,'crashed',result.latest.crashed);
  }catch(error){report.errors.push('Wave '+wave+': '+String(error));console.error(error);}
  await writeFile(join(out,'fleet-report.json'),JSON.stringify(report,null,2)+'\n');
 }
 assert.deepEqual(report.errors,[]);
}finally{await browser.close();}
