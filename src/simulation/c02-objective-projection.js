// G07 presentation projection over M01 and H01 state; never owns scheduling, gates, damage or scoring.
export function objectiveProjection({wave,finaleWave=15,pendingEntries=[],liveMeteors=[],escortPending=false,escort=null,recovery=false,settlement=false,satellites=[],satellitesCleared=false,finale=null}){
 const pendingParents=pendingEntries.filter(e=>e.stage==='parent').length;
 const pendingSupplies=pendingEntries.filter(e=>e.stage==='supply').length;
 const airborne=liveMeteors.filter(m=>!m.grounded);
 const fragments=airborne.filter(m=>m.fragment||m.encounterStage==='fragment').length;
 const threats=airborne.filter(m=>!m.isPowerup).length;
 const escaped=escort?.totalEscaped??0,crashed=escort?.totalCrashed??0;
 const detail=`Incoming: ${pendingParents} · Airborne: ${threats} · Fragments: ${fragments}`;
 let phase,title,description;
 if(wave===finaleWave&&finale){
  const {armada,satellites,warships}=finale;
  phase='FINALE';title='Break the orbital blockade';
  description=`Armada ${armada.resolved}/${armada.total} · Satellites ${satellites.resolved}/${satellites.total} · Warships ${warships.resolved}/${warships.total} · Airborne ${threats}`;
 }
 else if(wave===finaleWave){
  phase=satellitesCleared&&!threats?'VICTORY':'FINALE';
  title=satellitesCleared?(threats?'Defend against remaining meteors':'Satellite array destroyed'):'Destroy the satellite array';
  description=satellitesCleared&&threats?`${threats} airborne threats`:`${satellites.filter(s=>s.destroyed).length}/${satellites.length||12} satellites · Mega Fire Breath`;
 }
 else if(settlement){phase='RECOVERY';title='Secure the neighborhood';description='Prepare for the next chapter';}
 else if(escort?.active||escortPending){phase='ESCORT';title=escort?.active?'Protect evacuation helicopters':'Evacuation incoming';description=escort?.fleet?`Evacuation ${escaped+crashed}/${escort.fleet.required} resolved · Safe: ${escaped} · Lost: ${crashed} · Optional support: ${escort.fleet.aircraft.filter(a=>a.role==='support'&&a.state==='live').length} · ${detail}`:`${escort?.active?`Run ${escort.currentRun}/${escort.TOTAL_RUNS} · `:''}Escaped: ${escaped} · Crashed: ${crashed} · ${detail}`;}
 else if(escort?.optionalSupportActive){phase='DEFEND';title='Protect Tech Freire and the block';description=`Optional rescue support active · ${detail}`+(pendingSupplies?` · Supply: ${pendingSupplies}`:'');}
 else if(recovery){phase='WAVE CLEAR';title='Prepare for the next wave';description='Satellite array recharging';}
 else{phase='DEFEND';title='Protect Tech Freire and the block';description=detail+(pendingSupplies?` · Supply: ${pendingSupplies}`:'');}
 return {phase,title,detail:description,pendingParents,pendingSupplies,threats,fragments,escaped,crashed};
}
