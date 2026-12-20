import {e08PhaseRules} from './e08-campaign-schedule.js';

// All scheduled transports must reach a terminal, retired outcome. A crash or
// diversion is a valid result, never an independent campaign defeat.
export function requiredRescueGate(wave,progress){
 const expected=e08PhaseRules(wave).requiredRescueCount;
 if(!expected)return 'not-required';
 if(!progress||!progress.started||progress.required!==expected)return 'pending';
 return progress.completed&&progress.retired===expected?'complete':'pending';
}
