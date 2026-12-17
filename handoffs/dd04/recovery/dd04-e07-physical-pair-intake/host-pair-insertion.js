// DD04: existing atomic transaction/inbox, wired to physical Wave 15 pair contacts.
// No score for meteor-to-meteor collisions; existing player attack paths remain separate.
const dd04PairInboxLimit=128;
let dd04PairRun=0,dd04PairRootSequence=0,dd04PairContactSequence=0;
const dd04PairInbox=createBossContactInbox('dd04-pair-0',{maxPending:dd04PairInboxLimit});
const dd04PairAdmitted=[],dd04PairRetirements=[],dd04PairMeta=new Map(),dd04PairPending=new Map();
function dd04ResetBossPairs(){
 dd04PairInbox.reset(`dd04-pair-${++dd04PairRun}`);
 dd04PairRootSequence=dd04PairContactSequence=0;
 dd04PairAdmitted.length=dd04PairRetirements.length=0;
 dd04PairMeta.clear();dd04PairPending.clear();
}
function dd04IsPairBoss(m){return wave===15&&!tacticalTrialActive&&!freeFlightMode&&m.boss===true;}
function dd04PreparePairBoss(m){
 if(m.runId===dd04PairInbox.runId)return;
 m.runId=dd04PairInbox.runId;m.id=`colossus-${++dd04PairRootSequence}`;m.rootId=m.id;
 m.wave=15;m.layer='foreground';
 Object.defineProperties(m,{
  position:{enumerable:true,configurable:true,get:()=>m.mesh.position},
  velocity:{enumerable:true,configurable:true,get:()=>m.vel}
 });
}
function dd04PairState(){return {meteors,scene,capacity:MAX_PLAYABLE_METEORS,
 admittedKeys:dd04PairAdmitted,retirements:dd04PairRetirements,
 get score(){return score;},set score(value){score=value;}};}
function dd04QueueBossPair(m,m2,damage){
 const bosses=[m,m2].filter(dd04IsPairBoss);
 if(!bosses.length)return 'legacy';
 const pair=JSON.stringify([dd04PairInbox.runId,...[m.mesh.id,m2.mesh.id].sort((a,b)=>a-b)]);
 if(dd04PairPending.has(pair))return 'pending';
 // Preflight both contacts; never enqueue only half of a two-boss collision.
 if(dd04PairInbox.size+bosses.length>dd04PairInboxLimit)return 'backpressure';
 if(bosses.some(parent=>!meteors.includes(parent)||parent.hp<=0))return 'backpressure';
 const state=dd04PairState();
 for(const parent of bosses){
  dd04PreparePairBoss(parent);
  const id=`pair-${++dd04PairContactSequence}`;
  const contact={id,runId:parent.runId,parentId:parent.id,kind:'intercept',authoritative:true,
   damage,position:{x:parent.mesh.position.x,y:parent.mesh.position.y,z:parent.mesh.position.z}};
  const result=dd04PairInbox.submit(state,contact);
  if(result.status!=='queued')throw new Error(`DD04 pair preflight mismatch: ${result.status}`);
  dd04PairMeta.set(JSON.stringify([contact.runId,contact.parentId,contact.id]),{pair,parent});
 }
 dd04PairPending.set(pair,bosses.length);
 return 'queued';
}
function dd04CreatePairChild(spec){
 // createPlayableRock borrows shared geometry/materials and returns a detached mesh.
 const mesh=createPlayableRock(spec.size);mesh.material=moltenMaterial;
 mesh.position.set(spec.position.x,spec.position.y,spec.position.z);
 const vel=new THREE.Vector3(spec.velocity.x,spec.velocity.y,spec.velocity.z);
 return {mesh,vel,target:new THREE.Vector3(spec.position.x+vel.x*3,.5,spec.position.z+vel.z*3),
  trail:0,kind:'molten',burning:true,damage:spec.size>=3.6?2.5:spec.size>=2?1:.4,
  fragmentGrace:1.4,fragmentAge:0,ttl:22,generation:1,hitBlasts:new Set(blasts),
  baseScale:mesh.scale.clone(),hitFlash:0};
}
function dd04PumpBossPairs(){
 if(!active||paused||wave!==15||tacticalTrialActive||freeFlightMode)return;
 const batch=dd04PairInbox.pump(dd04PairState(),{createChild:dd04CreatePairChild,scoreForTerminal:()=>0});
 for(const result of batch.results){
  if(!['committed','duplicate','stale'].includes(result.status))continue;
  const meta=dd04PairMeta.get(result.key);if(!meta)continue;
  dd04PairMeta.delete(result.key);
  const count=(dd04PairPending.get(meta.pair)??1)-1;
  if(count>0)dd04PairPending.set(meta.pair,count);else dd04PairPending.delete(meta.pair);
  if(result.status==='committed'&&result.event.terminal){
   // Parent is already retired by the atomic scene transaction. Do not call remove
   // or fragmentMeteor again; preserve the collision path's zero-point reward.
   const p=meta.parent.mesh.position;
   blast(p.x,p.y,p.z,meta.parent.size*1.8,false);
   emitMeteorShrapnel(p,Math.min(3.5,meta.parent.size));
  }
 }
}
