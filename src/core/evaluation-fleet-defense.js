import {leadDefenseTarget} from '../simulation/defense-zone.js';

// Explicitly assisted QA driver. It positions Paulo for an actual shot through
// normal input and finite projectile flight. Never edits a rock, aircraft,
// passenger, life, shield or completion state. No use in ordinary gameplay.
export function createFleetDefenseDriver({qa,camera,renderer,onAction=()=>{}}){
 let targetId=null,nextPower=0,nextShot=0,lastView=-Infinity;
 const lastFrames=new Map(),visibleDepartures=new Set(),visibleTakeoffs=new Set(),pickups=new Set();
 let shots=0,positionAssists=0,departurePeak=0;
 const vec=()=>camera.position.clone();
 function position(x,y){
  const result=qa.rescueDefenseView(x,y);
  if(!result?.ok)throw Error(result?.error??'Rescue observation position failed');
  positionAssists++;lastView=qa.snap().elapsed;
 }
 function fire(m,now){
  const aim=vec(),mouth=vec().fromArray(qa.rescueDefenseMuzzle());
  if(!leadDefenseTarget(m,mouth,camera.position,aim,120,1.15))return false;
  aim.project(camera);
  if(!Number.isFinite(aim.x)||!Number.isFinite(aim.y)||Math.max(Math.abs(aim.x),Math.abs(aim.y))>.96)return false;
  const rect=renderer.domElement.getBoundingClientRect();
  window.dispatchEvent(new PointerEvent('pointermove',{clientX:rect.left+(aim.x+1)*rect.width/2,clientY:rect.top+(1-aim.y)*rect.height/2,bubbles:true}));
  for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'Space',key:' ',bubbles:true}));
  shots++;nextShot=now+.12;return true;
 }
 function step({excludedAircraft=[]}={}){
  const state=qa.snap();if(!state.active)return;
  if(qa.campaignLesson().current){document.getElementById('campaign-lesson-skip')?.click();return;}
  const now=state.elapsed,actors=qa.rescueFleetActors();
  const airborne=state.meteors.filter(m=>!m.grounded&&!m.crunching&&!m.powerup&&m.hp>0&&m.y>3&&!excludedAircraft.includes(m.escortAircraftId));
  const required=actors.filter(a=>a.role==='evacuation'&&a.phase==='escort');
  const lifting=required.find(a=>a.takeoffAt!=null&&now-a.takeoffAt<5&&!visibleTakeoffs.has(a.id));
  if(lifting){
   if(now-lastView>.16||lastFrames.get(lifting.id)?.inView){
    position(lifting.chopperPos[0],Math.max(14,lifting.chopperPos[1]+7));
    onAction({kind:'formation-camera',aircraft:lifting.id,elapsed:now});
   }
   return;
  }
  const risk=m=>{
   const actor=required.find(a=>a.id===m.escortAircraftId);
   if(actor)return Math.max(0,(m.y-actor.chopperPos[1])/Math.max(1,-m.vy))*0.6;
   const school=Math.abs(m.x)<75;
   return Math.max(0,m.y/Math.max(1,-m.vy))+(school?0:5);
  };
  airborne.sort((a,b)=>risk(a)-risk(b));
  const departing=actors.filter(a=>a.role==='evacuation'&&a.departure.active&&a.departure.visible);
  departurePeak=Math.max(departurePeak,departing.length);
  // Prioritize at least one actual camera observation of every safe departure.
  const unfilmed=departing.find(a=>!visibleDepartures.has(a.id));
  if(unfilmed&&(now-lastView>.22||lastFrames.get(unfilmed.id)?.inView)){
   const nearby=departing.filter(a=>Math.abs(a.chopperPos[0]-unfilmed.chopperPos[0])<95);
   const x=nearby.reduce((sum,a)=>sum+a.chopperPos[0],0)/nearby.length;
   position(x,unfilmed.chopperPos[1]+4);
   onAction({kind:'departure-camera',aircraft:unfilmed.id,elapsed:now});return;
  }
  let target=airborne.find(m=>m.id===targetId);
  if(!target||risk(target)>risk(airborne[0]??target)+2)target=airborne[0];
  if(!target){
   targetId=null;
   if(departing.length&&now-lastView>.5){
    const a=departing[0];position(a.chopperPos[0],a.chopperPos[1]+4);
   }else if(required.length&&now-lastView>1){
    const a=required[0];position(a.chopperPos[0]-10,a.chopperPos[1]+8);
   }
   return;
  }
  if(now>=nextPower){
   const result=qa.activatePowerup('mega_fire_breath');if(!result.ok)throw Error(result.error);
   nextPower=now+12;onAction({kind:'staged-mega-fire',elapsed:now});
  }
  const dx=target.x-state.dragon.x,dy=target.y-state.dragon.y;
  if(targetId!==target.id||Math.abs(dx)>52||Math.abs(dy)>65){
   position(target.x-14,Math.max(12,target.y-28));
   targetId=target.id;
  }
  if(now>=nextShot)fire(target,now);
 }
 function observe(fleet,elapsed){
  if(!fleet)return;
  for(const row of fleet.aircraft){
   const s=row.flight;if(!s||row.role!=='evacuation')continue;
   if(s.pickupCompleted&&s.boardedCount===s.boardingCapacity&&s.boardedCount>0)pickups.add(row.id);
   const prior=lastFrames.get(row.id);
   const moving=prior&&elapsed>prior.elapsed&&Math.hypot(...s.chopperPos.map((v,i)=>v-prior.position[i]))>.01;
   const lifting=s.phase==='escort'&&s.takeoffAt!=null&&elapsed-s.takeoffAt<5;
   if(lifting&&s.inPlayerView&&prior?.inView&&prior.lifting&&moving)visibleTakeoffs.add(row.id);
   if(s.departure.active&&s.departure.visible&&s.inPlayerView){
    if(prior?.visible&&prior.inView&&prior.departing&&moving)visibleDepartures.add(row.id);
   }
   if(prior?.departing&&s.departure.active&&!s.departure.visible)throw Error('Aircraft vanished during active departure '+row.id);
   if(row.outcome==='escaped'&&row.state==='retired'&&s.retirementReason!=='outside-player-view')throw Error('Escaped aircraft retired without frustum exit '+row.id);
   lastFrames.set(row.id,{position:s.chopperPos,elapsed,visible:s.departure.visible,inView:s.inPlayerView,departing:s.departure.active,lifting});
  }
 }
 return {step,observe,evidence:()=>({shots,positionAssists,pickups:[...pickups],visibleTakeoffs:[...visibleTakeoffs],visibleDepartures:[...visibleDepartures],departurePeak})};
}
