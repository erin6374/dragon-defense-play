// DD04 atomic boss host, using the recovered reducer and retained contact inbox.
// Pump only at the existing fixed tick boundary; no extra scheduler.
let dd04BossRun=0,dd04BossSeq=0;
const dd04BossInbox=createBossContactInbox('e08-boss-0',{maxPending:128});
const dd04BossAdmitted=[],dd04BossRetirements=[],dd04BossMeta=new Map(),dd04BossOverflow=[];
const dd04BossPairPending=new Map();
function dd04BossReset(){
 dd04BossInbox.reset('e08-boss-'+(++dd04BossRun));dd04BossSeq=0;
 dd04BossAdmitted.length=dd04BossRetirements.length=dd04BossOverflow.length=0;
 dd04BossMeta.clear();dd04BossPairPending.clear();
}
function dd04BossEnabled(m){
 return wave===E08_FINALE_WAVE&&!tacticalTrialActive&&!freeFlightMode&&m.boss===true&&!m.grounded;
}
function dd04BossPrepare(m){
 if(m.runId===dd04BossInbox.runId)return;
 dd04LegacyIdentity(m);m.runId=dd04BossInbox.runId;m.wave=E08_FINALE_WAVE;m.layer='foreground';
 Object.defineProperties(m,{position:{configurable:true,get:()=>m.mesh.position},velocity:{configurable:true,get:()=>m.vel}});
}
function dd04BossState(){
 return {meteors,scene,capacity:MAX_PLAYABLE_METEORS,admittedKeys:dd04BossAdmitted,retirements:dd04BossRetirements,
 get score(){return score},set score(value){score=value}};
}
function dd04BossSubmit(m,amount,source,point=m.mesh.position,extra={}){
 if(!dd04BossEnabled(m)||!meteors.includes(m)||!Number.isFinite(amount)||amount<=0)return false;
 dd04BossPrepare(m);
 // Retain every still-effective contact up to the parent's remaining health.
 // Once a lethal sum is already queued, further contacts cannot affect that parent.
 const outstanding=m.dd04PendingDamage??0;
 const damage=Math.min(amount,Math.max(0,m.hp-outstanding));
 if(damage<=1e-9)return true;
 const c={id:'contact-'+(++dd04BossSeq),runId:m.runId,parentId:m.id,kind:source==='surface'?(extra.contactKind??'ground'):'intercept',
 authoritative:true,damage,position:{x:point.x,y:point.y,z:point.z}};
 const key=JSON.stringify([c.runId,c.parentId,c.id]);
 const result=dd04BossOverflow.length?{status:'backpressure'}:dd04BossInbox.submit(dd04BossState(),c);
 if(result.status!=='queued'&&result.status!=='backpressure')return false;
 // Backpressure is retained independently of the projectile, blast or pair overlap.
 if(result.status==='backpressure')dd04BossOverflow.push(c);
 m.dd04PendingDamage=outstanding+damage;
 dd04BossMeta.set(key,{m,source,damage,point:c.position,...extra});
 return true;
}
function dd04QueueBossPair(a,b,damage){
 const bosses=[a,b].filter(dd04BossEnabled);
 if(!bosses.length)return 'legacy';
 const pair=JSON.stringify([dd04BossInbox.runId,...[a.mesh.id,b.mesh.id].sort((x,y)=>x-y)]);
 if(dd04BossPairPending.has(pair))return 'pending';
 const before=dd04BossMeta.size;
 for(const m of bosses)dd04BossSubmit(m,damage,'pair',m.mesh.position,{pair});
 const n=dd04BossMeta.size-before;
 if(n)dd04BossPairPending.set(pair,n);
 return n?'queued':'pending';
}
function dd04BossCreateChild(spec){
 const mesh=createPlayableRock(spec.size);mesh.material=moltenMaterial;
 mesh.position.set(spec.position.x,Math.max(.8,spec.position.y),spec.position.z);
 const vel=new THREE.Vector3(spec.velocity.x,Math.min(-12,spec.velocity.y),spec.velocity.z);
 return {mesh,vel,target:new THREE.Vector3(mesh.position.x+vel.x*3,.5,mesh.position.z+vel.z*3),
 trail:0,kind:'molten',burning:true,damage:spec.size>=3.6?2.5:spec.size>=2?1:.4,fragmentGrace:1.4,
 fragmentAge:0,ttl:22,generation:1,hitBlasts:new Set(blasts),baseScale:mesh.scale.clone(),hitFlash:0};
}
function dd04BossFinish(meta,event){
 const {m,source,point}=meta;
 const p=new THREE.Vector3(point.x,point.y,point.z);
 if(!event.terminal){
  m.hitFlash=.12;
  if(event.childIds.length){
   flashAt(p.x,p.y,p.z,3.8);cinematicFX.shock(p,7.5);
   emitMeteorShrapnel(p,Math.min(5,m.size*1.3));
   sound('meteorHit',{x:p.x});
   message(event.phase===2?'COLOSSUS CORE FRACTURING':'COLOSSUS CRUST FRACTURING');
  }
  return;
 }
 // The recovered atomic transaction has already removed the parent and inserted
 // every child. Never call legacy remove/fragmentMeteor here.
 if(m.guardianRoot){
  m.guardianRoot.live.delete(m);
  m.guardianRoot.failed=true; // finale bosses are not guardian reward roots in this host
 }
 if(source==='surface'){
  groundFireball(p.x,p.y,p.z,8);
  const shielded=meta.school&&elapsed<schoolShieldUntil&&spendSchoolShield(m.size);
  if(!shielded)damage(p.x,p.z,p.y,m);
 }else if(source==='player'||source==='player-aoe'||source==='ram'){
  if(source==='ram'){
   hurtDragon('PHYSICAL METEOR CONTACT',Math.min(65,12+m.size*4));if(!active)return;
   flightBurst.brake('contact');dragonVelX*=.62;dragonVelY*=.65;busterRamCollided=true;
  }
  registerIntercept(m);score+=meta.reward??(100+wave*10);sound('intercept',{x:p.x});
 }else if(source==='purple'){
  score+=350;sessionStats.intercepts++;sound('purpleRamHit',{x:p.x});
 }else if(source==='military'){
  sessionStats.militaryInterceptions++;
  const by=sessionStats.militaryInterceptionsBySource;
  if(by)by[meta.attacker in by?meta.attacker:'other']++;
 }else if(source==='pair'){
  blast(p.x,p.y,p.z,m.size*1.8,false);
 }
 emitMeteorShrapnel(p,Math.min(6,m.size*1.45),m.vel,true);
 cinematicFX.shock(p,12);flashAt(p.x,p.y,p.z,5.2);sound('crash');
 if(!bossDefeated&&!meteors.some(t=>t.boss)&&source!=='surface'){
  bossDefeated=true;blockCharge=100;
  schoolShieldUntil=Math.max(schoolShieldUntil,elapsed+35);
  rapidFireUntil=Math.max(rapidFireUntil,elapsed+24);
  megaFireBreathUntil=Math.max(megaFireBreathUntil,elapsed+14);
  updateBlockButton();updatePowerHud();sound('bonus');
  message('COLOSSUS ARMADA SHATTERED — ASCEND TO ORBIT');
 }
 updateHud();
}
function dd04BossRelease(key){
 const meta=dd04BossMeta.get(key);if(!meta)return null;
 dd04BossMeta.delete(key);
 meta.m.dd04PendingDamage=Math.max(0,(meta.m.dd04PendingDamage??0)-meta.damage);
 if(meta.pair){
  const left=(dd04BossPairPending.get(meta.pair)??1)-1;
  if(left>0)dd04BossPairPending.set(meta.pair,left);else dd04BossPairPending.delete(meta.pair);
 }
 return meta;
}
function dd04BossPump(){
 if(!active||paused||wave!==E08_FINALE_WAVE||tacticalTrialActive||freeFlightMode)return;
 const state=dd04BossState();
 // Retry retained overflow in original arrival order, before accepting more.
 while(dd04BossOverflow.length){
  const c=dd04BossOverflow[0];
  const r=dd04BossInbox.submit(state,c);
  if(r.status==='backpressure')break;
  dd04BossOverflow.shift();
  if(r.status!=='queued')dd04BossRelease(JSON.stringify([c.runId,c.parentId,c.id]));
 }
 const batch=dd04BossInbox.pump(state,{createChild:dd04BossCreateChild,maxAttempts:32});
 for(const result of batch.results){
  if(!['committed','duplicate','stale'].includes(result.status))continue;
  const meta=dd04BossRelease(result.key);
  if(meta&&result.status==='committed'&&active)dd04BossFinish(meta,result.event);
 }
}
