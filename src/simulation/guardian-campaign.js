import { E08_CHAPTERS } from './e08-campaign-schedule.js';

export const GUARDIAN_CHAPTERS=Object.freeze([
 {start:1,title:'First Contact',missions:['Save Tech Freire','Protect Susquehanna'],crest:'Drive the storm away from Tech Freire'},
 {start:3,title:'The Evacuation',missions:['Clear the first landing site','Protect the evacuation corridor','Cover the departure route'],crest:'Keep the evacuation routes open'},
 {start:6,title:'City Under Siege',missions:['Cross the dusk storm','Escort the paired evacuation','Protect the burning district','Hold the rescue line','Cover the responders'],crest:'Keep the city’s responders safe'},
 {start:11,title:'Against All Odds',missions:['Break through the occupation','Defend the dispersed landing sites','Escort all six transports','Hold the district perimeter'],crest:'Protect the city through the last ground assault'},
 {start:15,title:'The Final Storm',missions:['Destroy the orbital array'],crest:'Clear the skies and save Philadelphia'}
]);

export const E08_GUARDIAN_CHAPTERS=Object.freeze(E08_CHAPTERS.map(c=>({
 start:c.start,
 title:c.guardianTitle,
 missions:c.missions,
 crest:c.crest
})));

export const GUARDIAN_ABILITIES=Object.freeze({
 fire:{label:'Sustained fire',cost:30,cooldown:11},
 shield:{label:'School shield',cost:40,cooldown:15},
 flight:{label:'Extended burst',cost:24,cooldown:8}
});
export const GUARDIAN_SPECIALTIES=Object.freeze({
 fire:{label:'Fire and wind',detail:'Sustained fire lasts longer'},
 shield:{label:'Defense and rescue',detail:'The Guardian shield lasts longer'},
 flight:{label:'Flight and precision',detail:'Extended bursts cost less charge'}
});

export function guardianMission(wave, options={}){
 const table=options?.campaign==='e08'?E08_GUARDIAN_CHAPTERS:GUARDIAN_CHAPTERS;
 let chapter=table.length-1;
 while(chapter>0&&wave<table[chapter].start)chapter--;
 const entry=table[chapter];
 const mission=wave-entry.start;
 return {chapter:chapter+1,title:entry.title,mission:mission+1,missions:entry.missions.length,
  objective:entry.missions[mission]??entry.crest,crest:entry.crest};
}

export function guardianRecovery(wave,difficulty){
 return wave<=2?7:difficulty==='easy'?10:difficulty==='hard'?6:8;
}

// The parent scheduler still owns spawning, capacity, forecasts, and real
// contacts. This function arranges its existing entries into readable fronts.
export function paceGuardianEncounter(encounter,wave,difficulty,seed,{campaign='e07'}={}){
 if(!encounter)return encounter;
 const easy=difficulty==='easy',hard=difficulty==='hard';
 const mixed=((seed>>>0)^Math.imul(wave,0x9e3779b1))>>>0;
 // The evacuation schedule already supplies independent staggered fronts.
 if(encounter.evacuationCorridor)return {...encounter,seed:seed>>>0,warningLead:easy?10:hard?7:9};
 const separation=wave<=2?0:(easy?5:hard?3:4)+(mixed%3)*.5;
 const setup=wave===1?2:wave===2?3.5:wave<=5?6:7;
 const first=encounter.barrages[0].time;
 const entries=encounter.entries.map(entry=>{
  const time=setup+(entry.time-first)+(entry.barrage-1)*separation;
  return {...entry,time};
 });
 const barrages=encounter.barrages.map((row,index)=>({...row,time:setup+row.time-first+index*separation}));
 if(wave===2){
  const lead=entries[0],regional=entries[1],climax=barrages.at(-1).time+26;
  barrages.push({time:climax,parents:2});
  entries.push({...regional,time:climax,barrage:3,side:-regional.side},
   {...lead,time:climax+4.5,barrage:3,size:12.5,flightSpeed:18,hp:3,fragmentDepth:1});
 }
 // Give the player a distinct aiming window between stacked arrivals.
 // Keep each front's first warning, supply order, count and chapter gates.
 if(campaign==='e08'&&wave>=5&&wave<=16){
  const spacing=(easy?1.32:hard?.94:1.15)-(wave>=13?.1:0);
  let slot=0,last=0;
  for(const entry of entries){
   if(last!==entry.barrage){slot=0;last=entry.barrage;}
   entry.time=barrages[last-1].time+spacing*slot++;
   // Extra regional rocks approach from a neighboring sector. Both
   // the forecast and launch consume the same route index.
   if(entry.stage==='parent'&&entry.lane!=='school'&&slot>3)entry.routeStep=1;
  }
 }
 return {...encounter,entries,barrages,warningLead:wave<=2?6:easy?10:hard?7:9,seed:seed>>>0};
}

