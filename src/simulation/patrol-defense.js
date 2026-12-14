// Percentage-point budget per fully undefended wave, not a damage multiplier.
const BLOCK_BUDGET={easy:50,normal:70,hard:85};
const BREATH_REACH={easy:155,normal:125,hard:110};
const PATROL_SHIELD_SECONDS={easy:25,normal:24,hard:17};

export function campaignBreathReach(difficulty){
 return BREATH_REACH[difficulty]??BREATH_REACH.normal;
}

export function patrolShieldAward(difficulty,secondsToImpact,horizontalDistance){
 if(secondsToImpact<(difficulty==='hard'?4:3)||horizontalDistance>105)return 0;
 return PATROL_SHIELD_SECONDS[difficulty]??PATROL_SHIELD_SECONDS.normal;
}

export function selectPatrolRoof(buildings,expansion,center,radius,containsParcel,claimed,physical=false){
 function closest(collection,viewersOnly,reach,unclaimed){
  let roof=null,minimum=Infinity;
  for(const building of collection){
   const {x,z,damage=0}=building;
   const dx=Math.abs(x-center);
   if((physical?damage>=1:damage>.5)||building.fullCollapseReconciled||dx>=reach||z<=-86||z>46||viewersOnly&&building.background||
      unclaimed&&claimed?.has(building.id)||!containsParcel(building,x,z))continue;
   const score=dx+Math.abs(z-8)*.65+damage*(physical?8:40);
   if(score<minimum){roof=building;minimum=score;}
  }
  return roof;
 }
 // Prefer authored foreground parcels, then detailed expansion facades.
 // Surveyed district parcels cover corridor segments beyond those footprints.
 const near=Math.min(43,radius);
 return closest(buildings,true,near,true)??closest(expansion,true,near,true)??closest(buildings,false,near,true)??
  closest(buildings,false,radius,true)??closest(expansion,true,radius,true)??
  closest(buildings,false,radius,false)??closest(expansion,true,radius,false);
}

// A scheduled block root owns one share of the wave budget. All its
// descendants share that cap; smaller fragments contribute by relative volume.
// An owner is weighted equally across legacy and expansion representations,
// using the actual authored damage fraction expected for that representation.
// No owner may consume more than half a wave's budget (except a one-root wave).
export function createPatrolDefense(){
 const owners=new Map(),history=[];
 let current=null;
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 function reconcile(entry,actual=entry.building.damage){
  if(actual<entry.lastDamage-1e-9){
   const removed=entry.lastDamage-actual;
   const ratio=entry.lastDamage>0?clamp(actual/entry.lastDamage,0,1):0;
   const restored=entry.points*(1-ratio);
   entry.points*=ratio;entry.physical*=ratio;
   if(current)current.repairs.push({owner:entry.id,physical:removed,points:restored});
  }
  entry.lastDamage=actual;
 }
 function integrity(){
  let points=0,physicalDamage=0;
  const regions={};
  for(const entry of owners.values()){
   reconcile(entry);points+=entry.points;physicalDamage+=entry.physical;
   regions[entry.region]=(regions[entry.region]??0)+entry.physical;
  }
  return {health:clamp(Math.round(100-points),0,100),integrity:clamp(100-points,0,100),loss:points,physicalDamage,regions,
   damagedBuildings:[...owners.values()].filter(e=>e.physical>1e-9).length};
 }
 function closeWave(reason='next-wave'){
  if(!current)return;
  current.end=integrity().integrity;current.termination=reason;
  history.push(current);current=null;
 }
 function beginWave(wave,difficulty,scheduledRoots,position,budget=BLOCK_BUDGET[difficulty]??BLOCK_BUDGET.normal){
  closeWave();
  current={wave,difficulty,budget,scheduledRoots,start:integrity().integrity,end:null,spent:0,travel:0,verticalTravel:0,
   lastPosition:position??null,roots:new Map(),ownerSpent:new Map(),impacts:new Map(),repairs:[],termination:null};
 }
 function record(building,before,region,meteor){
  if(!current||!meteor||!Number.isFinite(before)||!Number.isFinite(building.damage))return;
  const delta=Math.max(0,building.damage-before);
  let owner=owners.get(building);
  if(owner)reconcile(owner,before);
  if(delta<=0){if(owner)reconcile(owner);return;}
  if(!owner){
   owner={building,id:String(building.id??building.name??'owner-'+owners.size),region,points:0,physical:0,lastDamage:before};
   owners.set(building,owner);
  }
  owner.physical+=delta;owner.lastDamage=building.damage;
  const root=meteor.rootId??meteor.id, id=meteor.id;
  const key=JSON.stringify([id,owner.id]);
  const impact=current.impacts.get(key)??{meteor:id,root,owner:owner.id,region,stage:meteor.stage,size:meteor.size,physical:0,points:0,before,after:before};
  const share=current.budget/Math.max(1,current.scheduledRoots);
  const rootSpent=current.roots.get(root)??0,ownerSpent=current.ownerSpent.get(owner.id)??0;
  const reference=building.expansion?.15:.5;
  const fraction=clamp((meteor.size/Math.max(meteor.size,meteor.rootSize))**3,0,1);
  const charge=Math.max(0,Math.min(share*delta/reference*fraction,share*fraction-impact.points,
   share-rootSpent,current.budget/Math.min(2,Math.max(1,current.scheduledRoots))-ownerSpent,current.budget-current.spent));
  current.spent+=charge;current.roots.set(root,rootSpent+charge);current.ownerSpent.set(owner.id,ownerSpent+charge);
  owner.points+=charge;impact.physical+=delta;impact.points+=charge;impact.after=building.damage;
  current.impacts.set(key,impact);
 }
 function travel(x,y){
  if(!current||![x,y].every(Number.isFinite))return;
  if(current.lastPosition){current.travel+=Math.abs(x-current.lastPosition[0]);current.verticalTravel+=Math.abs(y-current.lastPosition[1]);}
  current.lastPosition=[x,y];
 }
 function snapshot(difficulty){
  return {...integrity(),budget:current?.budget??BLOCK_BUDGET[difficulty]??BLOCK_BUDGET.normal,
   wave:current?{wave:current.wave,start:current.start,spent:current.spent,scheduledRoots:current.scheduledRoots}:null};
 }
 function exportWave(w){
  const {roots,ownerSpent,impacts,lastPosition,...data}=w;
  return {...data,end:w.end??integrity().integrity,impacts:[...impacts.values()],rootPoints:Object.fromEntries(roots),buildingPoints:Object.fromEntries(ownerSpent)};
 }
 function report(){return [...history.map(exportWave),...(current?[exportWave(current)]:[])];}
 function reconstruct(){closeWave('chapter-reconstruction');owners.clear();}
 function reset(){owners.clear();history.length=0;current=null;}
 return {record,snapshot,beginWave,closeWave,travel,report,reconstruct,reset};
}
