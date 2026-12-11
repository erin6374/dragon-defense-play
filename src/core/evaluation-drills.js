import {damageStages,evaluationSeed} from './evaluation-scenarios.js';
import {districtSource,districtViews} from './evaluation-district-views.js';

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
 function reset(wave=1,difficulty='normal'){
  release();
  if(qa.isFreeFlight())unwrap(qa.toggleFreeFlight(false));
  host.leaveTraining();
  host.setDifficulty(difficulty);
  window.__DD_BENCH_RESEED(evaluationSeed);
  unwrap(qa.start(wave));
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

 const drills={
  async launch({show,mark}){
   const packageInfo=telemetry().provenance;
   const architecture=packageInfo.architecture;
   assert(architecture.admittedExpandedRecords===8517&&architecture.a04ReplacementGroups===1007,'Default architecture admission changed');
   assert(element('start')&&!element('start').disabled,'Start menu unavailable');
   mark('Menu ready');await show(1.25,{dt:0});
   button('start');await show(1.5);
   assert(qa.snap().active,'Campaign did not start from its normal menu');
   return {architecture,version:telemetry().version};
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
  async flight({show,mark}){
   reset();unwrap(qa.move(3,2.5));
   mark('Landing and ground gait');await show(2.4);
   const landing=qa.pavementEvidence();
   key('KeyD',true);await show(1.5);release();
   const gait=qa.pavementEvidence();
   mark('Takeoff, ascent and bank');
   key('KeyW',true);key('KeyD',true);await show(3);release();
   const airborne=qa.pavementEvidence();
   key('KeyS',true);await show(2.2);release();await show(1);
   assert(airborne.y>gait.y+7,'Paulo did not climb');
   assert(Math.abs(gait.x-landing.x)>1,'No ground movement observed');
   return {landing,gait,airborne,last:qa.pavementEvidence()};
  },
  async combat({show,mark}){
   reset(2);unwrap(qa.move(0,27));
   await show(1);
   for(const x of [7,15,25])unwrap(qa.spawnTestMeteorAt(x,12,14,3.2,'iron'));
   const initial=qa.inputEvidence();
   mark('Radar, meteor entry and fire');
   await show(4,{before:({index})=>{
    const live=qa.snap().meteors.find(item=>!item.grounded);
    if(live&&index%5===0&&aim([live.x,live.y,live.z]))tap('Space');
   }});
   const fired=qa.inputEvidence();
   mark('Gale and gas release');
   key('KeyE',true);await show(1.6);key('KeyE',false);await show(2);
   key('KeyF',true);await show(.5);key('KeyF',false);await show(2);
   const actions=qa.inputEvidence();
   assert(fired.shots>initial.shots,'No fire projectile emitted');
   assert(actions.gustId>initial.gustId,'Gale did not deploy');
   assert(actions.gasCooldown>0||qa.gasWakeEvidence().clouds>0,'Gas did not deploy');
   return {shots:fired.shots-initial.shots,gusts:actions.gustId-initial.gustId,gasCooldown:actions.gasCooldown,meteorSamples:qa.progressionGate()};
  },
  async vitals({show,mark}){
   reset(2);unwrap(qa.move(0,35));await show(.7);
   const starting=qa.snap().dragon;
   host.stageInjury();await show(1);
   const injury=qa.snap().dragon;
   mark('Regeneration and school shield');
   host.stageSchoolShield();await show(5.5);
   const recovered=qa.snap();
   mark('Defeat aftermath');host.stageDefeat();await show(4);
   assert(injury.health<starting.health&&recovered.dragon.health>injury.health&&recovered.schoolShield.energy>0,'Health, regen or shield contract was not observed');
   assert(!qa.snap().active&&/GAME OVER/i.test(element('panel')?.textContent??''),'Defeat result did not appear');
   return {starting,injury,recovered:recovered.dragon,shield:recovered.schoolShield,outcome:telemetry().provenance.outcome};
  },
  async destruction({show,mark}){
   reset();button('start-sandbox-direct');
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
   await show(4);
   const impact=qa.getSchoolDamage();
   mark('Crater, active fire and water main');
   const originalWater=qa.waterVisualAudit().enabled;
   let water,fires,craters;
   try{
    qa.setCinematicVisualOptions({waterVisuals:true,ruptureSpray:true});
    qa.igniteAt(0,3,8);qa.triggerWaterMain(8,12,3.2);await show(5);
    water=qa.waterVisualAudit();fires=qa.getFiresCount();craters=qa.getCraterUniforms().length;
   }finally{qa.setCinematicVisualOptions({waterVisuals:originalWater,ruptureSpray:originalWater});}
   assert(impact>before||qa.getDebrisCount()>0,'No physical school impact observed');
   assert(craters>0&&fires>0&&water.enabled&&water.waterOnly>0,'Fire, crater or water rupture missing from live scene');
   return {impact,water,fires,craters};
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
   for(const view of districtViews){
    mark('Mapped corridor · '+view.route);
    unwrap(qa.move(view.x,9));qa.setCameraPan(view.x);
    await show(1.45);
    const {dragon,camera}=qa.snap();
    assert(Math.abs(dragon.x-view.x)<1.5&&Math.abs(camera.scroll-view.x)<1.5,'Mapped corridor coordinates were clamped: '+view.route);
    stations.push({...view,dragon,camera:{x:camera.x,y:camera.y,z:camera.z,scroll:camera.scroll}});
   }
   return {admission,day:day.atmosphere,night:night.atmosphere,camera:qa.adaptiveCameraState(),stations,districtSource};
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
  async progression({show}){
   reset(3);
   const samples=[];
   await show(15,{after:({index})=>{if(index%15===0)samples.push(qa.progressionGate());}});
   assert(samples.some(s=>s.gate==='entries'),'No Wave 3 entries observed');
   assert(qa.snap().meteors.length||samples.some(s=>s.meteor),'No live barrage observed');
   return {samples};
  },
  async rescue({show,mark,trace}){
   reset(7,'easy');
   const samples=[],phases=new Set();
   let crewId=null,previous=null;
   await show(71,{
    before:({index})=>{
     const s=host.rescueFrame();
     if(!s.activeGame)return;
     const {dragon,chopperPos,phase,departure}=s;
     if(['approach','loading','escort'].includes(phase)){
      const dx=chopperPos[0]-dragon[0],dy=chopperPos[1]+(phase==='escort'?4:8)-dragon[1];
      key('KeyA',dx< -10);key('KeyD',dx>10);
      key('KeyW',dy>4);key('KeyS',dy< -4);
      if(phase==='escort'&&index%5===0){
       const threats=qa.snap().meteors.filter(m=>!m.grounded&&m.hp>0);
       threats.sort((a,b)=>distance([a.x,a.y,a.z],chopperPos)-distance([b.x,b.y,b.z],chopperPos));
       const m=threats[0];
       if(m&&aim([m.x,m.y+(m.vy??-10)*Math.min(.5,distance([m.x,m.y,m.z],dragon)/64),m.z]))tap('Space');
      }
     }else if(departure.active)release();
    },
    after:({index,timestamp})=>{
     const s=host.rescueFrame();
     if(s.phase==='idle')return;
     if(!phases.has(s.phase)){phases.add(s.phase);mark('Chinook '+s.phase);}
     crewId??=s.aircraftId;
     if(index%2===0){samples.push({timestamp,...s});trace('aircraft',samples.at(-1));}
     if(previous?.aircraftId===s.aircraftId&&previous.departure.visible&&s.departure.visible)
      assert(distance(previous.chopperPos,s.chopperPos)<=4,'Chinook position jumped between frames');
     if(['approach','loading','escort','safe_escaped'].includes(s.phase)&&s.inFrustum)
      assert(s.departure.visible,'Chinook disappeared inside the player view');
     previous=s;
    },
    until:()=>Boolean(previous?.retirementReason||previous?.totalCrashed||previous&&!previous.activeGame),
   });
   release();
   assert(previous?.totalEscaped===1&&previous.retirementReason==='outside-player-view','Safe departure incomplete, last phase '+previous?.phase);
   assert(samples.every(s=>s.aircraftId===crewId),'Foreground aircraft identity changed');
   for(const phase of ['approach','loading','escort'])
    assert(samples.some(s=>s.phase===phase&&s.inFrustum&&s.departure.visible),'Phase missing in normal player view: '+phase);
   assert(samples.some(s=>s.departure.active&&s.inFrustum&&s.departure.visible),'No visible post-reward departure');
   return {aircraftId:crewId,samples,outcome:previous.retirementReason};
  },
  async 'rescue-failure'({show,mark}){
   reset(7);qa.startSecondaryEscort();
   await show(10.5);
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
   for(let wave=1;wave<15;wave++){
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
  async finale({show,mark}){
   reset(15);qa.clearMeteors();unwrap(qa.activatePowerup('mega_fire_breath'));
   const satellites=window.__DD_ORBITAL_THEATER.satellites;
   assert(satellites.length===12,'Unexpected satellite array');
   for(const [index,satellite] of satellites.entries()){
    if(satellite.destroyed)continue;
    mark('Satellite '+(index+1)+' / 12');
    for(let attempt=0;attempt<8&&!satellite.destroyed;attempt++){
     const p=satellite.root.position;
     unwrap(qa.move(p.x,275));await show(.1);
     const offset=p.z<0?(attempt%2===0?-25:25):-14;
     qa.setCameraPan(p.x);unwrap(qa.move(p.x+offset,p.y-1));
     unwrap(qa.activatePowerup('mega_fire_breath'));
     await show(.55,{before:()=>{
      const future=p.clone(),{dragon,elapsed}=qa.snap();
      if(p.z<0){
       const travel=Math.hypot(p.x-dragon.x,p.y-dragon.y,p.z-dragon.z)/120+.08;
       const t=elapsed+travel,dodge=-Math.sign(offset)*32+Math.sin(t*4+satellite.baseX)*20;
       future.x=satellite.baseX+dodge+(satellite.dodgeX-dodge)*Math.exp(-2.5*travel);
       future.y=satellite.baseY+Math.cos(t*3.5+satellite.baseX)*14;
      }
      host.fireAt(future.x,future.y,future.z);
     }});
    }
   }
   await show(3);
   assert(satellites.every(s=>s.destroyed)&&element('ending-block'),'Satellite victory did not trigger');
   button('ending-block');await show(1.3,{dt:0});
   assert(/ACCOUNTABILITY VICTORY/i.test(element('panel')?.textContent??''),'Ending did not open');
   return {satellites:satellites.map(s=>s.destroyed),outcome:telemetry().provenance.outcome};
  },
  async audio({show,mark}){
   reset(1);await show(.5);
   mark('Fire, wingbeat and gale cues');tap('Space');
   key('KeyW',true);await show(1.2);release();
   key('KeyE',true);await show(1.2);key('KeyE',false);await show(2);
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
