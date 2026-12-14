// C19 opening scheduler audit. Actual extracted spawn/progression rules, mocked renderer/target and fixed simulation; not runtime play.
import {readFileSync} from 'node:fs';
function runOpeningAudit(game,fire,balance,targetSource){
 const assert=(ok,msg)=>{if(!ok)throw Error(msg);},close=(a,b)=>Math.abs(a-b)<1e-8;
 const extract=(start,end)=>{const a=game.indexOf(start),z=game.indexOf(end,a+1);assert(a>=0&&z>a,'missing '+start);return game.slice(a,z);};
 const load=(src,names)=>new Function(src.replaceAll('export ','')+'\nreturn {'+names.join(',')+'};')();
 const {openingMeteorWave,getWave1SpawnConfig}=load(fire,['openingMeteorWave','getWave1SpawnConfig']);
 const {waveBudget}=load(balance,['waveBudget']);
 const {chooseMeteorTarget}=load(targetSource,['chooseMeteorTarget']);
 const difficultyCode=extract('const difficulty=()=>','const easyMode=()=>');
 const spawn=extract('function spawnMeteor(random=','function spawnFragmentMeteor(');
 const progress=extract('function updateWaveProgress(dt,','function newWave(){');
 const make=new Function('openingMeteorWave','getWave1SpawnConfig','waveBudget','chooseMeteorTarget','mode','w','seed','spawnCode','progressCode','difficultyCode',`
 let state=seed>>>0;const math=Object.create(Math);math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const Math=math; // shadow only inside the actual source functions
 ` .replace('const math=Object.create(Math);','const math=Object.create(globalThis.Math);')+`
 let wave=w,remaining=openingMeteorWave(w).count,spawnTimer=w===1?4.5:mode==='easy'?2:.7,stormTimer=0,between=0,wave1SpawnIndex=0;
 const guardianActive=()=>false;
 let freeFlightMode=false,chapterSettlement={active:false},active=true,paused=false,tacticalTrialActive=false,rallyLoop=false,rallyRecoveryChoice=false,rallyShieldQueued=false;
 let trainingMissions={isActive:()=>false},evacuationChapter={isActive:()=>false};
 let wavePurpleRemaining=0,waveFireStreamRemaining=0,waveGreenMeteorRemaining=0,waveBlueMeteorsRemaining=0,MAX_PLAYABLE_METEORS=24;
 const readCampaignDifficulty=()=>mode,easyMode=()=>mode==='easy';
 `+difficultyCode+`
 const meteors=[],neighborhood={targetBuildings:[]},schoolBounds={max:{z:0}};
 const schoolTarget=()=>({x:0,y:10,z:-.5});
 // Deterministic identical target and entry across modes isolates the live flight/HP rule.
 chooseMeteorTarget=schoolTarget;
 class Vec{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}normalize(){return this.multiplyScalar(1/globalThis.Math.hypot(this.x,this.y,this.z))}multiplyScalar(k){this.x*=k;this.y*=k;this.z*=k;return this}clone(){return new Vec(this.x,this.y,this.z)}}
 const THREE={Vector3:Vec,MathUtils:{clamp:(v,a,b)=>globalThis.Math.min(b,globalThis.Math.max(a,v))}};
 const createPlayableRock=()=>({position:new Vec(),scale:new Vec(1,1,1),getObjectByName:()=>null});
 const moltenMaterial={},flamingMaterial={},fastImpactMaterial={},scene={add(){}},meteorEntryHeight=()=>130;
 let battery=1;const orbitalTheater={getBattery:()=>battery,setBattery:v=>battery=v,blastLaserAt(){}};
 const message=()=>{},sound=()=>{},isChapterEnd=v=>v===2||v===5||v===10||v===14;
 let transitions=0,settlements=0;const updateHud=()=>{},newWave=()=>transitions++,beginChapterSettlement=()=>settlements++;
 `+spawn+progress+`
 return {initial(){if(wave===1&&spawnMeteor(Math.random,openingMeteorWave(wave)))remaining--;},step:dt=>updateWaveProgress(dt),state:()=>({remaining,spawnTimer,between,battery,wave,transitions,settlements,roots:meteors.map(m=>({size:m.size,hp:m.hp,kind:m.kind,massive:m.isMassive,colossus:m.colossus,pickup:m.isPowerup,vy:m.vel.y,speed:globalThis.Math.hypot(m.vel.x,m.vel.y,m.vel.z),x:m.mesh.position.x}))}),cap(){while(meteors.length<24)meteors.push({grounded:false,mesh:{position:new Vec()},vel:new Vec()});},releaseSlot(){meteors.pop()},clear(){meteors.length=0;}};
 `);
 const rows=[],checks=[],test=(name,fn)=>{fn();checks.push(name);};
 test('opening count table and six-stage config pinned',()=>{assert([1,2,3,4].map(w=>openingMeteorWave(w).count).join(',')==='6,8,12,16','counts');assert(getWave1SpawnConfig(0).colossus&&getWave1SpawnConfig(1).isMassive&&getWave1SpawnConfig(2).isMassive,'stage');});
 for(const mode of ['easy','normal','hard'])for(let w=1;w<=4;w++){
  const api=make(openingMeteorWave,getWave1SpawnConfig,waveBudget,chooseMeteorTarget,mode,w,123456,spawn,progress,difficultyCode);
  api.initial();const initial=api.state(),times=w===1?[0]:[];let clock=0,previous=initial.roots.length;
  test(mode+' wave '+w+' exact budget, spawn intervals, no premature progression',()=>{
   assert(initial.remaining===openingMeteorWave(w).count-(w===1?1:0),'initial budget');
   while(api.state().remaining>0&&clock<90){api.step(.025);clock+=.025;const s=api.state();if(s.roots.length>previous){times.push(clock);previous=s.roots.length;}assert(s.transitions===0&&s.settlements===0,'premature');}
   const final=api.state();assert(final.remaining===0&&final.roots.length===openingMeteorWave(w).count,'budget');assert(close(times[0],w===1?0:mode==='easy'?2:.7)||Math.abs(times[0]-(w===1?0:mode==='easy'?2:.7))<=.026,'initial time');
   if(w===1)assert(times[1]>=4.5-.026&&times[1]<=4.5+.026,'second wave1 root');
   for(let i=w===1?2:1;i<times.length;i++)assert(times[i]-times[i-1]>=2.4-.026&&times[i]-times[i-1]<=2.9+.026,'recurring interval');
   assert(final.roots.every(m=>m.vy<0&&!m.pickup),'opening root types');
   if(w===1)assert(final.roots[0].size===13.5&&final.roots[0].hp===7&&final.roots[1].hp===5&&final.roots[2].hp===5,'live hp');
   api.step(4);assert(api.state().between===0&&api.state().transitions===0&&api.state().settlements===0,'airborne hold');
   api.clear();api.step(2.5);assert(api.state().transitions===0&&api.state().settlements===0,'early recovery');
   api.step(.4);const end=api.state();assert(w===2?end.settlements===1:end.transitions===1,'recovery');
   rows.push({mode,wave:w,roots:final.roots.length,firstSeconds:+times[0].toFixed(3),lastSeconds:+times.at(-1).toFixed(3),firstRoot:final.roots[0]});
  });
 }
 test('cap failure does not spend opening budget and retries after 0.25 seconds',()=>{const api=make(openingMeteorWave,getWave1SpawnConfig,waveBudget,chooseMeteorTarget,'normal',2,99,spawn,progress,difficultyCode);api.cap();api.step(1);const blocked=api.state();assert(blocked.remaining===8&&blocked.roots.length===24&&blocked.spawnTimer===.25,'cap');api.releaseSlot();api.step(.25);assert(api.state().remaining===7&&api.state().roots.length===24,'retry');});
 test('same opening seed has unchanged root count and difficulty speed ratios',()=>{const [easy,normal,hard]=['easy','normal','hard'].map(m=>rows.find(x=>x.mode===m&&x.wave===1));assert(close(easy.firstRoot.speed/normal.firstRoot.speed,.4)&&close(hard.firstRoot.speed/normal.firstRoot.speed,2.2),'ratios');assert(easy.roots===normal.roots&&hard.roots===normal.roots,'counts');});
 test('real target selector school threshold distinguishes modes',()=>{const front={x:100,z:0,w:8,h:10,d:8,front:4,damage:0};for(const [mode,p] of [['easy',.10],['normal',.18],['hard',.30]]){for(const [roll,school] of [[p-.001,true],[p+.001,false]]){let first=true;const t=chooseMeteorTarget([front],0,()=>{if(first){first=false;return roll;}return .5;},mode);assert(school?Math.abs(t.x)<10:t.x>90,mode+' threshold');}}});
 return {checks,rows};
}
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const result=runOpeningAudit(read('src/game.js'),read('src/simulation/fireball-balance.js'),read('src/core/balance.js'),read('src/simulation/meteor-target.js'));
for(const c of result.checks)console.log('PASS '+c);console.log(JSON.stringify(result,null,2));
