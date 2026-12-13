const BLOCK_BUDGET={easy:1.98,normal:1.9,hard:1.75};
const BREATH_REACH={easy:155,normal:125,hard:110};

export function campaignBreathReach(difficulty){
 return BREATH_REACH[difficulty]??BREATH_REACH.normal;
}

export function selectPatrolRoof(buildings,expansion,center,radius,containsParcel){
 function closest(collection,viewersOnly){
  let roof=null,minimum=Infinity;
  for(const building of collection){
   const {x,z,damage=0}=building;
   const dx=Math.abs(x-center);
   if(damage>.5||dx>=radius||z<=-62||z>46||viewersOnly&&building.background||!containsParcel(building,x,z))continue;
   const score=dx+Math.abs(z-8)*.65+damage*40;
   if(score<minimum){roof=building;minimum=score;}
  }
  return roof;
 }
 // Prefer authored foreground parcels, then detailed expansion facades.
 // Surveyed district parcels cover corridor segments beyond those footprints.
 return closest(buildings,true)??closest(expansion,true)??closest(buildings,false);
}

export function createPatrolDefense(){
 const owners=new Map();
 function record(building,before,region){
  const loss=Math.max(0,building.damage-before);
  if(!loss)return;
  const entry=owners.get(building)??{region,building,loss:0,referenceDamage:building.expansion?.15:.5};
  entry.loss=Math.min(entry.loss,before)+loss;
  owners.set(building,entry);
 }
 function snapshot(difficulty){
  const regions={};
  let physicalDamage=0,loss=0;
  for(const entry of owners.values()){
   const survivingLoss=Math.min(entry.building.damage,entry.loss);
   physicalDamage+=survivingLoss;
   loss+=survivingLoss/entry.referenceDamage;
   regions[entry.region]=(regions[entry.region]??0)+survivingLoss;
  }
  const budget=BLOCK_BUDGET[difficulty]??BLOCK_BUDGET.normal;
  const health=Math.max(0,Math.ceil((1-loss/budget)*100-1e-8));
  return {health,loss,physicalDamage,budget,regions,damagedBuildings:[...owners.values()].filter(entry=>entry.building.damage>0).length};
 }
 return {record,snapshot,reset:()=>owners.clear()};
}
