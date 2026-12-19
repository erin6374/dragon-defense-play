import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createGuardianCampaign,guardianMission,GUARDIAN_ABILITIES} from '../src/simulation/guardian-campaign.js';

const source=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/ui/game-hud.css',import.meta.url),'utf8');
const start=source.indexOf('function updateGuardianHud('),end=source.indexOf('function activateGuardianAbility(',start);
const element=()=>({textContent:'',value:0,disabled:false,hidden:false,classes:new Set(),classList:{toggle(){}}});

test('Guardian HUD reflects actual available charge, earned awards, spending, burst cooldown and paused state',()=>{
 const guardian=createGuardianCampaign(),meter=element(),numeric=element(),objective=element(),benefit=element(),panel=element();
 const buttons=Object.keys(GUARDIAN_ABILITIES).map(key=>({...element(),dataset:{guardianAbility:key}}));
 for(const button of buttons)button.classList={toggle:(token,on)=>on?button.classes.add(token):button.classes.delete(token)};
 const context={
  guardian,guardianChargeMeter:meter,guardianChargeText:numeric,guardianPanel:panel,guardianButtons:buttons,
  guardianActive:()=>true,active:true,playTrainingMode:false,cinematicActive:false,campaignOnboarding:{current:false},
  guardianMission,wave:7,paused:false,elapsed:10,guardianBriefing:null,flightBurst:{cooldown:0},
  GUARDIAN_ABILITIES,guardianHotkeys:{fire:'1',shield:'2',flight:'3'},document:{getElementById:id=>id==='guardian-objective'?objective:benefit},
  setHudText:(node,value)=>node.textContent=String(value),setHudProperty:(node,key,value)=>node[key]=value
 };
 runInNewContext(source.slice(start,end)+'\nthis.update=updateGuardianHud;',context);
 context.update();assert.equal(numeric.textContent,'0 / 100');assert.equal(meter.value,0);assert.ok(buttons.every(b=>b.disabled));
 assert.equal(panel.hidden,false);assert.equal(objective.textContent,guardianMission(7,{campaign:'e08'}).objective);
 for(let i=0;i<3;i++)guardian.award('test-'+i,'early-intercept',10);
 context.update();assert.equal(meter.value,39);assert.equal(numeric.textContent,'39 / 100');
 const fire=buttons.find(b=>b.dataset.guardianAbility==='fire'),shield=buttons.find(b=>b.dataset.guardianAbility==='shield'),flight=buttons.find(b=>b.dataset.guardianAbility==='flight');
 assert.equal(fire.disabled,false);assert.equal(shield.disabled,true);assert.equal(flight.disabled,false);assert.ok(fire.classes.has('guardian-ready'));
 context.flightBurst.cooldown=1;context.update();assert.equal(flight.disabled,true);
 assert.ok(guardian.spend('fire',10));context.update();assert.equal(meter.value,9);assert.ok(fire.disabled);
 context.paused=true;context.update();assert.ok(buttons.every(b=>b.disabled));
 context.active=false;context.update();assert.equal(panel.hidden,true);
});

test('Guardian meter is labeled and uses the proper toast clearance selector',()=>{
 assert.match(html,/<progress id="guardian-charge-meter" value="0" max="100" aria-label="Guardian charge"><\/progress>/);
 assert.match(css,/:has\(#guardian-controls:not\(\[hidden\]\)\) #toast/);
 assert.match(css,/#guardian-controls button.guardian-ready/);
 assert.match(source,/const earned=guardian.charge-before;/);
});
