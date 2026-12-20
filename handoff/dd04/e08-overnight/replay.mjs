import {stepAirFlight} from '../../../src/dragon/paulo-flight.js';
import {shotProfile} from '../../../src/dragon/paulo-fire.js';
import {paceGuardianEncounter,createGuardianCampaign} from '../../../src/simulation/guardian-campaign.js';
import {createMeteorEncounter} from '../../../src/simulation/meteor-encounters.js';
console.log('seed,wave,difficulty,policy,events,kinetic,earned,travel,meanForwardSpeed');
for(const seed of [20261201,20261207,20261213])for(const wave of [2,6,10,12,13,15])for(const difficulty of ['easy','normal','hard']){
 const e=paceGuardianEncounter(createMeteorEncounter(wave,difficulty,{physical:true,campaign:'e08'}),wave,difficulty,seed);
 for(const policy of ['hover','novice','patrol','aim']){
  const g=createGuardianCampaign();g.reset(seed);
  let x=0,y=0,h=80,energy=0,d=0,j=0,earned=0,kinetic=0,speed=0;
  for(let i=0;j<e.entries.length;i++){
   const t=i/60,phase=(t+seed%7)%8;
   const move=policy==='hover'||(policy==='aim'&&phase>=5.25)?0:policy==='novice'?(phase<2?1:phase<4?-1:0):phase<3?1:-1;
   const rise=move&&policy!=='novice'?(phase<1?-1:phase<2?1:0):0;
   const f=stepAirFlight('assisted',x,y,energy,move,rise,false,0,h,1/60,true);
   x=f.x;y=f.y;energy=f.energy;h=Math.max(8,Math.min(150,h+y/60));d+=Math.abs(x)/60;
   while(j<e.entries.length&&t>=e.entries[j].time){
    const k=Math.hypot(x,y)>=26||energy>=8;kinetic+=Number(k);
    g.award('event'+j,'intercept',t,null,{kinetic:k});earned+=g.snapshot().events.at(-1).amount;
    if(g.available('flight',t))g.spend('flight',t);
    speed+=shotProfile({forwardSpeed:Math.abs(x)}).speed;j++;
   }
  }
  console.log([seed,wave,difficulty,policy,j,kinetic,earned,d.toFixed(1),(speed/j).toFixed(2)].join(','));
 }
}
