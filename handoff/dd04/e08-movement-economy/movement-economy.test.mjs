import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=path.resolve(process.argv[2]||'.');
const load=p=>import(pathToFileURL(path.join(root,'src',p)));
const {createGuardianCampaign}=await load('simulation/guardian-campaign.js');
const {stepAirFlight}=await load('dragon/paulo-flight.js');
const source=fs.readFileSync(path.join(root,'src/game.js'),'utf8');
test('contact bonus exactly once, restricted to actual interception awards and capped',()=>{
 const g=createGuardianCampaign();
 assert.equal(g.award('one','intercept',1,null,{kinetic:true}),true);
 assert.equal(g.charge,13);
 assert.equal(g.award('one','intercept',2,null,{kinetic:true}),false);
 assert.equal(g.charge,13);
 g.award('rescue','rescue',3,{passengers:15},{kinetic:true});
 assert.equal(g.charge,27);
 g.award('early','early-intercept',4,null,{kinetic:false});
 assert.equal(g.charge,40);
 for(let i=0;i<10;i++)g.award('id'+i,'intercept',5+i,null,{kinetic:true});
 assert.equal(g.charge,100);
 const snapshot=g.snapshot();g.restore(snapshot);
 assert.equal(g.award('one','intercept',99,null,{kinetic:true}),false);
});
test('host no longer applies involuntary hover drift and captures movement before delayed retirement',()=>{
 assert.ok(!source.includes('dragonVelY+antiState.hoverDriftVy'));
 assert.ok(source.includes('kinetic:extra.player===true&&'));
 assert.ok(source.includes('root.kinetic||=c.kinetic'));
});
function sample(style,seed){
 const g=createGuardianCampaign();g.reset(seed);
 let vx=0,vy=0,e=0,x=0,y=80,travel=0,chargeEarned=0,kineticHits=0,spent=0;
 const dt=1/60,interventions=[180,420,660,900,1140,1380,1620];
 for(let frame=0;frame<1800;frame++){
  const t=frame*dt,active=style==='active'||style==='mixed'&&(frame%480<240);
  const move=active?(Math.floor(frame/240)%2? -1:1):0;
  const rise=active?(frame%480<120?-.5:frame%480<240?.5:0):0;
  const f=stepAirFlight('assisted',vx,vy,e,move,rise,false,0,y,dt,true);
  vx=f.x;vy=f.y;e=f.energy;x+=vx*dt;y=Math.max(8,Math.min(130,y+vy*dt));travel+=Math.abs(vx)*dt;
  if(interventions.includes(frame)){
   const kinetic=Math.hypot(vx,vy)>=26||e>=8;
   kineticHits+=Number(kinetic);
   g.award('root'+frame,'intercept',t,null,{kinetic});
   chargeEarned+=g.snapshot().events.at(-1).amount;
  }
  if(g.available('flight',t)){g.spend('flight',t);spent+=24;}
 }
 return {style,seed,travel:+travel.toFixed(2),kineticHits,chargeEarned,spent,remaining:g.charge};
}
test('matched seed equal intervention schedule: mobile reward not a stationary penalty',()=>{
 const rows=['stationary','mixed','active'].map(s=>sample(s,8301));
 console.log(JSON.stringify(rows));
 assert.equal(rows[0].chargeEarned,63);
 assert.ok(rows[1].chargeEarned>rows[0].chargeEarned);
 assert.ok(rows[2].chargeEarned>rows[1].chargeEarned);
 assert.ok(rows[2].travel>rows[1].travel&&rows[1].travel>rows[0].travel);
});
