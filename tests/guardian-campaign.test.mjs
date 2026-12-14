import assert from 'node:assert/strict';
import test from 'node:test';
import {createGuardianCampaign,guardianMission,guardianRecovery,paceGuardianEncounter} from '../src/simulation/guardian-campaign.js';
import {createMeteorEncounter,meteorBarrageWarning} from '../src/simulation/meteor-encounters.js';

test('Five chapters retain a complete mission mapping over production encounter IDs',()=>{
 assert.deepEqual([1,3,6,11,15].map(wave=>guardianMission(wave).title),[
  'First Contact','The Evacuation','City Under Siege','Against All Odds','The Final Storm']);
 for(let wave=1;wave<=15;wave++){
  const row=guardianMission(wave);
  assert.ok(row.objective&&row.mission<=row.missions);
  assert.ok(guardianRecovery(wave,'normal')>=5&&guardianRecovery(wave,'normal')<=15);
 }
});

test('The existing scheduler retains the same threats and trajectories under seeded pacing',()=>{
 const classic=createMeteorEncounter(8,'normal',{physical:true});
 const plan=paceGuardianEncounter(classic,8,'normal',314);
 assert.deepEqual(plan,paceGuardianEncounter(classic,8,'normal',314));
 assert.deepEqual(plan.entries.map(({time,...entry})=>entry),classic.entries.map(({time,...entry})=>entry));
 assert.equal(plan.entries.length,classic.entries.length);
 assert.ok(plan.barrages.at(-1).time>classic.barrages.at(-1).time);
 assert.ok(meteorBarrageWarning(plan));
 assert.equal(createMeteorEncounter(15,'normal'),null);
});

test('Verified Guardian events are bounded and deduplicated across checkpoint retry',()=>{
 const state=createGuardianCampaign();
 state.reset(314);
 assert.equal(state.spend('fire',0),false);
 assert.equal(state.award('motion:1','movement',1),false);
 assert.equal(state.award('meteor:1','early-intercept',1),true);
 assert.equal(state.award('meteor:1','redirect',2),false);
 for(let i=0;i<10;i++)state.award('transport:'+i,'rescue',3+i,{passengers:5});
 assert.equal(state.charge,100);
 assert.ok(state.spend('shield',20));
 assert.equal(state.charge,60);
 assert.equal(state.available('shield',34),false);
 assert.equal(state.available('shield',35),true);
 assert.equal(state.spend('shield',20.1),false);
 const chapter=state.finish(5,25,{school:75,block:88});
 assert.equal(chapter.passengers,50);
 assert.equal(state.finish(5,26,{school:70,block:86}),null);
 assert.ok(state.choose('flight',26));
 assert.equal(state.cost('flight'),18);
 const checkpoint=state.snapshot();
 state.reset(0);state.restore(checkpoint);
 assert.equal(state.charge,60);
 assert.equal(state.award('transport:1','rescue',30,{passengers:5}),false);
 assert.equal(state.specialty,'flight');
});

test('Phase trace follows actual live pressure and resolved objectives',()=>{
 const state=createGuardianCampaign();
 assert.equal(state.observe(3,0,{pending:2,live:0,warning:false}),'setup');
 assert.equal(state.observe(3,1,{pending:2,live:0}),'telegraph');
 assert.equal(state.observe(3,4,{pending:2,live:1}),'build');
 assert.equal(state.observe(3,8,{pending:1,live:1,escort:true}),'complication');
 assert.equal(state.observe(3,28,{live:1}),'peak');
 assert.equal(state.observe(3,32,{live:0}),'resolution');
 assert.equal(state.observe(3,33,{recovery:true}),'recovery');
 assert.equal(state.snapshot().events.length,7);
});