const AWARDS=Object.freeze({intercept:9,'early-intercept':13,redirect:16,rescue:14,fire:7});
const clone=value=>JSON.parse(JSON.stringify(value));
export function createGuardianCampaign(){
 let seed,charge,specialty,seen,cooldowns,events,chapters,phase,lastWave;
 function reset(value=0){
  seed=value>>>0;charge=0;specialty=null;seen=new Set();cooldowns={};events=[];chapters=[];phase=null;lastWave=0;
 }
 function award(id,kind,at,details=null,{kinetic=false}={}){
  const value=AWARDS[kind];
  if(!value||typeof id!=='string'||!id||seen.has(id))return false;
  seen.add(id);
  const bonus=kinetic===true&&(kind==='intercept'||kind==='early-intercept')?4:0;
  const amount=Math.min(value+bonus,100-charge);charge+=amount;
  events.push({event:'earned',id,kind,at,amount,charge,details,...(bonus?{kineticBonus:Math.max(0,amount-value)}:{})});
  return true;
 }
 function cost(key){return GUARDIAN_ABILITIES[key]?.cost-(key==='flight'&&specialty==='flight'?6:0);}
 function available(key,at){return Boolean(GUARDIAN_ABILITIES[key]&&charge>=cost(key)&&at>=(cooldowns[key]??0));}
 function spend(key,at){
  if(!available(key,at))return false;
  const amount=cost(key);charge-=amount;
  cooldowns[key]=at+GUARDIAN_ABILITIES[key].cooldown;
  events.push({event:'spent',kind:key,at,amount,charge});
  return true;
 }
 function observe(wave,at,state){
  const next=state.recovery?'recovery':state.finale&&state.finalThreats?'resolution':state.finale?'peak':
   state.escort?'complication':state.pending&&!state.live?(state.warning===false?'setup':'telegraph'):
   state.pending?'build':state.live?'peak':'resolution';
  if(next!==phase||wave!==lastWave){
   phase=next;lastWave=wave;events.push({event:'phase',wave,at,phase,pending:state.pending,live:state.live});
  }
  return phase;
 }
 function finish(wave,at,world,options={}){
  const {chapter,title}=guardianMission(wave,options);
  if(chapters.some(row=>row.chapter===chapter))return null;
  const previousAt=chapters.at(-1)?.at??0;
  const interventions=events.filter(event=>event.event==='earned'&&event.at>=previousAt);
  const row={chapter,title,at,school:world.school,block:world.block,passengers:
   interventions.filter(event=>event.kind==='rescue').reduce((sum,event)=>sum+(event.details?.passengers??0),0),
   interventions:interventions.length};
  chapters.push(row);
  return row;
 }
 function choose(key,at){
  if(!Object.hasOwn(GUARDIAN_SPECIALTIES,key)||!chapters.length||chapters.at(-1).specialty)return false;
  specialty=key;chapters.at(-1).specialty=key;events.push({event:'specialty',kind:key,at});return true;
 }
 function snapshot(){return {seed,charge,specialty,phase,cooldowns:{...cooldowns},chapters:clone(chapters),events:clone(events)};}
 function restore(state){
  reset(state.seed);charge=state.charge;specialty=state.specialty;phase=state.phase;
  chapters=clone(state.chapters);events=clone(state.events);cooldowns={...state.cooldowns};
  lastWave=events.findLast(event=>event.event==='phase')?.wave??0;
  seen=new Set(events.filter(event=>event.event==='earned').map(event=>event.id));
 }
 reset();
 return {reset,award,cost,available,spend,observe,finish,choose,snapshot,restore,
  get seed(){return seed;},get phase(){return phase;},get charge(){return charge;},get specialty(){return specialty;}};
}
