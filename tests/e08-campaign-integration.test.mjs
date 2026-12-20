import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import {e08ChapterIndex,e08PhaseRules,E08_FINALE_WAVE,E08_CHAPTERS} from '../src/simulation/e08-campaign-schedule.js';
import {createChapterStaging} from '../src/simulation/chapter-staging.js';
import {proposeColossusBreakup} from '../src/simulation/meteor-finale-contracts.js';
import {createMilitaryOccupation} from '../src/simulation/military-occupation.js';
const source=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');

test('production newWave performs no scripted damage on any ordinary or finale wave',()=>{
 const start=source.indexOf('function newWave('),end=source.indexOf('\nfunction reset(',start);
 assert.ok(start>=0&&end>start);
 for(let wave=1;wave<=17;wave++){
  let chapter=null,finale=0,rescue=0,powerHud=0;
  const ctx={wave, e08ChapterIndex,e08PhaseRules,E08_FINALE_WAVE,CAMPAIGN_CHAPTERS:E08_CHAPTERS,
    waveClearZoomBlend:0,chapterStaging:{mode:'chapter',chapter:0,setChapter(c){chapter=c}},
    skipChapterIntroCinematic:true,resetChapterTrafficAndCrowd(){},impactMarker:null,cars:[],
    updateAtmosphere(){},updatePowerHud(){powerHud++},sessionStats:{highestWave:0},elapsed:0,score:0,waveStats:[],rallyLoop:false,
    guardianActive:()=>true,guardianMission:()=>({title:'chapter'}),
    stormTimer:0,waveBlueMeteorsRemaining:0,waveGreenMeteorRemaining:0,waveFireStreamRemaining:0,wavePurpleRemaining:0,
    orbitalTheater:{setBattery(){},group:{}},beginMeteorEncounter(){},
    spawnFinalBoss(){finale++},easyMode:()=>false,perchDragon(){},introZoomProgress:0,paused:false,
    meteors:[],shots:[],blasts:[],debris:[],message(){},sound(){},secondaryEscortTimer:0,
    evacuationChapter:{start(){rescue++}},
    schoolFire:[],craters:[],FICTIONAL_TRAIN_SLOT:{x:0,z:0},
    ignite(){throw Error('scripted school ignition')},addCrater(){throw Error('scripted crater')},
    addStorefrontSpiderwebCrack(){throw Error('scripted crack')}};
  runInNewContext(source.slice(start,end)+'\nnewWave()',ctx,{timeout:1000});
  assert.equal(chapter,e08ChapterIndex(wave));assert.equal(finale,Number(wave===17));
  assert.equal(rescue,Number(wave>=9&&wave<=12));assert.equal(powerHud,1);
 }
});
test('chapter 4 military perimeter and chapter 5 solidarity are distinct, and chapter geometry is retired',()=>{
 const scene=new THREE.Scene(),staging=createChapterStaging(scene);
 staging.setChapter(4);assert.equal(staging.chapter,4);
 const count4=staging.group.children.length;assert.ok(count4>0);let disposed=0;
 staging.group.traverse(m=>{if(m.isMesh&&m.name==='chapter-staging-batched')m.geometry.addEventListener('dispose',()=>disposed++)});
 staging.setChapter(5);assert.equal(staging.chapter,5);assert.ok(staging.group.children.length>count4);assert.ok(disposed>0);
 staging.setChapter(1);assert.equal(staging.group.children.length,0);
});
test('canonical boss transaction recognizes explicit Wave 17, preserves legacy Wave 15 only for reference callers',()=>{
 let parent={id:'central',runId:'test',wave:17,boss:true,layer:'foreground',position:{x:0,y:300,z:0},velocity:{x:0,y:-9,z:0},hp:100,maxHp:100,fracturePhase:0};
 const contact={id:'hit',runId:'test',parentId:'central',authoritative:true,position:parent.position,kind:'intercept',hpAfter:0};
 const p=proposeColossusBreakup({parent,contact,availableSlots:8,finaleWave:17});
 assert.equal(p.children.length,8);assert.equal(p.nextPhase,3);
 assert.throws(()=>proposeColossusBreakup({parent,contact,availableSlots:8}));
 parent={...parent,wave:15};
 assert.throws(()=>proposeColossusBreakup({parent,contact,availableSlots:8,finaleWave:17}));
 assert.equal(proposeColossusBreakup({parent,contact,availableSlots:8}).children.length,8);
});
test('military natural W13–15 transitions unlock distributed stations and dispose only per-deployment geometry',()=>{
 const scene=new THREE.Scene(),dragon={position:new THREE.Vector3(0,60,15)};
 let wave=13;
 const mil=createMilitaryOccupation({scene,dragon,getWave:()=>wave,minWave:13,enableFinaleWaves:true,onDragonHit(){},onBlast(){},onMessage(){}});
 mil.update(.01,[],[]);assert.equal(mil.counts().batteries,4);
 wave=14;mil.update(.01,[],[]);assert.equal(mil.counts().rocketArrays,2);
 wave=15;mil.update(.01,[],[]);assert.equal(mil.counts().tanks,4);assert.equal(mil.counts().rocketArrays,3);
 const stations=mil.gasStates().map(v=>v.x);assert.ok(Math.min(...stations)<-300&&Math.max(...stations)>300);
 let owned=0,disposed=0,sharedDisposed=0;
 const roots=scene.children.filter(o=>o.userData.ownedMilitaryGeometry);
 for(const root of roots){for(const geo of root.userData.ownedMilitaryGeometry){owned++;geo.addEventListener('dispose',()=>disposed++)}}
 const shared=roots[0].children.find(m=>m.isMesh&&!roots[0].userData.ownedMilitaryGeometry.includes(m.geometry)).geometry;
 shared.addEventListener('dispose',()=>sharedDisposed++);
 mil.reset();mil.reset();assert.equal(disposed,owned);assert.equal(sharedDisposed,0);
 mil.update(.01,[],[]);assert.equal(mil.counts().batteries,7);mil.reset();assert.equal(sharedDisposed,0);
});

test('purple satellite ram resolves genuine contact once even with zero meteors',()=>{
 const start=source.indexOf('function updateSatelliteRam('),end=source.indexOf('\nfunction update(dt)',start);
 assert.ok(start>=0&&end>start);
 const position=new THREE.Vector3(10,340,15),sat={id:'sat',root:{position},destroyed:false};
 let calls=0,retire=0;
 const ctx={wave:17,E08_FINALE_WAVE:17,dragonEnabled:true,elapsed:1,purpleRamUntil:10,dragon:{position:position.clone()},
  orbitalTheater:{satellites:[sat],hitSatellite(target){calls++;target.destroyed=true;return true;}},
  finaleObjectives:{retire(id,reason,player){assert.equal(id,'sat');assert.equal(reason,'ram');assert.equal(player,true);retire++;}},
  score:0,purpleShieldImpact:0,sound(){},flashAt(){},cinematicFX:{shock(){}},message(){}};
 runInNewContext(source.slice(start,end)+'\nupdateSatelliteRam();updateSatelliteRam();',ctx);
 assert.equal(calls,1);assert.equal(retire,1);assert.equal(ctx.score,1000);
 assert.match(source,/dd04PumpContacts\(\);\nupdateSatelliteRam\(\);\nconst meteorColNormal/);
});
