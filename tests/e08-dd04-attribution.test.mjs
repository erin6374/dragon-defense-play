import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {test} from 'node:test';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const src=fs.readFileSync(path.join(root,'src/game.js'),'utf8');
const load=p=>import(pathToFileURL(path.join(root,'src',p)));
const {encounterFragmentPlan}=await load('simulation/meteor-encounters.js');
const {meteorSplitPlan}=await load('simulation/fireball-balance.js');
const {proposeColossusBreakup}=await load('simulation/dd04/recovered/meteor-finale-contracts.js');
const {createMeteorContactTransactions}=await load('simulation/dd04/meteor-contact-transaction.js');
const grab=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j)};
const plan=new Function('encounterFragmentPlan','meteorSplitPlan','proposeColossusBreakup',grab('function dd04PlanContact(', 'function dd04CreateChild(')+';return dd04PlanContact;')(encounterFragmentPlan,meteorSplitPlan,proposeColossusBreakup);
const identity=grab('let dd04LegacyRootSequence=0;','// Included inside game.js');
const contact=grab('function dd04InputId(', 'function dd04PlanContact(');
const ram=grab(' const distToDragon=m.mesh.position.distanceTo(dragon.position);',' const entryCrossing=crossEntryHeight');
test('separate untagged orbital/hunter roots get distinct ram contact ids and terminal commits',()=>{
 const scene={children:[],add(o){this.children.push(o);o.parent=this},remove(o){this.children.splice(this.children.indexOf(o),1);o.parent=null}};
 const meteors=Array.from({length:2},()=>({size:1,hp:1,mesh:{position:{x:0,y:20,z:0,distanceTo:()=>0}},vel:{x:0,y:-9,z:0},target:{x:0,y:0,z:0}}));
 meteors.forEach(m=>scene.add(m.mesh));const committed=[];
 const tx=createMeteorContactTransactions({runId:'r',capacity:4,meteors,scene,plan,createChild:()=>{throw Error('unexpected')},onCommit:p=>committed.push(p.contact.id)});
 const run=new Function('dd04Contacts','meteors',`const dd04InputIds=new WeakMap();let dd04ContactSequence=0;
 const dragon={position:{}},dragonEnabled=true,elapsed=2,purpleRamUntil=0,dragonVelX=24,dragonVelY=0,isBoosting=true,isDiving=false,dragonLeavingRoof=true,paved=false,dragonStun=0,diveEnergy=0;
 const dd04Offer=c=>dd04Contacts.submit(c);
 ${identity}${contact}
 for(const m of meteors){${ram}}`);run(tx,meteors);tx.pump();
 assert.equal(committed.length,2);assert.equal(new Set(committed).size,2);assert.equal(meteors.length,0);
});
const exit=grab('  if(m.mesh.position.y>(guardianActive()?meteorWorldTop:115)', '  if(performanceLab.isEnabled(\'helicopters\'))');
function ceiling(wind, pending=false){
 const m={size:2,hp:2,mesh:{position:{x:4,y:376,z:0,toArray:()=>[4,376,0]}},vel:{x:0,y:9,z:0,toArray:()=>[0,9,0]},target:{x:4,y:0,z:0},...(wind?{windPushedTime:0}:{})};
 const meteors=[m],calls=[];
 const run=new Function('m','meteors','calls','pending',`let score=0;const sessionStats={intercepts:0};const i=0,meteorWorldTop=375,elapsed=5,guardianActive=()=>true,guardianEndangersBlock=()=>true;
 const dd04Offer=c=>{calls.push(c);return {accepted:true,status:pending?'caller-retained':'queued'}};
 const dd04Contacts={runId:'r'},dd04InputIds=new WeakMap();let dd04ContactSequence=0;
 const dragonLeavingRoof=true,paved=false,dragonStun=0,dragonVelX=0,dragonVelY=0,diveEnergy=0;
 const guardianAward=()=>{},sound=()=>{},cinematicFX={shock(){}},flashAt=()=>{},message=()=>{},updateHud=()=>{},remove=(a,i)=>a.splice(i,1);
 ${identity}${contact}
 for(let k=0;k<1;k++){${exit}}
 return {score,intercepts:sessionStats.intercepts,live:meteors.length,ballistic:m.dd04BallisticReturn};`);
 return {result:run(m,meteors,calls,pending),calls};
}
test('non-gale upward collision does not retire a threat or claim player credit',()=>{
 const {result,calls}=ceiling(false);assert.equal(result.live,1);assert.equal(result.score,0);assert.equal(result.intercepts,0);assert.equal(result.ballistic,true);assert.equal(calls.length,0);
});
test('genuine gale escape goes through retained authority, not direct retirement or immediate scoring',()=>{
 const {result,calls}=ceiling(true,true);assert.equal(result.live,1);assert.equal(result.score,0);assert.equal(calls.length,1);assert.equal(calls[0].source,'redirect');assert.equal(calls[0].player,true);
 const p=plan(calls[0].parent,calls[0],0);assert.deepEqual(p.children,[]);assert.equal(p.hp,0);
});
test('redirect terminal commit awards exactly once and retires finale objective without intercept powerups',()=>{
 const scene={children:[],add(o){this.children.push(o);o.parent=this},remove(o){this.children.splice(this.children.indexOf(o),1);o.parent=null}};
 const m={id:'m',size:3,hp:3,mesh:{},vel:{x:0,y:8,z:0},target:{x:0,y:0,z:0},finaleId:'orbital'};
 const gr={id:'root',live:new Set([m]),failed:false};m.guardianRoot=gr;scene.add(m.mesh);const meteors=[m],awards=[],retired=[];
 const callback=grab('function dd04CommittedContact(', 'const dd04Contacts=');
 const h=new Function('meteors','awards','retired',`let score=0;const sessionStats={intercepts:0};
 const elapsed=5,finaleObjectives={retire:(...a)=>retired.push(a)},motionQA=false;
 const guardianAward=(...a)=>awards.push(a),sound=()=>{},cinematicFX={shock(){}},flashAt=()=>{},message=()=>{},updateHud=()=>{};
 const THREE={Vector3:class{constructor(x,y,z){Object.assign(this,{x,y,z})}}};
 ${callback};return {commit:dd04CommittedContact,stats:()=>({score,intercepts:sessionStats.intercepts})}`)(meteors,awards,retired);
 const tx=createMeteorContactTransactions({runId:'r',capacity:4,meteors,scene,plan,createChild:()=>{throw Error('unexpected')},onCommit:h.commit});
 const c={runId:'r',id:'redirect:m',parent:m,damage:3,source:'redirect',player:true,position:{x:0,y:400,z:0},velocity:{x:0,y:8,z:0},redirection:{exit:'world-ceiling'}};
 tx.submit(c);tx.submit(c);tx.pump();tx.submit(c);tx.pump();
 assert.equal(meteors.length,0);assert.equal(retired.length,1);assert.equal(awards.length,1);assert.equal(awards[0][1],'redirect');assert.deepEqual(h.stats(),{score:250,intercepts:1});
});
