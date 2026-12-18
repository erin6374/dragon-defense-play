// Read-only projection of updateWaveProgress at a02299bc; never advances a wave.
export function progressionGate(s){
 if(!s||!Number.isInteger(s.wave)||!Number.isInteger(s.remaining)||!Array.isArray(s.meteors))throw new RangeError('invalid snapshot');
 if(s.freeFlight||s.training||s.settlement||!s.active||s.paused)return {gate:'suspended',blockers:[]};
 if(s.trial)return {gate:'trial',blockers:[]};
 const finaleWave=Number.isInteger(s.finaleWave)?s.finaleWave:15;
 if(s.wave===finaleWave&&!s.finaleGate&&!s.allSatellitesDestroyed)return {gate:'satellites',blockers:[]};
 if(s.wave<finaleWave&&s.remaining>0)return {gate:'entries',blockers:[]};
 const blockers=s.meteors.filter(m=>!m.grounded).map(m=>({id:m.id??null,parentId:m.parentId??null,stage:m.encounterStage??null,powerup:m.isPowerup??null,age:Number.isFinite(m.age)?m.age:null}));
 if(s.wave===finaleWave){
  const diagnostic=new Map(s.meteors.map(m=>[m.id,m]));
  const threats=blockers.filter(item=>!item.powerup).map(item=>{
   const m=diagnostic.get(item.id);
   return m?.origin?{...item,origin:m.origin,position:m.position,velocity:m.velocity,hp:m.hp,crunching:m.crunching}:item;
  });
  return {gate:s.finaleGate??(threats.length?'final-threat-drain':'final-recovery'),blockers:threats};
 }
 if(blockers.length||s.secondaryEscortTimer>0||s.evacuationActive)return {gate:'live-objects-or-escort',blockers,escortTimer:s.secondaryEscortTimer,evacuationActive:!!s.evacuationActive};
 return {gate:'recovery',blockers:[],threshold:s.chapterEnd?2.6:s.rally&&!s.rallyRecoveryChoice?2.4:2.8};
}
export function summarizeGateTrace(samples){
 if(!Array.isArray(samples))throw new RangeError('invalid samples');
 const durations={},intervals=[];
 for(let i=0;i<samples.length;i++){
 const s=samples[i];if(!Number.isFinite(s.seconds)||(i&&s.seconds<samples[i-1].seconds))throw new RangeError('invalid clock');
 const g=progressionGate(s),end=samples[i+1]?.seconds??s.seconds,dt=end-s.seconds;
 durations[g.gate]=(durations[g.gate]??0)+dt;
 intervals.push({start:s.seconds,end,...g});
 }
 return {durations,intervals};
}
