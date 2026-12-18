import {e08PhaseRules} from './e08-campaign-schedule.js';

// Retirement, not simply departure initiation, must be observed for every
// required transport. Optional support cannot count toward this objective.
export function requiredRescueGate(wave,progress){
 const expected=e08PhaseRules(wave).requiredRescueCount;
 if(!expected)return 'not-required';
 if(!progress||!progress.started||progress.required!==expected)return 'failed';
 if(!progress.completed)return 'pending';
 return progress.retired===expected&&progress.escaped===expected?'complete':'failed';
}
