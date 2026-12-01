// G07: campaign presentation and bounded cadence; no damage or score authority.
export const ESCORT_WAVES=Object.freeze([7,9,12,13]);
export const PILOT_PACING_WAVES=Object.freeze([6,12]);
export const CHAPTER_ENDS=Object.freeze([2,5,10,14]);
export function wavePhase(initial,remaining){
 if(remaining<=0)return 'resolution';
 const fraction=1-remaining/Math.max(1,initial);
 return fraction<.25?'opening':fraction<.72?'escalation':'climax';
}
export function regularInterval(wave,phase,interval,rally=false){
 if(rally||!PILOT_PACING_WAVES.includes(wave))return interval;
 return interval*({opening:.85,escalation:.72,climax:.9}[phase]??1);
}
export function hurryEmptyLane(wave,seconds,remaining,battery,airborne,rally=false){
 return !rally&&PILOT_PACING_WAVES.includes(wave)&&remaining>0&&battery>0&&airborne===0?Math.min(seconds,.45):seconds;
}
export function hunterSourceOpen({wave,remaining,battery,rally=false}){
 return wave>4&&wave<15&&remaining>0&&(rally||battery>0);
}
const label={opening:'OPENING',escalation:'ESCALATION',climax:'FINAL VOLLEY',resolution:'RESOLVE THREATS'};
export function objectiveView(s){
 if(s.mode!=='campaign')return null;
 if(!s.active)return {phase:s.hp<=0||s.lives<=0?'FAILED':'ENDED',title:s.hp<=0?'School defense lost':s.lives<=0?'Paulo has no lives left':'Campaign ended',detail:'Use the result panel to restart.'};
 if(s.settlement)return {phase:'CHAPTER COMPLETE',title:'Block recovery',detail:'Next chapter follows the recovery sequence.'};
 if(s.wave===15)return s.satellites===0?{phase:'VICTORY',title:'Satellite array destroyed',detail:'Final victory sequence.'}:{phase:'FINAL ASSAULT',title:'Destroy satellites with Mega Fire Breath',detail:s.satellites+' satellites remaining · '+(s.mega?'Mega Fire active':'Collect white-gold meteor for Mega Fire')};
 const escort=s.escortActive||s.escortPending;
 if(s.remaining===0&&s.airborne===0&&!escort)return {phase:'WAVE CLEAR',title:CHAPTER_ENDS.includes(s.wave)?'Chapter secured':'Next wave approaching',detail:'All airborne threats and required escorts resolved.'};
 let phase=label[wavePhase(s.initial,s.remaining)],title=s.wave===3?'Protect the evacuation flights':ESCORT_WAVES.includes(s.wave)?'Defend the block and escort':s.wave<=2?'Defend Tech Freire':s.wave<=10?'Defend the block · avoid electrical attacks':'Defend the block · dodge military fire';
 let detail=s.remaining+' scheduled · '+s.airborne+' airborne';
 if(s.escortPending)detail+=' · escort incoming';
 if(s.escortActive){const e=s.escort;detail+=' · '+(e.isSecondary?'escort':('flight '+e.currentRun+'/'+e.TOTAL_RUNS))+' '+({loading:'boarding',escort:'in flight',crashed:'rescue',fires:'secure landing zone'}[e.phase]||e.phase);}
 if(s.remaining===0&&s.airborne>0&&!escort){phase='LAST THREATS';title='Intercept remaining rocks or survive impacts';detail=s.airborne+' airborne · '+s.fragments+' fragments · no new scheduled volley';}
 return {phase,title,detail};
}
