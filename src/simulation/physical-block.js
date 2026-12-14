const damageOf=owner=>Math.max(0,Math.min(1,Number.isFinite(owner.damage)?owner.damage:0));

export function foregroundOwners(surveyed, expansion, rear, front){
 const owners=new Map();
 for(const owner of [...surveyed,...expansion]){
  if(owner.school||owner.background||owner.decorative||owner.destructible===false||owner.id==null)continue;
  if(owner.expansion&&(owner.z<=rear||owner.z>front))continue;
  const id=String(owner.id);
  if(!owners.has(id))owners.set(id,owner);
 }
 return owners;
}

export function remainingBlock(owners){
 let total=0,intact=0,destroyed=0,remaining=0;
 for(const owner of owners.values()){
  const damage=damageOf(owner);
  total++;remaining+=1-damage;
  if(damage===0)intact++;
  if(damage===1)destroyed++;
 }
 const integrity=total?100*remaining/total:100;
 const health=intact===total?100:destroyed===total?0:Math.max(1,Math.min(99,Math.round(integrity)));
 return {health,integrity,loss:100-integrity,total,intact,destroyed,partial:total-intact-destroyed,
  damagedBuildings:total-intact,physicalDamage:total-remaining};
}

// Damage stays with the gameplay collision owner. The ledger observes those
// same objects, including repairs and fire damage applied by other systems.
export function createPhysicalBlock(readOwners){
 let owners=null,current=null;
 const waves=[];
 const ownerSet=()=>owners??=readOwners();
 const totals=()=>remainingBlock(ownerSet());
 const healthByOwner=()=>Object.fromEntries([...ownerSet()].map(([id,owner])=>[id,1-damageOf(owner)]));
 function waveState(row){
  const {impacts,lastPosition,startOwners,...data}=row;
  const after=row.endOwners??healthByOwner();
  const final=row.endStats??totals();
  const changedOwners=[];
  for(const [id,start] of Object.entries(startOwners)){
   if(after[id]!==start)changedOwners.push({id,start,end:after[id]});
  }
  return {...data,end:final.integrity,endStats:final,impacts:[...impacts.values()],changedOwners};
 }
 function closeWave(reason='next-wave'){
  if(!current)return;
  current.termination=reason;
  current.endOwners=healthByOwner();current.endStats=totals();
  waves.push(waveState(current));current=null;
 }
 function beginWave(wave,difficulty,scheduledRoots,position){
  closeWave();
  const startStats=totals();
  current={wave,difficulty,scheduledRoots,start:startStats.integrity,startStats,startOwners:healthByOwner(),
   impacts:new Map(),lastPosition:position,travel:0,verticalTravel:0};
 }
 function record(building,before,region,meteor){
  const id=String(building?.id);
  if(!current||ownerSet().get(id)!==building||!Number.isFinite(before))return;
  const after=damageOf(building);
  if(after<=before)return;
  const key=JSON.stringify([meteor.id,id]);
  const impact=current.impacts.get(key)??{owner:id,region,meteor:meteor.id,root:meteor.rootId,
   stage:meteor.stage,size:meteor.size,before,physical:0};
  impact.after=after;impact.physical+=after-before;
  current.impacts.set(key,impact);
 }
 function travel(x,y){
  if(!current)return;
  if(current.lastPosition){current.travel+=Math.abs(x-current.lastPosition[0]);current.verticalTravel+=Math.abs(y-current.lastPosition[1]);}
  current.lastPosition=[x,y];
 }
 return {beginWave,closeWave,record,travel,reconcileOwners:()=>{owners=readOwners();},
  isDestroyed:()=>totals().health===0,
  targetOwners:()=>[...ownerSet().values()],
  snapshot:()=>({...totals(),wave:current?{wave:current.wave,start:current.start,scheduledRoots:current.scheduledRoots}:null}),
  report:()=>[...waves,...(current?[waveState(current)]:[])],
  saveHistory:()=>structuredClone(waves),
  restoreHistory:history=>{waves.length=0;waves.push(...structuredClone(history));},
  reconstruct:()=>{closeWave('chapter-reconstruction');owners=null;},
  reset:()=>{owners=null;current=null;waves.length=0;}};
}

export function foregroundImpactBudget(size,wave,difficulty){
 if(!Number.isFinite(size)||size<1.35)return 0;
 const mass=Math.min(1.1,.09+(size/14)**1.65);
 const progression=.65+.035*Math.min(14,wave);
 const difficultyScale=difficulty==='easy'?.83:difficulty==='hard'?1.2:1;
 return Math.min(1,mass*progression*difficultyScale);
}
