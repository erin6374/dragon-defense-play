// DD04: terminal barrage contact inbox. Bounded by one retained record per
// active parent. Reuse actual encounterFragmentPlan and addBarrageRock, no new
// split rules or scheduler. Parent keeps falling until an actual surface.
const dd04BarragePending=new Map();
function dd04BarrageEnabled(m){
 return Boolean(m.encounterStage&&!m.boss&&!m.isPowerup&&!m.grounded&&!m.testMeteor&&!m.isTrainingTarget&&!freeFlightMode&&!tacticalTrialActive);
}
function dd04BarrageReset(){dd04BarragePending.clear()}
function dd04BarrageHit(m,force,source,extra={}){
 if(!dd04BarrageEnabled(m)||!meteors.includes(m)||!Number.isFinite(force)||force<=0)return false;
 if(dd04BarragePending.has(m))return true;
 if(force<m.hp){
  m.hp-=force;m.hitFlash=.12;return true;
 }
 const position=m.mesh.position.clone(),vel=m.vel.clone(),plan=encounterFragmentPlan(m);
 dd04BarragePending.set(m,{m,position,vel,plan,source,...extra});
 return true;
}
function dd04BarrageFinish(record,children){
 const {m,position,source,plan}=record;
 if(m.guardianRoot){
  for(const child of children){child.guardianRoot=m.guardianRoot;m.guardianRoot.live.add(child)}
 }
 if(source==='player'||source==='player-aoe'||source==='ram'){
  if(source==='ram'){
   hurtDragon('PHYSICAL METEOR CONTACT',Math.min(65,12+m.size*4));
   flightBurst.brake('contact');dragonVelX*=.62;dragonVelY*=.65;busterRamCollided=true;
  }
  if(active){registerIntercept(m);score+=record.reward;sound('intercept',{x:position.x});}
 }else if(source==='purple'){
  if(m.guardianRoot)m.guardianOutcome='intercept';
  score+=350;sessionStats.intercepts++;sound('purpleRamHit',{x:position.x});
 }else if(source==='military'){
  sessionStats.militaryInterceptions++;
  const by=sessionStats.militaryInterceptionsBySource;
  if(by)by[record.attacker in by?record.attacker:'other']++;
 }
 // Mirror canonical remove's guardian continuity only after atomic retirement.
 if(m.guardianRoot){
  const root=m.guardianRoot;root.live.delete(m);root.failed||=!m.guardianOutcome;
  if(m.guardianOutcome==='redirect'||!root.kind)root.kind=m.guardianOutcome;
  if(!root.failed&&!root.live.size&&root.kind)guardianAward(root.id,root.kind,root.redirection??null);
 }
 if(plan&&showcaseDisaster&&performanceLab.isEnabled('particles')){
  barrageBreakupPresenter.present({type:'meteor.breakup.admitted',runId:sessionStats.start,parentId:m.id,eventId:'split',position,childIds:children.map(c=>c.id),terminal:true});
 }
 if(plan){cinematicFX.shock(position,m.encounterStage==='parent'?8.5:3.8);flashAt(position.x,position.y,position.z,m.encounterStage==='parent'?4.2:2.2);
  message(m.encounterStage==='parent'?'CORE SHATTERED — TWO FASTER SHARDS':'SHARD BROKEN — FAST FIREBALL');}
 emitMeteorShrapnel(position,Math.max(2,m.size),record.vel,true);
 updateHud();
}
function dd04BarragePump(){
 if(!active||paused||freeFlightMode||tacticalTrialActive)return;
 for(const [m,r] of dd04BarragePending){
  if(!active)break;
  const oldSequence=nextBarrageRockId;
  const result=admitBarrageReplacement(meteors,scene,m,MAX_PLAYABLE_METEORS,r.plan?.spread.length??0,()=>{
   if(!r.plan)return;
   for(const side of r.plan.spread){
    const origin=r.position.clone();origin.x+=side*m.size*.63;
    const vel=new THREE.Vector3(r.vel.x*.45+side*2.7,-r.plan.speed,r.vel.z*.45);
    const target=origin.clone().addScaledVector(vel,Math.max(0,origin.y-.7)/r.plan.speed);
    const child=addBarrageRock({...r.plan,barrage:m.barrage,schoolImpact:m.schoolImpact,
     fragmentDepth:m.fragmentDepth===undefined?undefined:m.fragmentDepth-1},origin,vel,target,m.id,m.rootId??m.id);
    child.patrolRegion=m.patrolRegion;child.patrolRootId=m.patrolRootId;child.patrolRootSize=m.patrolRootSize;
   }
  });
  if(result.status==='stale'){dd04BarragePending.delete(m);continue}
  if(result.status!=='committed'){nextBarrageRockId=oldSequence;continue}
  dd04BarragePending.delete(m);dd04BarrageFinish(r,result.children);
 }
}
