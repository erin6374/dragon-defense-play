export function createFinaleObjectives(){
 const targets=new Map();
 let status;

 function reset(){
  targets.clear();
  status={armada:{total:0,resolved:0},satellites:{total:0,resolved:0},warships:{total:0,resolved:0},failed:null};
 }

 function start(groups){
  reset();
  for(const [kind,ids] of Object.entries(groups))for(const id of ids){
   const requiresPlayer=kind!=='armada'||id==='central-colossus';
   targets.set(id,{id,kind,requiresPlayer,outcome:null});
   status[kind].total++;
  }
 }

 function retire(id,source,player,at){
  const target=targets.get(id);
  if(!target||target.outcome)return false;
  target.outcome={source,player:player===true,at};
  if(!target.requiresPlayer||target.outcome.player)status[target.kind].resolved++;
  else status.failed??=id;
  return true;
 }

 function snapshot(){
  const results=Array.from(targets.values(),target=>({...target,outcome:target.outcome&&{...target.outcome}}));
  return {armada:{...status.armada},satellites:{...status.satellites},warships:{...status.warships},failed:status.failed,targets:results};
 }
 reset();
 return {start,retire,snapshot,reset,gate:state=>finaleObjectiveGate({...state,objectives:status})};
}

export function finaleObjectiveGate({objectives,bossDefeated,pendingContacts,airborne,escort}){
 if(!objectives)return 'final-objectives';
 const {armada,satellites,warships,failed}=objectives;
 if(failed)return 'final-objective-failed';
 if(armada.total!==5||satellites.total!==12||warships.total!==4)return 'final-objectives';
 if(!bossDefeated||armada.resolved!==armada.total)return 'final-armada';
 if(satellites.resolved!==satellites.total)return 'satellites';
 if(warships.resolved!==warships.total)return 'final-warships';
 if(pendingContacts||airborne||escort)return 'final-threat-drain';
 return 'final-recovery';
}
