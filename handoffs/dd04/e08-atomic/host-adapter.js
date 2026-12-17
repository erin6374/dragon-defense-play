// Included inside game.js by the hash-guarded applicator. Existing host owns
// damage formulas, world damage, rewards, guardian bookkeeping and rendering.
let dd04ContactRun=0,dd04ContactSequence=0;
const dd04InputIds=new WeakMap();
const dd04PairEpisodes=new Map();
const dd04DeferredInputs=new Set();
function dd04Offer(contact,carrier){
 const id=Array.isArray(contact)?contact[0].id:contact.id;
 if(carrier?.dd04Contacts?.has(id))return {status:'duplicate',accepted:true};
 const parents=(Array.isArray(contact)?contact:[contact]).map(c=>c.parent);
 // Do not let a later contact overtake an older caller-retained contact on
 // either side of a pair when a pump has just freed a few inbox slots.
 let older=false;
 for(const input of dd04DeferredInputs)for(const pending of input.dd04Contacts.values())
  if((Array.isArray(pending)?pending:[pending]).some(c=>parents.includes(c.parent)))older=true;
 const result=older?{status:'backpressure'}:dd04Contacts.submit(contact);
 if(result.status!=='backpressure')return result;
 // The original projectile/blast/pair owns its rejected contact. Retain its
 // sampled pose even if its renderer lifetime ends or the pair separates.
 if(!carrier)return result;
 carrier.dd04Contacts??=new Map();
 carrier.dd04Contacts.set(id,contact);dd04DeferredInputs.add(carrier);
 return {status:'caller-retained',accepted:true};
}
function dd04HasPending(m){
 if(dd04Contacts.hasPending(m))return true;
 for(const carrier of dd04DeferredInputs)for(const contacts of carrier.dd04Contacts.values())
  if((Array.isArray(contacts)?contacts:[contacts]).some(c=>c.parent===m))return true;
 return false;
}
function dd04RetryInputs(){
 let attempts=0;
 for(const carrier of dd04DeferredInputs){
  for(const [id,c] of carrier.dd04Contacts){
   if(attempts++>=8)return;
   const r=dd04Contacts.submit(c);
   if(r.status==='backpressure')return;
   carrier.dd04Contacts.delete(id);
  }
  if(!carrier.dd04Contacts.size)dd04DeferredInputs.delete(carrier);
 }
}
function dd04PairEpisode(m,m2){
 const pair=JSON.stringify([String(m.id),String(m2.id)].sort());
 let entry=dd04PairEpisodes.get(pair);
 if(!entry||elapsed-entry.at>.2&&!dd04HasPending(m)&&!dd04HasPending(m2)){
  entry={id:`pair-${++dd04ContactSequence}`,at:elapsed,left:m,right:m2};dd04PairEpisodes.set(pair,entry);
 }
 entry.at=elapsed;
 return entry;
}
function dd04InputId(input,prefix){
 if(!input)return `${prefix}-${++dd04ContactSequence}`;
 if(!dd04InputIds.has(input))dd04InputIds.set(input,`${prefix}-${++dd04ContactSequence}`);
 return dd04InputIds.get(input);
}
function dd04Contact(m,damage,source,input=null,extra={}){
 dd04LegacyIdentity(m);
 return {runId:dd04Contacts.runId,id:`${dd04InputId(input,source)}:${m.id}`,
  parent:m,damage,source,position:{...m.mesh.position},velocity:{...m.vel},...extra};
}
function dd04PlanContact(m,c,hp){
 if(m.indestructible&&c.source!=='ground')hp=m.hp;
 if(c.source==='ground')return {hp:0,phase:m.fracturePhase,children:[]};
 if(m.boss){
  // Reuse the recovered DD07/DD04 multi-threshold proposal, with a view of the
  // actual host record. Keep numeric host IDs and guardian root objects intact.
  const parent={...m,id:String(m.id),runId:c.runId,wave:15,layer:'foreground',
   position:c.position,velocity:c.velocity,fracturePhase:m.fracturePhase??0};
  const p=proposeColossusBreakup({parent,contact:{id:c.id,runId:c.runId,parentId:parent.id,
   authoritative:true,position:c.position,kind:'intercept',hpAfter:hp},availableSlots:100000});
  return {hp,phase:p.nextPhase,children:p.children.map(s=>({...s,parentId:m.id,rootId:m.rootId??m.id}))};
 }
 if(hp>0)return {hp,children:[]};
 const enc=m.encounterStage?encounterFragmentPlan(m):null;
 const plan=m.encounterStage?{count:enc?.spread.length??0,size:enc?.size}:meteorSplitPlan(m,0);
 const children=[];
 for(let k=0;k<plan.count;k++){
  const side=enc?.spread[k],theta=Math.PI*2*k/plan.count;
  const size=plan.size;
  const position=enc?{x:c.position.x+side*m.size*.63,y:c.position.y,z:c.position.z}:
   {x:c.position.x+Math.cos(theta)*m.size*.74,y:c.position.y+Math.sin(theta)*m.size*.52,z:c.position.z+Math.sin(theta)*m.size*.19};
  const velocity=enc?{x:c.velocity.x*.45+side*2.7,y:-enc.speed,z:c.velocity.z*.45}:
   {x:Math.cos(theta)*(m.opening?3.7:1.5),y:Math.min(-1.2,c.velocity.y*.32)+Math.sin(theta)*.65,z:Math.sin(theta)*.5};
  children.push({id:JSON.stringify([c.runId,m.id,'terminal',k]),parentId:m.id,rootId:m.rootId??m.id,
   position,velocity,size,hp:enc?.hp??(size>=3?2:1),encounterStage:enc?.stage,
   fragmentDepth:m.fragmentDepth===undefined?undefined:m.fragmentDepth-1});
 }
 return {hp,children};
}
function dd04CreateChild(spec,parent){
 const mesh=createPlayableRock(spec.size),kind=parent.boss?'molten':parent.kind??'iron';
 if(kind==='molten')mesh.material=moltenMaterial;
 mesh.position.set(spec.position.x,spec.position.y,spec.position.z);
 const vel=new THREE.Vector3(spec.velocity.x,spec.velocity.y,spec.velocity.z);
 return {...spec,mesh,vel,target:new THREE.Vector3(spec.position.x+vel.x*3,.5,spec.position.z+vel.z*3),
  kind,opening:!!parent.opening,burning:kind==='molten',fragment:true,damage:spec.size>=3.6?2.5:spec.size>=2?1:.4,
  generation:(parent.generation??0)+1,fragmentGrace:parent.encounterStage?.22:1.4,
  fragmentAge:0,ttl:22,trail:0,hitBlasts:new Set(blasts),baseScale:mesh.scale.clone(),hitFlash:0,
  barrage:parent.barrage,schoolImpact:parent.schoolImpact,encounterEasy:parent.encounterEasy,
  patrolRegion:parent.patrolRegion,patrolRootId:parent.patrolRootId,patrolRootSize:parent.patrolRootSize,
  guardianRoot:parent.guardianRoot};
}
function dd04CommittedContact({parent:m,contact:c,children,terminal}){
 m.hitFlash=.12;
 if(c.source==='projectile'&&motionQA){
  if(benchmarkProjectileContacts.length===160)benchmarkProjectileContacts.shift();
  benchmarkProjectileContacts.push({id:m.mesh.id,elapsed,altitude:c.position.y,hp:m.hp,escort:!!m.escortThreat,ordinary:c.ordinary});
 }
 if(m.guardianRoot){
  const root=m.guardianRoot;
  children.forEach(child=>root.live.add(child));
  if(terminal){
   root.live.delete(m);root.failed||=!c.player;
   if(c.player&&!root.kind)root.kind='intercept';
   if(!root.failed&&!root.live.size&&root.kind)guardianAward(root.id,root.kind,root.redirection??null);
  }
 }
 emitMeteorShrapnel(new THREE.Vector3(c.position.x,c.position.y,c.position.z),Math.min(5,m.size));
 if(!terminal){sound('meteorHit',{x:c.position.x});return;}
 if(c.source==='ground'){
  groundFireball(c.position.x,c.position.y,c.position.z,m.boss?8:m.size);
  damage(c.position.x,c.position.z,c.position.y,m);
 }else if(c.player){
  if(c.ram){hurtDragon('PHYSICAL METEOR CONTACT',Math.min(65,12+m.size*4));flightBurst.brake('contact');dragonVelX*=.62;dragonVelY*=.65;}
  registerIntercept(m);score+=c.reward??(m.isMassive?500:100+wave*10);
  if(m.isPowerup==='purple_ram')purpleRamUntil=elapsed+10;
  if(c.blast){
   const b=c.blast;b.killCount=(b.killCount??0)+1;
   if(b.killCount>=2){score+=b.killCount===2?300:b.killCount===3?600:1200;sessionStats.combos=(sessionStats.combos??0)+1;sound('combo');}
  }
  sound('intercept',{x:c.position.x});
 }else if(c.source==='support'){
  supportStats.interceptions++;
 }else if(c.source!=='physical'&&c.source!=='environment'){
  sessionStats.militaryInterceptions++;
  const bySource=sessionStats.militaryInterceptionsBySource;
  if(bySource)bySource[c.source in bySource?c.source:'other']++;
 }
 if(c.source!=='ground')blast(c.position.x,c.position.y,c.position.z,Math.min(5.5,Math.max(2.6,m.size)),false,c.player?'dd04-player':c.source);
 if(m.boss&&!meteors.some(t=>t.boss)){
  bossDefeated=true;blockCharge=100;
  schoolShieldUntil=Math.max(schoolShieldUntil,elapsed+35);
  rapidFireUntil=Math.max(rapidFireUntil,elapsed+24);
  megaFireBreathUntil=Math.max(megaFireBreathUntil,elapsed+14);
  updateBlockButton();updatePowerHud();
 }
 updateHud();
}
const dd04Contacts=createMeteorContactTransactions({runId:'dd04-contact-0',capacity:MAX_PLAYABLE_METEORS,
 meteors,scene,plan:dd04PlanContact,createChild:dd04CreateChild,onCommit:dd04CommittedContact});
function dd04ResetContacts(){dd04Contacts.reset(`dd04-contact-${++dd04ContactRun}`);dd04ContactSequence=0;dd04PairEpisodes.clear();for(const carrier of dd04DeferredInputs)carrier.dd04Contacts.clear();dd04DeferredInputs.clear();}
function dd04PumpContacts(){if(active&&!paused){dd04RetryInputs();const batch=dd04Contacts.pump();for(const r of batch.results)if(r.errors?.length)console.error('DD04 post-commit callback',r.errors);for(const [key,pair] of dd04PairEpisodes)if(!meteors.includes(pair.left)||!meteors.includes(pair.right))dd04PairEpisodes.delete(key);}}
