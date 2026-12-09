// GP01: presentation-only defeat clock, independent of campaign scheduling.
export function createDefeatAftermath(){
 let phase='idle', ticks=0, snapshot=null;
 return {
  begin(reason,score,wave){if(phase!=='idle')return false; snapshot=Object.freeze({reason,score,wave});ticks=330;phase='aftermath';return true;},
  step(paused=false){if(paused||phase!=='aftermath')return false;if(--ticks!==0)return false;phase='results';return true;},
  reset(){phase='idle';ticks=0;snapshot=null;},
  get pending(){return phase==='aftermath';},
  get snapshot(){return snapshot;},
  get progress(){return snapshot?1-ticks/330:0;}
 };
}
