import {damageStages,evaluationSeed} from './evaluation-scenarios.js';
import {districtSource,districtViews} from './evaluation-district-views.js';
import {leadDefenseTarget} from '../simulation/defense-zone.js';
import {isBroadRoad} from '../simulation/road-corridors.js';
import {verifyRescueFrame} from './evaluation-rescue-trace.js';
import {createFleetDefenseDriver} from './evaluation-fleet-defense.js';
import {CAMERA_MODES,CAMERA_MODE_ORDER} from '../rendering/adaptive-camera.js';
import {CAMPAIGN_LESSONS} from './campaign-onboarding.js';
import {E08_TOTAL_WAVES,E08_FINALE_WAVE} from '../simulation/e08-campaign-schedule.js';
import {ORDINARY_FIRE} from '../dragon/paulo-fire.js';

const assert=(condition,message)=>{if(!condition)throw Error(message);};
const element=id=>document.getElementById(id);
const button=id=>{const node=element(id);assert(node,'Missing control '+id);node.click();};
const unwrap=result=>{
 if(result?.ok===false)throw Error(result.error);
 return result?.ok===true?result.result:result;
};
const distance=(left,right)=>Math.hypot(...left.map((value,i)=>value-right[i]));

export function createEvaluationDrills(host){
 const {qa,camera,renderer,telemetry}=host;
 const held=new Set();
 function key(code,on){
  if(held.has(code)===on)return;
  if(on)held.add(code);else held.delete(code);
  const value=code.startsWith('Key')?code.slice(3).toLowerCase():code==='Space'?' ':code;
  window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,key:value,bubbles:true}));
 }
 function release(){for(const code of [...held])key(code,false);}
 function tap(code){key(code,true);key(code,false);}
 function reset(wave=1,difficulty='normal',reference=true,seed=evaluationSeed,guardian=false){
  release();
  qa.useReferenceCampaign(reference);
  if(qa.isFreeFlight())unwrap(qa.toggleFreeFlight(false));
  host.leaveTraining();
  host.setDifficulty(difficulty);
  window.__DD_BENCH_RESEED(seed);
  unwrap(qa.start(wave,{guardian,seed}));
  unwrap(qa.closeCinematic());
 }
 function aim(position,origin){
  const p=camera.position.clone().fromArray(position);
  if(origin&&Math.abs(origin[2]-p.z)>.5){
   const start=camera.position.clone().fromArray(origin);
   p.copy(start.clone().lerp(p,start.z/(start.z-p.z)));
  }
  p.project(camera);
  if(Math.abs(p.x)>.98||Math.abs(p.y)>.98)return false;
  const rect=renderer.domElement.getBoundingClientRect();
  window.dispatchEvent(new PointerEvent('pointermove',{
   clientX:rect.left+(p.x+1)*rect.width/2,clientY:rect.top+(1-p.y)*rect.height/2
  }));
  return true;
 }
 function aimAtMeteor(meteor,speed=ORDINARY_FIRE.speed){
  const point=camera.position.clone();
  return leadDefenseTarget(meteor,host.breathMuzzle(),camera.position,point,speed,speed===120?1.2:3.8)&&aim(point.toArray());
 }

 function lessonRecorder(show,mark,trace){
  const fps=telemetry().provenance.renderer.software?12:30;
  const samples=new Map();
  let lastCut=null;
  const record=()=>{
   const frame=qa.campaignLesson();
   if(frame.current){
    const {id}=frame.current;
    if(lastCut!==id)mark(element('campaign-lesson-title').textContent);
    lastCut=id;
    const state=qa.snap();
    const sample={...frame.current,elapsed:frame.elapsed,view:frame.view,school:state.hp,paulo:state.dragon};
    const frames=samples.get(id)??[];
    frames.push(sample);samples.set(id,frames);
    trace('objective-cuts',sample);
   }else if(lastCut){
    trace('player-camera-restored',{after:lastCut,elapsed:frame.elapsed,camera:frame.camera});
    lastCut=null;
   }
  };
  async function advance(seconds,until,{dt=.30,before}={}){
   await show(seconds/(dt*fps),{dt,until,before,after:record});
  }
  async function cut(id,wait,options){
   const display=()=>qa.campaignLesson().current?.id===id;
   if(!display())await advance(wait,display,options);
   assert(display(),'No objective cut for '+id);
   await advance(4,()=>!display(),{dt:1/fps});
   const frames=samples.get(id)??[],first=frames[0],last=frames.at(-1);
   assert(frames.length>=2&&last.seconds>first.seconds,'Objective was not filmed for '+id);
   assert(frames.every(frame=>frame.elapsed===first.elapsed&&frame.school===first.school&&
    distance(frame.view,first.view)===0&&frame.screen.every(value=>Math.abs(value)<1)&&
    distance([frame.paulo.x,frame.paulo.y,frame.paulo.z],[first.paulo.x,first.paulo.y,first.paulo.z])===0),
    'Objective framing, hard cut or safe control suspension failed for '+id);
   assert(qa.campaignLesson().history.some(row=>row.id===id&&row.reason==='completed')&&
    qa.campaignLesson().camera==='player','Normal camera did not return after '+id);
   return {first,last};
  }
  return {advance,cut};
 }

 async function defendedFleet(wave,required,{show,mark,trace}){
  const seed=wave===12?20261213:evaluationSeed;
  reset(wave,wave===10?'easy':'normal',false,seed,true);
  qa.patrolDiagnostic('block');
  const software=telemetry().provenance.renderer.software===true,fps=software?12:30;
  const driver=createFleetDefenseDriver({qa,camera,renderer,onAction:action=>trace('assistance',action)});
  const dt=wave===12?.15:.18;
  let fleet=null,peak=0;
  try{
   mark('Wave '+wave+' · '+required+' passenger transports · assisted defense');
   await show(110/(dt*fps),{dt,before:()=>driver.step(),after:()=>{
    const state=qa.snap();
    const observed=qa.evacuationStats().fleet;
    if(!observed)return;
    if(!fleet?.release&&observed.release)mark('Synchronized takeoff · '+Math.round(observed.release.span)+' world units of landing coverage');
    fleet=observed;
    peak=Math.max(peak,fleet.aircraft.filter(a=>a.role==='evacuation'&&a.state==='live').length);
    const previous=driver.evidence().visibleDepartures.length;
    driver.observe(fleet,state.elapsed);
    const departures=driver.evidence().visibleDepartures.length;
    if(departures>previous)mark('Visible safe passenger departures '+departures+'/'+required);
    trace('successful-fleet',{elapsed:state.elapsed,gate:state.encounterGates.escort,fleet});
   },until:()=>fleet?.completed||!qa.snap().active});
   const evidence=driver.evidence();
   const interceptions=qa.combatEvidence().contacts.filter(c=>c.escort&&c.hp<=0);
   assert(fleet?.completed&&fleet.escaped===required&&fleet.crashed===0,'Required successful passenger evacuations did not complete');
   assert(fleet.release?.ids.length===required&&evidence.visibleTakeoffs.length===required,
    'The synchronized launch was not observed for every transport on the player camera');
   assert(peak>=required&&evidence.pickups.length===required&&evidence.visibleDepartures.length>=2,
    'Missing simultaneous actors, passenger pickups or continuous visible departures');
   assert(interceptions.length>0,'No actual escort projectile interception');
   assert(!qa.snap().encounterGates.escort,'Required fleet completion did not release gate');
   return {fleet,peak,seed,...evidence,interceptions,guardian:qa.guardianEvidence(),
    assistance:'Scripted player positioning, staged Mega Fire, and block defeat diagnostic; ordinary projectile collisions, passenger boarding and retirement required'};
  }finally{qa.patrolDiagnostic(false);release();}
 }

 const drills={
  async launch({show,mark}){
   const packageInfo=telemetry().provenance;
   const architecture=packageInfo.architecture;
   assert(architecture.admittedExpandedRecords===8517&&architecture.a04ReplacementGroups===1007,'Default architecture admission changed');
   assert(element('start')&&!element('start').disabled,'Start menu unavailable');
   mark('Menu ready');await show(.25,{dt:0});
   button('start');key('KeyW',true);await show(1.65);release();
   assert(qa.snap().active,'Campaign did not start from its normal menu');
   return {architecture,version:telemetry().version};
  },
  async 'guardian-opening'({show,mark,trace}){
   reset(1,'normal',false,evaluationSeed,true);
   const makeDriver=()=>createFleetDefenseDriver({qa,camera,renderer,onAction:event=>trace('assistance',event)});
   const fps=telemetry().provenance.renderer.software?12:30,dt=.18;
   let driver=makeDriver(),latestTarget=null,lastPhase=null,lastWave=1,choice=false,choiceFrames=0,spent=false;
   const rescues=new Map();
   mark('First Contact · defend Tech Freire');
   try{
    const openingRock=()=>qa.snap().meteors.find(meteor=>meteor.stage==='parent'&&!meteor.grounded);
    await show(4/(fps*dt),{dt,until:()=>Boolean(openingRock())});
    const lead=openingRock();
    assert(lead,'The production opening meteor never entered play');
    unwrap(qa.rescueDefenseView(lead.x,lead.y-25));
    await show(.12,{dt:0});
    assert(aim([lead.x,lead.y,lead.z]),'The opening meteor was outside the normal player camera');
    mark('Gale pushes the incoming core clear of the world ceiling');
    key('KeyE',true);
    await show(.92,{dt:0});
    release();
    const redirected=()=>qa.guardianEvidence().events.find(event=>event.event==='earned'&&event.kind==='redirect');
    await show(5/(fps*dt),{dt,until:()=>Boolean(redirected())});
    const redirection=redirected();
    assert(redirection?.details.exit==='world-ceiling'&&redirection.details.position[1]>qa.stormState().worldTop&&redirection.details.velocity[1]>2,
     'The player gale did not drive the actual falling core through the world ceiling');
    trace('safe-redirection',redirection);
    await show(340/(fps*dt),{dt,before:()=>{
     const state=qa.snap();
     if(!state.active)return;
     if(state.wave!==lastWave){lastWave=state.wave;driver=makeDriver();}
     const selector=element('guardian-results');
     if(!selector.hidden){
      if(choiceFrames++===0)mark('First Contact complete · choose an enhancement');
      if(choiceFrames<fps*1.5)return;
      selector.querySelector('[data-specialty="flight"]').click();choice=true;
      mark('Chapter results · flight and precision selected');
      return;
     }
     if(!spent&&rescues.get(3)?.fleet.completed){
      const flight=element('guardian-controls').querySelector('[data-guardian-ability="flight"]');
      if(!flight.disabled){
       mark('Spend earned Guardian charge on extended flight');
       flight.click();spent=qa.guardianEvidence().events.some(event=>event.event==='spent');
      }
     }
     if(state.wave>=3){driver.step();return;}
     const target=state.meteors.find(m=>!m.grounded&&!m.powerup&&m.y>10&&m.hp>0);
     if(!target)return;
     if(latestTarget!==target.id||Math.abs(target.y-state.dragon.y)>37){
      unwrap(qa.rescueDefenseView(target.x-15,Math.max(12,target.y-23)));
      latestTarget=target.id;
     }
     if(aimAtMeteor(target))tap('Space');
    },after:({index})=>{
     const state=qa.snap(),mission=qa.guardianEvidence();
     if(lastPhase!==mission.phase){lastPhase=mission.phase;mark(mission.mission.objective+' · '+mission.phase);}
     if(index%12===0)trace('guardian',{elapsed:state.elapsed,wave:state.wave,charge:mission.charge,phase:mission.phase,school:state.hp});
     if(state.wave===lastWave&&(state.wave===3||state.wave===5)){
      const fleet=qa.evacuationStats().fleet;
      if(fleet?.aircraft.some(aircraft=>aircraft.id.startsWith('w'+state.wave+'-'))){
       if(fleet.release&&!rescues.get(state.wave)?.fleet.release)mark('Synchronized rescue takeoff · '+fleet.required+' transports');
       driver.observe(fleet,state.elapsed);
       rescues.set(state.wave,{fleet,defense:driver.evidence()});
      }
     }
    },until:()=>Boolean(rescues.get(5)?.fleet.completed||!qa.snap().active)});
    const result=qa.guardianEvidence();
    assert(choice&&result.chapters[0]?.chapter===1&&result.specialty==='flight','First Contact did not resolve through ordinary campaign progression');
    assert(result.events.some(event=>event.event==='earned'&&event.kind.includes('intercept')),'No verified beneficial interception');
    for(const [wave,count] of [[3,1],[5,2]]){
     const rescue=rescues.get(wave);
     assert(rescue?.fleet.completed&&rescue.fleet.escaped===count&&rescue.defense.pickups.length===count,
      'Wave '+wave+' did not complete '+count+' genuine passenger escapes');
     assert(rescue.fleet.release?.ids.length===count&&rescue.defense.visibleTakeoffs.length===count&&rescue.defense.visibleDepartures.length===count,
      'Wave '+wave+' did not film every coordinated takeoff and departure through the player camera');
    }
    assert(spent,'No Guardian ability was used');
    return {elapsed:qa.snap().elapsed,guardian:result,rescues:Object.fromEntries(rescues)};
   }finally{release();}
  },
  async tutorial({show,mark}){
   button('start-training');
   await show(1);
   const before=qa.trainingStats(),origin=qa.inputEvidence().dragon;
   mark('Flight Academy movement');
   key('KeyD',true);key('KeyW',true);await show(2.2);
   release();await show(1.5);
   const after=qa.trainingStats(),moved=distance(origin,qa.inputEvidence().dragon);
   assert(moved>3&&before&&after,'Flight Academy did not respond to controls');
   qa.skipTraining();
   return {before,after,moved};
  },
  async 'tutorial-frontload'({show,mark,trace}){
   reset(1,'normal',false);
   const before=qa.snap(),views=[];
   mark('Paulo at Tech Freire');
   await show(.35,{dt:0});
   button('restart');
   for(const id of CAMPAIGN_LESSONS){
    const start=qa.campaignLesson();
    assert(start.current?.id===id&&start.current.persistent,'Missing persistent card '+id);
    mark(element('campaign-lesson-title').textContent);
    await show(id==='meteor'?2.1:.95,{dt:.42,after:()=>trace('instruction',qa.campaignLesson())});
    const held=qa.campaignLesson();
    const state=qa.snap();
    assert(held.current?.id===id&&held.elapsed===0&&state.hp===before.hp&&
     state.dragon.x===before.dragon.x&&state.dragon.y===before.dragon.y,'Gameplay ran during '+id);
    if(id==='meteor')assert(held.current.seconds>3&&held.current.position[1]<start.current.position[1]-25,'Persistent world-ceiling cut did not animate and wait');
    views.push(held);
    button('campaign-lesson-skip');
   }
   const restored=qa.campaignLesson();
   assert(restored.camera==='player'&&restored.history.every(card=>card.reason==='continued'),'Player camera did not return on Continue');
   mark('Ordinary Wave 1 · control returned');
   await show(2,{dt:.2});
   const live=qa.snap();
   assert(live.wave===1&&live.elapsed>0&&qa.campaignLesson().current===null,'Wave 1 remained suspended');
   return {views,history:restored.history,elapsedAfter:live.elapsed};
  },
  async onboarding({show,mark,trace}){
   qa.useTimedCampaignLessons(true);
   const {advance,cut}=lessonRecorder(show,mark,trace);
   reset(1,'normal',false);
   mark('Paulo at Tech Freire · a single threat');
   await show(.35);
   assert(qa.campaignLesson().camera==='player','Opening must begin with Paulo');
   const lead=await cut('meteor',4);
   assert(lead.first.position[1]>370&&lead.last.position[1]<lead.first.position[1]-22&&lead.last.subject===lead.first.subject,
    'No sustained descent of the actual world-ceiling meteor');
   const waveOne=qa.snap();
   const core=waveOne.meteors.find(m=>m.encounterId===lead.first.subject);
   assert(core?.size>=13&&core.hp<=2.5&&waveOne.meteorEncounter.admittedParents===1&&waveOne.campaign.remaining===0,
    'Opening is missing the single forgiving core');
   const shootCore=()=>{
    const state=qa.snap(),target=state.meteors.find(m=>!m.grounded&&m.stage==='parent');
    if(!target||qa.campaignLesson().current){key('KeyW',false);return;}
    key('KeyW',target.y-state.dragon.y>38);
    if(aimAtMeteor(target))tap('Space');
   };
   mark('Paulo climbs and intercepts');
   await advance(28,()=>qa.combatEvidence().contacts.some(c=>c.id===core.id&&c.ordinary&&c.hp<=0),{before:shootCore,dt:.22});
   release();
   const interception=qa.combatEvidence().contacts.find(c=>c.id===core.id&&c.ordinary&&c.hp<=0);
   assert(interception&&interception.altitude>24&&qa.snap().hp===100,'The lead meteor was not intercepted by the player before impact');
   await advance(5,()=>qa.snap().wave===2);
   const next=qa.snap();
   assert(next.wave===2&&next.meteorEncounter.barrages===2&&next.campaign.remaining===2,'Wave 2 lacks the two-threat ramp');
   const radar=await cut('radar',4);
   await cut('fragments',23,{before:shootCore,dt:.15});
   release();
   const firstThreatEnd=qa.snap().meteorEncounter.clock;
   mark('Second threat · a new district');
   const patrol=await cut('patrol',26);
   const second=qa.snap();
   assert(second.meteorEncounter.admittedParents===2&&second.campaign.remaining===0&&
    second.meteorEncounter.clock>=29&&second.meteorEncounter.clock>firstThreatEnd&&
    !second.meteors.some(m=>m.encounterId===radar.first.subject&&!m.grounded)&&patrol.first.subject==='Susquehanna',
    'The Wave 2 threats were not sequential or regional');
   assert(second.meteors.some(m=>m.stage==='parent'&&Math.hypot(m.vx,m.vy,m.vz)>Math.abs(core.vy)),
    'The second encounter did not increase speed');
   mark('Fly toward Susquehanna on the player camera');
   key('KeyD',true);await advance(3,()=>qa.snap().dragon.x-second.dragon.x>28,{dt:.16});release();
   const regionalTravel=qa.snap().dragon.x-second.dragon.x;
   assert(regionalTravel>20,'Paulo did not follow the newly forecast district');

   reset(3,'normal',false);
   mark('Wave 3 · Broad Street evacuation');
   const approach=await cut('rescue-arrival',2);
   const landing=await cut('rescue-landing',20);
   assert(approach.first.view[1]>=40&&approach.first.view[2]<=65,'The Chinook approach camera is behind the foreground buildings');
   assert(approach.first.subject===landing.first.subject&&distance(approach.first.position,approach.last.position)>10&&
    landing.first.position[1]>2&&landing.last.position[1]<1.1&&qa.evacuationStats().phase==='loading',
    'No continuous approach and actual Broad Street touchdown by the same Chinook');
   await show(.55);
   return {lead,interception,firstThreatEnd,secondEntry:second.meteorEncounter.clock,regionalTarget:patrol.first.subject,regionalTravel,approach,landing};
  },
  async 'onboarding-later'({show,mark,trace}){
   qa.useTimedCampaignLessons(true);
   const {advance,cut}=lessonRecorder(show,mark,trace);
   reset(4,'normal',false);
   const supply=await cut('supply',12);
   assert(qa.snap().meteors.some(m=>m.encounterId===supply.first.subject&&m.powerup),'Supply cut did not show a live power-up');
   mark('Neighborhood support charges during active play');
   const shield=await cut('shield',55,{dt:.70});
   button('call-block');
   await show(.45);
   assert(qa.snap().schoolShield.energy>0,'Charged neighborhood support did not deploy the shield');
   reset(5,'normal',false);
   mark('Wave 5 · overlapping threats at higher speed');
   const concurrent=()=>qa.snap().meteors.filter(m=>m.stage==='parent'&&!m.grounded);
   await advance(11,()=>concurrent().length>=2,{dt:.26});
   const overlap=concurrent();
   assert(overlap.length>=2&&overlap.every(m=>Math.hypot(m.vx,m.vy,m.vz)>=24.9)&&
    qa.snap().meteorEncounter.barrages===3,'Wave 5 did not demonstrate the later opening difficulty');
   reset(6,'normal',false);
   const pursuer=await cut('pursuer',35,{dt:.45});
   reset(11,'normal',false);
   const military=await cut('military',5);
   reset(15,'normal',false);
   const finale=await cut('finale',6);
   await advance(1,()=>false,{dt:1/12});
   return {supply,shield,overlap,pursuer,military,finale};
  },
  async flight({show,mark}){
   reset();unwrap(qa.move(3,2.5));
   mark('Landing and ground gait');key('KeyS',true);await show(.85);release();await show(.7);
   const landing=qa.pavementEvidence();
   key('KeyD',true);await show(1.5);release();
   const gait=qa.pavementEvidence();
   mark('Takeoff, ascent and bank');
   key('KeyW',true);key('KeyD',true);await show(3);release();
   const airborne=qa.pavementEvidence();
   key('KeyS',true);await show(2.2);release();await show(1);
   assert(landing.paved&&gait.paved&&airborne.y>gait.y+7,'Paulo did not land, walk and climb');
   assert(Math.abs(gait.x-landing.x)>1,'No ground movement observed');
   return {landing,gait,airborne,last:qa.pavementEvidence()};
  },
  async combat({show,mark}){
   reset(2);unwrap(qa.move(0,27));
   await show(1);
   for(const x of [7,15,25])host.stageDefenseMeteor(x,31,6);
   const initial=qa.inputEvidence();
   const interceptions=telemetry().intercepts;
   mark('Radar, meteor entry and fire');
   await show(4,{before:({index})=>{
    const live=qa.snap().meteors.find(item=>!item.grounded);
    if(live&&index%3===0&&aimAtMeteor(live))tap('Space');
   }});
   const fired=qa.inputEvidence();
   const newInterceptions=telemetry().intercepts-interceptions;
   const breakup=unwrap(qa.fragmentOne());
   mark('Gale and gas release');
   key('KeyE',true);await show(1.6);key('KeyE',false);await show(2);
   key('KeyF',true);await show(.5);key('KeyF',false);
   const actions=qa.inputEvidence();
   await show(2);
   assert(fired.shots>initial.shots,'No fire projectile emitted');
   assert(newInterceptions>0&&breakup.fragments>0,'Interception or breakup was not observed');
   assert(actions.gustId>initial.gustId,'Gale did not deploy');
   assert(actions.gasCooldown>0||qa.gasWakeEvidence().clouds>0,'Gas did not deploy');
   return {shots:fired.shots-initial.shots,interceptions:newInterceptions,fragments:breakup.fragments,
    gusts:actions.gustId-initial.gustId,gasCooldown:actions.gasCooldown,meteorSamples:qa.progressionGate()};
  },
  async 'storm-hud'({show,mark,trace}){
   reset(2);
   const start=qa.stormState(),region=start.forecast?.regions.find(sector=>sector.offset);
   assert(region&&start.forecast.eta>0,'First forecast did not name an incoming region');
   trace('forecast',start.forecast);
   mark('Wave 2 forecast · '+region.label);
   const software=telemetry().provenance.renderer.software===true;
   await show(software?.35:.65,{dt:1/60});
   const origin=qa.inputEvidence().dragon;
   key(region.offset<0?'KeyA':'KeyD',true);
   key('KeyW',true);
   let root,previousStorm;
   const measuredSpeeds=[];
   mark('Normal flight towards '+region.label);
   await show(software?5.2:4.2,{dt:software?.22:.15,after:()=>{
    const state=qa.stormState();
    root??=state.roots.find(meteor=>meteor.region===region.label);
    if(root)trace('entries',{clock:state.clock,roots:state.roots,weather:state.weather});
    const delta=state.clock-(previousStorm?.clock??state.clock);
    if(delta>0)for(const current of state.roots){
     const prior=previousStorm.roots.find(meteor=>meteor.id===current.id);
     if(!prior)continue;
     const speed=distance(current.position,prior.position)/delta;
     const expected=Math.hypot(...current.velocity);
     assert(Math.abs(speed-expected)<.05,'World-space meteor speed changed: '+JSON.stringify({id:current.id,speed,expected}));
     measuredSpeeds.push({id:current.id,altitude:current.position[1],speed,expected});
    }
    previousStorm=state;
   },until:()=>Boolean(root)&&qa.stormState().weather.crossings>=3});
   release();
   const traveled=Math.abs(qa.inputEvidence().dragon[0]-origin[0]);
   assert(root?.originY===start.worldTop&&traveled>10,'Regional launch or horizontal flight was missing');
   const performance=qa.compareStormRadar();
   assert(performance.roots>0&&performance.windows.every(({baseline,optimized})=>
    JSON.stringify(baseline.forecasts)===JSON.stringify(optimized.forecasts)&&baseline.probes>optimized.probes),
    'Radar forecast optimization changed impact estimates or failed to skip empty sky');
   mark('Upper sky · isolated cloud wakes');
   unwrap(qa.move(Math.sign(region.offset)*44,178));
   await show(software?.4:.9,{dt:1/35});
   const final=qa.stormState();
   assert(final.weather.crossings>=3&&final.weather.layers.some(layer=>layer.wakes>0)&&final.wetness>0,
    'World-space cloud crossings or wet pavement conditions were missing');
   assert(measuredSpeeds.length>3&&measuredSpeeds.some(sample=>sample.altitude>292)&&measuredSpeeds.some(sample=>sample.altitude<292),'Missing measured upper and lower cloud-band velocities');
   trace('velocity-samples',measuredSpeeds);
   // Restart the ordinary scheduler. Assist only Paulo's initial altitude;
   // do not spawn, slow, reposition or damage a meteor through QA.
   reset(2);unwrap(qa.move(0,330));
   mark('Above-cloud defense · normal player camera');
   await show(software?1.7:1.1,{dt:.18,until:()=>qa.snap().meteors.some(m=>m.stage==='parent')});
   const high=qa.snap().meteors.find(m=>m.stage==='parent');
   assert(high&&high.y>292,'No naturally admitted upper-sky core');
   assert(qa.inputEvidence().dragon[1]>292&&qa.inputEvidence().stun===0,'Paulo could not remain in the upper storm combat lane');
   const initialHits=telemetry().intercepts,initialShots=qa.inputEvidence().shots;
   let highLast=high,highChildren=[];
   await show(software?2.8:1.8,{dt:.10,before:()=>{
    const m=qa.snap().meteors.find(m=>m.id===high.id);
    if(m){highLast=m;if(aimAtMeteor(m))tap('Space');}
   },after:()=>{
    const state=qa.snap();
    highChildren=state.meteors.filter(m=>m.parentId===high.encounterId&&m.stage==='shard');
    const input=qa.inputEvidence();
    trace('upper-interception',{elapsed:state.elapsed,dragon:state.dragon,stun:input.stun,aim:state.aim,core:state.meteors.find(m=>m.id===high.id)??null,children:highChildren,shots:input.shots,intercepts:telemetry().intercepts});
   },until:()=>highChildren.length>0});
   const upperContacts=qa.combatEvidence().contacts.filter(contact=>contact.id===high.id&&contact.ordinary&&contact.altitude>292);
   trace('upper-projectile-contacts',upperContacts);
   assert(highLast.y>292&&highChildren.some(m=>m.y>292)&&!qa.snap().meteors.some(m=>m.id===high.id)&&telemetry().intercepts>initialHits&&qa.inputEvidence().shots>initialShots,'No real projectile interception above the top cloud layer');
   assert(upperContacts.some(contact=>contact.hp<=0),'No ordinary fireball delivered the upper-sky final hit');
   const shard=highChildren.sort((a,b)=>Math.abs(a.x-qa.snap().dragon.x)-Math.abs(b.x-qa.snap().dragon.x))[0];
   mark('Track descending shard before dive');
   await show(software?1.8:1.1,{dt:.12,until:()=>{
    const state=qa.snap(),m=state.meteors.find(m=>m.id===shard.id);
    return !m||m.y<state.dragon.y-14;
   }});
   const diveStart=qa.snap(),descending=diveStart.meteors.find(m=>m.id===shard.id);
   assert(descending&&descending.y<diveStart.dragon.y-10,'Descending shard was not acquired below Paulo');
   mark('Downward pursuit · flight and ordinary fire');
   key('KeyS',true);
   let diveLast=descending,pursuitFrames=0;
   const beforeDiveHits=telemetry().intercepts,beforeDiveShots=qa.inputEvidence().shots;
   await show(software?3.3:2.1,{dt:.12,before:()=>{
    const state=qa.snap(),m=state.meteors.find(m=>m.id===shard.id);
    if(m){diveLast=m;if(diveStart.dragon.y-state.dragon.y>15&&aimAtMeteor(m))tap('Space');}
   },after:()=>{
    const state=qa.snap(),m=state.meteors.find(m=>m.id===shard.id),flight=qa.inputEvidence();
    if(m&&flight.velocity[1]<-15)pursuitFrames++;
    trace('downward-pursuit',{elapsed:state.elapsed,dragon:state.dragon,velocity:flight.velocity,meteor:m??null,shots:flight.shots,intercepts:telemetry().intercepts});
   },until:()=>!qa.snap().meteors.some(m=>m.id===shard.id)});
   release();
   const diveEnd=qa.snap();
   const diveContacts=qa.combatEvidence().contacts.filter(contact=>contact.id===shard.id&&contact.ordinary&&contact.elapsed>diveStart.elapsed);
   trace('dive-projectile-contacts',diveContacts);
   assert(diveStart.dragon.y-diveEnd.dragon.y>15&&descending.y-diveLast.y>15&&pursuitFrames>=2&&
    !diveEnd.meteors.some(m=>m.id===shard.id)&&telemetry().intercepts>beforeDiveHits&&qa.inputEvidence().shots>beforeDiveShots&&diveContacts.some(contact=>contact.hp<=0),
    'No actual downward pursuit and shard interception');
   return {forecast:start.forecast,root,traveled,weather:final.weather,wetness:final.wetness,radarProfile:performance,
    measuredSpeeds,aboveCloud:{core:high.id,altitude:highLast.y,children:highChildren.map(m=>m.id)},downwardPursuit:{shard:shard.id,start:diveStart.dragon.y,end:diveEnd.dragon.y,pursuitFrames}};

  },
  async vitals({show,mark}){
   reset(2);unwrap(qa.move(0,35));await show(.7);
   const starting=qa.snap().dragon;
   host.stageInjury();await show(1);
   const injury=qa.snap().dragon;
   mark('Regeneration and school shield');
   host.stageSchoolShield();await show(5.5);
   const recovered=qa.snap();
   mark('Defeat aftermath');host.stageDefeat();await show(6);
   assert(injury.health<starting.health&&recovered.dragon.health>injury.health&&recovered.schoolShield.energy>0,'Health, regen or shield contract was not observed');
   assert(!qa.snap().active&&/GAME OVER/i.test(element('panel')?.textContent??''),'Defeat result did not appear');
   return {starting,injury,recovered:recovered.dragon,shield:recovered.schoolShield,outcome:telemetry().provenance.outcome};
  },
  async destruction({show,mark}){
   reset();host.enterSandbox();
   const owner=element('dd-t01-owner');
   assert(owner?.options.length===24,'Building inventory changed');
   const select=value=>{owner.value=value;owner.dispatchEvent(new Event('change',{bubbles:true}));};
   select('park13-1000688');button('dd-t01-focus');await show(1);
   const stages=[];
   for(const damage of damageStages){
    mark('Impact and '+damage+'% structural damage');
    button(damage===5?'dd-t01-small':'dd-t01-large');
    await show(3.15);
    const actual=Number(element('dd-t01-status')?.dataset.damage);
    stages.push(actual);assert(actual===damage,'Expected '+damage+'% damage, saw '+actual+'%');
   }
   select('park13-1003376');await show(.3);
   const adjacent=Number(element('dd-t01-status')?.dataset.damage);
   select('park13-1000688');button('dd-t01-repair');mark('Owner repair');await show(1.4);
   assert(adjacent===0&&element('dd-t01-status')?.dataset.damage==='0','Repair or owner isolation failed');
   button('dd-t01-street');button('dd-tb-exit');
   return {stages,adjacent};
  },
  async disaster({show,mark}){
   reset(2);
   const before=qa.getSchoolDamage();
   mark('School impact and debris');
   unwrap(qa.stageSchoolMeteor(false));
   unwrap(qa.cinematicStage('quiet'));
   await show(4);
   const impact=qa.getSchoolDamage();
   mark('Active structural fire');
   unwrap(qa.igniteAt(-28,5,8));
   await show(.7);
   const fires=qa.getFiresCount();
   mark('Crater and water main');
   const originalWater=qa.waterVisualAudit().enabled;
   let water,craters;
   try{
    qa.setCinematicVisualOptions({waterVisuals:true,ruptureSpray:true});
    const roadZ=16.25;
    const roadX=Array.from({length:27},(_,i)=>-45-i*5).find(x=>
     isBroadRoad(x,roadZ)&&qa.park13ProbeContact({x,y:30,z:roadZ},{x,y:0,z:roadZ})?.kind==='ground');
    assert(roadX!==undefined,'No open roadway for the crater');
    unwrap(qa.spawnTestMeteorAt(roadX,7,roadZ,3.6,'iron'));
    qa.triggerWaterMain(18,roadZ,4.2);
    await show(2);
    water=qa.waterVisualAudit();
    craters=qa.getCraters().filter(crater=>!crater.waterOnly).length;
    await show(3);
   }finally{qa.setCinematicVisualOptions({waterVisuals:originalWater,ruptureSpray:originalWater});}
   assert(impact>before||qa.getDebrisCount()>0,'No physical school impact observed');
   assert(craters>0&&fires>0&&water.enabled&&water.waterOnly>0,
    'Expected active effects, saw '+JSON.stringify({craters,fires,waterEnabled:water.enabled,waterOnly:water.waterOnly}));
   mark('Transformer outage and electrical arc');
   const outage=unwrap(qa.powerGridSparkProbe(0));
   await show(.35);
   const electrical=qa.showcaseDisasterStats();
   assert(outage.active>0&&electrical?.streaks>0,'Grid outage did not reach the visible effects pool');
   await show(1.4);
   return {impact,water,fires,craters,outage,electrical};
  },
  async 'block-disaster'({show,mark,trace}){
   reset(8,'normal',false,evaluationSeed,true);
   qa.patrolDiagnostic('school');
   const software=telemetry().provenance.renderer.software===true,fps=software?12:30;
   unwrap(qa.rescueDefenseView(-64,54));
   const before=qa.patrolEvidence().at(-1);
   let mapped,peakFires=0,observedFlight=false;
   try{
    mark('Intact foreground and distant neighborhoods');
    await show(.45,{dt:0});
    mark('Unattended production meteors reach district roofs');
    await show(75/(.82*fps),{dt:.82,after:()=>{
     mapped=qa.backgroundDestruction();
     peakFires=Math.max(peakFires,mapped.fires);
     observedFlight||=mapped.incoming>0;
     if(mapped.incoming||mapped.impacts)trace('rendered-district',mapped);
    },until:()=>mapped?.foregroundLoss>=.055&&mapped.collapsedCells>0&&peakFires>0});
    mark('Distant impacts leave collapsed buildings, fire and smoke');
    await show(3,{dt:.25,after:()=>{mapped=qa.backgroundDestruction();trace('rendered-district',mapped);}});
    const row=qa.patrolEvidence().find(wave=>wave.wave===8);
    assert(before.start===100&&row.end<100&&row.changedOwners.length>1&&row.impacts.length>1,'No physical foreground damage ledger');
    assert(observedFlight&&mapped.impacts>0&&mapped.collapsedCells>0&&peakFires>0,'No completed distant collapse and fire sequence');
    assert(Math.abs(mapped.damagedShare-mapped.foregroundLoss)<.10&&mapped.damagedShare>0,'Distant destruction diverges from the foreground');
    return {before:before.startStats,end:row.endStats,impacts:row.impacts,changedOwners:row.changedOwners,mapped,peakFires};
   }finally{qa.patrolDiagnostic(false);}
  },
  async district({show,mark}){
   reset(2);unwrap(qa.move(-36,12));await show(1.4);
   mark('Ground-level mapped façades and interior apertures');
   key('KeyD',true);await show(3.4);release();
   const day=qa.snap();
   mark('Night glazing and streetscape');
   unwrap(qa.setWave(14));unwrap(qa.qaSettleAtmosphere());
   key('KeyA',true);await show(3.4);release();
   const night=qa.snap(),admission=telemetry().provenance.architecture;
   assert(admission.admittedExpandedRecords===8517&&Math.abs(day.dragon.x-night.dragon.x)>5,'Mapped route did not render');
   assert(day.atmosphere.darkness!==night.atmosphere.darkness,'Lighting did not change');
   const stations=[];
   const {minX,maxX}=qa.inspectionBounds();
   for(const view of districtViews){
    mark('Mapped corridor · '+view.route);
    unwrap(qa.move(view.x,9));qa.setCameraPan(view.x);
    await show(1.45);
    const {dragon,camera}=qa.snap();
    assert(Math.abs(camera.scroll-view.x)<1.5&&dragon.x>=minX&&dragon.x<=maxX,'Unexpected district station pose: '+view.route);
    stations.push({...view,dragon,camera:{x:camera.x,y:camera.y,z:camera.z,scroll:camera.scroll}});
   }
   return {admission,day:day.atmosphere,night:night.atmosphere,camera:qa.adaptiveCameraState(),stations,districtSource};
  },
  async camera({show,mark,trace}){
   reset(2);unwrap(qa.move(-16,19));
   const initial=qa.adaptiveCameraState(),modes=[];
   const onScreen=point=>Math.abs(point[0])<1&&Math.abs(point[1])<1&&point[2]>-1&&point[2]<1;
   function frame(){
    const state=qa.adaptiveCameraState(),order=qa.cameraFrameOrder(),projection=qa.cameraProjectionState();
    const dragon=camera.position.clone().fromArray(qa.inputEvidence().dragon).project(camera).toArray();
    const point=qa.snap().meteors.find(meteor=>!meteor.grounded);
    const meteor=point?camera.position.clone().set(point.x,point.y,point.z).project(camera).toArray():null;
    return {state,order,projection,atmosphere:qa.showcaseAtmosStats(),dragon,meteor};
   }
   try{
    for(const mode of CAMERA_MODE_ORDER){
     const preset=CAMERA_MODES[mode],previous=qa.cameraFrameOrder().renderPose??0;
     qa.clearMeteors();host.stageDefenseMeteor(13,35,13);
     qa.setAdaptiveCamera({enabled:true});qa.setAdaptiveCameraMode(mode,{immediate:true});
     mark(preset.code+' · '+preset.label);
     await show(1.3);
     const sample=frame(),{state,order,projection,atmosphere}=sample;
     trace('camera',sample);
     assert(state.enabled&&state.mode===mode&&order.simPose===order.renderPose&&order.renderPose>previous&&
      order.order==='pose-before-simulation'&&Math.abs(projection.fov-preset.fov)<.1,'Camera pose mismatch in '+mode);
     assert(onScreen(sample.dragon)&&sample.meteor&&onScreen(sample.meteor),'Dragon or meteor outside '+mode);
     assert(mode==='adaptive'?atmosphere.apertureWeight>.8&&atmosphere.visibleOutlines>0:
      atmosphere.apertureWeight<.01&&atmosphere.visibleOutlines===0,'Aperture or outlines mismatch in '+mode);
     modes.push(sample);
    }
    qa.setAdaptiveCameraMode('adaptive',{immediate:true});
    qa.clearMeteors();host.stageDefenseMeteor(12,33,13);
    const before=qa.inputEvidence().dragon,interceptions=telemetry().intercepts;
    mark('Moving aim and interception');key('KeyD',true);
    await show(1.9,{before:({index})=>{
     const meteor=qa.snap().meteors.find(item=>!item.grounded);
     if(index%3===0&&meteor&&aimAtMeteor(meteor))tap('Space');
    }});
    release();
    assert(Math.abs(qa.inputEvidence().dragon[0]-before[0])>4&&telemetry().intercepts>interceptions,'No interception during camera tracking');
    qa.setAdaptiveCamera({enabled:false,immediate:true});
    mark('Legacy camera restored');await show(1.1);
    const legacy=frame();trace('camera',legacy);
    assert(!legacy.state.enabled&&legacy.order.order==='simulation-before-pose'&&Math.abs(legacy.projection.fov-52)<.1,'Legacy camera parity changed');
    return {modes,legacy,interceptions:telemetry().intercepts-interceptions};
   }finally{
    release();qa.setAdaptiveCamera({enabled:initial.enabled,immediate:true});
    qa.setAdaptiveCameraMode(initial.mode,{immediate:true});
   }
  },
  async street({show,mark}){
   reset(8);unwrap(qa.move(-20,12));unwrap(qa.labCrowd());
   unwrap(qa.spawnHelicopter(2));
   mark('Civilian crossings and emergency response');
   await show(5);const before=qa.simulationDetails();
   mark('Military traffic and responders');
   unwrap(qa.labStageMilitarySearchlights());await show(4);
   const after=qa.simulationDetails();
   assert(before.cars.length>0&&before.pedestrians.length>0&&before.helicopters.length>0,'Street population incomplete');
   return {civilian:before,military:after};
  },
  async progression({show,mark,trace}){
   reset(12);
   const samples=[];
   let last=null,hold=false,observedMeteor=false;
   const wave12=()=>telemetry().waves.find(w=>w.wave===12)?.progression??telemetry().waves.at(-1)?.progression??null;
   // Match the existing independent Wave 12 lifecycle regression: suppress only
   // block defeat for this diagnostic, not damage, scheduling, or escort gates.
   // Ordinary no-assistance defeat is exercised by the separate balance matrix.
   qa.patrolDiagnostic('block');
   trace('assistance',{suppressedDefeat:'block',meteorDamage:true,escortCompletion:'production only'});
   try{
    mark('Wave 12 warning and incoming entries · block defeat diagnostic');
    const software=telemetry().provenance.renderer.software===true;
    await show(software?23:17,{dt:software?.30:.18,after:({index})=>{
     const state=qa.progressionGate(),snap=qa.snap();
     observedMeteor||=snap.meteors.some(m=>!m.grounded);
     const genuineHold=snap.active&&snap.wave===12&&state.gate==='live-objects-or-escort'&&state.evacuationActive&&snap.campaign.remaining===0&&snap.campaign.between===0;
     if(index%3===0||last!==state.gate||genuineHold&&!hold){
      samples.push({...state,elapsed:snap.elapsed,between:snap.campaign.between,block:qa.stormState().patrol.health});
      trace('progression',samples.at(-1));
     }
     if(genuineHold){
      if(!hold)mark('Live barrage and genuine evacuation hold');
      hold=true;
     }
     last=state.gate;
    },until:()=>hold||!qa.snap().active||qa.snap().wave!==12});
    assert(samples.some(s=>s.gate==='entries'),'No Wave 12 entries observed');
    assert(hold&&samples.some(s=>s.gate==='live-objects-or-escort'&&s.evacuationActive&&s.between===0),'No real Wave 12 evacuation hold observed');
    assert(observedMeteor,'No live barrage observed');
    return {samples,intervals:wave12(),assistance:'block defeat suppressed only; damage and escort gates live'};
   }finally{qa.patrolDiagnostic(false);}
  },
  async rescue({show,mark,trace}){
   reset(9,'easy',false);
   const samples=[],phases=new Set(),escortTracks=new Map();
   let measuredEscortSteps=0;
   let crewId=null,previous=null,nextPower=0;
   await show(71,{
    dt:telemetry().provenance.renderer.software===true?.12:undefined,
    before:({index})=>{
     const s=host.rescueFrame();
     if(!s.activeGame)return;
     const {dragon,chopperPos,phase,departure}=s;
     if(['approach','loading','escort'].includes(phase)){
      const dx=chopperPos[0]-dragon[0],dy=chopperPos[1]+(phase==='escort'?4:8)-dragon[1];
      key('KeyA',dx< -10);key('KeyD',dx>10);
      key('KeyW',dy>4);key('KeyS',dy< -4);
      if(phase==='escort'&&s.elapsed>=nextPower){
       unwrap(qa.activatePowerup('mega_fire_breath'));
       nextPower=s.elapsed+15;
      }
      if(index%2===0){
       const threats=qa.snap().meteors.filter(m=>!m.grounded&&m.hp>0);
       const threatened=phase==='escort'&&previous?
        chopperPos.map((position,axis)=>position+Math.sign(position-previous.chopperPos[axis])*[10.8,4.8,0][axis]):chopperPos;
       const risk=m=>distance(m.escortIntercept?Object.values(m.escortIntercept):[m.x,m.y+(m.vy??0)*1.5,m.z],threatened);
       threats.sort((a,b)=>risk(a)-risk(b));
       for(const m of threats){
        if(m.y<chopperPos[1]-2)continue;
        if(aimAtMeteor(m,phase==='escort'?120:ORDINARY_FIRE.speed)){tap('Space');break;}
       }
      }
     }else if(departure.active)release();
    },
    after:({index,timestamp})=>{
     const s=host.rescueFrame();
     if(s.phase==='idle')return;
     if(!phases.has(s.phase)){phases.add(s.phase);mark('Chinook '+s.phase);}
     crewId??=s.aircraftId;
     if(index%2===0||previous?.departure.visible!==s.departure.visible){
      samples.push({timestamp,...s});
      trace('aircraft',samples.at(-1));
      for(const m of qa.snap().meteors.filter(m=>m.escortThreat&&!m.grounded&&!m.crunching)){
       const speed=Math.hypot(m.vx,m.vy,m.vz);
       assert(Math.abs(speed-38)<.01,'Escort meteor lost its authored speed');
       const position=[m.x,m.y,m.z],prior=escortTracks.get(m.id);
       const sampled={id:m.id,elapsed:s.elapsed,position,speed};
       if(prior){
        sampled.measuredSpeed=distance(position,prior.position)/(s.elapsed-prior.elapsed);
        assert(Math.abs(sampled.measuredSpeed-speed)<.05,'Escort meteor displacement did not match its velocity');
        measuredEscortSteps++;
       }
       escortTracks.set(m.id,sampled);
       trace('escort-trajectories',sampled);
      }
     }
     verifyRescueFrame(previous,s);
     if(['approach','loading','escort','safe_escaped'].includes(s.phase)&&s.inFrustum)
      assert(s.departure.visible,'Chinook disappeared inside the player view');
     previous=s;
    },
    until:()=>Boolean(previous?.retirementReason||previous?.totalCrashed||previous&&!previous.activeGame),
   });
   release();
   assert(previous?.totalEscaped===1&&previous.retirementReason==='outside-player-view','Safe departure incomplete, last phase '+previous?.phase);
   assert(samples.every(s=>s.aircraftId===crewId),'Foreground aircraft identity changed');
   const escortInterceptions=qa.combatEvidence().contacts.filter(contact=>contact.escort&&contact.hp<=0);
   trace('escort-projectile-contacts',escortInterceptions);
   const arrival=samples[0];
   assert(arrival?.phase==='approach'&&!arrival.inFrustum&&arrival.departure.visible&&measuredEscortSteps>0,
    'Missing off-screen arrival or escort meteor evidence');
   assert(escortInterceptions.length>0,'No escort meteor was intercepted by player fire');
   for(const phase of ['approach','loading','escort'])
    assert(samples.some(s=>s.phase===phase&&s.inFrustum&&s.departure.visible),'Phase missing in normal player view: '+phase);
   assert(samples.some(s=>s.departure.active&&s.inFrustum&&s.departure.visible),'No visible post-reward departure');
   return {aircraftId:crewId,samples,escortMeteorSpeeds:[...escortTracks.values()].map(track=>track.speed),measuredEscortSteps,escortInterceptions,outcome:previous.retirementReason};
  },
  async 'rescue-fleet'({show,mark,trace}){
   const software=telemetry().provenance.renderer.software===true, fps=software?12:30;
   const results=[];
   const advance=(seconds,options={})=>show(seconds/(.40*fps),{dt:.40,...options});
   const skipLesson=()=>{if(qa.campaignLesson().current)tap('Enter');};
   for(const [wave,required,supportCount] of [[10,2,1],[11,3,1],[12,4,2]]){
    reset(wave,wave===12?'normal':'easy',false);
    // This is an explicit lifecycle diagnostic, not an unassisted survival
    // claim. Neither physical impact damage nor escort progression is bypassed.
    qa.patrolDiagnostic('block');
    let latest=null,activePeak=0,redSeen=false,targets=new Set(),staged=[],contacts=[],supportFramed=false;
    const requiredPeak=wave===12?3:2;
    const snapshots=[];
    const capture=()=>{
     const stats=qa.evacuationStats().fleet;
     if(!stats)return;
     latest=stats;
     const live=stats.aircraft.filter(a=>a.state==='live');
     activePeak=Math.max(activePeak,live.filter(a=>a.role==='evacuation').length);
     redSeen||=live.some(a=>a.role==='support'&&a.flight?.departure.visible&&a.flight?.inPlayerView);
     const pads=live.map(a=>a.flight.landingPoint);
     for(let i=0;i<pads.length;i++)for(let j=i+1;j<pads.length;j++)
      assert(distance(pads[i],pads[j])>=21.9,'Overlapping reserved landing sites');
     for(const m of qa.snap().meteors.filter(m=>m.escortThreat)){
      assert(Math.abs(Math.hypot(m.vx,m.vy,m.vz)-38)<.05,'Escort meteor speed changed');
      targets.add(m.id);
     }
     for(const a of stats.aircraft)if(a.flight?.lastImpact&&!contacts.some(c=>c.id===a.id&&c.impact.mode===a.flight.lastImpact.mode)){
      contacts.push({id:a.id,role:a.role,impact:a.flight.lastImpact});
      trace('aircraft-contacts',contacts.at(-1));
     }
     snapshots.push({clock:stats.clock,active:qa.evacuationStats().active,peak:stats.peak,departurePeak:stats.departurePeak,aircraft:stats.aircraft});
     trace('fleet',snapshots.at(-1));
    };
    try{
     mark('Wave '+wave+' · '+required+' evacuation aircraft / '+supportCount+' red support');
     await advance(28,{before:skipLesson,after:capture,until:()=>latest?.aircraft.filter(a=>a.state==='live'&&a.role==='evacuation').length>=Math.min(required,2)});
     assert(latest?.required===required&&latest.aircraft.filter(a=>a.role==='support').length===supportCount,'Fleet plan not admitted');
     // Reposition the inspection viewpoint only; aircraft continue ordinary
     // movement and are never teleported, forced to escape or crashed by code.
     const view=latest.aircraft.find(a=>a.state==='live'&&a.role==='evacuation');
     if(view)unwrap(qa.move(view.flight.chopperPos[0],Math.max(14,view.flight.chopperPos[1]+12)));
     mark('Production boarding and simultaneous departures');
     await advance(40,{before:()=>{
      skipLesson();
      const actors=qa.rescueFleetActors();
      const red=actors.find(a=>a.role==='support'&&a.phase==='escort');
      if(red&&!supportFramed){
       unwrap(qa.move(red.chopperPos[0],Math.max(14,red.chopperPos[1]+7)));supportFramed=true;
       mark('Red firefighting helicopter · live aircraft in normal view');
      }
      if(wave!==11||activePeak<requiredPeak)return;
      for(const role of ['evacuation','support']){
       if(staged.some(a=>a.role===role))continue;
       const actor=actors.find(a=>a.role===role&&a.phase==='escort');
       if(actor){
        unwrap(qa.move(actor.chopperPos[0]-12,actor.chopperPos[1]+10));
        staged.push({role,id:actor.id,fixture:unwrap(qa.stageFleetContact(actor.id,role==='support'?'structural':'rotor'))});
        trace('staged-moving-rock',staged.at(-1));
        mark(role==='support'?'Red support · structural contact':'Chinook · rotor contact');
        break;
       }
      }
     },after:capture,until:()=>latest?.release&&activePeak>=requiredPeak&&redSeen&&(wave!==11||contacts.some(c=>c.role==='support')&&contacts.some(c=>c.role==='evacuation'))&&targets.size>0});
     assert(activePeak>=requiredPeak&&redSeen&&targets.size>0,'Missing actual fleet concurrency, red support or escort speed evidence');
     const launched=latest?.release,formation=latest?.aircraft.filter(a=>launched?.ids.includes(a.id));
     assert(launched&&formation.length>=2&&new Set(formation.map(a=>a.flight.takeoffAt)).size===1&&
      formation.every(a=>a.flight.pickupCompleted&&a.flight.direction===launched.direction),'No synchronized passenger fleet');
     assert(new Set(formation.map(a=>a.flight.departureZ)).size===formation.length,'Departure lanes overlap');
     if(wave===11){
      assert(contacts.some(c=>c.role==='evacuation'&&c.impact.fatal)&&contacts.some(c=>c.role==='support'&&c.impact.fatal),'Missing two fatal physical contact outcomes');
      assert(new Set(contacts.filter(c=>c.impact.fatal).map(c=>c.impact.mode)).size>=2,'Crash outcomes not differentiated');
      mark('Actual damaged descent and wreck contact');
      await advance(12,{before:skipLesson,after:capture,until:()=>staged.every(row=>latest.aircraft.find(a=>a.id===row.id)?.outcome==='crashed')});
      assert(staged.length===2&&staged.every(row=>latest.aircraft.find(a=>a.id===row.id)?.outcome==='crashed'),'Staged meteor contact did not produce real crash outcomes');
     }
     results.push({wave,required,supportCount,activePeak,redSeen,escortThreats:targets.size,contacts,staged,latest});
    }finally{qa.patrolDiagnostic(false);release();}
   }
   assert(results.every((row,index)=>index===0||row.latest.release.span>results[index-1].latest.release.span),'The defended area did not widen');
   return {results,assistance:'Easy W10 and W11, Normal W12; block defeat suppressed for observation; player inspection positions and two moving-rock fixtures disclosed; production aircraft flight, contacts and wrecks unchanged'};
  },
  'rescue-success':context=>defendedFleet(10,2,context),
  'rescue-wide':context=>defendedFleet(12,4,context),
  async 'rescue-failure'({show,mark}){
   reset(9,'easy',false);
   await show(25,{until:()=>qa.evacuationStats().phase==='escort'});
   assert(qa.triggerChopperCrash(),'The transport did not reach escort for the crash fixture');
   mark('Crash trajectory, contact and evacuation');await show(6.5);
   const scene=qa.helicopterRescue();
   assert(scene.wrecks.some(w=>w.role==='escort-chinook'),'Escorted aircraft wreck missing');
   assert(scene.survivors.some(p=>p.stage==='running'&&p.distance>4),'No running crew observed');
   return {wrecks:scene.wrecks,survivors:scene.survivors,escort:qa.evacuationStats()};
  },
  async campaign({show,mark}){
   reset(1);
   const waves=[1],boundaries=new Set(qa.campaignBoundaries().map(item=>item.start-1));
   for(let wave=1;wave<E08_TOTAL_WAVES;wave++){
    const end=boundaries.has(wave);
    mark('Campaign transition '+wave+' to '+(wave+1));
    host.finishWave();
    await show(end?14:3.1,{until:()=>qa.snap().wave!==wave,before:()=>{
     if(end)host.cueSettlement();
     const cinematic=element('cinematic-player');
     if(cinematic&&!cinematic.hidden)button('cinematic-skip');
    }});
    const observed=qa.snap().wave;
    assert(observed===wave+1,'Transition stopped at Wave '+observed+' (expected '+(wave+1)+')');
    waves.push(observed);
    if(end)await show(6);
   }
   return {waves};
  },
  async finale({show,mark,trace}){
   reset(E08_FINALE_WAVE,'normal',false,evaluationSeed,true);
   const {satellites,orbitalCraft}=window.__DD_ORBITAL_THEATER;
   assert(satellites.length===12&&orbitalCraft.length===4,'Unexpected orbital roster');
   const fps=telemetry().provenance.renderer.software===true?12:30;
   let previousTarget=null;
   mark('Intercept the central Colossus and its armada');
   unwrap(qa.activatePowerup('mega_fire_breath'));
   await show(42/(fps*.12),{dt:.12,before:()=>{
    const state=qa.snap();
    const targets=state.meteors.filter(m=>m.boss&&!m.grounded&&m.hp>0);
    const target=targets.find(m=>m.finaleId==='central-colossus')??targets[0];
    if(!target||!state.active)return;
    if(target.id!==previousTarget||Math.abs(target.y-state.dragon.y)>46){
     unwrap(qa.rescueDefenseView(target.x-12,Math.max(18,target.y-27)));previousTarget=target.id;
    }
    const speed=state.elapsed<15?120:ORDINARY_FIRE.speed;
    if(aimAtMeteor(target,speed))tap('Space');
   },until:()=>qa.snap().encounterGates.bossDefeated||!qa.snap().active});
   const armada=qa.orbitalStats().objectives;
   assert(armada.armada.resolved===5&&armada.targets.find(target=>target.id==='central-colossus')?.outcome.player,
    'The central Colossus and armada did not resolve through real contacts');
   trace('armada',armada);
   const impacts=[];
   for(const [index,satellite] of satellites.entries()){
    if(satellite.destroyed)continue;
    mark('Satellite '+(index+1)+' / 12');
    for(let attempt=0;attempt<8&&!satellite.destroyed;attempt++){
     const p=satellite.root.position;
     unwrap(qa.move(p.x,275));await show(.1,{dt:.05});
     const offset=(attempt%2===0?-1:1)*(p.z<0?24:16);
     qa.setCameraPan(p.x);unwrap(qa.move(p.x+offset,p.y-2));
     unwrap(qa.activatePowerup('mega_fire_breath'));
     const hp=satellite.hp;
     await show(.45,{dt:.075,until:()=>satellite.destroyed,before:()=>{
      const future=p.clone(),{dragon,elapsed}=qa.snap(),muzzle=host.breathMuzzle();
      let travel=muzzle.distanceTo(p)/120;
      for(let iteration=0;iteration<3;iteration++){
       let dodge=satellite.dodgeX;
       for(let frame=1;frame<=Math.ceil(travel*60);frame++){
        const t=elapsed+frame/60;
        const side=Math.sign(satellite.baseX+dodge-dragon.x)||1;
        dodge+=(side*32+Math.sin(t*4+satellite.baseX)*20-dodge)*(2.5/60);
       }
       future.x=satellite.baseX+dodge;
       future.y=satellite.baseY+Math.cos((elapsed+travel)*3.5+satellite.baseX)*14;
       travel=muzzle.distanceTo(future)/120;
      }
      if(!aim(p.toArray()))return;
      // Use the depth picked by the normal orbital crosshair when the
      // projected lead falls beyond the currently visible target.
      if(p.distanceTo(future)<7)aim(future.toArray());
      tap('Space');
     }});
     const attemptResult={index,attempt,start:hp,end:satellite.hp,elapsed:qa.snap().elapsed};
     if(satellite.hp<hp)impacts.push(attemptResult);
     trace('satellite-attack',attemptResult);
    }
    assert(satellite.destroyed,'Satellite '+(index+1)+' survived all aimed attack runs with '+satellite.hp+' HP');
   }
   for(const craft of orbitalCraft){
    mark('Intercept '+craft.id);
    for(let attempt=0;attempt<6&&!craft.destroyed&&qa.snap().active;attempt++){
     const p=craft.root.position;
     unwrap(qa.rescueDefenseView(p.x-18,p.y-6));
     unwrap(qa.activatePowerup('mega_fire_breath'));
     await show(.55,{dt:.10,until:()=>craft.destroyed||!qa.snap().active,before:()=>{
      if(aim(craft.root.position.toArray()))tap('Space');
     }});
    }
    assert(craft.destroyed,craft.id+' survived the aimed projectile passes');
   }
   mark('Airborne threat retirement and victory');
   // Titan ejecta enter at the world ceiling. Some have a real flight time
   // around thirty seconds, so a capture frame rate must not set the clock.
   await show(48/(fps*.32),{dt:.32,until:()=>Boolean(element('ending-block'))||!qa.snap().active,
    after:()=>trace('finale-drain',qa.progressionGate())});
   const gate=qa.progressionGate();
   trace('finale-gate',gate);
   const objectives=qa.orbitalStats().objectives;
   assert(objectives.targets.every(target=>target.outcome&&(!target.requiresPlayer||target.outcome.player))&&element('ending-block'),
    'Victory did not follow the complete player-attributed finale: '+JSON.stringify(gate));
   const chapter=qa.guardianEvidence().chapters.at(-1);
   assert(chapter?.chapter===5,'Guardian campaign did not record The Final Storm as complete');
   button('ending-block');await show(1.3,{dt:0});
   assert(/ACCOUNTABILITY VICTORY/i.test(element('panel')?.textContent??''),'Ending did not open');
   return {objectives,impacts,gate,chapter,outcome:telemetry().provenance.outcome};
  },
  async audio({show,mark,trace,audio,recordingMs}){
   reset(1);await show(.5);
   assert(audio?.state()==='running','Start the benchmark from its button to allow browser audio');
   await audio.prepareCues();
   async function mixPhase(label,musicMuted,sfxMuted,flight=false){
    host.setAudioPreferences({muted:false,musicMuted,sfxMuted});
    mark(label);
    const startMs=recordingMs();
    const shots=qa.inputEvidence().shots;
    const audible=!musicMuted||!sfxMuted;
    let peak=0,nextCue=0,frames=0,fired=0;
    if(flight){key('KeyW',true);key('KeyE',true);}
    await show(1.35,{
     before:()=>{
      const elapsed=recordingMs()-startMs;
      if(flight&&elapsed>=800)key('KeyE',false);
      const cueDue=elapsed>=nextCue;
      if(cueDue){
       nextCue=elapsed+850;
       host.playAudioCue('fanfare');
      }
      if(cueDue||!fired)tap('Space');
     },
     after:()=>{
      frames++;
      fired=qa.inputEvidence().shots-shots;
      if(recordingMs()-startMs>=175)peak=Math.max(peak,audio.peak());
     },
     until:()=>!flight&&frames>=6&&fired>0&&recordingMs()-startMs>=1350&&(!audible||peak>=.0056)
    });
    if(flight)release();
    trace('audioMix',{label,musicMuted,sfxMuted,startMs,endMs:recordingMs(),peak,audible,fired});
    assert(fired>0,label+' did not fire a gameplay projectile');
    assert(audible?peak>=.0056:peak<=.001,label+' had unexpected game mix peak '+peak);
   }
   await mixPhase('Music only',false,true);
   await mixPhase('Music and effects muted',true,true);
   await mixPhase('Effects only',true,false);
   await mixPhase('Music and effects restored · Wingbeat and gale gameplay',false,false,true);
   return {audio:qa.audioStats()};
  },
  async corridor({show,mark,uncaptured}){
   function stage(){
    reset(12);unwrap(qa.move(-28,37));
    for(let i=0;i<10;i++)unwrap(qa.spawnTestMeteorAt(-45+i*7,13,13,3.4,'iron'));
   }
   mark('High-load city defense');
   const withoutCapture=await uncaptured(stage,4);
   stage();
   const withCapture=await show(4,{measure:true});
   assert(withoutCapture.frames===withCapture.frames,'Matched arms rendered a different number of frames');
   return {withoutCapture,withCapture,scope:'Same seeded workload, game render wall time and draw counts. Captured pass includes video composition.'};
  },
 };
 return {drills,release,reset};
}
